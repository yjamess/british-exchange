"""Shared pin for DfE KS4 national characteristics by school type.

One Statistics API CSV (version 2.0.1, published 28 October 2026) feeds
grade 4+ English and maths and Attainment 8. Progress 8 columns are not read:
DfE cannot calculate Progress 8 for 2024/25 or 2025/26.

Edition mapping: Provisional → provisional; Revised and Final → final.
"""

from __future__ import annotations

import csv
from collections.abc import Iterator
from pathlib import Path

from ._ees import ENGLAND_CODE, academic_year_bounds, edition_status, published_number

DATASET_ID = "18e39901-7fe3-8372-8b2b-33f7ae1e1d12"
DATASET_VERSION = "2.0.1"
SOURCE_LANDING = (
    "https://explore-education-statistics.service.gov.uk/find-statistics/"
    "key-stage-4-performance/2025-26"
)
PINNED_URL = (
    "https://api.education.gov.uk/statistics/v1/data-sets/"
    f"{DATASET_ID}/csv?dataSetVersion={DATASET_VERSION}"
)
PINNED_RAW = "raw/2026-12-15/ks4_national_characteristics_v2.0.1.csv"
OFFICIAL_RELEASE_DATE = "2026-10-28"
RELEASE_FIRST_PUBLISHED = "2026-10-15"
SOURCE_VERSION = "KS4 performance 2025/26 provisional, national characteristics v2.0.1"
EXPECTED_SHA256 = "50c883f70b59ab01999d85c44c5ed76fdb43a796479b65eed6b9348034afa6b2"

TOTAL_FIELDS = (
    "breakdown_topic",
    "sex",
    "ethnicity_major",
    "fsm_status",
    "sen_provision",
    "sen_status",
    "disadvantage_status",
    "first_language",
    "prior_attainment",
    "school_admission_type",
)
CENTRE_ASSESSED_YEARS = frozenset({"201920", "202021"})


def iter_state_funded_totals(csv_path: Path) -> Iterator[dict[str, str]]:
    """England, all state-funded schools, every breakdown at Total."""
    found = 0
    with csv_path.open(newline="", encoding="utf-8-sig") as handle:
        for row in csv.DictReader(handle):
            if row.get("geographic_level") != "National":
                continue
            if row.get("establishment_type_group") != "All state-funded":
                continue
            if any(row.get(field) != "Total" for field in TOTAL_FIELDS):
                continue
            country = row.get("country_code") or ""
            if country != ENGLAND_CODE:
                raise ValueError(f"Unexpected country_code {country!r}")
            found += 1
            yield row
    if found != 8:
        raise ValueError(f"Expected 8 KS4 national total rows, got {found}")


def measure_fields(row: dict[str, str], column: str) -> tuple[str, str, float | None, str]:
    """Return period start, period end, value and observation status for one cell."""
    start, end = academic_year_bounds(row["time_period"])
    value, gap = published_number(row[column])
    status = gap or edition_status(row["version"])
    return start, end, value, status
