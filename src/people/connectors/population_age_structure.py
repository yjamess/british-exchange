"""ONS mid-year population by broad age band and sex (UK + nations).

Approach (plain language):
1. Pin / reuse ONS MYEB1 (local authorities, April 2023 codes, single year of age × sex).
2. Map ages into bands 0–15, 16–64, 65+ (age 90 in MYEB is the open-ended 90+ group).
3. Sum Female/Male to nation (E/W/S/N) and UK totals; also emit sex=all.
4. Write observations with G1 notes dims for Shape of Britain.

Source: same MYEB workbook family as subnational-population-estimate.
See https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates
"""

from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Sequence

import openpyxl

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation, ObservationStatus
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "population-age-structure"
UNIT = "persons (mid-year estimate)"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/populationestimatesforukenglandandwalesscotlandandnorthernireland"
)
MYEB_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/populationestimatesforukenglandandwalesscotlandandnorthernireland/"
    "mid2011tomid2025/myebtablesuk20112025.xlsx"
)
OFFICIAL_RELEASE = "2026-10-01"

COUNTRY = {
    "E": ("E92000001", "England"),
    "W": ("W92000004", "Wales"),
    "S": ("S92000003", "Scotland"),
    "N": ("N92000002", "Northern Ireland"),
}

BANDS: list[tuple[str, range]] = [
    ("0-15", range(0, 16)),
    ("16-64", range(16, 65)),
    ("65+", range(65, 200)),
]


def _band_for_age(age: int) -> str | None:
    for label, ages in BANDS:
        if age in ages:
            return label
    return None


def _sex_token(raw: object) -> str | None:
    text = str(raw or "").strip().casefold()
    if text in {"female", "f"}:
        return "female"
    if text in {"male", "m"}:
        return "male"
    return None


def parse_myeb1_age_bands(path: Path) -> list[Observation]:
    """Aggregate MYEB1 to UK + nation × year × band × sex (+ all)."""
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    try:
        ws = wb["MYEB1"]
        header: list[object] | None = None
        for row in ws.iter_rows(min_row=2, max_row=2, values_only=True):
            header = list(row)
            break
        if not header:
            raise ValueError("MYEB1: missing header")
        year_cols: list[tuple[int, int]] = []
        for i, cell in enumerate(header):
            text = str(cell or "")
            if text.startswith("population_"):
                year_cols.append((i, int(text.split("_", 1)[1])))
        if not year_cols:
            raise ValueError("MYEB1: no population_YYYY columns")

        # key: (geo_code, geo_label, year, band, sex) -> persons
        totals: dict[tuple[str, str, int, str, str], float] = defaultdict(float)

        for row in ws.iter_rows(min_row=3, values_only=True):
            if not row or row[0] is None:
                break
            country = str(row[2] or "").strip().upper()
            if country not in COUNTRY:
                continue
            sex = _sex_token(row[3])
            if sex is None:
                continue
            try:
                age = int(row[4])
            except (TypeError, ValueError):
                continue
            band = _band_for_age(age)
            if band is None:
                continue
            nation_code, nation_label = COUNTRY[country]
            for col_i, year in year_cols:
                value = row[col_i]
                if not isinstance(value, (int, float)):
                    continue
                persons = float(value)
                totals[(nation_code, nation_label, year, band, sex)] += persons
                totals[("K02000001", "United Kingdom", year, band, sex)] += persons

        # Add sex=all
        all_keys = {
            (code, label, year, band)
            for code, label, year, band, _sex in totals
        }
        for code, label, year, band in all_keys:
            female = totals.get((code, label, year, band, "female"), 0.0)
            male = totals.get((code, label, year, band, "male"), 0.0)
            totals[(code, label, year, band, "all")] = female + male

        observations: list[Observation] = []
        for (code, label, year, band, sex), persons in totals.items():
            status: ObservationStatus = "provisional" if year >= 2025 else "final"
            level = "uk" if code == "K02000001" else "country"
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=f"{year:04d}-06-30",
                    period_end=f"{year:04d}-06-30",
                    geography_code=code,
                    geography_label=label,
                    value=persons,
                    unit=UNIT,
                    observation_status=status,
                    source_version="ONS MYEB1 mid-2011 to mid-2025",
                    notes=(
                        f"series=MYEB1; boundary_version=LAD23; geography_level={level}; "
                        f"sex={sex}; band={band}; measurement_type=estimate; "
                        "usually_resident=true; "
                        "aggregated from LA single-year-of-age × sex (April 2023 LA codes)"
                    ),
                )
            )
        if not observations:
            raise ValueError("MYEB1 age bands: no observations")
        observations.sort(
            key=lambda o: (o.geography_code, o.period_start, o.notes)
        )
        return observations
    finally:
        wb.close()


class PopulationAgeStructureConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Population age structure",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="MYEB1 age bands 0-15/16-64/65+",
            geography="United Kingdom and constituent countries",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Mid-year usually resident population by broad age band (0–15, "
                "16–64, 65+) and sex, aggregated from ONS MYEB1 local-authority "
                "single year of age tables to UK and nations."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.population_age_structure",
            curated_path="curated/observations.csv",
            update_cadence="annual (mid-year estimates)",
            raw_evidence=list(evidence),
            notion_registry_url="https://app.notion.com/41c65471768581cda4dfd580c4023618",
            transformations=(
                "MYEB1: sum LA rows by country and UK; map age to bands 0-15, "
                "16-64, 65+ (age 90 = 90+); emit female, male, and all."
            ),
            caveats=(
                "Built from April 2023 LA codes (LAD23). Nation and UK totals are "
                "sums of those LAs — compare to UKPOP/nation CDID series for levels; "
                "small rounding differences expected. Not a population pyramid of "
                "single years of age. LAD25 Barnsley/Sheffield codes are not in this "
                "source. Dependency ratios are not included (derive separately)."
            ),
            revision_notes=f"Pinned MYEB release {OFFICIAL_RELEASE}.",
            related_indicator_ids=[
                "uk-population-estimate",
                "population-by-uk-nation",
                "subnational-population-estimate",
            ],
        )

    def fetch_latest(self, *, retrieved_on: date | None = None) -> RawEvidence:
        day = retrieved_on or datetime.now(timezone.utc).date()
        relative = f"raw/{day.isoformat()}/myebtablesuk20112025.xlsx"
        return self.fetch_url(
            MYEB_URL, relative, official_release_date=OFFICIAL_RELEASE
        ).evidence

    def evidence_from_pinned_raw(self, relative: str) -> RawEvidence:
        path = self.data_root / relative
        if not path.is_file():
            raise FileNotFoundError(path)
        return RawEvidence(
            path=relative,
            retrieved_at=datetime.now(timezone.utc).isoformat(),
            checksum_sha256=sha256_file(path),
            content_type=(
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            ),
            official_release_date=OFFICIAL_RELEASE,
            http_status=200,
            source_url=MYEB_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_myeb1_age_bands(self.data_root / evidence[0].path)


def main() -> None:
    connector = PopulationAgeStructureConnector()
    # Prefer copying existing verified MYEB pin when present (same checksum family).
    shared = (
        PEOPLE_DATA
        / "subnational-population-estimate"
        / "raw/2026-11-07/myebtablesuk20112025.xlsx"
    )
    pin_rel = "raw/2026-11-18/myebtablesuk20112025.xlsx"
    pin_path = connector.data_root / pin_rel
    if shared.is_file() and not pin_path.is_file():
        pin_path.parent.mkdir(parents=True, exist_ok=True)
        pin_path.write_bytes(shared.read_bytes())
        evidence = connector.evidence_from_pinned_raw(pin_rel)
    elif pin_path.is_file():
        evidence = connector.evidence_from_pinned_raw(pin_rel)
    else:
        evidence = connector.fetch_latest()
    observations = connector.transform([evidence])
    connector.write_hand_off([evidence], observations)
    # Spot UK mid-2025 all ages via bands
    uk_2025 = [
        o
        for o in observations
        if o.geography_code == "K02000001"
        and o.period_start == "2025-06-30"
        and "sex=all" in o.notes
    ]
    total = sum(o.value or 0.0 for o in uk_2025)
    print(f"rows={len(observations)} UK mid-2025 all-ages band sum={total:,.0f}")
    for o in sorted(uk_2025, key=lambda x: x.notes):
        band = next(p.split("=", 1)[1] for p in o.notes.split("; ") if p.startswith("band="))
        print(f"  {band}: {o.value:,.0f}")


if __name__ == "__main__":
    main()
