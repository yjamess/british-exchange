"""Shared pin for DfE pupil absence, autumn and spring terms, England.

The Statistics API absence datasets stop at the full academic year 2024/25
(published 26 March 2026). The latest accredited release is autumn and spring
2025/26 (15 October 2026) and those files are not API-enabled, so this pin is
the data-catalogue CSV for "Absence by geographic level — autumn and spring
terms combined".

Overall absence is a session rate. Persistent absence is the share of
enrolments missing 10% or more of sessions. They are separate indicators.
The 50% severe-absence rate in the same file is not either indicator.
Full-year rates are not spliced onto this autumn-and-spring series.
"""

from __future__ import annotations

import csv
from pathlib import Path

from britain_exchange.observation import Observation

from ._ees import (
    ENGLAND_CODE,
    ENGLAND_LABEL,
    academic_year_bounds,
    observation_notes,
    published_number,
    require_unique,
)

DATASET_ID = "b452323a-9c6c-4d24-929e-200b5a368116"
SOURCE_LANDING = (
    "https://explore-education-statistics.service.gov.uk/find-statistics/"
    "pupil-absence-in-schools-in-england/2025-26-autumn-and-spring-term"
)
PINNED_URL = (
    "https://explore-education-statistics.service.gov.uk/data-catalogue/"
    f"data-set/{DATASET_ID}/csv"
)
PINNED_RAW = "raw/2026-12-15/absence_autumn_spring_geographic.csv"
OFFICIAL_RELEASE_DATE = "2026-10-15"
SOURCE_VERSION = "Pupil absence in schools in England, autumn and spring 2025/26 (15 Oct 2026)"
EXPECTED_SHA256 = "41ac4dc6227db79c03ff71404b893e38d82195bf05dd25c55ecd4cd3c5af9680"

# Publisher phase labels kept as published. The primary-and-secondary roll-up
# is omitted: it excludes special schools and is not in the latest two years.
PHASES = (
    "Total",
    "State-funded primary",
    "State-funded secondary",
    "Special",
)
PUBLISHED_YEARS = (
    "201617",
    "201718",
    "201819",
    "202021",
    "202122",
    "202223",
    "202324",
    "202425",
    "202526",
)
GAP_YEAR = "201920"


def parse_absence(
    csv_path: Path,
    *,
    indicator_id: str,
    column: str,
    unit: str,
    series: str,
) -> list[Observation]:
    observations: list[Observation] = []
    seen: set[tuple[str, str]] = set()
    with csv_path.open(newline="", encoding="utf-8-sig") as handle:
        for row in csv.DictReader(handle):
            if row.get("geographic_level") != "National":
                continue
            if row.get("time_identifier") != "Autumn and spring term":
                raise ValueError(f"Unexpected time identifier {row.get('time_identifier')!r}")
            phase = row.get("education_phase") or ""
            if phase not in PHASES:
                continue
            country = row.get("country_code") or ""
            if country != ENGLAND_CODE:
                raise ValueError(f"Unexpected country_code {country!r}")
            year = row["time_period"]
            if year not in PUBLISHED_YEARS:
                raise ValueError(f"Unexpected absence year {year}")
            key = (year, phase)
            if key in seen:
                raise ValueError(f"Duplicate absence row {key}")
            seen.add(key)
            value, gap = published_number(row[column])
            start, end = academic_year_bounds(year)
            status = gap or "final"
            observations.append(
                Observation(
                    indicator_id=indicator_id,
                    period_start=start,
                    period_end=end,
                    geography_code=ENGLAND_CODE,
                    geography_label=ENGLAND_LABEL,
                    value=value,
                    unit=unit,
                    observation_status=status,
                    source_version=SOURCE_VERSION,
                    notes=observation_notes(
                        series=series,
                        phase=phase,
                        coverage="autumn_and_spring",
                        edition="final",
                    ),
                )
            )
    for phase in PHASES:
        if (GAP_YEAR, phase) in seen:
            continue
        start, end = academic_year_bounds(GAP_YEAR)
        observations.append(
            Observation(
                indicator_id=indicator_id,
                period_start=start,
                period_end=end,
                geography_code=ENGLAND_CODE,
                geography_label=ENGLAND_LABEL,
                value=None,
                unit=unit,
                observation_status="missing",
                source_version=SOURCE_VERSION,
                notes=observation_notes(
                    series=series,
                    phase=phase,
                    coverage="autumn_and_spring",
                    gap="not_in_file",
                ),
            )
        )
    require_unique(observations, indicator_id)
    if len(observations) != 40:
        raise ValueError(f"Expected 40 absence rows for {indicator_id}, got {len(observations)}")
    observations.sort(key=lambda obs: (obs.notes, obs.period_start))
    return observations
