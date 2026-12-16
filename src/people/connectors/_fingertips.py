"""Thin reader for OHID Fingertips indicator CSV downloads.

Plain-language approach:
1. One indicator is one URL. Call ``indicator_csv_url`` and pin that file.
   Do not pull a whole profile in one request: those calls time out.
2. ``read_indicator_csv`` turns the CSV into rows. It drops chart-helper rows
   (``Limits for SII regression charts``). Those are drawing aids, not
   measurements.
3. A blank cell stays blank. It is never turned into zero.

Why one small module: Fingertips is due to be replaced by *Find public health
data* in 2027. Later indicators should import this file, so that move is a
change of URL in one place, not a new parser each time.

The API shape used here (checked 2026-12-15)::

    https://fingertips.phe.org.uk/api/all_data/csv/for_one_indicator?indicator_id=<id>
    https://fingertips.phe.org.uk/api/indicator_metadata/csv/by_indicator_id?indicator_ids=<id>,<id>

Licence for the data is the Open Government Licence v3.0 (Crown copyright).
See https://docs.python.org/3/library/csv.html
"""

from __future__ import annotations

import csv
import re
from dataclasses import dataclass
from pathlib import Path

from ._pinned import to_number

API_ROOT = "https://fingertips.phe.org.uk/api"
CSV_CONTENT_TYPE = "text/csv"
# Drawing aid on some slope-index downloads. Not a measurement.
CHART_HELPER_CATEGORY = "Limits for SII regression charts"

_PERIOD_RE = re.compile(r"^(\d{4})\s*-\s*(\d{2}|\d{4})$")

REQUIRED_COLUMNS = (
    "Indicator ID",
    "Indicator Name",
    "Parent Code",
    "Parent Name",
    "Area Code",
    "Area Name",
    "Area Type",
    "Sex",
    "Age",
    "Category Type",
    "Category",
    "Time period",
    "Value",
    "Lower CI 95.0 limit",
    "Upper CI 95.0 limit",
    "Value note",
    "Denominator",
    "Time period range",
)


def indicator_csv_url(indicator_id: str) -> str:
    """URL of one indicator's full CSV. ``indicator_id`` is digits only."""
    if not indicator_id.isdigit():
        raise ValueError(f"Fingertips indicator id must be digits, got {indicator_id!r}")
    return f"{API_ROOT}/all_data/csv/for_one_indicator?indicator_id={indicator_id}"


def metadata_csv_url(indicator_ids: tuple[str, ...]) -> str:
    """URL of the metadata CSV for these indicator ids, in the given order."""
    if not indicator_ids or not all(item.isdigit() for item in indicator_ids):
        raise ValueError(f"Need digit indicator ids, got {indicator_ids!r}")
    joined = ",".join(indicator_ids)
    return f"{API_ROOT}/indicator_metadata/csv/by_indicator_id?indicator_ids={joined}"


def parse_period(label: str) -> tuple[str, str]:
    """Turn ``2013 - 15`` or ``2019 - 23`` into inclusive ISO dates.

    The end year is two digits in the files we have seen. ``15`` means the
    same century as the start year (2015), not year 15.
    """
    match = _PERIOD_RE.match(label.strip())
    if not match:
        raise ValueError(f"Unrecognised Fingertips period {label!r}")
    start = int(match.group(1))
    end_token = match.group(2)
    if len(end_token) == 4:
        end = int(end_token)
    else:
        end = (start // 100) * 100 + int(end_token)
        if end < start:
            end += 100
    if end < start:
        raise ValueError(f"Period {label!r} ends before it starts")
    return f"{start:04d}-01-01", f"{end:04d}-12-31"


def _optional_number(raw: str, what: str) -> tuple[float | None, str]:
    value, flag = to_number(raw)
    if flag == "text":
        raise ValueError(f"{what}: expected a number or a blank, got {raw!r}")
    return value, flag


@dataclass(frozen=True, slots=True)
class FingertipsRecord:
    """One measurement row from a Fingertips CSV. Chart-helper rows are not included."""

    indicator_id: str
    indicator_name: str
    parent_code: str
    parent_name: str
    area_code: str
    area_name: str
    area_type: str
    sex: str
    age: str
    category_type: str
    category: str
    time_period: str
    period_start: str
    period_end: str
    value: float | None
    value_flag: str
    ci_low: float | None
    ci_high: float | None
    value_note: str
    denominator: str
    time_period_range: str


@dataclass(frozen=True, slots=True)
class FingertipsExtract:
    """Every kept row, plus how many chart-helper rows were dropped."""

    records: tuple[FingertipsRecord, ...]
    skipped_chart_helpers: int


def read_indicator_csv(path: Path) -> FingertipsExtract:
    """Read one pinned Fingertips CSV. Fail if a required column is missing."""
    with path.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        fieldnames = reader.fieldnames or ()
        missing = [name for name in REQUIRED_COLUMNS if name not in fieldnames]
        if missing:
            raise ValueError(f"{path.name} is missing columns {missing}")
        kept: list[FingertipsRecord] = []
        skipped = 0
        for line_no, row in enumerate(reader, start=2):
            category_type = (row["Category Type"] or "").strip()
            if category_type == CHART_HELPER_CATEGORY:
                skipped += 1
                continue
            where = f"{path.name} line {line_no}"
            start, end = parse_period(row["Time period"])
            value, value_flag = _optional_number(row["Value"], f"{where} value")
            ci_low, low_flag = _optional_number(row["Lower CI 95.0 limit"], f"{where} lower CI")
            ci_high, high_flag = _optional_number(row["Upper CI 95.0 limit"], f"{where} upper CI")
            if low_flag not in ("", "blank") or high_flag not in ("", "blank"):
                raise ValueError(f"{where}: confidence limit flag {low_flag!r}/{high_flag!r}")
            area_code = (row["Area Code"] or "").strip()
            if not area_code:
                raise ValueError(f"{where}: blank area code")
            kept.append(
                FingertipsRecord(
                    indicator_id=(row["Indicator ID"] or "").strip(),
                    indicator_name=(row["Indicator Name"] or "").strip(),
                    parent_code=(row["Parent Code"] or "").strip(),
                    parent_name=(row["Parent Name"] or "").strip(),
                    area_code=area_code,
                    area_name=(row["Area Name"] or "").strip(),
                    area_type=(row["Area Type"] or "").strip(),
                    sex=(row["Sex"] or "").strip(),
                    age=(row["Age"] or "").strip(),
                    category_type=category_type,
                    category=(row["Category"] or "").strip(),
                    time_period=(row["Time period"] or "").strip(),
                    period_start=start,
                    period_end=end,
                    value=value,
                    value_flag=value_flag,
                    ci_low=ci_low,
                    ci_high=ci_high,
                    value_note=(row["Value note"] or "").strip(),
                    denominator=(row["Denominator"] or "").strip(),
                    time_period_range=(row["Time period range"] or "").strip(),
                )
            )
    if not kept:
        raise ValueError(f"{path.name}: no measurement rows")
    return FingertipsExtract(records=tuple(kept), skipped_chart_helpers=skipped)
