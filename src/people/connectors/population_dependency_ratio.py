"""Derived age-dependency ratios from Ready population-age-structure.

Approach (plain language):
1. Read curated age-structure observations (bands 0–15, 16–64, 65+; sex=all).
2. For each place/year compute conventional ratios:
   - young: (0–15) / (16–64)
   - old: (65+) / (16–64)
   - total: (0–15 + 65+) / (16–64)
3. Mark measurement_type=derived; never claim these are a separate ONS table.

Formula follows common ONS / Eurostat convention (dependants per person of
working age). See docs/handover-people-01-population.md.
"""

from __future__ import annotations

import csv
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation, ObservationStatus
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "population-dependency-ratio"
UNIT = "ratio (dependants per working-age person)"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/populationestimatesforukenglandandwalesscotlandandnorthernireland"
)
AGE_STRUCTURE_CURATED = (
    PEOPLE_DATA / "population-age-structure" / "curated" / "observations.csv"
)
AGE_STRUCTURE_MANIFEST = PEOPLE_DATA / "population-age-structure" / "manifest.yaml"


def _band(notes: str) -> str:
    for part in notes.split("; "):
        if part.startswith("band="):
            return part.split("=", 1)[1]
    return ""


def _sex(notes: str) -> str:
    for part in notes.split("; "):
        if part.startswith("sex="):
            return part.split("=", 1)[1]
    return ""


def derive_dependency_ratios(age_csv: Path) -> list[Observation]:
    """Build young / old / total dependency ratios from age bands (sex=all)."""
    with age_csv.open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))

    # (geo, label, year) -> band -> value
    buckets: dict[tuple[str, str, str], dict[str, float]] = defaultdict(dict)
    status_by: dict[tuple[str, str, str], ObservationStatus] = {}
    version = "derived from population-age-structure (MYEB1 bands)"

    for row in rows:
        if _sex(row["notes"]) != "all":
            continue
        band = _band(row["notes"])
        if band not in {"0-15", "16-64", "65+"}:
            continue
        if row["value"] in ("", None):
            continue
        key = (row["geography_code"], row["geography_label"], row["period_start"])
        buckets[key][band] = float(row["value"])
        status_by[key] = row["observation_status"]  # type: ignore[assignment]
        if row.get("source_version"):
            version = f"derived from {row['source_version']}"

    observations: list[Observation] = []
    for (code, label, period), bands in buckets.items():
        young = bands.get("0-15")
        working = bands.get("16-64")
        old = bands.get("65+")
        if young is None or working is None or old is None or working == 0:
            continue
        level = "uk" if code == "K02000001" else "country"
        status = status_by[(code, label, period)]
        base_notes = (
            f"series=dependency-derived; boundary_version=CTRY; geography_level={level}; "
            f"sex=all; measurement_type=derived; "
            "formula=(band_dependants)/(band_16-64); source_indicator=population-age-structure"
        )
        for kind, numer in (
            ("young", young),
            ("old", old),
            ("total", young + old),
        ):
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=period,
                    period_end=period,
                    geography_code=code,
                    geography_label=label,
                    value=numer / working,
                    unit=UNIT,
                    observation_status=status,
                    source_version=version,
                    notes=f"{base_notes}; kind={kind}",
                )
            )

    if not observations:
        raise ValueError("No dependency ratios derived")
    observations.sort(key=lambda o: (o.geography_code, o.period_start, o.notes))
    return observations


class PopulationDependencyRatioConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Population dependency ratio",
            sector="people-society",
            publisher="ONS (derived by British Exchange)",
            source_url=SOURCE_LANDING,
            series_id="derived from MYEB1 age bands",
            geography="United Kingdom and constituent countries",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Conventional age-dependency ratios: young (0–15), old (65+) and "
                "total dependants per person aged 16–64, derived from Ready "
                "population-age-structure band totals (sex=all)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.population_dependency_ratio",
            curated_path="curated/observations.csv",
            update_cadence="with population-age-structure re-pins",
            raw_evidence=list(evidence),
            notion_registry_url="https://app.notion.com/4266547176858113a294d306a8f76d92",
            transformations=(
                "From curated age-structure CSV: for sex=all, "
                "young=(0-15)/(16-64); old=(65+)/(16-64); total=(0-15+65+)/(16-64)."
            ),
            caveats=(
                "Derived Exchange series — not a separate ONS publication. "
                "Uses broad bands, not single year of age. Working-age band is "
                "16–64 (ONS MYEB convention here), not 15–64. Period fertility "
                "(TFR) is a separate indicator."
            ),
            revision_notes="Derived 2026-11-28 from age-structure release pin.",
            related_indicator_ids=[
                "population-age-structure",
                "population-components-of-change",
            ],
        )

    def evidence_from_age_structure(self) -> RawEvidence:
        if not AGE_STRUCTURE_CURATED.is_file():
            raise FileNotFoundError(AGE_STRUCTURE_CURATED)
        # Pin a copy under this package so checksums are local.
        day = datetime.now(timezone.utc).date().isoformat()
        rel = f"raw/{day}/population-age-structure-observations.csv"
        dest = self.data_root / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(AGE_STRUCTURE_CURATED.read_bytes())
        return RawEvidence(
            path=rel,
            retrieved_at=datetime.now(timezone.utc).isoformat(),
            checksum_sha256=sha256_file(dest),
            content_type="text/csv",
            official_release_date="2026-10-01",
            http_status=200,
            source_url=SOURCE_LANDING,
        )

    def fetch_latest(self):  # type: ignore[override]
        raise NotImplementedError(
            "Dependency ratios are derived from population-age-structure; "
            "re-pin that indicator, then re-run this connector."
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return derive_dependency_ratios(self.data_root / evidence[0].path)


def main() -> None:
    connector = PopulationDependencyRatioConnector()
    evidence = connector.evidence_from_age_structure()
    observations = connector.transform([evidence])
    connector.write_hand_off([evidence], observations)
    uk = [
        o
        for o in observations
        if o.geography_code == "K02000001" and o.period_start == "2025-06-30"
    ]
    print(f"rows={len(observations)}")
    for o in sorted(uk, key=lambda x: x.notes):
        kind = next(p.split("=", 1)[1] for p in o.notes.split("; ") if p.startswith("kind="))
        print(f"  UK mid-2025 {kind}: {o.value:.3f}")


if __name__ == "__main__":
    main()
