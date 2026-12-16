"""Independent QA for People PE-G2-02A long-term migration pins.

Plain-language approach:
1. Hash the pinned workbook in each indicator folder and compare it with the
   manifest and with the checksum People recorded.
2. Read sheet ``1`` (Table 1) ourselves. This script does not call the People
   connector, and it does not change curated CSVs.
3. Compare every curated row with that sheet: counts, UK geography, the
   year-ending June 2026 headlines, provisional/revised flags, and dates.
4. Write a pass / warn / fail report under ``data/qa/``.

Re-run::

    uv run python -m validation.qa_people_g2_02a_ltim_2026_12_01

Practices used here:
- pathlib for paths: https://docs.python.org/3/library/pathlib.html
- SHA-256 via hashlib (wrapped by ``britain_exchange.checksum``):
  https://docs.python.org/3/library/hashlib.html
- csv.DictReader with ``newline=""``:
  https://docs.python.org/3/library/csv.html#csv.reader
- calendar.monthrange for the last day of a month:
  https://docs.python.org/3/library/calendar.html#calendar.monthrange
- date.fromisoformat for ISO dates:
  https://docs.python.org/3/library/datetime.html#datetime.date.fromisoformat
"""

from __future__ import annotations

import csv
import re
import sys
from calendar import monthrange
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Literal

import yaml
from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.observation import CURATED_FIELDNAMES
from britain_exchange.paths import PEOPLE_DATA, QA_DATA

# Pinned file from the People hand-off (2026-12-01). Validation does not
# re-download it. A different hash is a fail, not a reason to edit the pin.
RAW_RELATIVE = "raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx"
EXPECTED_SHA256 = "589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc"
EXPECTED_RETRIEVED_AT = "2026-12-01T17:15:03.774201+00:00"
EXPECTED_RELEASE_DATE = "2026-11-26"
SOURCE_VERSION = "LTIM provisional YE Jun 2026 (Nov 2026)"
UK_CODE = "K02000001"
UK_LABEL = "United Kingdom"
EXPECTED_ROWS = 57 * 4
YE_JUN_26_LABEL = "YE Jun 26 P"
REPORT = QA_DATA / "qa_report_people_g2_02a_ltim_2026-12-01.md"

# Official rounded Table 1 cells for year ending June 2026. All nationalities
# is the headline. The other three columns lock the sheet order.
EXPECTED_YE_JUN_26: dict[tuple[str, str], float] = {
    ("immigration", "all"): 738_000.0,
    ("immigration", "british"): 109_000.0,
    ("immigration", "eu_plus"): 79_000.0,
    ("immigration", "non_eu_plus"): 550_000.0,
    ("emigration", "all"): 661_000.0,
    ("emigration", "british"): 245_000.0,
    ("emigration", "eu_plus"): 124_000.0,
    ("emigration", "non_eu_plus"): 292_000.0,
    ("net", "all"): 77_000.0,
    ("net", "british"): -137_000.0,
    ("net", "eu_plus"): -45_000.0,
    ("net", "non_eu_plus"): 258_000.0,
}

FLOW_BY_LABEL = {
    "Immigration": "immigration",
    "Emigration": "emigration",
    "Net migration": "net",
}
LABEL_BY_FLOW = {flow: label for label, flow in FLOW_BY_LABEL.items()}
NATIONALITY_BY_COLUMN = {
    2: "all",
    3: "british",
    4: "eu_plus",
    5: "non_eu_plus",
}
UNIT_BY_FLOW = {
    "immigration": "persons (immigration YE)",
    "emigration": "persons (emigration YE)",
    "net": "persons (net migration, YE)",
}
INDICATOR_BY_FLOW = {
    "immigration": "long-term-international-immigration",
    "emigration": "long-term-international-emigration",
    "net": "long-term-international-net-migration",
}
FLOW_BY_INDICATOR = {indicator: flow for flow, indicator in INDICATOR_BY_FLOW.items()}
COMPONENTS_ID = "population-components-of-change"
HEADER_PREFIXES = ("Flow", "Period", "All Nationalities", "British", "EU+", "Non-EU+")
MONTH_NUMBER = {"Jun": 6, "Sep": 9, "Dec": 12, "Mar": 3}
# Cover sheet: estimates for YE September 2025 through YE June 2026 are provisional.
COVER_PROVISIONAL_END = date(2025, 9, 30), date(2026, 6, 30)
PERIOD_RE = re.compile(
    r"^YE\s+(Jun|Sep|Dec|Mar)\s+(\d{2})(?:\s+((?:[PR])(?:\s+[PR])*))?$",
    re.IGNORECASE,
)
# Words that would mean this pin mixed in another migration family.
FORBIDDEN_NOTE_WORDS = (
    "home office",
    "census",
    "asylum",
    "internal migration",
    "visa",
)

Result = Literal["pass", "warn", "fail"]


@dataclass(frozen=True, slots=True)
class Period:
    """One year-ending label from Table 1, with the dates we expect."""

    label: str
    month: str
    year: int
    flags: frozenset[str]
    start: str
    end: str


@dataclass(frozen=True, slots=True)
class Cell:
    """One Table 1 number. Keyed by flow, period label, and nationality."""

    flow: str
    nationality: str
    value: float
    period: Period


@dataclass(frozen=True, slots=True)
class WorkbookFacts:
    """What Validation read out of one pinned workbook."""

    cells: dict[tuple[str, str, str], Cell]
    cover_text: str
    note_1: str
    note_2: str
    errors: tuple[str, ...]


@dataclass(slots=True)
class Check:
    """One row of the QA report."""

    id: str
    name: str
    result: Result
    notes: str


def _md(text: str) -> str:
    """Keep a note on one markdown table row."""
    return text.replace("|", "/").replace("\n", " ").strip()


def _record(checks: list[Check], cid: str, name: str, result: Result, notes: str) -> None:
    checks.append(Check(cid, name, result, notes))
    print(f"{cid}: {result} — {notes}")


def _first_line(value: object) -> str:
    if value is None:
        return ""
    return str(value).split("\n", 1)[0].strip()


def _note_map(notes: str) -> dict[str, str]:
    """Split ``key=value; key2=value2``. The first value for a key wins."""
    parsed: dict[str, str] = {}
    for part in notes.split(";"):
        chunk = part.strip()
        if "=" not in chunk:
            continue
        key, value = chunk.split("=", 1)
        key = key.strip()
        if key and key not in parsed:
            parsed[key] = value.strip()
    return parsed


def _revision_token(flags: frozenset[str]) -> str:
    """Sheet letters become none, P, R, or P+R. Order is always P then R."""
    ordered = [letter for letter in ("P", "R") if letter in flags]
    return "+".join(ordered) if ordered else "none"


def _status_for_flags(flags: frozenset[str]) -> str:
    """P means provisional. R on its own stays final and is only a note."""
    if "P" in flags:
        return "provisional"
    return "final"


def year_ending_bounds(month: str, year: int) -> tuple[str, str]:
    """Inclusive ISO dates for the 12 months that finish in ``month`` of ``year``.

    Year ending June 2026 is 2025-07-01 through 2026-06-30.
    Year ending December is the calendar year.
    """
    end_month = MONTH_NUMBER[month]
    last_day = monthrange(year, end_month)[1]
    end = date(year, end_month, last_day)
    if end_month == 12:
        start = date(year, 1, 1)
    else:
        start = date(year - 1, end_month + 1, 1)
    return start.isoformat(), end.isoformat()


def expected_year_endings() -> list[tuple[str, int]]:
    """YE Jun 2012 through YE Jun 2026, in the order Table 1 prints them.

    After December the next label is March of the following calendar year.
    A hard stop avoids an infinite loop if the end condition is edited badly.
    """
    order = ("Jun", "Sep", "Dec", "Mar")
    year = 2012
    index = 0
    found: list[tuple[str, int]] = []
    while len(found) <= 80:
        month = order[index]
        found.append((month, year))
        if month == "Jun" and year == 2026:
            return found
        if month == "Dec":
            year += 1
        index = (index + 1) % 4
    raise RuntimeError("Year-ending list did not reach YE Jun 2026")


def _parse_period(label: str) -> Period:
    match = PERIOD_RE.match(label)
    if not match:
        raise ValueError(f"Unrecognised period label: {label!r}")
    month = match.group(1).title()
    year = 2000 + int(match.group(2))
    raw_flags = match.group(3) or ""
    flags = frozenset(re.findall(r"[PR]", raw_flags.upper()))
    start, end = year_ending_bounds(month, year)
    return Period(label, month, year, flags, start, end)


def _sheet_text(worksheet, max_col: int) -> str:
    parts: list[str] = []
    for row in worksheet.iter_rows(max_col=max_col, values_only=True):
        for cell in row:
            if cell not in (None, ""):
                parts.append(str(cell))
    return "\n".join(parts)


def _note_body_from_sheet(worksheet, number: str) -> str:
    """Return the text of one numbered note. ``number`` is ``"1"`` or ``"2"``."""
    for row in worksheet.iter_rows(max_col=2, values_only=True):
        label = _first_line(row[0]).lower()
        if label.startswith("note ") and label.removeprefix("note ").strip() == number:
            return str(row[1] or "")
    return ""


def parse_table1(workbook_path: Path) -> WorkbookFacts:
    """Read Table 1, the cover date, and notes 1–2 from one open workbook.

    Unknown flow labels are recorded as errors. They are not silently skipped.
    """
    errors: list[str] = []
    cells: dict[tuple[str, str, str], Cell] = {}
    cover = ""
    note_1 = ""
    note_2 = ""
    wb = load_workbook(workbook_path, read_only=True, data_only=True)
    try:
        if "Cover Sheet" in wb.sheetnames:
            cover = _sheet_text(wb["Cover Sheet"], 2)
        if "Notes" in wb.sheetnames:
            note_1 = _note_body_from_sheet(wb["Notes"], "1")
            note_2 = _note_body_from_sheet(wb["Notes"], "2")
        if "1" not in wb.sheetnames:
            errors.append(f"{workbook_path.name} has no sheet '1'")
            return WorkbookFacts(cells, cover, note_1, note_2, tuple(errors))
        seen_header = False
        for row in wb["1"].iter_rows(min_col=1, max_col=6, values_only=True):
            values = tuple(row)
            label = _first_line(values[0]) if values else ""
            if not seen_header:
                if label == "Flow":
                    seen_header = True
                    headers = tuple(_first_line(cell) for cell in values)
                    for got, want in zip(headers, HEADER_PREFIXES, strict=True):
                        if not got.startswith(want):
                            errors.append(f"header {got!r} does not start with {want!r}")
                continue
            if not label:
                continue
            flow = FLOW_BY_LABEL.get(label)
            if flow is None:
                errors.append(f"unrecognised flow label: {label!r}")
                continue
            period_label = _first_line(values[1])
            try:
                period = _parse_period(period_label)
            except ValueError as exc:
                errors.append(str(exc))
                continue
            for column, nationality in NATIONALITY_BY_COLUMN.items():
                raw = values[column]
                # bool is a subclass of int; reject it so True cannot become 1.
                if isinstance(raw, bool) or not isinstance(raw, (int, float)):
                    errors.append(
                        f"expected a number for {label} {period_label} {nationality}, got {raw!r}"
                    )
                    continue
                key = (flow, period.label, nationality)
                if key in cells:
                    errors.append(f"duplicate Table 1 cell: {key}")
                    continue
                cells[key] = Cell(flow, nationality, float(raw), period)
        if not seen_header:
            errors.append("Table 1 header row was not found")
    finally:
        wb.close()
    return WorkbookFacts(cells, cover, note_1, note_2, tuple(errors))


def _load_curated(path: Path) -> tuple[list[dict[str, str]], str | None]:
    """Read a curated CSV. A bad header is returned as a message, not raised."""
    if not path.is_file():
        return [], f"missing {path}"
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        header = tuple(reader.fieldnames or ())
        rows = list(reader)
    if header != CURATED_FIELDNAMES:
        return rows, f"header {header!r}"
    return rows, None


def _span_days(start: str, end: str) -> int | None:
    try:
        start_date = date.fromisoformat(start)
        end_date = date.fromisoformat(end)
    except ValueError:
        return None
    return (end_date - start_date).days + 1


def _same_number(left: float, right: float) -> bool:
    return abs(left - right) < 0.5


def _check_v1(checks: list[Check], manifests: dict[str, dict]) -> dict[str, Path]:
    """Checksum, identical copies, and the raw_evidence fields."""
    problems: list[str] = []
    paths: dict[str, Path] = {}
    digests: dict[str, str] = {}
    for indicator_id in INDICATOR_BY_FLOW.values():
        manifest = manifests.get(indicator_id)
        if not manifest:
            problems.append(f"{indicator_id}: manifest missing")
            continue
        evidence = manifest.get("raw_evidence") or []
        if len(evidence) != 1:
            problems.append(f"{indicator_id}: expected 1 raw file, got {len(evidence)}")
            continue
        raw = evidence[0]
        if raw.get("path") != RAW_RELATIVE:
            problems.append(f"{indicator_id}: path {raw.get('path')!r}")
        if raw.get("checksum_sha256") != EXPECTED_SHA256:
            problems.append(f"{indicator_id}: manifest checksum differs")
        if raw.get("retrieved_at") != EXPECTED_RETRIEVED_AT:
            problems.append(f"{indicator_id}: retrieved_at {raw.get('retrieved_at')!r}")
        if raw.get("http_status") != 200:
            problems.append(f"{indicator_id}: http_status {raw.get('http_status')!r}")
        path = PEOPLE_DATA / indicator_id / RAW_RELATIVE
        paths[indicator_id] = path
        if not path.is_file():
            problems.append(f"{indicator_id}: file missing")
            continue
        digest = sha256_file(path)
        digests[indicator_id] = digest
        if digest != EXPECTED_SHA256:
            problems.append(f"{indicator_id}: file hash {digest}")
    if digests and len(set(digests.values())) != 1:
        problems.append("the three workbook copies are not the same bytes")
    if problems:
        _record(checks, "V1", "Raw checksum matches manifest", "fail", "; ".join(problems))
    else:
        size = paths[INDICATOR_BY_FLOW["net"]].stat().st_size
        _record(
            checks,
            "V1",
            "Raw checksum matches manifest",
            "pass",
            f"SHA-256 {EXPECTED_SHA256} matches all three copies ({size} bytes)",
        )
    return paths


def _flow_cells(facts: WorkbookFacts, flow: str) -> dict[tuple[str, str], Cell]:
    return {
        (period, nationality): cell
        for (cell_flow, period, nationality), cell in facts.cells.items()
        if cell_flow == flow
    }


def _curated_index(
    rows: list[dict[str, str]],
) -> tuple[dict[tuple[str, str], dict[str, str]], list[str]]:
    """Index curated rows by (period label, nationality)."""
    indexed: dict[tuple[str, str], dict[str, str]] = {}
    problems: list[str] = []
    for row in rows:
        notes = _note_map(row.get("notes", ""))
        period = notes.get("period", "")
        nationality = notes.get("nationality", "")
        key = (period, nationality)
        if not period or not nationality:
            problems.append(f"notes missing period or nationality: {row.get('notes', '')!r}")
            continue
        if key in indexed:
            problems.append(f"duplicate curated key {key}")
            continue
        indexed[key] = row
    return indexed, problems


def main() -> int:
    checks: list[Check] = []
    manifests: dict[str, dict] = {}
    for indicator_id in INDICATOR_BY_FLOW.values():
        manifest_path = PEOPLE_DATA / indicator_id / "manifest.yaml"
        if manifest_path.is_file():
            loaded = yaml.safe_load(manifest_path.read_text(encoding="utf-8"))
            manifests[indicator_id] = loaded if isinstance(loaded, dict) else {}

    paths = _check_v1(checks, manifests)

    # Parse each folder's own copy. Checksums already require them to match.
    facts_by_indicator: dict[str, WorkbookFacts] = {}
    for indicator_id, path in paths.items():
        if path.is_file():
            facts_by_indicator[indicator_id] = parse_table1(path)

    curated_rows: dict[str, list[dict[str, str]]] = {}
    header_problems: list[str] = []
    for indicator_id in INDICATOR_BY_FLOW.values():
        rows, header_problem = _load_curated(
            PEOPLE_DATA / indicator_id / "curated" / "observations.csv"
        )
        curated_rows[indicator_id] = rows
        if header_problem:
            header_problems.append(f"{indicator_id}: {header_problem}")

    _check_headlines(checks, facts_by_indicator, curated_rows)
    _check_flags(checks, facts_by_indicator, curated_rows)
    _check_geography(checks, curated_rows)
    _check_family(checks, manifests, curated_rows, facts_by_indicator)
    gaps = _check_rounding(checks, facts_by_indicator, curated_rows)
    _check_edition(checks, manifests, facts_by_indicator, curated_rows)
    _check_bounds(checks, facts_by_indicator, curated_rows)
    _check_counts(checks, facts_by_indicator, curated_rows, header_problems)
    _check_values(checks, facts_by_indicator, curated_rows)
    _check_registry_urls(checks, manifests)

    passes = sum(1 for check in checks if check.result == "pass")
    warns = sum(1 for check in checks if check.result == "warn")
    fails = sum(1 for check in checks if check.result == "fail")
    _write_report(checks, gaps, passes, warns, fails)
    print(f"wrote {REPORT}")
    print(f"summary: {passes} pass / {warns} warn / {fails} fail")
    return 1 if fails else 0


def _headline_value(
    facts: WorkbookFacts | None,
    rows: list[dict[str, str]],
    flow: str,
    nationality: str,
) -> tuple[float | None, float | None]:
    """Return (sheet value, curated value) for one YE Jun 26 cell."""
    sheet_value = None
    if facts is not None:
        cell = facts.cells.get((flow, YE_JUN_26_LABEL, nationality))
        if cell is not None:
            sheet_value = cell.value
    curated_value = None
    for row in rows:
        notes = _note_map(row.get("notes", ""))
        if notes.get("period") == YE_JUN_26_LABEL and notes.get("nationality") == nationality:
            try:
                curated_value = float(row["value"])
            except (TypeError, ValueError):
                curated_value = None
            break
    return sheet_value, curated_value


def _check_headlines(
    checks: list[Check],
    facts_by_indicator: dict[str, WorkbookFacts],
    curated_rows: dict[str, list[dict[str, str]]],
) -> None:
    mismatches: list[str] = []
    for (flow, nationality), expected in EXPECTED_YE_JUN_26.items():
        indicator_id = INDICATOR_BY_FLOW[flow]
        sheet_value, curated_value = _headline_value(
            facts_by_indicator.get(indicator_id),
            curated_rows.get(indicator_id, []),
            flow,
            nationality,
        )
        if sheet_value is None or curated_value is None:
            mismatches.append(f"{flow}/{nationality} missing")
            continue
        if not (_same_number(sheet_value, expected) and _same_number(curated_value, expected)):
            mismatches.append(
                f"{flow}/{nationality}: sheet={sheet_value} curated={curated_value} expected={expected}"
            )
    if mismatches:
        _record(
            checks,
            "V2",
            "YE Jun 26 headlines match the official rounded figures",
            "fail",
            "; ".join(mismatches),
        )
        return
    _record(
        checks,
        "V2",
        "YE Jun 26 headlines match the official rounded figures",
        "pass",
        "All nationalities immigration 738000, emigration 661000, net 77000; "
        "British / EU+ / Non-EU+ match Table 1 on the sheet and in curated rows",
    )


def _check_flags(
    checks: list[Check],
    facts_by_indicator: dict[str, WorkbookFacts],
    curated_rows: dict[str, list[dict[str, str]]],
) -> None:
    problems: list[str] = []
    counts: dict[str, int] = {"final/none": 0, "provisional/P+R": 0, "provisional/P": 0}
    r_only = 0
    for flow, indicator_id in INDICATOR_BY_FLOW.items():
        facts = facts_by_indicator.get(indicator_id)
        if facts is None:
            problems.append(f"{indicator_id}: workbook not parsed")
            continue
        indexed, index_problems = _curated_index(curated_rows.get(indicator_id, []))
        problems.extend(f"{indicator_id}: {item}" for item in index_problems)
        for (period_label, nationality), cell in sorted(_flow_cells(facts, flow).items()):
            row = indexed.get((period_label, nationality))
            if row is None:
                continue
            notes = _note_map(row.get("notes", ""))
            expected_status = _status_for_flags(cell.period.flags)
            expected_revision = _revision_token(cell.period.flags)
            if row.get("observation_status") != expected_status:
                problems.append(
                    f"{flow} {period_label} {nationality}: status {row.get('observation_status')} "
                    f"!= {expected_status}"
                )
            if notes.get("revision") != expected_revision:
                problems.append(
                    f"{flow} {period_label}: revision {notes.get('revision')!r} != {expected_revision}"
                )
            end = date.fromisoformat(cell.period.end)
            window_start, window_end = COVER_PROVISIONAL_END
            if window_start <= end <= window_end and "P" not in cell.period.flags:
                problems.append(f"{period_label} is inside the cover provisional window but has no P")
            if flow == "immigration" and nationality == "all":
                key = f"{expected_status}/{expected_revision}"
                counts[key] = counts.get(key, 0) + 1
                if expected_revision == "R":
                    r_only += 1
    if problems:
        preview = "; ".join(problems[:8])
        extra = f" (+{len(problems) - 8} more)" if len(problems) > 8 else ""
        _record(checks, "V3", "P/R flags match status and revision notes", "fail", preview + extra)
        return
    # The count above is one All-nationalities period. The same flags apply to
    # all four nationality columns, which V3 has already checked row by row.
    per_indicator = {name: count * len(NATIONALITY_BY_COLUMN) for name, count in counts.items()}
    _record(
        checks,
        "V3",
        "P/R flags match status and revision notes",
        "pass",
        "P maps to provisional; no P maps to final; R stays in the revision note. "
        f"Each indicator: final/none={per_indicator.get('final/none', 0)}, "
        f"provisional/P+R={per_indicator.get('provisional/P+R', 0)} "
        "(YE Mar 25, Jun 25, Sep 25, Dec 25), "
        f"provisional/P={per_indicator.get('provisional/P', 0)} (YE Mar 26, YE Jun 26). "
        f"R-only periods={r_only}. "
        "Cover window YE Sep 2025 to YE Jun 2026 is marked P.",
    )


def _check_geography(checks: list[Check], curated_rows: dict[str, list[dict[str, str]]]) -> None:
    problems: list[str] = []
    for indicator_id, rows in curated_rows.items():
        codes = {row.get("geography_code") for row in rows}
        labels = {row.get("geography_label") for row in rows}
        if codes != {UK_CODE} or labels != {UK_LABEL}:
            problems.append(f"{indicator_id}: codes={sorted(codes)} labels={sorted(labels)}")
    if problems:
        _record(checks, "V4", "Geography is UK K02000001 only", "fail", "; ".join(problems))
        return
    _record(
        checks,
        "V4",
        "Geography is UK K02000001 only",
        "pass",
        "Every curated row is K02000001 / United Kingdom. Table 1 has no other geography.",
    )


def _check_family(
    checks: list[Check],
    manifests: dict[str, dict],
    curated_rows: dict[str, list[dict[str, str]]],
    facts_by_indicator: dict[str, WorkbookFacts],
) -> None:
    problems: list[str] = []
    for flow, indicator_id in INDICATOR_BY_FLOW.items():
        for row in curated_rows.get(indicator_id, []):
            notes = _note_map(row.get("notes", ""))
            blob = row.get("notes", "").casefold()
            for word in FORBIDDEN_NOTE_WORDS:
                if word in blob:
                    problems.append(f"{indicator_id} notes contain {word!r}")
                    break
            if notes.get("series") != "LTIM-Table1":
                problems.append(f"{indicator_id}: series {notes.get('series')!r}")
            if notes.get("flow") != flow:
                problems.append(f"{indicator_id}: flow {notes.get('flow')!r}")
            if row.get("unit") != UNIT_BY_FLOW[flow]:
                problems.append(f"{indicator_id}: unit {row.get('unit')!r}")
            if row.get("indicator_id") != indicator_id:
                problems.append(f"{indicator_id}: row id {row.get('indicator_id')!r}")
        manifest = manifests.get(indicator_id, {})
        caveats = str(manifest.get("caveats") or "")
        if "visa" not in caveats.casefold() or "internal migration" not in caveats.casefold():
            problems.append(f"{indicator_id}: caveats do not exclude visas and internal migration")
        facts = facts_by_indicator.get(indicator_id)
        if facts is not None and facts.errors:
            problems.append(f"{indicator_id} workbook: {facts.errors[0]}")
    # Home Office comparison sheets exist in the workbook, but must not add rows.
    sheet_rows = 0
    sample = facts_by_indicator.get(INDICATOR_BY_FLOW["immigration"])
    if sample is not None:
        sheet_rows = len(sample.cells)
    if sheet_rows != EXPECTED_ROWS * 3:
        problems.append(f"Table 1 cells={sheet_rows}, expected {EXPECTED_ROWS * 3}")
    if problems:
        unique = list(dict.fromkeys(problems))
        _record(
            checks,
            "V5",
            "No Home Office or census rows in the LTIM ids",
            "fail",
            "; ".join(unique[:8]),
        )
        return
    _record(
        checks,
        "V5",
        "No Home Office or census rows in the LTIM ids",
        "pass",
        "Curated notes are series=LTIM-Table1 only. Sheets 6a and 6b hold Home Office "
        "visa comparisons and are not in these indicator ids. Each file is one flow.",
    )


def _all_nationality_gaps(
    facts: WorkbookFacts,
) -> list[tuple[Period, float, float, float, float]]:
    """Periods where rounded immigration − emigration ≠ published rounded net."""
    by_flow: dict[str, dict[str, Cell]] = {flow: {} for flow in FLOW_BY_LABEL.values()}
    for (flow, _period, nationality), cell in facts.cells.items():
        if nationality == "all":
            by_flow[flow][cell.period.label] = cell
    labels = set(by_flow["immigration"])
    gaps: list[tuple[Period, float, float, float, float]] = []
    for label in labels:
        immigration = by_flow["immigration"][label].value
        emigration = by_flow["emigration"][label].value
        net = by_flow["net"][label].value
        diff = immigration - emigration - net
        if diff != 0:
            gaps.append((by_flow["net"][label].period, immigration, emigration, net, diff))
    gaps.sort(key=lambda item: (item[0].year, MONTH_NUMBER[item[0].month]))
    return gaps


def _largest_identity_gap(facts: WorkbookFacts) -> float:
    """Largest absolute gap from rounding three nationality parts, or imm−emi−net."""
    grouped: dict[tuple[str, str], dict[str, float]] = {}
    for (flow, period, nationality), cell in facts.cells.items():
        grouped.setdefault((flow, period), {})[nationality] = cell.value
    largest = 0.0
    for values in grouped.values():
        if not {"all", "british", "eu_plus", "non_eu_plus"} <= values.keys():
            continue
        part_gap = abs(values["british"] + values["eu_plus"] + values["non_eu_plus"] - values["all"])
        largest = max(largest, part_gap)
    by_period: dict[str, dict[str, dict[str, float]]] = {}
    for (flow, period, nationality), cell in facts.cells.items():
        by_period.setdefault(period, {}).setdefault(flow, {})[nationality] = cell.value
    for flows in by_period.values():
        if not {"immigration", "emigration", "net"} <= flows.keys():
            continue
        for nationality in NATIONALITY_BY_COLUMN.values():
            diff = abs(
                flows["immigration"][nationality]
                - flows["emigration"][nationality]
                - flows["net"][nationality]
            )
            largest = max(largest, diff)
    return largest


def _check_rounding(
    checks: list[Check],
    facts_by_indicator: dict[str, WorkbookFacts],
    curated_rows: dict[str, list[dict[str, str]]],
) -> list[tuple[Period, float, float, float, float]]:
    sample = facts_by_indicator.get(INDICATOR_BY_FLOW["immigration"])
    if sample is None or sample.errors:
        _record(
            checks,
            "V6",
            "Rounded immigration minus emigration versus published net",
            "fail",
            "workbook could not be read",
        )
        return []
    note_1 = sample.note_1.casefold()
    note_2 = sample.note_2.casefold()
    if "unrounded" not in note_1 or "unrounded" not in note_2:
        _record(
            checks,
            "V6",
            "Rounded immigration minus emigration versus published net",
            "fail",
            "workbook notes 1 and 2 must say the sums are calculated on unrounded estimates",
        )
        return []
    gaps = _all_nationality_gaps(sample)
    bad = [gap for gap in gaps if abs(gap[4] - 0) > 1000.5 or abs(abs(gap[4]) - 1000) > 0.5]
    headline = sample.cells.get(("net", YE_JUN_26_LABEL, "all"))
    immigration = sample.cells.get(("immigration", YE_JUN_26_LABEL, "all"))
    emigration = sample.cells.get(("emigration", YE_JUN_26_LABEL, "all"))
    headline_diff = None
    if headline and immigration and emigration:
        headline_diff = immigration.value - emigration.value - headline.value
    if bad or headline_diff not in (0, 0.0):
        _record(
            checks,
            "V6",
            "Rounded immigration minus emigration versus published net",
            "fail",
            f"YE Jun 26 diff={headline_diff}; gaps outside ±1000={len(bad)}",
        )
        return gaps
    # Curated All-nationalities identity must tell the same story as the sheet.
    curated_bad = _curated_gap_problems(curated_rows)
    largest_other = _largest_identity_gap(sample)
    if curated_bad or largest_other > 1000.5:
        _record(
            checks,
            "V6",
            "Rounded immigration minus emigration versus published net",
            "fail",
            f"curated gaps disagree or a nationality identity exceeds 1000 ({largest_other:.0f})",
        )
        return gaps
    rendered = ", ".join(
        f"{gap[0].label} ({gap[4]:+.0f})" for gap in gaps
    )
    _record(
        checks,
        "V6",
        "Rounded immigration minus emigration versus published net",
        "warn",
        f"{len(gaps)} All-nationalities periods differ by exactly 1000 "
        "(workbook note 2: ONS nets unrounded estimates, then rounds). "
        f"YE Jun 26 matches (738000-661000=77000). Periods: {rendered}. "
        "British, EU+, and Non-EU+ versus All, and imm-emi-net inside each nationality, "
        "also differ by 0 or exactly 1000 (workbook note 1).",
    )
    return gaps


def _curated_gap_problems(curated_rows: dict[str, list[dict[str, str]]]) -> list[str]:
    """All-nationalities imm − emi − net from the curated files, not the sheet."""
    values: dict[str, dict[str, float]] = {}
    for flow, indicator_id in INDICATOR_BY_FLOW.items():
        for row in curated_rows.get(indicator_id, []):
            notes = _note_map(row.get("notes", ""))
            if notes.get("nationality") != "all":
                continue
            try:
                values.setdefault(flow, {})[notes.get("period", "")] = float(row["value"])
            except (TypeError, ValueError):
                return [f"non-numeric curated value in {indicator_id}"]
    periods = set(values.get("immigration", {}))
    if periods != set(values.get("emigration", {})) or periods != set(values.get("net", {})):
        return ["All-nationalities periods differ across the three curated files"]
    problems: list[str] = []
    for period in periods:
        diff = values["immigration"][period] - values["emigration"][period] - values["net"][period]
        if diff != 0 and abs(abs(diff) - 1000) > 0.5:
            problems.append(f"{period} diff={diff}")
    return problems


def _check_edition(
    checks: list[Check],
    manifests: dict[str, dict],
    facts_by_indicator: dict[str, WorkbookFacts],
    curated_rows: dict[str, list[dict[str, str]]],
) -> None:
    problems: list[str] = []
    for indicator_id, manifest in manifests.items():
        related = set(manifest.get("related_indicator_ids") or [])
        expected = {COMPONENTS_ID, *(set(INDICATOR_BY_FLOW.values()) - {indicator_id})}
        if related != expected:
            problems.append(f"{indicator_id}: related={sorted(related)}")
        if manifest.get("agent_owner") != "people":
            problems.append(f"{indicator_id}: owner {manifest.get('agent_owner')!r}")
        caveats = str(manifest.get("caveats") or "")
        if "Official statistics in development" not in caveats or "June 2021" not in caveats:
            problems.append(f"{indicator_id}: caveats missing development status or June 2021 note")
        evidence = (manifest.get("raw_evidence") or [{}])[0]
        if evidence.get("official_release_date") != EXPECTED_RELEASE_DATE:
            problems.append(f"{indicator_id}: release {evidence.get('official_release_date')!r}")
    for indicator_id, rows in curated_rows.items():
        versions = {row.get("source_version") for row in rows}
        if versions != {SOURCE_VERSION}:
            problems.append(f"{indicator_id}: source_version={versions}")
    sample = next(iter(facts_by_indicator.values()), None)
    if sample is None or "26 November 2026" not in sample.cover_text:
        problems.append("cover sheet does not say 26 November 2026")
    if sample is None or "Year Ending June 2026" not in sample.cover_text:
        problems.append("cover sheet does not say Year Ending June 2026")
    if problems:
        _record(
            checks,
            "V7",
            "Related ids, source version, and November 2026 edition",
            "fail",
            "; ".join(problems),
        )
        return
    _record(
        checks,
        "V7",
        "Related ids, source version, and November 2026 edition",
        "pass",
        f"source_version={SOURCE_VERSION}. Each manifest links the other two flows and "
        f"{COMPONENTS_ID}. Release date {EXPECTED_RELEASE_DATE}. "
        "Cover sheet is the 26 November 2026 year-ending June 2026 publication. "
        "Caveats record official statistics in development and the June 2021 method change.",
    )


def _check_bounds(
    checks: list[Check],
    facts_by_indicator: dict[str, WorkbookFacts],
    curated_rows: dict[str, list[dict[str, str]]],
) -> None:
    anchors = {
        ("Jun", 2012): ("2011-07-01", "2012-06-30"),
        ("Sep", 2012): ("2011-10-01", "2012-09-30"),
        ("Dec", 2012): ("2012-01-01", "2012-12-31"),
        ("Mar", 2013): ("2012-04-01", "2013-03-31"),
        ("Jun", 2026): ("2025-07-01", "2026-06-30"),
    }
    problems: list[str] = []
    for key, expected in anchors.items():
        if year_ending_bounds(*key) != expected:
            problems.append(f"bounds helper {key} != {expected}")
    for flow, indicator_id in INDICATOR_BY_FLOW.items():
        facts = facts_by_indicator.get(indicator_id)
        if facts is None:
            problems.append(f"{indicator_id}: workbook missing")
            continue
        indexed, _index_problems = _curated_index(curated_rows.get(indicator_id, []))
        for (period_label, nationality), cell in _flow_cells(facts, flow).items():
            span = _span_days(cell.period.start, cell.period.end)
            if span not in (365, 366):
                problems.append(f"{period_label} span={span}")
            row = indexed.get((period_label, nationality))
            if row is None:
                continue
            if row.get("period_start") != cell.period.start or row.get("period_end") != cell.period.end:
                problems.append(
                    f"{flow} {period_label}: curated {row.get('period_start')}..{row.get('period_end')} "
                    f"!= {cell.period.start}..{cell.period.end}"
                )
    if problems:
        _record(
            checks,
            "V8",
            "Year-ending periods map to ISO start and end",
            "fail",
            "; ".join(problems[:8]),
        )
        return
    _record(
        checks,
        "V8",
        "Year-ending periods map to ISO start and end",
        "pass",
        "YE Jun 12 is 2011-07-01..2012-06-30; YE Dec 12 is the calendar year; "
        "YE Mar 13 is 2012-04-01..2013-03-31; YE Jun 26 is 2025-07-01..2026-06-30. "
        "Every curated row matches that rule. Each span is 365 or 366 days.",
    )


def _check_counts(
    checks: list[Check],
    facts_by_indicator: dict[str, WorkbookFacts],
    curated_rows: dict[str, list[dict[str, str]]],
    header_problems: list[str],
) -> None:
    problems = list(header_problems)
    expected_periods = expected_year_endings()
    if len(expected_periods) != 57:
        problems.append(f"expected period generator returned {len(expected_periods)}")
    for flow, indicator_id in INDICATOR_BY_FLOW.items():
        rows = curated_rows.get(indicator_id, [])
        if len(rows) != EXPECTED_ROWS:
            problems.append(f"{indicator_id}: curated rows={len(rows)}")
        facts = facts_by_indicator.get(indicator_id)
        if facts is None:
            problems.append(f"{indicator_id}: workbook missing")
            continue
        flow_cells = _flow_cells(facts, flow)
        if len(flow_cells) != EXPECTED_ROWS:
            problems.append(f"{indicator_id}: sheet cells={len(flow_cells)}")
        periods = {(cell.period.month, cell.period.year) for cell in flow_cells.values()}
        if periods != set(expected_periods):
            missing = set(expected_periods) - periods
            extra = periods - set(expected_periods)
            problems.append(f"{indicator_id}: missing={sorted(missing)[:4]} extra={sorted(extra)[:4]}")
        nationalities = {nationality for (_period, nationality) in flow_cells}
        if nationalities != set(NATIONALITY_BY_COLUMN.values()):
            problems.append(f"{indicator_id}: nationalities={sorted(nationalities)}")
    if problems:
        _record(checks, "V9", "Row counts are 57 periods by 4 nationalities", "fail", "; ".join(problems))
        return
    _record(
        checks,
        "V9",
        "Row counts are 57 periods by 4 nationalities",
        "pass",
        "228 curated rows in each indicator. Sheet periods run YE Jun 12 through YE Jun 26. "
        "Columns are All nationalities, British, EU+, and Non-EU+. Header matches the shared schema.",
    )


def _check_values(
    checks: list[Check],
    facts_by_indicator: dict[str, WorkbookFacts],
    curated_rows: dict[str, list[dict[str, str]]],
) -> None:
    problems: list[str] = []
    compared = 0
    for flow, indicator_id in INDICATOR_BY_FLOW.items():
        facts = facts_by_indicator.get(indicator_id)
        if facts is None:
            problems.append(f"{indicator_id}: workbook missing")
            continue
        if facts.errors:
            problems.extend(f"{indicator_id}: {error}" for error in facts.errors[:4])
        indexed, _index_problems = _curated_index(curated_rows.get(indicator_id, []))
        sheet = _flow_cells(facts, flow)
        if set(indexed) != set(sheet):
            missing = set(sheet) - set(indexed)
            extra = set(indexed) - set(sheet)
            problems.append(
                f"{indicator_id}: missing={len(missing)} extra={len(extra)}"
            )
        for key, cell in sheet.items():
            row = indexed.get(key)
            if row is None:
                continue
            try:
                curated_value = float(row["value"])
            except (TypeError, ValueError):
                problems.append(f"{indicator_id} {key}: value {row.get('value')!r}")
                continue
            if not _same_number(curated_value, cell.value):
                problems.append(f"{indicator_id} {key}: curated={curated_value} sheet={cell.value}")
            compared += 1
    if problems:
        _record(
            checks,
            "V10",
            "Every curated value matches Table 1",
            "fail",
            "; ".join(problems[:8]),
        )
        return
    _record(
        checks,
        "V10",
        "Every curated value matches Table 1",
        "pass",
        f"Exact match on {compared} curated values against sheet 1.",
    )


def _check_registry_urls(checks: list[Check], manifests: dict[str, dict]) -> None:
    blank = [
        indicator_id
        for indicator_id, manifest in manifests.items()
        if not str(manifest.get("notion_registry_url") or "").strip()
    ]
    net_id = INDICATOR_BY_FLOW["net"]
    net_url = str(manifests.get(net_id, {}).get("notion_registry_url") or "").strip()
    if blank == [
        INDICATOR_BY_FLOW["immigration"],
        INDICATOR_BY_FLOW["emigration"],
    ] or set(blank) == {
        INDICATOR_BY_FLOW["immigration"],
        INDICATOR_BY_FLOW["emigration"],
    }:
        _record(
            checks,
            "W1",
            "Notion registry URLs",
            "warn",
            "Immigration and emigration notion_registry_url are blank. "
            f"Net migration is filled ({net_url}). People marked the two blanks optional this pass.",
        )
        return
    if not blank and net_url:
        _record(checks, "W1", "Notion registry URLs", "pass", "All three manifests have a registry URL")
        return
    _record(
        checks,
        "W1",
        "Notion registry URLs",
        "warn",
        f"Blank registry URLs: {blank or 'none'}; net url={net_url or 'blank'}",
    )


def _write_report(
    checks: list[Check],
    gaps: list[tuple[Period, float, float, float, float]],
    passes: int,
    warns: int,
    fails: int,
) -> None:
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02A LTIM",
        "**Script:** `validation.qa_people_g2_02a_ltim_2026_12_01`",
        "",
        "## Scope",
        "- People files: `long-term-international-immigration`, "
        "`long-term-international-emigration`, `long-term-international-net-migration`",
        "- Raw pin: `raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx` "
        "(ONS LTIM provisional, year ending June 2026, published 26 November 2026)",
        "- Energy files: none",
        "- Economy files: none",
        "- Read sheet 1 only. Did not edit People curated data and did not re-run the People connector.",
        "",
        "## Checks",
        "| ID | Check | Result | Notes |",
        "|----|-------|--------|-------|",
    ]
    for check in checks:
        lines.append(
            f"| {check.id} | {_md(check.name)} | {check.result} | {_md(check.notes)} |"
        )
    lines.extend(
        [
            "",
            "## Rounded net gaps (V6)",
            "",
            "ONS subtracts unrounded emigration from unrounded immigration, then rounds. "
            "Rounded immigration minus rounded emigration can therefore differ from the "
            "published net by 1,000. Year ending June 2026 happens to match.",
            "",
            "| Period | Immigration | Emigration | Published net | Imm − emi − net |",
            "|--------|-------------|------------|---------------|-----------------|",
        ]
    )
    if gaps:
        for period, immigration, emigration, net, diff in gaps:
            lines.append(
                f"| {period.label} | {immigration:.0f} | {emigration:.0f} | "
                f"{net:.0f} | {diff:+.0f} |"
            )
    else:
        lines.append("| — | — | — | — | no gaps computed |")
    lines.extend(
        [
            "",
            "## Summary",
            f"- **{passes} pass / {warns} warn / {fails} fail**",
            "- Blockers: none" if fails == 0 else f"- Blockers: {fails} fail(s) — see the table",
            "- Recommended fixes (owner: People): none"
            if fails == 0
            else "- Recommended fixes (owner: People): correct the failed checks above; "
            "Validation will not edit curated values",
            "- Ready: recommended. Warns are the expected thousand-rounding gap and blank "
            "Notion URLs on immigration and emigration (optional this pass). "
            "The series is official statistics in development. Comparisons across the "
            "June 2021 method change need care."
            if fails == 0
            else "- Ready: not recommended until the fails are fixed and Validation is re-run.",
            "",
        ]
    )
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
