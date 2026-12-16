"""ONS Civil partnership formations, England and Wales — 2023 data tables.

Approach (plain language):
1. Pin ``cpformationsworkbook2023.xlsx`` (ONS release of 18 November 2025). The
   raw copy was downloaded once and its SHA-256 checksum is recorded below.
2. Read the annual "Total" rows from these tables (the monthly rows are not
   ingested):
   - Table 1  — all civil partnerships, England and Wales (the combined total).
   - Table 2a — same-sex partnerships: total / male couples / female couples,
                for England and Wales, England and Wales separately.
   - Table 2b — opposite-sex partnerships for the same three places.
   - Table 8a — same-sex partnerships by English region and sex (2008–2023).
   - Table 8b — opposite-sex partnerships by English region (2019–2023).
3. Every number is a count of *partnerships formed* (one count per couple,
   not per person) in a calendar year, from civil registration records.

Why only "Total" rows: the brief asks for formations by year. Monthly,
age and previous-status tables (3–7) and the district rows of Table 8 are
left for a later task so this connector stays small and easy to check.

The notes column holds ``key=value`` pairs. Note that ``sex=male`` and
``sex=female`` mean *male couples* and *female couples* (both partners male,
or both female; same-sex partnerships only), not men and women as people.
``sex=all`` is the total of all couples. The stored values are kept as they
are so the data stays unchanged; labels shown to readers must say "male
couples" / "female couples".

Two part-years are flagged in the notes column (``part_year=``):
same-sex partnerships began on 21 Dec 2005 and opposite-sex partnerships on
31 Dec 2019, so 2005 and 2019 are not comparable with full years.
"""

from __future__ import annotations

import csv
import re
from collections.abc import Iterator
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._pinned import (
    NOT_PUBLISHED_FLAGS,
    Pin,
    PinnedConnector,
    clean_label,
    note_get,
    notes_line,
    ons_file_url,
    require,
    to_number,
)

INDICATOR_ID = "civil-partnership-formations"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "marriagecohabitationandcivilpartnerships/datasets/"
    "civilpartnershipstatisticsunitedkingdomcivilpartnershipformations"
)
PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/birthsdeathsandmarriages/"
        "marriagecohabitationandcivilpartnerships/datasets/"
        "civilpartnershipstatisticsunitedkingdomcivilpartnershipformations/"
        "current/cpformationsworkbook2023.xlsx"
    ),
    raw_path="raw/2026-12-02/cpformationsworkbook2023.xlsx",
    sha256="782d9455735697d485c3cf51388ef9796fd41d22da70e1925a7b825b3ae8b615",
    release_date="2025-11-18",
)
SOURCE_VERSION = "Civil partnership formations in England and Wales: 2023 data tables"
NOTION_URL = "https://app.notion.com/p/42a6547176858153894ee71816a1c4e9"
UNIT = "civil partnerships formed"

EW_CODE = "K04000001"
# ONS spells the geography in the column heading; map it to a code + label.
COUNTRIES = {
    "england and wales": (EW_CODE, "England and Wales"),
    "england": ("E92000001", "England"),
    "wales": ("W92000004", "Wales"),
}
# "male" / "female" mean male couples / female couples (not men / women).
SEX = {"total": "all", "male": "male", "female": "female"}
# Years in which a partnership type existed for only a few days.
PART_YEAR = {"same_sex": 2005, "opposite_sex": 2019}

_YEAR_SEX_RE = re.compile(r"^(\d{4})\s+(Total|Male|Female)$", re.IGNORECASE)


def _year(raw: object) -> int | None:
    """Table 1 stores 2019 as the text '2019'; turn any year cell into an int."""
    try:
        return int(str(raw).strip())
    except ValueError:
        return None


def _part_year(partnership: str, year: int) -> str:
    """Flag years that are not full calendar years (see module docstring)."""
    if partnership == "all":
        # All types together: 2005 is same-sex only; 2019 has one day of opposite-sex.
        if year == PART_YEAR["same_sex"]:
            return "yes"
        if year == PART_YEAR["opposite_sex"]:
            return "opposite_sex"
        return ""
    return "yes" if year == PART_YEAR[partnership] else ""


def _obs(
    *,
    year: int,
    value: float | None,
    flag: str,
    code: str,
    label: str,
    geo_level: str,
    table: str,
    cell: str,
    partnership: str,
    sex: str,
) -> Observation | None:
    if flag in NOT_PUBLISHED_FLAGS:
        return None  # [z] not applicable (e.g. opposite-sex before 2019) or blank
    missing = value is None
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=f"{year}-01-01",
        period_end=f"{year}-12-31",
        geography_code=code,
        geography_label=label,
        value=None if missing else value,
        unit=UNIT,
        observation_status="missing" if missing else "final",
        source_version=SOURCE_VERSION,
        notes=notes_line(
            series=f"CPF-T{table.upper()}",
            kind="formations",
            partnership=partnership,
            sex=sex,
            part_year=_part_year(partnership, year),
            gap=flag,
            geo_level=geo_level,
            measure_type="administrative",
            source="civil_registration",
            cell=f"{table}!{cell}",
        ),
    )


def _header_index(rows: list[tuple], first_header: str) -> int:
    """Row number (0-based) of the table header, found by its first cell."""
    return next(
        i
        for i, r in enumerate(rows)
        if r and isinstance(r[0], str) and r[0].strip().lower() == first_header
    )


def _total_rows(rows: list[tuple]) -> Iterator[tuple[int, int, tuple]]:
    """Yield ``(excel_row_number, year, row)`` for each annual 'Total' row."""
    start = _header_index(rows, "year")
    for i, row in enumerate(rows[start + 1 :], start=start + 2):
        year = _year(row[0])
        if year is not None and str(row[1]).strip() == "Total":
            yield i, year, row


def _cell(excel_row: int, col: int) -> str:
    return f"{get_column_letter(col + 1)}{excel_row}"


def parse_table_1(rows: list[tuple]) -> list[Observation]:
    """Table 1: all civil partnerships, England and Wales (column C only)."""
    out: list[Observation] = []
    for excel_row, year, row in _total_rows(rows):
        value, flag = to_number(row[2])
        o = _obs(
            year=year, value=value, flag=flag, code=EW_CODE, label="England and Wales",
            geo_level="country", table="1", cell=_cell(excel_row, 2),
            partnership="all", sex="all",
        )
        if o:
            out.append(o)
    return out


def parse_country_table(rows: list[tuple], table: str, partnership: str) -> list[Observation]:
    """Tables 2a / 2b: headings look like ``'Male\\nEngland and Wales'``."""
    header = rows[_header_index(rows, "year")]
    columns: list[tuple[int, str, str]] = []  # (column index, geography key, sex)
    for idx, cell in enumerate(header):
        if idx < 2 or not cell:
            continue
        sex_word, _, geo = str(cell).partition("\n")
        geo_key = clean_label(geo).lower()
        sex = SEX.get(clean_label(sex_word).lower())
        if geo_key in COUNTRIES and sex:
            columns.append((idx, geo_key, sex))
    out: list[Observation] = []
    for excel_row, year, row in _total_rows(rows):
        for idx, geo_key, sex in columns:
            value, flag = to_number(row[idx])
            code, label = COUNTRIES[geo_key]
            o = _obs(
                year=year, value=value, flag=flag, code=code, label=label,
                geo_level="country", table=table, cell=_cell(excel_row, idx),
                partnership=partnership, sex=sex,
            )
            if o:
                out.append(o)
    return out


def parse_region_table(rows: list[tuple], table: str, partnership: str) -> list[Observation]:
    """Tables 8a / 8b: keep only the nine English 'Region' rows."""
    start = _header_index(rows, "area code")
    header = rows[start]
    columns: list[tuple[int, int, str]] = []  # (column index, year, sex)
    for idx, cell in enumerate(header):
        match = _YEAR_SEX_RE.match(clean_label(cell)) if cell else None
        if match:
            columns.append((idx, int(match.group(1)), SEX[match.group(2).lower()]))
    out: list[Observation] = []
    for excel_row, row in enumerate(rows[start + 1 :], start=start + 2):
        if row[2] != "Region":
            continue
        code, label = str(row[0]).strip(), clean_label(row[1]).title().replace(" And ", " and ")
        for idx, year, sex in columns:
            value, flag = to_number(row[idx])
            o = _obs(
                year=year, value=value, flag=flag, code=code, label=label,
                geo_level="region", table=table, cell=_cell(excel_row, idx),
                partnership=partnership, sex=sex,
            )
            if o:
                out.append(o)
    return out


def parse_formations(path: Path) -> list[Observation]:
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        sheets = {name: list(wb[name].iter_rows(values_only=True)) for name in
                  ("1", "2a", "2b", "8a", "8b")}
    finally:
        wb.close()
    out = (
        parse_table_1(sheets["1"])
        + parse_country_table(sheets["2a"], "2a", "same_sex")
        + parse_country_table(sheets["2b"], "2b", "opposite_sex")
        + parse_region_table(sheets["8a"], "8a", "same_sex")
        + parse_region_table(sheets["8b"], "8b", "opposite_sex")
    )
    require(out, INDICATOR_ID)
    out.sort(
        key=lambda o: (
            o.geography_code != EW_CODE, o.geography_code, o.notes.split("; ")[2:4], o.period_end
        )
    )
    return out


class CivilPartnershipFormationsConnector(PinnedConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Civil partnership formations (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="Civil partnership formations in England and Wales: 2023 data tables",
            geography="England and Wales (also England, Wales and the nine English regions)",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Number of civil partnerships formed (registered) in England and Wales "
                "in each calendar year, from civil registration records: all "
                "partnership types, same-sex (total, male couples, female couples) and "
                "opposite-sex, for England and Wales, England, Wales and the nine "
                "English regions. Years covered: all types and same-sex for the three "
                "countries 2005–2023; opposite-sex for the three countries 2019–2023; "
                "the nine English regions 2008–2023 for same-sex (Table 8a) and "
                "2019–2023 for opposite-sex (Table 8b). In the stored data sex=male "
                "and sex=female mean male couples and female couples (both partners "
                "male, or both female), not men and women. One count is one "
                "partnership (couple), not one person."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.civil_partnership_formations",
            curated_path="curated/observations.csv",
            update_cadence="annual (next release to be announced by ONS)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Annual 'Total' rows only. Table 1 (all types, England and Wales); "
                "Tables 2a/2b (same-sex total/male/female and opposite-sex, for England "
                "and Wales, England, Wales); Tables 8a/8b (nine English regions; "
                "district rows not ingested). partnership=all|same_sex|opposite_sex; "
                "sex=male|female means male or female couples (same-sex only). [z] "
                "skipped, not turned into zero. Each row's notes carry cell=<table>!<cell> "
                "pointing at the raw workbook cell."
            ),
            caveats=(
                "Counts of civil partnerships formed (one per couple), from civil "
                "registration; not the number of people currently in a civil "
                "partnership (that stock is a survey/population estimate, see "
                "marital-status-living-arrangements). Same-sex civil partnerships "
                "have been possible since 21 December 2005; opposite-sex civil "
                "partnerships only from 31 December 2019 (ONS Notes, notes 1 and 2). "
                "Opposite-sex partnerships are therefore 'from 31 December 2019': "
                "2019 holds a single day (171 formations in England and Wales) and "
                "is not a full year; earlier years are [z] not applicable and are "
                "not published as zero. 2005 is likewise a part-year for same-sex "
                "partnerships (21–31 December). The Cover Sheet says 18 civil partnerships "
                "were formed under special arrangements before the routine start dates "
                "(\"18 civil partnerships were formed under special arrangements before "
                "these dates, all were in England and Wales\"); the workbook does not say "
                "whether the 18 are included in the 2005 total. Rows carry part_year=yes (or "
                "part_year=opposite_sex on the 2019 'all types' total, which mixes a full year "
                "of same-sex with one day of opposite-sex). The year totals are "
                "stored as calendar years. Counts for 2020 and 2021 may be affected by "
                "pandemic restrictions on ceremonies and registration services "
                "(ONS Cover Sheet). Same-sex marriage has been possible since 29 March "
                "2014 and conversion of a civil partnership to marriage since 10 "
                "December 2014 (ONS Cover Sheet, Legislations section); the series is not adjusted for this. "
                "Minimum age rose to 18 on 27 February 2023 (ONS Notes, note 20). "
                "Note 20 says the 2023 data include 16–17 year olds who formed before "
                "then, but the workbook attaches it only to the age tables (4a, 4b, 5a, "
                "5b, 6a, 6b), which are not ingested; it is not tagged on Tables 1, 2a, "
                "2b, 8a or 8b and was not used here. Geography follows the place of formation, "
                "England and Wales only; civil partnerships formed abroad by "
                "residents are not included, formations in England and Wales to "
                "non-residents are. Regions are on boundaries as at April 2023 "
                "(ONS Notes, note 16). Only the 'Region' rows of Table 8 are stored; "
                "small region counts are published as exact numbers, including real zeros; "
                "no [x], [u] or blank cells appear in the cells used. The only symbol is "
                "[z] (not applicable): opposite-sex before 2019 in Table 1, which is "
                "skipped, never turned into zero. Nothing is suppressed."
            ),
            revision_notes=(
                "Pinned the 18 Nov 2025 edition (2023 data tables), the latest on the "
                "ONS dataset page when retrieved on 2 Dec 2026. Earlier editions "
                "are not mixed in; ONS may revise back years in later releases."
            ),
            related_indicator_ids=[
                "divorces-and-dissolutions",
                "marriages-england-wales",
                "marital-status-living-arrangements",
            ],
            status_note=(
                "Latest data year is 2023 (released 18 November 2025). Monthly, age "
                "and previous-status tables and district rows are not ingested."
            ),
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_formations(self.data_root / PIN.raw_path)

    def write_source_register(self, evidence: Sequence[RawEvidence]) -> Path:
        """One row per raw file: where it came from, when, and its checksum."""
        path = self.data_root / "source_register.csv"
        fields = (
            "source_id", "publisher", "title", "landing_url", "file_url",
            "official_release_date", "retrieved_at", "raw_path", "sha256", "licence",
        )
        with path.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=fields)
            writer.writeheader()
            for ev in evidence:
                writer.writerow(
                    {
                        "source_id": "ons-cpformations-2023",
                        "publisher": "Office for National Statistics",
                        "title": SOURCE_VERSION,
                        "landing_url": SOURCE_LANDING,
                        "file_url": ev.source_url,
                        "official_release_date": ev.official_release_date,
                        "retrieved_at": ev.retrieved_at,
                        "raw_path": ev.path,
                        "sha256": ev.checksum_sha256,
                        "licence": "Open Government Licence v3.0",
                    }
                )
        return path


def note_value(obs: Observation, key: str) -> str:
    """Read ``key=value`` out of an observation's notes (small local helper)."""
    return note_get(obs.notes, key)


def main() -> None:
    connector = CivilPartnershipFormationsConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_source_register(evidence)

    # --- duplicate-key check: one row per (period, place, partnership, sex) ---
    keys = [
        (o.period_start, o.geography_code, note_value(o, "partnership"), note_value(o, "sex"))
        for o in observations
    ]
    if len(keys) != len(set(keys)):
        raise SystemExit("QA fail: duplicate observation keys")

    def pick(code: str, partnership: str, sex: str, year: int) -> float | None:
        return next(
            (
                o.value
                for o in observations
                if o.geography_code == code
                and note_value(o, "partnership") == partnership
                and note_value(o, "sex") == sex
                and o.period_end == f"{year}-12-31"
            ),
            None,
        )

    # --- spot checks against the raw cells read from the workbook ---
    checks = (
        (EW_CODE, "all", "all", 2023, 7_547.0),  # Table 1
        (EW_CODE, "all", "all", 2006, 14_943.0),  # Table 1: the 2006 launch-year peak
        (EW_CODE, "same_sex", "male", 2023, 810.0),  # Table 2a
        (EW_CODE, "same_sex", "female", 2005, 629.0),  # Table 2a, part-year
        (EW_CODE, "opposite_sex", "all", 2019, 171.0),  # Table 2b, one day
        ("W92000004", "opposite_sex", "all", 2020, 358.0),  # Table 2b
        ("E12000001", "same_sex", "all", 2023, 37.0),  # Table 8a, North East
        ("E12000007", "opposite_sex", "all", 2023, 1_436.0),  # Table 8b, London
    )
    for code, partnership, sex, year, expected in checks:
        got = pick(code, partnership, sex, year)
        if got != expected:
            raise SystemExit(f"QA fail {code} {partnership} {sex} {year}: {got} != {expected}")

    # --- cross-table checks: the same fact published in two tables must agree ---
    for year in range(2005, 2024):
        same = pick(EW_CODE, "same_sex", "all", year)
        opposite = pick(EW_CODE, "opposite_sex", "all", year)
        total = pick(EW_CODE, "all", "all", year)
        if total != (same or 0.0) + (opposite or 0.0):
            raise SystemExit(f"QA fail {year}: all {total} != same {same} + opposite {opposite}")
    print(f"observations: {len(observations)}")
    print(f"checks passed: {len(checks)} spot checks + 19 year sums (Table 1 = 2a + 2b)")


if __name__ == "__main__":
    main()
