"""ONS UK mid-year population estimate (UKPOP / POP).

Approach (plain language):
1. Download/pin the ONS timeseries JSON for UKPOP.
2. Emit one mid-year (30 June) observation per year for the UK.
3. Put G1 demographic keys in parseable notes (boundary_version, sex, age,
   measurement_type) so other sectors can reuse this as a denominator.

See https://docs.python.org/3/library/dataclasses.html and
docs/handover-people-g1-denominators-geography.md.
"""

from __future__ import annotations

import json
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Sequence

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation, ObservationStatus
from britain_exchange.paths import PEOPLE_DATA

SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/timeseries/ukpop/pop"
)
SOURCE_DATA_URL = f"{SOURCE_LANDING}/data"
SERIES_ID = "UKPOP"
UK_CODE = "K02000001"
UK_LABEL = "United Kingdom"
UNIT = "persons (mid-year estimate)"
NOTES = (
    f"series={SERIES_ID}; boundary_version=CTRY; geography_level=uk; "
    "sex=all; age=all; measurement_type=estimate; usually_resident=true"
)


def _parse_value(raw: object) -> tuple[float | None, ObservationStatus]:
    if raw is None:
        return None, "missing"
    text = str(raw).strip()
    if not text or text in {"..", "…", "-"}:
        return None, "missing"
    return float(text.replace(",", "")), "final"


def parse_ukpop_years(payload: dict[str, Any]) -> list[Observation]:
    description = payload.get("description")
    if not isinstance(description, dict):
        raise ValueError("ONS payload missing description")
    cdid = str(description.get("cdid") or "").upper()
    if cdid and cdid != SERIES_ID:
        raise ValueError(f"Expected CDID {SERIES_ID}, got {cdid!r}")
    years = payload.get("years")
    if not isinstance(years, list) or not years:
        raise ValueError("ONS payload missing years array")
    release = str(description.get("releaseDate") or "")[:10]
    version = f"POP/{SERIES_ID} {release or 'unknown-release'}"
    observations: list[Observation] = []
    for row in years:
        if not isinstance(row, dict):
            raise ValueError(f"Bad year row: {row!r}")
        year = int(str(row.get("year") or row.get("date")))
        value, status = _parse_value(row.get("value"))
        # Latest mid-year figure is often provisional / rounded.
        if year >= 2025:
            status = "provisional"
        observations.append(
            Observation(
                indicator_id="uk-population-estimate",
                period_start=f"{year:04d}-06-30",
                period_end=f"{year:04d}-06-30",
                geography_code=UK_CODE,
                geography_label=UK_LABEL,
                value=value,
                unit=UNIT,
                observation_status=status,
                source_version=version,
                notes=NOTES,
            )
        )
    observations.sort(key=lambda obs: obs.period_start)
    return observations


class UkPopulationEstimateConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / "uk-population-estimate"))

    @property
    def indicator_id(self) -> str:
        return "uk-population-estimate"

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        release = evidence[0].official_release_date if evidence else ""
        return Manifest(
            indicator_id=self.indicator_id,
            title="UK population estimate",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id=SERIES_ID,
            geography="United Kingdom (K02000001)",
            frequency="annual",
            unit=UNIT,
            definition=(
                "UK mid-year (30 June) usually resident population estimate from "
                "ONS timeseries UKPOP in dataset POP."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.uk_population_estimate",
            curated_path="curated/observations.csv",
            update_cadence="annual (mid-year estimates)",
            raw_evidence=list(evidence),
            notion_registry_url="https://app.notion.com/40d654717685818f9709f0df46c0b0cf",
            transformations=(
                "Parse ONS timeseries JSON years array; period dated 30 June; "
                "G1 notes dims (boundary_version=CTRY, sex=all, age=all, "
                "measurement_type=estimate)."
            ),
            caveats=(
                "Excludes short-term migrants (<12 months). Latest UK figure may "
                "be provisional and rounded. Related nation series: "
                "population-by-uk-nation (People)."
            ),
            revision_notes=(
                f"Re-pinned UKPOP JSON; official releaseDate {release or 'unknown'}."
            ),
            related_indicator_ids=["population-by-uk-nation"],
        )

    def fetch_latest(self, *, retrieved_on: date | None = None) -> RawEvidence:
        day = retrieved_on or datetime.now(timezone.utc).date()
        relative = f"raw/{day.isoformat()}/ukpop_pop.json"
        result = self.fetch_url(SOURCE_DATA_URL, relative)
        release = ""
        try:
            payload = json.loads(result.path.read_text(encoding="utf-8"))
            raw = (payload.get("description") or {}).get("releaseDate") or ""
            if raw:
                dt = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
                release = dt.astimezone(timezone.utc).date().isoformat()
        except (json.JSONDecodeError, OSError, ValueError):
            release = ""
        return RawEvidence(
            path=result.evidence.path,
            retrieved_at=result.evidence.retrieved_at,
            checksum_sha256=result.evidence.checksum_sha256,
            content_type=result.evidence.content_type,
            official_release_date=release,
            http_status=result.evidence.http_status,
            source_url=result.evidence.source_url,
        )

    def evidence_from_pinned_raw(self, relative: str) -> RawEvidence:
        path = self.data_root / relative
        if not path.is_file():
            raise FileNotFoundError(path)
        release = ""
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
            raw = (payload.get("description") or {}).get("releaseDate") or ""
            if raw:
                dt = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
                release = dt.astimezone(timezone.utc).date().isoformat()
        except (json.JSONDecodeError, OSError, ValueError):
            release = ""
        return RawEvidence(
            path=relative,
            retrieved_at=datetime.now(timezone.utc).isoformat(),
            checksum_sha256=sha256_file(path),
            content_type="application/json",
            official_release_date=release,
            source_url=SOURCE_DATA_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        payload = json.loads((self.data_root / evidence[0].path).read_text(encoding="utf-8"))
        return parse_ukpop_years(payload)


def main() -> None:
    connector = UkPopulationEstimateConnector()
    evidence = connector.fetch_latest()
    observations = connector.transform([evidence])
    connector.write_hand_off([evidence], observations)
    last = observations[-1]
    print(
        f"observations: {len(observations)} "
        f"last={last.period_start} value={last.value} status={last.observation_status}"
    )


if __name__ == "__main__":
    main()
