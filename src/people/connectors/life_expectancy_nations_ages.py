"""ONS period expectation of life (ex) by single year of age — UK and its four nations.

PE-G2-04A, indicator ``life-expectancy-nations-ages``.

Plain-language approach:
1. Pin one ONS workbook (``timeseries3yearex19802023.xlsx``). Re-pinned
   2026-12-15 to the 2023-25 edition (published 10 Dec 2026).
2. The workbook has ten *stored* sheets: five areas (UK, England, Wales,
   Scotland, Northern Ireland) x two sexes. Each sheet is a grid: one row per
   single year of age (0 to 100), one column per three-year period
   (1980-1982 ... 2023-2025). Extra GB / England & Wales sheets in the file are
   ignored (not stored).
3. Every grid cell becomes one observation. Nothing is added up and nothing is
   estimated. ONS publishes no confidence intervals for these tables, so none
   are stored.
4. Exception: the 88 UK (K02000001) age-0 rows are checked but not stored,
   because they already belong to the Ready series ``life-expectancy-at-birth``
   (one source, one owner; QA finding 04A-10, decision 2026-12-02).

Things to keep in mind (also written in the manifest):
- Period life expectancy (mortality of the three years, held constant), not
  cohort life expectancy. Do not join the two.
- Windows overlap (2021-23 shares two years with 2022-24): no change claims
  between overlapping windows.
- Each nation is its own series with its own registrar basis. There is no UK
  total built from nations here; the UK sheet is ONS's own UK table.
- England includes deaths of non-residents occurring in England and Wales;
  Wales excludes them (ONS note 2).
- These are ONS *complete* life tables. The subnational "life expectancy for
  local areas" release uses an abridged method and differs by about 0.1 year, so
  the two must never be spliced into one series.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector, find_header_row
from ._pinned import Pin, notes_line, ons_file_url, require, to_number

INDICATOR_ID = "life-expectancy-nations-ages"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "lifeexpectancies/datasets/periodexpectationoflifeexbysingleyearofage"
)
PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/birthsdeathsandmarriages/lifeexpectancies/"
        "datasets/periodexpectationoflifeexbysingleyearofage/current/"
        "timeseries3yearex19802023.xlsx"
    ),
    raw_path="raw/2026-12-15/timeseries3yearex19802023.xlsx",
    sha256="caca321ece1b26e164d74cb502721a885514197cd7ec17ba1d1a72e5021102f2",
    release_date="2026-12-10",
)
SOURCE_VERSION = "ONS Period expectation of life (ex) by single year of age, 2023-2025 edition"
UNIT = "years (period life expectancy at exact age x)"
NOTION_URL = "https://app.notion.com/p/42a65471768581e09530d54b638dd4a5"

# Sheet name -> (geography code, label, sex). ONS GSS codes for the countries.
SHEETS: dict[str, tuple[str, str, str]] = {
    "UK Males ex": ("K02000001", "United Kingdom", "male"),
    "UK Females ex": ("K02000001", "United Kingdom", "female"),
    "Eng Males ex": ("E92000001", "England", "male"),
    "Eng Females ex": ("E92000001", "England", "female"),
    "Wal Males ex": ("W92000004", "Wales", "male"),
    "Wal Females ex": ("W92000004", "Wales", "female"),
    "Scot Males ex": ("S92000003", "Scotland", "male"),
    "Scot Females ex": ("S92000003", "Scotland", "female"),
    "NI Males ex": ("N92000002", "Northern Ireland", "male"),
    "NI Females ex": ("N92000002", "Northern Ireland", "female"),
}
PERIOD_RE = re.compile(r"^(\d{4})-(\d{4})$")
EXPECTED_PERIODS = 44  # 1980-1982 ... 2023-2025
EXPECTED_AGES = 101  # 0 ... 100
UK_CODE = "K02000001"
EXPECTED_UK_AGE_ZERO_ROWS = EXPECTED_PERIODS * 2  # 44 windows x 2 sexes = 88


def parse_life_tables(workbook: Path) -> list[Observation]:
    """Turn the ten age x period grids into long-format observations."""
    wb = load_workbook(workbook, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        missing_sheets = [name for name in SHEETS if name not in wb.sheetnames]
        if missing_sheets:
            raise ValueError(f"Sheets missing from workbook: {missing_sheets}")
        for sheet, (code, label, sex) in SHEETS.items():
            rows = list(wb[sheet].iter_rows(values_only=True))
            head = find_header_row(rows, "age")
            periods: dict[int, tuple[str, str, str]] = {}
            for col, text in enumerate(rows[head]):
                match = PERIOD_RE.match(str(text).strip()) if col else None
                if match:
                    periods[col] = (f"{match[1]}-01-01", f"{match[2]}-12-31", str(text).strip())
            if len(periods) != EXPECTED_PERIODS:
                raise ValueError(f"{sheet}: {len(periods)} periods, expected {EXPECTED_PERIODS}")
            ages = 0
            for row in rows[head + 1 :]:
                if not row or not isinstance(row[0], (int, float)):
                    continue
                ages += 1
                age = int(row[0])
                for col, (start, end, window) in periods.items():
                    value, flag = to_number(row[col] if col < len(row) else None)
                    if value is None:
                        raise ValueError(f"{sheet} age {age} {window}: no number ({flag!r})")
                    out.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=start,
                            period_end=end,
                            geography_code=code,
                            geography_label=label,
                            value=value,
                            unit=UNIT,
                            observation_status="final",
                            source_version=SOURCE_VERSION,
                            notes=notes_line(
                                sex=sex,
                                age=age,
                                series=f"national life tables {label}",
                                basis="period, three-year window, complete life table",
                                geo_level="country" if code != "K02000001" else "uk",
                            ),
                        )
                    )
            if ages != EXPECTED_AGES:
                raise ValueError(f"{sheet}: {ages} ages, expected {EXPECTED_AGES}")
    finally:
        wb.close()
    require(out, INDICATOR_ID)
    out.sort(key=lambda o: (o.geography_code, o.notes, o.period_start))
    return out


def is_uk_age_zero(observation: Observation) -> bool:
    """True for the UK (K02000001) age-0 rows: the Ready life-expectancy-at-birth slice."""
    # notes look like "sex=male; age=0; series=...", the same layout reconcile() reads.
    age_field = observation.notes.split("; ")[1]
    return observation.geography_code == UK_CODE and age_field == "age=0"


def exclude_uk_age_zero(observations: Sequence[Observation]) -> list[Observation]:
    """Drop the UK age-0 rows so this series does not duplicate life-expectancy-at-birth.

    Orchestrator decision 2026-12-02 (QA finding 04A-10): one source, one owner.
    England, Wales, Scotland and Northern Ireland age 0 stay; every other UK age stays.
    """
    kept = [o for o in observations if not is_uk_age_zero(o)]
    dropped = len(observations) - len(kept)
    if dropped != EXPECTED_UK_AGE_ZERO_ROWS:
        raise ValueError(
            f"Expected to drop {EXPECTED_UK_AGE_ZERO_ROWS} UK age-0 rows, dropped {dropped}"
        )
    return kept


class LifeExpectancyNationsAgesConnector(HealthPinConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Life expectancy by nation and single year of age",
            sector="people-society",
            publisher="Office for National Statistics (ONS)",
            source_url=SOURCE_LANDING,
            series_id="Period expectation of life (ex), by single year of age, UK and countries",
            geography=(
                "United Kingdom (K02000001), England (E92000001), Wales (W92000004), "
                "Scotland (S92000003), Northern Ireland (N92000002). Each is ONS's own table; "
                "nations are not summed. The 2023-2025 workbook also has Great Britain and "
                "England & Wales sheets; those are not stored here."
            ),
            frequency="annual",
            unit=UNIT,
            definition=(
                "Period life expectancy (ex): the average number of years a person at exact "
                "age x would live if the mortality rates of the three-year window (for "
                "example 2023-2025) applied for the rest of their life. Single year of age "
                "0 to 100, males and females, three-year windows 1980-1982 to 2023-2025."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.life_expectancy_nations_ages",
            curated_path="curated/observations.csv",
            update_cadence="annual (National life tables, December)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Ten sheets stored (UK, England, Wales, Scotland, Northern Ireland x males, "
                "females). Each age x period cell -> one observation: notes carry sex=, "
                "age= (single year 0-100), series=, basis=. period_start / period_end = "
                "first day of the first year / last day of the last year of the window. "
                "No derivation, rounding, summing or interpolation. 10 x 101 x 44 = 44,440 "
                "cells in the stored sheets; the 88 UK (K02000001) age-0 cells (44 windows x 2 "
                "sexes) are not stored here (see caveats), so 44,352 observations are "
                "written."
            ),
            caveats=(
                "Re-pinned 2026-12-15 to the 10 Dec 2026 (2023-2025) edition. Accredited "
                "official statistics (OSR register row 743, accredited 20 Apr 2011; still "
                "on the accredited list as of Dec 2026, not on the cancelled/suspended "
                "list). PERIOD not cohort life expectancy: do not join with the cohort "
                "tables. COMPLETE life tables (single year of age): the subnational Life "
                "expectancy for local areas release uses an abridged method and differs by "
                "about 0.1 year, so never splice them. Three-year windows overlap: no change "
                "or significance claims between overlapping windows. ONS publishes no "
                "confidence intervals for these tables and none are stored or invented. "
                "Deaths are by date of REGISTRATION in all four countries. England includes "
                "deaths of non-residents that occurred in England and Wales; Wales excludes "
                "them; Scotland and Northern Ireland include non-residents who died there. "
                "Nations are separate series and are never summed into a UK figure here. "
                "UK AGE-0 ROWS ARE NOT STORED HERE: UK (K02000001) life expectancy at birth "
                "(age 0, both sexes, 44 windows = 88 rows) is held in life-expectancy-at-birth. "
                "England, Wales, Scotland and Northern Ireland age 0 are stored here, and UK "
                "ages 1 to 100 are stored here."
            ),
            revision_notes=(
                "Re-pinned 15 December 2026 to the 10 December 2026 edition (2023-2025). "
                "Previous pin was 10 December 2025 (2022-2024). UK age-0 exclusion rule "
                "unchanged (88 rows dropped; 44,440 -> 44,352 curated)."
            ),
            related_indicator_ids=[
                "life-expectancy-at-birth",
                "healthy-life-expectancy-uk",
                "hle-by-deprivation-ew",
            ],
            # Resolved 2026-12-02: UK age 0 is owned by life-expectancy-at-birth
            # (see caveats and revision_notes), so nothing is left open.
            open_questions=[],
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return exclude_uk_age_zero(parse_life_tables(self.data_root / PIN.raw_path))


# Published values used by the reconciliation in main(). Source of each line:
# BULLETIN = ONS "National life tables - life expectancy in the UK: 2023 to 2025"
# (10 Dec 2026), rounded to one decimal place. WORKBOOK = two-decimal ex from the
# same release (used where the Ready at-birth series must match exactly).
# (geography code, sex, age, window start year, expected value, decimals, source)
CHECKS: tuple[tuple[str, str, int, int, float, int, str], ...] = (
    ("K02000001", "female", 0, 2023, 83.3, 1, "BULLETIN"),
    ("K02000001", "male", 0, 2023, 79.4, 1, "BULLETIN"),
    ("K02000001", "female", 65, 2023, 21.3, 1, "BULLETIN"),
    ("K02000001", "male", 65, 2023, 18.9, 1, "BULLETIN"),
    ("K02000001", "female", 0, 2017, 83.0, 1, "BULLETIN"),  # pre-pandemic comparator in bulletin
    ("K02000001", "male", 0, 2017, 79.3, 1, "BULLETIN"),
    ("E92000001", "female", 0, 2023, 83.5, 1, "BULLETIN"),
    ("E92000001", "male", 0, 2023, 79.6, 1, "BULLETIN"),
    ("N92000002", "female", 0, 2023, 82.7, 1, "BULLETIN"),
    ("N92000002", "male", 0, 2023, 78.8, 1, "BULLETIN"),
    ("W92000004", "female", 0, 2023, 82.3, 1, "BULLETIN"),
    ("W92000004", "male", 0, 2023, 78.3, 1, "BULLETIN"),
    ("S92000003", "female", 0, 2023, 81.4, 1, "BULLETIN"),
    ("S92000003", "male", 0, 2023, 77.3, 1, "BULLETIN"),
    ("K02000001", "male", 0, 1980, 70.81, 2, "WORKBOOK"),
    ("K02000001", "female", 0, 1980, 76.81, 2, "WORKBOOK"),
    ("K02000001", "male", 0, 2023, 79.35, 2, "WORKBOOK"),
    ("K02000001", "female", 0, 2023, 83.25, 2, "WORKBOOK"),
)


def reconcile(observations: Sequence[Observation]) -> list[str]:
    """Return a list of failure messages (empty when every check passes)."""
    index = {
        (o.geography_code, o.notes.split("; ")[0], o.notes.split("; ")[1], o.period_start[:4]): o.value
        for o in observations
    }
    failures: list[str] = []
    for code, sex, age, year, expected, decimals, source in CHECKS:
        got = index.get((code, f"sex={sex}", f"age={age}", str(year)))
        # The bulletin rounds *unrounded* ONS figures to 1 dp, while the workbook
        # shows 2 dp (78.25 can round to 78.3). So accept a value within half a
        # unit of the published precision rather than comparing rounded floats.
        half_unit = 0.5 * 10 ** (-decimals) + 1e-9
        if got is None or abs(got - expected) > half_unit:
            failures.append(f"{source} {code} {sex} age {age} {year}: got {got}, expected {expected}")
    return failures


def main() -> None:
    connector = LifeExpectancyNationsAgesConnector()
    evidence = connector.ensure_pins()
    # Reconcile on the FULL parse so the UK age-0 values are still checked against
    # the bulletin and the Ready series, then drop those rows before writing.
    parsed = parse_life_tables(connector.data_root / PIN.raw_path)
    failures = reconcile(parsed)
    if failures:
        raise SystemExit("Reconciliation failed:\n" + "\n".join(failures))
    observations = exclude_uk_age_zero(parsed)
    connector.write_hand_off(evidence, observations)
    print(f"parsed from source: {len(parsed)}")
    print(f"UK age-0 rows excluded (held in life-expectancy-at-birth): {len(parsed) - len(observations)}")
    print(f"observations: {len(observations)}")
    print(f"reconciliation checks passed: {len(CHECKS)}")


if __name__ == "__main__":
    main()
