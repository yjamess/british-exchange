"""Home Office entry clearance visas granted, by nationality of the applicant.

Approach (plain language):
1. Pin the Home Office "Entry clearance visa applications and outcomes"
   workbook (YE September 2026, 33 MB). Its long table ``Data_Vis_D02`` has one
   row per quarter x nationality x visa type x applicant type x outcome.
2. Keep only outcome ``Issued`` -- those are the **grants**. Refused, withdrawn
   and lapsed are different events and are not mixed in.
3. Add the quarters up **here**, once, into calendar years and years ending
   September, so the website never has to sum quarters.
4. Emit one observation per nationality x route x period, where route is the
   Home Office visa group (work, study, family, visitor, other) plus ``all``.
   The route is written as ``kind=`` so the API can return one route at a time
   (``?category=work``); the largest route is about 5,000 rows.

Things this connector keeps honest (each also in the manifest caveats):
- The unit is **visa grants**, not people and not arrivals. One person can hold
  several grants, and a grant is not an arrival.
- Nationality of the applicant, not country of birth or residence.
- Grants include dependants where the route records them (work and study).
- A nationality that has no row for a route and period is left **absent**, not
  written as zero: the table lists only combinations that occurred.
- Visitor visas are about 76% of all grants. They are a separate route and are
  never hidden inside "other".
- Periods that include 2026 Q1 or later are provisional (publisher's note 1).

Python note: the aggregation uses ``collections.defaultdict`` so a missing key
starts at zero without an ``if`` check
(https://docs.python.org/3/library/collections.html#collections.defaultdict).

Run::

    uv run python -m people.connectors.home_office_visas_by_nationality
"""

from __future__ import annotations

import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import NamedTuple, Sequence

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation, ObservationStatus
from britain_exchange.paths import PEOPLE_DATA
from people.connectors.home_office_nationality_names import country_for_home_office

INDICATOR_ID = "home-office-visas-by-nationality"
UNIT = "visa grants"
SOURCE_LANDING = (
    "https://www.gov.uk/government/statistical-data-sets/"
    "immigration-system-statistics-data-tables#entry-clearance-visas"
)
RELEASE_LANDING = (
    "https://www.gov.uk/government/statistics/"
    "immigration-system-statistics-year-ending-september-2026"
)
OFFICIAL_RELEASE_DATE = "2026-11-26"
SOURCE_VERSION = "Immigration system statistics YE Sep 2026 (Nov 2026)"
NOTION_URL = "https://app.notion.com/429654717685816687ddcec9740e1882"
UK_CODE = "K02000001"
UK_LABEL = "United Kingdom"
RAW_DIR = "raw/2026-12-01"

WORKBOOK = "entry-clearance-visa-outcomes-datasets-sep-2026.xlsx"
WORKBOOK_URL = (
    "https://assets.publishing.service.gov.uk/media/"
    "6afd7db5df17de35d3a44e5f/" + WORKBOOK
)
WORKBOOK_SHA256 = "e43c612005bca999558b8f0b9eca069e7f9c316c77b50816b79171a81bd28004"
SHEET = "Data_Vis_D02"

# Home Office "Visa type group" -> route id used in notes.
ROUTE_BY_GROUP: dict[str, str] = {
    "Work": "work",
    "Study": "study",
    "Family": "family",
    "Visitor": "visitor",
    "Other": "other",
}
ROUTES: tuple[str, ...] = (*ROUTE_BY_GROUP.values(), "all")

# Calendar years 2014-2025 (2026 is incomplete) and years ending September
# 2015-2026. 2014 matches where the pinned summary table starts.
CALENDAR_YEARS = range(2014, 2026)
YE_SEP_YEARS = range(2015, 2027)
PROVISIONAL_FROM_YEAR = 2026  # "Data from 2026 Q1 onwards are provisional."

# YE September 2026, UK, all nationalities (Vis_01 of the pinned summary).
YE_SEP_2026_TOTALS: dict[str, int] = {
    "work": 229_637,
    "study": 338_019,
    "family": 55_687,
    "visitor": 2_240_271,
    "all": 2_931_854,  # "Total entry clearance visas"
}

_QUARTER_RE = re.compile(r"^(\d{4}) Q([1-4])$")


class Period(NamedTuple):
    """One output period and the quarters that make it up."""

    label: str
    period_type: str  # "calendar" | "year_ending"
    start: str
    end: str
    quarters: tuple[str, ...]
    status: ObservationStatus


def build_periods() -> list[Period]:
    """Calendar years and years ending September, with their quarters."""
    periods: list[Period] = []
    for y in CALENDAR_YEARS:
        periods.append(
            Period(
                label=str(y),
                period_type="calendar",
                start=f"{y}-01-01",
                end=f"{y}-12-31",
                quarters=tuple(f"{y} Q{q}" for q in (1, 2, 3, 4)),
                status="final",
            )
        )
    for y in YE_SEP_YEARS:
        periods.append(
            Period(
                label=f"Year ending September {y}",
                period_type="year_ending",
                start=f"{y - 1}-10-01",
                end=f"{y}-09-30",
                quarters=(f"{y - 1} Q4", f"{y} Q1", f"{y} Q2", f"{y} Q3"),
                status="provisional" if y >= PROVISIONAL_FROM_YEAR else "final",
            )
        )
    return periods


def _header_index(header: Sequence[object]) -> dict[str, int]:
    """Column positions by header text, so a reordered sheet fails loudly."""
    wanted = (
        "Quarter",
        "Nationality",
        "Region",
        "Visa type group",
        "Applicant type",
        "Case outcome",
        "Decisions",
    )
    index = {str(name).strip(): i for i, name in enumerate(header) if name is not None}
    missing = [name for name in wanted if name not in index]
    if missing:
        raise ValueError(f"{SHEET}: missing columns {missing}; found {sorted(index)}")
    return index


def read_issued(path: Path) -> tuple[dict[tuple[str, str, str], int], dict[str, str]]:
    """Sum ``Issued`` decisions by (nationality, route, quarter).

    Also returns the Home Office region of each nationality. Applicant types
    (main, dependant, all) are summed: for the published year ending
    September 2026 the sum over every nationality and route is 2,931,854, which
    equals the Home Office total in the summary table.
    """
    workbook = load_workbook(path, read_only=True, data_only=True)
    try:
        sheet = workbook[SHEET]
        rows = sheet.iter_rows(values_only=True)
        header: Sequence[object] | None = None
        for row in rows:
            if row and row[0] == "Year":
                header = row
                break
        if header is None:
            raise ValueError(f"{SHEET}: header row (first cell 'Year') not found")
        col = _header_index(header)

        grants: dict[tuple[str, str, str], int] = defaultdict(int)
        region_of: dict[str, str] = {}
        for row in rows:
            if not row or row[col["Quarter"]] is None:
                continue
            if row[col["Case outcome"]] != "Issued":
                continue
            quarter = str(row[col["Quarter"]]).strip()
            if not _QUARTER_RE.match(quarter):
                raise ValueError(f"unexpected quarter label {quarter!r}")
            nationality = str(row[col["Nationality"]]).strip()
            group = str(row[col["Visa type group"]]).strip()
            if group not in ROUTE_BY_GROUP:
                raise ValueError(f"unexpected visa type group {group!r}")
            count = row[col["Decisions"]]
            if not isinstance(count, (int, float)):
                raise ValueError(f"non-numeric Decisions {count!r} for {nationality}")
            region = str(row[col["Region"]]).strip()
            if region_of.setdefault(nationality, region) != region:
                raise ValueError(f"{nationality}: region changes between rows")
            grants[(nationality, ROUTE_BY_GROUP[group], quarter)] += int(count)
    finally:
        workbook.close()
    return dict(grants), region_of


def _safe(text: str) -> str:
    """Notes are ``key=value;`` pairs, so values may not contain ``;`` or ``=``."""
    if ";" in text or "=" in text:
        raise ValueError(f"unsafe character in note value {text!r}")
    return text


def build_observations(
    grants: dict[tuple[str, str, str], int], region_of: dict[str, str]
) -> list[Observation]:
    """One observation per nationality x route x period that has source rows."""
    observations: list[Observation] = []
    for period in build_periods():
        for nationality in sorted(region_of):
            country = country_for_home_office(nationality)
            per_route: dict[str, int] = {}
            for route in ROUTE_BY_GROUP.values():
                present = [
                    grants[(nationality, route, q)]
                    for q in period.quarters
                    if (nationality, route, q) in grants
                ]
                if present:
                    per_route[route] = sum(present)
            if per_route:
                per_route["all"] = sum(per_route.values())
            for route in ROUTES:
                if route not in per_route:
                    continue
                observations.append(
                    Observation(
                        indicator_id=INDICATOR_ID,
                        period_start=period.start,
                        period_end=period.end,
                        geography_code=UK_CODE,
                        geography_label=UK_LABEL,
                        value=float(per_route[route]),
                        unit=UNIT,
                        observation_status=period.status,
                        source_version=SOURCE_VERSION,
                        notes=(
                            "series=HO-ISS-Vis_D02; source_table=Vis_D02; "
                            f"nationality={_safe(nationality)}; "
                            f"country={_safe(country.name)}; "
                            f"iso3={country.iso3 or ''}; "
                            f"region={_safe(region_of[nationality])}; "
                            f"kind={route}; event=grant; "
                            f"period_type={period.period_type}; "
                            f"period_label={period.label}; "
                            "measure_type=administrative"
                        ),
                    )
                )
    return observations


def check_observations(observations: list[Observation]) -> None:
    """Fail loudly if the parse does not match what the Home Office printed."""
    if not observations:
        raise ValueError("no observations parsed")

    identities = [(o.notes, o.period_end) for o in observations]
    if len(set(identities)) != len(identities):
        raise ValueError("duplicate observation identity found")

    # Headline check: every nationality added up must equal the Home Office
    # summary total for the latest year ending September.
    for route, expected in YE_SEP_2026_TOTALS.items():
        total = sum(
            o.value or 0.0
            for o in observations
            if f"kind={route};" in o.notes
            and "period_type=year_ending" in o.notes
            and o.period_end == "2026-09-30"
        )
        if total != float(expected):
            raise ValueError(
                f"YE Sep 2026 {route}: {total:,.0f} != published {expected:,}"
            )

    # "Other" has no single published row in Vis_01 (it is several lines there),
    # so it is checked as the part of the total the four named routes leave.
    other = sum(
        o.value or 0.0
        for o in observations
        if "kind=other;" in o.notes
        and "period_type=year_ending" in o.notes
        and o.period_end == "2026-09-30"
    )
    if other != 68_240.0:
        raise ValueError(f"YE Sep 2026 other: {other:,.0f} != 68,240")


TRANSFORMATIONS = (
    "Read Data_Vis_D02 by header text. Keep Case outcome = Issued only (grants). "
    "Sum Decisions over applicant type (main applicant, dependant, all) by "
    "nationality, visa type group and quarter. Add quarters into calendar years "
    "2014-2025 and years ending September 2015-2026 (October to September). "
    "Route 'all' is the sum of the five published groups. Match each published "
    "nationality name to a country and map code by hand "
    "(home_office_nationality_names.py). notes carry nationality, country, iso3, "
    "region, kind (the route), period_type and period_label."
)

CAVEATS = (
    "Unit is visa grants, not people and not arrivals; one person can hold more "
    "than one grant and a grant is not an arrival. Nationality is the applicant's "
    "nationality, not country of birth. Grants include dependants where the route "
    "records them (work and study). Issued is the only outcome kept; refused, "
    "withdrawn and lapsed are not included. A nationality with no row for a route "
    "and period is absent, not zero. Visitor visas are about three quarters of all "
    "grants and are a separate route. Periods including 2026 Q1 or later are "
    "provisional. 'Hong Kong' includes some British Nationals (Overseas) "
    "(publisher note 13). 'Other and unknown', 'Stateless', 'Refugee', 'British "
    "overseas citizens', 'Former Yugoslavia' and 'Serbia and Montenegro' are not "
    "countries on today's map: they are kept in tables and totals and never drawn. "
    "Do not compare with ONS LTIM nationality counts: different unit, different "
    "event, different definition of who is counted."
)


class HomeOfficeVisasByNationalityConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=300.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=INDICATOR_ID,
            title="Home Office entry clearance visas granted by nationality",
            sector="people-society",
            publisher="Home Office",
            source_url=SOURCE_LANDING,
            series_id="ISS Vis_D02 / Data_Vis_D02 (YE Sep 2026)",
            geography="United Kingdom (administrative)",
            frequency="annual (+ YE September)",
            unit=UNIT,
            definition=(
                "Entry clearance visas granted (outcome 'Issued') by nationality of "
                "the applicant and visa type group (work, study, family, visitor, "
                "other), as calendar years 2014-2025 and years ending September "
                "2015-2026. Administrative events, not long-term international "
                "migration estimates."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module=__name__,
            curated_path="curated/observations.csv",
            update_cadence="quarterly (Immigration system statistics)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=TRANSFORMATIONS,
            caveats=CAVEATS,
            revision_notes=(
                f"Pinned YE September 2026 detailed dataset released "
                f"{OFFICIAL_RELEASE_DATE}. Data from 2026 Q1 onwards are provisional."
            ),
            related_indicator_ids=[
                "home-office-immigration-system",
                "ltim-migration-by-nationality",
            ],
            status_note=f"Release page: {RELEASE_LANDING}",
        )

    def ensure_pins(self) -> list[RawEvidence]:
        rel = f"{RAW_DIR}/{WORKBOOK}"
        path = self.data_root / rel
        if path.is_file():
            digest = sha256_file(path)
        else:
            result = self.fetch_url(
                WORKBOOK_URL, rel, official_release_date=OFFICIAL_RELEASE_DATE
            )
            digest = result.evidence.checksum_sha256
        if digest != WORKBOOK_SHA256:
            raise RuntimeError(
                f"Checksum mismatch for {WORKBOOK}: expected {WORKBOOK_SHA256}, "
                f"got {digest}"
            )
        return [
            RawEvidence(
                path=rel,
                retrieved_at=datetime.now(timezone.utc).isoformat(),
                checksum_sha256=digest,
                content_type=(
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                ),
                official_release_date=OFFICIAL_RELEASE_DATE,
                source_url=WORKBOOK_URL,
            )
        ]

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        grants, region_of = read_issued(self.data_root / evidence[0].path)
        return build_observations(grants, region_of)


def main() -> None:
    connector = HomeOfficeVisasByNationalityConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    check_observations(observations)
    connector.write_hand_off(evidence, observations)

    nationalities = {
        o.notes.split("nationality=")[1].split(";")[0] for o in observations
    }
    print(f"{INDICATOR_ID}: wrote {len(observations)} observations")
    print(f"nationalities: {len(nationalities)}")
    for route, expected in YE_SEP_2026_TOTALS.items():
        print(f"  YE Sep 2026 {route}: {expected:,} (matches Home Office total)")
    print(f"sha256 {evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
