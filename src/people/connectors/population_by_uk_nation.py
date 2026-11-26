"""Population by UK nation — ONS mid-year estimates time series (pop.csv).

Approach (plain language):
1. Download/pin ONS population estimates time series CSV.
2. Keep nation CDIDs ENPOP, WAPOP, SCPOP, NIPOP plus UKPOP.
3. Emit annual mid-year observations with G1 notes dimensions.

Transferred from Regions to People 01 (2026-11-18). Regions may Follow only.
See docs/handover-people-01-population.md.
"""

from __future__ import annotations

import csv
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Sequence

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "population-by-uk-nation"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/populationestimatestimeseriesdataset"
)
SOURCE_ASSET = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
    "populationandmigration/populationestimates/datasets/"
    "populationestimatestimeseriesdataset/current/pop.csv"
)
UNIT = "persons (mid-year estimate)"

# CDID → (geography_code, label, geography_level)
SERIES: dict[str, tuple[str, str, str]] = {
    "ENPOP": ("E92000001", "England", "country"),
    "WAPOP": ("W92000004", "Wales", "country"),
    "SCPOP": ("S92000003", "Scotland", "country"),
    "NIPOP": ("N92000002", "Northern Ireland", "country"),
    "UKPOP": ("K02000001", "United Kingdom", "uk"),
}


def _notes(series_id: str, geography_level: str) -> str:
    return (
        f"series={series_id}; boundary_version=CTRY; geography_level={geography_level}; "
        "sex=all; age=all; measurement_type=estimate; usually_resident=true"
    )


def parse_pop(path: Path) -> list[Observation]:
    with path.open(encoding="utf-8", newline="") as handle:
        rows = list(csv.reader(handle))
    if len(rows) < 8:
        raise ValueError("Unexpected pop.csv shape")
    cdid_row = next(r for r in rows if r and r[0] == "CDID")
    series_ids = cdid_row[1:]
    observations: list[Observation] = []
    for row in rows:
        if not row or not str(row[0]).isdigit():
            continue
        year = int(row[0])
        status = "provisional" if year >= 2025 else "final"
        for idx, series_id in enumerate(series_ids):
            if series_id not in SERIES:
                continue
            raw = row[idx + 1] if idx + 1 < len(row) else ""
            if raw in {"", None}:
                continue
            code, label, level = SERIES[series_id]
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=f"{year:04d}-06-30",
                    period_end=f"{year:04d}-06-30",
                    geography_code=code,
                    geography_label=label,
                    value=float(str(raw).replace(",", "")),
                    unit=UNIT,
                    observation_status=status,
                    source_version="ONS pop.csv mid-year estimates",
                    notes=_notes(series_id, level),
                )
            )
    if not observations:
        raise ValueError("No population observations parsed")
    observations.sort(key=lambda obs: (obs.geography_code, obs.period_start))
    return observations


class PopulationByUkNationConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        release = evidence[0].official_release_date if evidence else ""
        return Manifest(
            indicator_id=self.indicator_id,
            title="Population by UK nation",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="ENPOP/WAPOP/SCPOP/NIPOP/UKPOP mid-year estimates",
            geography="UK nations + UK total",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Official mid-year usually resident population estimates for the "
                "UK and constituent countries (30 June reference)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.population_by_uk_nation",
            curated_path="curated/observations.csv",
            update_cadence="annual (ONS / NRS / NISRA mid-year estimates)",
            raw_evidence=list(evidence),
            notion_registry_url="https://app.notion.com/40d654717685818d9252d9c2b2b9d7b4",
            transformations=(
                "Parse ONS pop.csv; keep nation CDIDs + UKPOP; period fixed to "
                "mid-year date; G1 notes dims (boundary_version=CTRY)."
            ),
            caveats=(
                "Scotland rebases may lag UK compilation in some vintages — see "
                "ONS notices. Compiled from ONS / NRS / NISRA; nation methods "
                "differ. GBPOP and EWPOP exist in the same file but are not "
                "emitted here (UK ≠ GB ≠ England and Wales). Transferred from "
                "Regions to People 01 on 2026-11-18."
            ),
            revision_notes=(
                f"Re-pinned pop.csv under data/people/; release {release or 'unknown'}."
            ),
            related_indicator_ids=["uk-population-estimate"],
        )

    def fetch_latest(self, *, retrieved_on: date | None = None) -> RawEvidence:
        day = retrieved_on or datetime.now(timezone.utc).date()
        relative = f"raw/{day.isoformat()}/pop.csv"
        result = self.fetch_url(
            SOURCE_ASSET,
            relative,
            official_release_date="2026-10-01",
        )
        return result.evidence

    def evidence_from_pinned_raw(self, relative: str) -> RawEvidence:
        path = self.data_root / relative
        if not path.is_file():
            raise FileNotFoundError(f"Pinned raw missing: {path}")
        return RawEvidence(
            path=relative,
            retrieved_at=datetime.now(timezone.utc).isoformat(),
            checksum_sha256=sha256_file(path),
            content_type="text/csv",
            official_release_date="2026-10-01",
            source_url=SOURCE_ASSET,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_pop(self.data_root / evidence[0].path)


def main() -> None:
    connector = PopulationByUkNationConnector()
    evidence = connector.fetch_latest()
    observations = connector.transform([evidence])
    connector.write_hand_off([evidence], observations)
    # Spot mid-2025 nations for the console summary.
    by_2025 = {
        o.geography_label: o.value
        for o in observations
        if o.period_start == "2025-06-30"
    }
    print(f"indicator_id: {connector.indicator_id} rows={len(observations)}")
    print(f"mid-2025: {by_2025}")


if __name__ == "__main__":
    main()
