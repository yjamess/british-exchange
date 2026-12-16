"""ONS Marriages in England and Wales — 2023 data tables (final, 18 Nov 2025).

Approach (plain language):
1. Pin ``marriagesworkbook2023.xlsx``. This is the latest *published* marriage
   release; 2024 and 2025 marriages are not out yet (ONS: "next release to be
   announced"). So marriages are Ready only to 2023 — not "blocked".
2. Table 1a: marriages per year since 1837 (all / opposite-sex / same-sex);
   Table 1c: same-sex marriages by sex of the couple.
3. Tables 10a and 10b: marriage rates per 1,000 (population; unmarried men and
   women; first marriages; remarriages), 1862 onwards (same-sex 2014 onwards).
4. Tables 6a and 6b: median age at marriage by sex and previous legal status.

Counts are *registered events in England and Wales*, including non-residents who
married here. Civil-partnership formations are a separate ONS dataset and are
not in this indicator (the bulletin's "231,949" adds 7,547 civil partnerships to
224,402 marriages). A count of marriages is not a count of couples living
together, and the rate denominators differ by column — read each label.

Years 1837–1841 are not calendar years in the source (1837: 1 Jul–31 Dec; 1838–
1841: years ending 30 June); they are stored with their real period dates.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._pinned import (
    NOT_PUBLISHED_FLAGS,
    Pin,
    PinnedConnector,
    clean_label,
    notes_line,
    ons_file_url,
    require,
    to_number,
)

INDICATOR_ID = "marriages-england-wales"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "marriagecohabitationandcivilpartnerships/datasets/marriagesinenglandandwales2013"
)
PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/birthsdeathsandmarriages/"
        "marriagecohabitationandcivilpartnerships/datasets/marriagesinenglandandwales2013/"
        "2023/marriagesworkbook2023.xlsx"
    ),
    raw_path="raw/2026-12-02/marriagesworkbook2023.xlsx",
    sha256="47eebc1473327a0880684cf296d896efccfdc6f861b1a4f8a8655b1bc7fa55eb",
    release_date="2025-11-18",
)
SOURCE_VERSION = "Marriages in England and Wales: 2023 data tables"
EW_CODE = "K04000001"
EW_LABEL = "England and Wales"
NOTION_URL = "https://app.notion.com/p/42a6547176858176bcd4d88ee8178327"

_YEAR_RE = re.compile(r"^(\d{4})")

# Table 1a / 1c: (sheet, column, couple_type)
COUNT_COLS = (
    ("1a", 1, "all"),
    ("1a", 2, "opposite_sex"),
    ("1a", 3, "same_sex"),
    ("1c", 2, "same_sex_male"),
    ("1c", 3, "same_sex_female"),
)
# Tables 10a / 10b: column → (measure, sex, marriage_order)
RATE_COLS = {
    1: ("persons_per_1000_population", "all", "all"),
    2: ("per_1000_unmarried", "male", "all"),
    3: ("per_1000_unmarried", "female", "all"),
    4: ("per_1000_never_married", "male", "first"),
    5: ("per_1000_never_married", "female", "first"),
    6: ("per_1000_widowed_or_divorced", "male", "remarriage"),
    7: ("per_1000_widowed_or_divorced", "female", "remarriage"),
}
# Tables 6a / 6b: column → (sex, previous legal status)
AGE_COLS = {
    1: ("male", "all"),
    2: ("male", "never_married"),
    3: ("male", "widowed"),
    4: ("male", "divorced"),
    5: ("female", "all"),
    6: ("female", "never_married"),
    7: ("female", "widowed"),
    8: ("female", "divorced"),
}


def period_for(label: object) -> tuple[str, str] | None:
    """Real period dates for a year cell (int, '2023' or '1838 - Year ending 30 June')."""
    match = _YEAR_RE.match(str(label).strip())
    if not match:
        return None
    year = int(match.group(1))
    text = str(label)
    if "Year ending 30 June" in text:
        return f"{year - 1}-07-01", f"{year}-06-30"
    if "1 July" in text:
        return f"{year}-07-01", f"{year}-12-31"
    return f"{year}-01-01", f"{year}-12-31"


def _rows(wb, sheet: str) -> list[tuple]:
    rows = list(wb[sheet].iter_rows(values_only=True))
    idx = next(i for i, r in enumerate(rows) if r and r[0] == "Year")
    return [r for r in rows[idx + 1 :] if r and r[0] is not None and period_for(r[0])]


def _obs(row: tuple, col: int, *, unit: str, table: str, **dims: str) -> Observation | None:
    value, flag = to_number(row[col] if col < len(row) else None)
    if flag in NOT_PUBLISHED_FLAGS:
        return None
    start, end = period_for(row[0])  # type: ignore[misc]
    missing = value is None
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=start,
        period_end=end,
        geography_code=EW_CODE,
        geography_label=EW_LABEL,
        value=None if missing else value,
        unit=unit,
        observation_status="missing" if missing else "final",
        source_version=SOURCE_VERSION,
        notes=notes_line(
            series=f"MAR-T{table}",
            **dims,
            gap=flag,
            geo_level="country",
            measure_type="administrative",
            source="civil_registration",
        ),
    )


def parse_marriages(path: Path) -> list[Observation]:
    wb = load_workbook(path, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        for sheet, col, couple in COUNT_COLS:
            for row in _rows(wb, sheet):
                o = _obs(row, col, unit="marriages", table=sheet, kind="marriages", couple_type=couple)
                if o:
                    out.append(o)
        for sheet, partnership in (("10a", "opposite_sex"), ("10b", "same_sex")):
            for row in _rows(wb, sheet):
                for col, (measure, sex, order) in RATE_COLS.items():
                    o = _obs(
                        row, col, unit="per 1,000", table=sheet, kind="marriage_rate",
                        partnership=partnership, measure=measure, sex=sex, marriage_order=order,
                    )
                    if o:
                        out.append(o)
        for sheet, partnership in (("6a", "opposite_sex"), ("6b", "same_sex")):
            for row in _rows(wb, sheet):
                for col, (sex, status) in AGE_COLS.items():
                    o = _obs(
                        row, col, unit="years", table=sheet, kind="median_age_at_marriage",
                        partnership=partnership, sex=sex, previous_status=status,
                    )
                    if o:
                        out.append(o)
    finally:
        wb.close()
    require(out, INDICATOR_ID)
    out.sort(key=lambda o: (o.notes, o.period_end))
    return out


class MarriagesEnglandWalesConnector(PinnedConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Marriages (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="Marriages in England and Wales: 2023",
            geography="England and Wales",
            frequency="annual",
            unit="marriages / per 1,000 / years",
            definition=(
                "Marriages registered in England and Wales each year since 1837 (all, "
                "opposite-sex, same-sex), marriage rates per 1,000 (1862 onwards), and "
                "median age at marriage by sex and previous legal status (1846 onwards "
                "opposite-sex; 2014 onwards same-sex)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.marriages_england_wales",
            curated_path="curated/observations.csv",
            update_cadence="annual; 2024 and 2025 not yet published (release date TBA)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse Tables 1a, 1c, 10a, 10b, 6a, 6b. kind=marriages|marriage_rate|"
                "median_age_at_marriage. 1837–1841 stored with real (part-)year dates. "
                "[x]/[z] skipped."
            ),
            caveats=(
                "Data end at 2023 — marriages 2024–2025 are not published. Counts are "
                "registrations in E&W (include non-residents). Excludes civil "
                "partnership formations (separate dataset) and conversions. Rates "
                "(Table 10a, opposite-sex): all-marriage rates (3 series) exist for "
                "every year 1862–2023; first-marriage and remarriage rates (men and "
                "women) are published only from 1991 ([x] for 1862–1990, skipped, not "
                "zero). Table 10b (same-sex) has every rate for 2014–2023. Counts: "
                "ONS note 1 says only selected years are available before 1962, so "
                "41 of the 47 years 1915–1961 are [x] in Table 1a (skipped; only "
                "1919, 1924, 1929, 1934, 1952 and 1957 have counts) — show gaps, never "
                "zero-fill or join the line. Overlapping early periods: 1837 (1 Jul–31 "
                "Dec), the years ending 30 June 1838–1841, and calendar 1841 overlap "
                "in the source, so 1841 appears twice (calendar year and year ending "
                "30 June 1841): never key by calendar year alone and never sum those "
                "six rows. Minimum marriage age rose to 18 "
                "(Feb 2023). Tables 1b, 2–5, 7–9, 11–15 (ceremony, previous status, age "
                "groups, area, cohabitation before marriage, cohort measures) not ingested."
            ),
            revision_notes="Pinned 18 Nov 2025 release (corrected figure labels); 2021–22 had a correction in 2025.",
            related_indicator_ids=[
                "divorces-and-dissolutions",
                "marital-status-living-arrangements",
            ],
            status_note=(
                "Ready. Loaded to Postgres as release 381 after Validation (2026-12-02). "
                "Civil partnership formations are a separate ONS dataset, indicator "
                "civil-partnership-formations (release 383)."
            ),
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_marriages(self.data_root / PIN.raw_path)


def main() -> None:
    connector = MarriagesEnglandWalesConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    def pick(needle: str, year: int) -> float | None:
        return next(
            (o.value for o in observations if needle in o.notes and o.period_end == f"{year}-12-31"),
            None,
        )

    checks = (
        ("kind=marriages; couple_type=all;", 2023, 224_402.0),
        ("kind=marriages; couple_type=opposite_sex;", 2023, 216_901.0),
        ("kind=marriages; couple_type=same_sex;", 2023, 7_501.0),
        ("kind=median_age_at_marriage; partnership=opposite_sex; sex=male; previous_status=all;", 2023, 34.8),
        ("kind=median_age_at_marriage; partnership=opposite_sex; sex=female; previous_status=all;", 2023, 33.0),
    )
    for needle, year, expected in checks:
        got = pick(needle, year)
        if got != expected:
            raise SystemExit(f"QA fail {needle} {year}: {got} != {expected}")
    print(f"observations: {len(observations)}")
    men = pick("kind=marriage_rate; partnership=opposite_sex; measure=per_1000_unmarried; sex=male;", 2023)
    print(f"opposite-sex marriage rate per 1,000 unmarried men 2023: {men}")


if __name__ == "__main__":
    main()
