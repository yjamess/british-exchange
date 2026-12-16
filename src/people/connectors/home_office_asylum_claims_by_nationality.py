"""Home Office asylum claims by nationality of the claimant (PE-G2-02T).

Approach (plain language):
1. Pin the Home Office "Asylum - detailed datasets" workbook (YE September 2026,
   12.7 MB). Its long table ``Data_Asy_D01`` has one row per quarter x nationality
   x region x age x sex x applicant type x UASC x location of claim, with the
   number of claims in ``Claims``.
2. Add the rows up **here**, once, into one number per nationality and quarter.
   Main applicants and dependants are both kept, because the headline "people
   claiming asylum" in the summary tables counts both.
3. Add the quarters into calendar years and years ending September, the same
   periods the visas indicator uses, so the website never has to sum quarters.
4. Emit one observation per nationality x period with ``kind=all``.

Checks that the parse is right (each also in ``check_observations``):
- Every quarter's total equals the published pivot (Asy_D01, 2024 Q4 to 2026 Q3).
- YE September 2026 equals the headline "People claiming asylum" in the summary
  tables (73,589). Applicant types and breakdowns are summed without double
  counting: the long table has no subtotal rows after 2009.

Things this keeps honest (each also in the manifest caveats):
- The unit is **people claiming asylum**, not grants or decisions, and a claim is
  not a grant of protection. Use the initial decisions table for outcomes.
- Nationality is the claimant's stated nationality, not country of birth.
- A nationality with no claims in a period is absent, not zero.
- Periods from 2026 Q1 onwards are provisional (as the visas indicator).

Run::

    uv run python -m people.connectors.home_office_asylum_claims_by_nationality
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

INDICATOR_ID = "home-office-asylum-claims-by-nationality"
UNIT = "people claiming asylum"
SOURCE_LANDING = (
    "https://www.gov.uk/government/statistical-data-sets/"
    "immigration-system-statistics-data-tables#asylum"
)
RELEASE_LANDING = (
    "https://www.gov.uk/government/statistics/"
    "immigration-system-statistics-year-ending-september-2026"
)
OFFICIAL_RELEASE_DATE = "2026-11-26"
SOURCE_VERSION = "Immigration system statistics YE Sep 2026 (Nov 2026), asylum detailed datasets"
NOTION_URL = "https://app.notion.com/p/42a65471768581acb99de9731752add8"
UK_CODE = "K02000001"
UK_LABEL = "United Kingdom"
RAW_DIR = "raw/2026-12-02"

WORKBOOK = "asylum-claims-datasets-sep-2026.xlsx"
WORKBOOK_URL = (
    "https://assets.publishing.service.gov.uk/media/"
    "6afd7a71f24e0dfc46aa7f73/" + WORKBOOK
)
WORKBOOK_SHA256 = "0e691e88958be1b430a49e7db7fc5e054c5713619fef62be38f659d72e8c115e"
SHEET = "Data_Asy_D01"

# Same calendar years and years ending September as the visas indicator.
CALENDAR_YEARS = range(2014, 2026)
YE_SEP_YEARS = range(2015, 2027)
PROVISIONAL_FROM_YEAR = 2026

# Published pivot Asy_D01 (main applicants + dependants, grand total) for the last
# quarters, used as a per-quarter check.
PIVOT_QUARTER_TOTALS: dict[str, int] = {
    "2024 Q4": 30_151,
    "2025 Q1": 21_840,
    "2025 Q2": 27_369,
    "2025 Q3": 30_302,
    "2025 Q4": 22_400,
    "2026 Q1": 15_956,
    "2026 Q2": 17_233,
    "2026 Q3": 18_000,
}
# Headline "People claiming asylum", YE Sep 2026, from the summary tables (Asy_00a).
YE_SEP_2026_HEADLINE = 73_589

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
                status="provisional" if y >= PROVISIONAL_FROM_YEAR else "final",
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
    wanted = ("Year", "Quarter", "Nationality", "Region", "Applicant type", "Claims")
    index = {str(name).strip(): i for i, name in enumerate(header) if name is not None}
    missing = [name for name in wanted if name not in index]
    if missing:
        raise ValueError(f"{SHEET}: missing columns {missing}; found {sorted(index)}")
    return index


def read_claims(path: Path) -> tuple[dict[tuple[str, str], int], dict[str, str]]:
    """Sum claims by (nationality, quarter), main applicants and dependants together.

    Also returns the Home Office region of each nationality. Age, sex, UASC and
    location of claim are summed away, once each: the long table has no subtotal
    rows after 2009, so each claim is counted exactly once.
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

        claims: dict[tuple[str, str], int] = defaultdict(int)
        region_of: dict[str, str] = {}
        for row in rows:
            if not row or row[col["Quarter"]] is None:
                continue
            quarter = str(row[col["Quarter"]]).strip()
            if not _QUARTER_RE.match(quarter):
                raise ValueError(f"unexpected quarter label {quarter!r}")
            nationality = str(row[col["Nationality"]]).strip()
            count = row[col["Claims"]]
            if not isinstance(count, (int, float)):
                raise ValueError(f"non-numeric Claims {count!r} for {nationality}")
            region = str(row[col["Region"]]).strip()
            if region_of.setdefault(nationality, region) != region:
                raise ValueError(f"{nationality}: region changes between rows")
            claims[(nationality, quarter)] += int(count)
    finally:
        workbook.close()
    return dict(claims), region_of


def quarter_totals(claims: dict[tuple[str, str], int]) -> dict[str, int]:
    """All nationalities added up, per quarter."""
    totals: dict[str, int] = defaultdict(int)
    for (_nationality, quarter), n in claims.items():
        totals[quarter] += n
    return dict(totals)


def _safe(text: str) -> str:
    """Notes are ``key=value;`` pairs, so values may not contain ``;`` or ``=``."""
    if ";" in text or "=" in text:
        raise ValueError(f"unsafe character in note value {text!r}")
    return text


def build_observations(
    claims: dict[tuple[str, str], int], region_of: dict[str, str]
) -> list[Observation]:
    """One observation per nationality x period that has claims in its quarters."""
    observations: list[Observation] = []
    for period in build_periods():
        for nationality in sorted(region_of):
            present = [
                claims[(nationality, q)]
                for q in period.quarters
                if (nationality, q) in claims
            ]
            if not present:
                continue
            country = country_for_home_office(nationality)
            value = sum(present)
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=period.start,
                    period_end=period.end,
                    geography_code=UK_CODE,
                    geography_label=UK_LABEL,
                    value=float(value),
                    unit=UNIT,
                    observation_status=period.status,
                    source_version=SOURCE_VERSION,
                    notes=(
                        "series=HO-ISS-Asy_D01; source_table=Data_Asy_D01; "
                        f"nationality={_safe(nationality)}; "
                        f"country={_safe(country.name)}; "
                        f"iso3={country.iso3 or ''}; "
                        f"region={_safe(region_of[nationality])}; "
                        "kind=all; event=claim; applicant_type=main_and_dependant; "
                        f"period_type={period.period_type}; "
                        f"period_label={period.label}; "
                        "measure_type=administrative"
                    ),
                )
            )
    return observations


def check_observations(
    observations: list[Observation], claims: dict[tuple[str, str], int]
) -> None:
    """Fail loudly if the parse does not match what the Home Office printed."""
    if not observations:
        raise ValueError("no observations parsed")

    identities = [(o.notes, o.period_end) for o in observations]
    if len(set(identities)) != len(identities):
        raise ValueError("duplicate observation identity found")

    # Every quarter the published pivot prints must match the sum of the rows.
    totals = quarter_totals(claims)
    for quarter, expected in PIVOT_QUARTER_TOTALS.items():
        if totals.get(quarter) != expected:
            raise ValueError(f"{quarter}: {totals.get(quarter)} != pivot {expected:,}")

    # The YE Sep 2026 headline is the sum of its four quarters, and must equal the summary.
    ye_2026 = sum(o.value or 0.0 for o in observations
                  if o.period_end == "2026-09-30" and "period_type=year_ending" in o.notes)
    if ye_2026 != float(YE_SEP_2026_HEADLINE):
        raise ValueError(f"YE Sep 2026: {ye_2026:,.0f} != headline {YE_SEP_2026_HEADLINE:,}")


TRANSFORMATIONS = (
    "Read Data_Asy_D01 by header text. Sum Claims by nationality and quarter over "
    "applicant type (main applicant and dependant), age, sex, UASC and location of "
    "claim. Add quarters into calendar years 2014-2025 and years ending September "
    "2015-2026 (October to September). Match each published nationality name to a "
    "country and map code by hand (home_office_nationality_names.py). notes carry "
    "nationality, country, iso3, region, kind, period_type and period_label."
)

CAVEATS = (
    "Unit is people claiming asylum (main applicants and dependants), not grants, "
    "decisions or people granted protection. A claim is not a grant of protection; "
    "use the initial decisions dataset (Asy_D02) for outcomes. Nationality is the "
    "claimant's stated nationality, not country of birth. A nationality with no "
    "claims in a period is absent, not zero. Periods including 2026 Q1 or later are "
    "provisional. Stateless includes people recognised as stateless, including "
    "Kuwaiti Bidoon (publisher note 7). 'Other and unknown', 'Stateless', 'Refugee', "
    "'British overseas citizens', 'Former Yugoslavia' and 'Serbia and Montenegro' are "
    "not countries on today's map: they are kept in tables and totals and never drawn. "
    "Claims from 2001 to 2013 are in the source but not kept here. Do not compare with "
    "ONS LTIM nationality counts or Home Office visa grants: different unit, event and "
    "definition of who is counted."
)


class HomeOfficeAsylumClaimsByNationalityConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=300.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=INDICATOR_ID,
            title="Home Office asylum claims by nationality",
            sector="people-society",
            publisher="Home Office",
            source_url=SOURCE_LANDING,
            series_id="ISS Asy_D01 / Data_Asy_D01 (YE Sep 2026)",
            geography="United Kingdom (administrative)",
            frequency="annual (+ YE September)",
            unit=UNIT,
            definition=(
                "People claiming asylum (main applicants and dependants) by stated "
                "nationality, as calendar years 2014-2025 and years ending September "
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
                f"Pinned YE September 2026 asylum detailed dataset released "
                f"{OFFICIAL_RELEASE_DATE}. Data from 2026 Q1 onwards are provisional."
            ),
            related_indicator_ids=[
                "home-office-immigration-system",
                "home-office-visas-by-nationality",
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
        claims, region_of = read_claims(self.data_root / evidence[0].path)
        observations = build_observations(claims, region_of)
        check_observations(observations, claims)
        return observations


def main() -> None:
    connector = HomeOfficeAsylumClaimsByNationalityConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    nationalities = {
        o.notes.split("nationality=")[1].split(";")[0] for o in observations
    }
    print(f"{INDICATOR_ID}: wrote {len(observations)} observations")
    print(f"nationalities: {len(nationalities)}")
    print(f"YE Sep 2026 total: {YE_SEP_2026_HEADLINE:,} (matches summary headline)")
    print(f"sha256 {evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
