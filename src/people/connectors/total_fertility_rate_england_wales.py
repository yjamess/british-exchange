"""ONS total fertility rate — England & Wales (period fertility).

Approach (plain language):
1. Pin the ONS birth-registrations workbook (2025 edition).
2. Long series: sum mother age-specific fertility rates in Table_10
   (Under 20 … 40 and over) × 5 / 1000 → classic TFR for
   "England, Wales and elsewhere", 1938–2025.
3. 2025 country spots: published Table_1 TFR (ages 15–44) for
   England, Wales, and England and Wales.
4. Notes mark period fertility; never completed family size.

Bulletin check: E&W TFR mid-point 1.39 in 2025.
See https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/livebirths
"""

from __future__ import annotations

import shutil
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Sequence

import openpyxl

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation, ObservationStatus
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "total-fertility-rate-england-wales"
UNIT = "children per woman (period TFR)"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "livebirths/datasets/birthsinenglandandwalesbirthregistrations"
)
SOURCE_EDITION = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "livebirths/datasets/birthsinenglandandwalesbirthregistrations/2025"
)
XLSX_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
    "birthsdeathsandmarriages/livebirths/datasets/"
    "birthsinenglandandwalesbirthregistrations/2025/2025birthregistrations.xlsx"
)
OFFICIAL_RELEASE = "2026-09-08"

# Classic ONS five-year ASFR bands for historical TFR (15–44 style with 40+).
CLASSIC_BANDS = (
    "Under 20",
    "20 to 24",
    "25 to 29",
    "30 to 34",
    "35 to 39",
    "40 and over",
)

GEO = {
    "England, Wales and Elsewhere": (
        "K04000001",
        "England, Wales and elsewhere",
        "country_group",
    ),
    "ENGLAND, WALES AND ELSEWHERE": (
        "K04000001",
        "England, Wales and elsewhere",
        "country_group",
    ),
    "England and Wales": ("K04000001", "England and Wales", "country_group"),
    "ENGLAND AND WALES": ("K04000001", "England and Wales", "country_group"),
    "England": ("E92000001", "England", "country"),
    "ENGLAND": ("E92000001", "England", "country"),
    "Wales": ("W92000004", "Wales", "country"),
    "WALES": ("W92000004", "Wales", "country"),
}


def _tfr_from_asfr(rates: dict[str, float], bands: tuple[str, ...]) -> float | None:
    if not all(b in rates for b in bands):
        return None
    return sum(rates[b] * 5.0 for b in bands) / 1000.0


def parse_tfr(path: Path) -> list[Observation]:
    """Parse Table_10 ASFR history + Table_1 published 2025 country TFRs."""
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    try:
        observations: list[Observation] = []
        version = "ONS birth registrations 2025 edition"

        # --- Table_10: mother ASFR → classic TFR (long series) ---
        ws10 = wb["Table_10"]
        by_year_country: dict[tuple[int, str], dict[str, float]] = {}
        for row in ws10.iter_rows(min_row=7, values_only=True):
            if not row or row[0] is None:
                continue
            if str(row[2] or "").strip() != "Mother":
                continue
            age = str(row[3] or "").strip()
            if age in {"", "All ages"}:
                continue
            rate = row[5]
            if not isinstance(rate, (int, float)):
                continue
            year = int(row[0])
            country = str(row[1] or "").strip()
            by_year_country.setdefault((year, country), {})[age] = float(rate)

        for (year, country), rates in sorted(by_year_country.items()):
            if country not in GEO:
                continue
            # Prefer long-run classic bands (works 1938–2025).
            tfr = _tfr_from_asfr(rates, CLASSIC_BANDS)
            if tfr is None:
                continue
            code, label, level = GEO[country]
            # Distinguish EWE label when both EWE and E&W map to K04000001.
            if country in {
                "England, Wales and Elsewhere",
                "ENGLAND, WALES AND ELSEWHERE",
            }:
                label = "England, Wales and elsewhere"
            status: ObservationStatus = "final"
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=f"{year:04d}-01-01",
                    period_end=f"{year:04d}-12-31",
                    geography_code=code,
                    geography_label=label,
                    value=round(tfr, 4),
                    unit=UNIT,
                    observation_status=status,
                    source_version=version,
                    notes=(
                        f"series=birth-registrations-table-10; boundary_version=CTRY; "
                        f"geography_level={level}; sex=female; age=15-44-classic; "
                        f"measurement_type=derived; kind=tfr; "
                        "period_fertility=true; completed_family_size=false; "
                        "method=sum(ASFR_5yr_bands)*5/1000; "
                        "bands=Under 20|20-24|25-29|30-34|35-39|40 and over; "
                        f"source_country={country}"
                    ),
                )
            )

        # --- Table_1: published 2025 TFR ages 15–44 (country / E&W) ---
        ws1 = wb["Table_1"]
        header: list[object] | None = None
        for row in ws1.iter_rows(min_row=6, max_row=6, values_only=True):
            header = list(row)
            break
        if not header:
            raise ValueError("Table_1: missing header")
        # Find TFR 15–44 column
        tfr_col = None
        for i, cell in enumerate(header):
            text = str(cell or "")
            if "Total Fertility Rate (TFR) Ages 15 to 44" in text:
                tfr_col = i
                break
        if tfr_col is None:
            raise ValueError("Table_1: TFR Ages 15 to 44 column not found")

        published_2025: dict[str, float] = {}
        for row in ws1.iter_rows(min_row=7, values_only=True):
            if not row or row[0] is None:
                break
            geo_level = str(row[2] or "").strip()
            sex = str(row[3] or "").strip()
            reg = str(row[4] or "").strip()
            if geo_level != "Country" or sex != "All births" or reg != "All registration types":
                continue
            name = str(row[1] or "").strip()
            if name.upper() not in {
                "ENGLAND",
                "WALES",
                "ENGLAND AND WALES",
                "ENGLAND, WALES AND ELSEWHERE",
            }:
                continue
            raw = row[tfr_col]
            if not isinstance(raw, (int, float)):
                continue
            published_2025[name] = float(raw)

        for name, tfr in published_2025.items():
            key = name if name in GEO else name.title() if name.title() in GEO else name
            # Normalise lookup
            lookup = name
            if lookup not in GEO:
                # Title-case country names from ALL CAPS
                for gkey in GEO:
                    if gkey.upper() == name.upper():
                        lookup = gkey
                        break
            if lookup not in GEO:
                continue
            code, label, level = GEO[lookup]
            if "ELSEWHERE" in name.upper():
                label = "England, Wales and elsewhere"
            elif name.upper() == "ENGLAND AND WALES":
                label = "England and Wales"
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start="2025-01-01",
                    period_end="2025-12-31",
                    geography_code=code,
                    geography_label=label,
                    value=tfr,
                    unit=UNIT,
                    observation_status="final",
                    source_version=version,
                    notes=(
                        f"series=birth-registrations-table-1; boundary_version=CTRY; "
                        f"geography_level={level}; sex=female; age=15-44; "
                        f"measurement_type=estimate; kind=tfr_published; "
                        "period_fertility=true; completed_family_size=false; "
                        f"source_country={name}"
                    ),
                )
            )

        if not observations:
            raise ValueError("No TFR observations parsed")
        observations.sort(
            key=lambda o: (o.geography_label, o.period_start, o.notes)
        )
        return observations
    finally:
        wb.close()


class TotalFertilityRateEnglandWalesConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Total fertility rate (England and Wales)",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="Birth registrations TFR / Table_10 ASFR",
            geography="England and Wales (not UK); England; Wales",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Period total fertility rate: average number of live children a "
                "group of women would have if they experienced the calendar-year "
                "age-specific fertility rates throughout childbearing. Long series "
                "for England, Wales and elsewhere from Table_10 ASFRs; 2025 "
                "published Table_1 TFR (ages 15–44) for England, Wales and E&W."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.total_fertility_rate_england_wales",
            curated_path="curated/observations.csv",
            update_cadence="annual (birth registrations / final rates)",
            raw_evidence=list(evidence),
            notion_registry_url="https://app.notion.com/41c65471768581b69963c96a36d35457",
            transformations=(
                "Table_10 Mother ASFR: TFR = sum(rate × 5) / 1000 over classic "
                "bands Under 20…40 and over. Table_1: Country × All births × All "
                "registration types → published TFR ages 15–44 for 2025."
            ),
            caveats=(
                "Period fertility — not completed family size. Coverage is "
                "England and Wales (plus 'elsewhere' for the long ASFR series); "
                "not a UK total. Mid-year MYEB5 births are a different concept. "
                "ASFR-derived TFR may differ from rounded bulletin figures in the "
                "second decimal place. Scotland and Northern Ireland need NRS/NISRA."
            ),
            revision_notes=f"Pinned birth registrations release {OFFICIAL_RELEASE}.",
            related_indicator_ids=[
                "population-components-of-change",
                "population-age-structure",
                "population-dependency-ratio",
            ],
        )

    def fetch_latest(self, *, retrieved_on: date | None = None) -> RawEvidence:
        day = retrieved_on or datetime.now(timezone.utc).date()
        relative = f"raw/{day.isoformat()}/2025birthregistrations.xlsx"
        return self.fetch_url(
            XLSX_URL, relative, official_release_date=OFFICIAL_RELEASE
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
            source_url=XLSX_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_tfr(self.data_root / evidence[0].path)


def main() -> None:
    connector = TotalFertilityRateEnglandWalesConnector()
    pin_rel = "raw/2026-11-28/2025birthregistrations.xlsx"
    pin_path = connector.data_root / pin_rel
    staging = Path("/tmp/bx-tfr/2025birthregistrations.xlsx")
    if staging.is_file() and not pin_path.is_file():
        pin_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(staging, pin_path)
        evidence = connector.evidence_from_pinned_raw(pin_rel)
    elif pin_path.is_file():
        evidence = connector.evidence_from_pinned_raw(pin_rel)
    else:
        evidence = connector.fetch_latest()
    observations = connector.transform([evidence])
    connector.write_hand_off([evidence], observations)

    ewe = [
        o
        for o in observations
        if o.geography_label.startswith("England, Wales and elsewhere")
        and "kind=tfr;" in o.notes.replace(" ", "")
        or (
            o.geography_label.startswith("England, Wales and elsewhere")
            and "kind=tfr" in o.notes
            and "published" not in o.notes
        )
    ]
    # clearer filter
    hist = [
        o
        for o in observations
        if o.geography_label == "England, Wales and elsewhere"
        and "kind=tfr;" in o.notes
    ]
    pub = [o for o in observations if "kind=tfr_published" in o.notes]
    print(f"rows={len(observations)} history_ewe={len(hist)} published_2025={len(pub)}")
    if hist:
        latest = max(hist, key=lambda o: o.period_start)
        print(f"  EWE ASFR-derived {latest.period_start[:4]}: {latest.value}")
    for o in sorted(pub, key=lambda x: x.geography_label):
        print(f"  published {o.geography_label}: {o.value}")


if __name__ == "__main__":
    main()
