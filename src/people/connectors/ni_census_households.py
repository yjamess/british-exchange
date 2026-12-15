"""Northern Ireland Census 2021 — households by size (MS-E02) and composition (MS-A26).

Approach (plain language):
1. Pin two NISRA Excel workbooks (one per table). Each workbook has one sheet per
   geography level (Northern Ireland, local government district, ward, ...).
2. On every sheet read only table "a" (counts). Table "b" holds percentages and
   is skipped, so only published counts become observations.
3. Turn each column heading into a short ``kind`` (``size_1``, ``one_person_66_plus``
   ...) with a lookup table. If NISRA ever renames or moves a column, the
   connector stops instead of silently mislabelling a number.

Census Day 2021 stocks for Northern Ireland only. The Scotland census is a
separate indicator (``scotland-census-households``); England and Wales are
``census-household-size`` and ``census-household-composition``. Never add the
nations together without labelling the census year and the producer.

Run (from ``src``)::

    uv run python -m people.connectors.ni_census_households
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._pinned import Pin, PinnedConnector, clean_label, notes_line, require
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "ni-census-households"
SOURCE_VERSION = "NI Census 2021 MS-E02 / MS-A26 (NISRA)"
PERIOD = "2021-03-21"
NOTION_URL = "https://app.notion.com/p/42a654717685812bbfe8e781a9d717a5"
LICENCE = "Open Government Licence v3.0"
PUBLISHER = "Northern Ireland Statistics and Research Agency"

LANDING_E02 = (
    "https://www.nisra.gov.uk/publications/"
    "census-2021-main-statistics-housing-and-accommodation-tables"
)
LANDING_A26 = (
    "https://www.nisra.gov.uk/publications/"
    "census-2021-main-statistics-demography-tables-household-relationships"
)

PIN_E02 = Pin(
    url="https://www.nisra.gov.uk/system/files/statistics/census-2021-ms-e02.xlsx",
    raw_path="raw/2026-12-02/census-2021-ms-e02.xlsx",
    sha256="5fefe7dff51e1a2701ba6e08ef3ecfc84d0e4c8c3e7f84cb2f68d258a706981b",
    release_date="2022-09-22",  # NISRA page "Date published"; file updated 2023-11-30
)
PIN_A26 = Pin(
    url="https://www.nisra.gov.uk/system/files/statistics/census-2021-ms-a26.xlsx",
    raw_path="raw/2026-12-02/census-2021-ms-a26.xlsx",
    sha256="b62fd9042e0e834c58be7500f0c7ef6bae7bab28fcb34c1e164705f9ff46c8a2",
    # NISRA page "Date published" (the workbook cover says 2023-03-21); corrected 2023-09-07
    release_date="2023-03-16",
)

# Sheet name in the workbook -> geo_level used in observations.
SHEET_LEVELS: dict[str, str] = {
    "NI": "country",
    "LGD": "lgd",
    "DEA": "dea",
    "Ward": "ward",
    "Settlement": "settlement",
    "SDZ": "sdz",
    "DZ": "dz",
}

UNIT_HOUSEHOLDS = "households"
UNIT_RESIDENTS = "persons (usual residents)"
UNIT_AVERAGE = "persons per household"

# Published column heading (after clean_label) -> (kind, unit). MS-E02.
E02_COLUMNS: dict[str, tuple[str, str]] = {
    "All households": ("total", UNIT_HOUSEHOLDS),
    "Households: 1 person": ("size_1", UNIT_HOUSEHOLDS),
    "Households: 2 people": ("size_2", UNIT_HOUSEHOLDS),
    "Households: 3 people": ("size_3", UNIT_HOUSEHOLDS),
    "Households: 4 people": ("size_4", UNIT_HOUSEHOLDS),
    "Households: 5 people": ("size_5", UNIT_HOUSEHOLDS),
    "Households: 6 or more people": ("size_6_plus", UNIT_HOUSEHOLDS),
    "All usual residents: Resident in a household": (
        "residents_in_households",
        UNIT_RESIDENTS,
    ),
    "Average household size": ("average_size", UNIT_AVERAGE),
}

# MS-A26. Kind names match the Scotland connector where the definition is the same.
_SF = "Single family household: "
A26_COLUMNS: dict[str, tuple[str, str]] = {
    "All households": ("total", UNIT_HOUSEHOLDS),
    "One person household: Aged 66 and over": ("one_person_66_plus", UNIT_HOUSEHOLDS),
    "One person household: Other": ("one_person_under_66", UNIT_HOUSEHOLDS),
    _SF + "All aged 66 and over": ("one_family_all_66_plus", UNIT_HOUSEHOLDS),
    _SF + "Married or civil partnership couple: No children": (
        "married_couple_no_children",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Married or civil partnership couple: One dependent child": (
        "married_couple_one_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Married or civil partnership couple: Two or more dependent children": (
        "married_couple_two_plus_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Married or civil partnership couple: All children non-dependent": (
        "married_couple_non_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Cohabiting couple family: No children": (
        "cohabiting_couple_no_children",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Cohabiting couple family: One dependent child": (
        "cohabiting_couple_one_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Cohabiting couple family: Two or more dependent children": (
        "cohabiting_couple_two_plus_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Cohabiting couple family: All children non-dependent": (
        "cohabiting_couple_non_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Lone parent family (female): One dependent child": (
        "lone_parent_female_one_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Lone parent family (female): Two or more dependent children": (
        "lone_parent_female_two_plus_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Lone parent family (female): All children non-dependent": (
        "lone_parent_female_non_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Lone parent family (male): One dependent child": (
        "lone_parent_male_one_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Lone parent family (male): Two or more dependent children": (
        "lone_parent_male_two_plus_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Lone parent family (male): All children non-dependent": (
        "lone_parent_male_non_dep",
        UNIT_HOUSEHOLDS,
    ),
    _SF + "Other family composition": ("one_family_other", UNIT_HOUSEHOLDS),
    "Other household types: One dependent child": ("other_one_dep", UNIT_HOUSEHOLDS),
    "Other household types: Two or more dependent children": (
        "other_two_plus_dep",
        UNIT_HOUSEHOLDS,
    ),
    "Other household types: All in full-time education": (
        "other_all_students",
        UNIT_HOUSEHOLDS,
    ),
    "Other household types: All aged 66 and over": ("other_all_66_plus", UNIT_HOUSEHOLDS),
    "Other household types: Other family composition": ("other_other", UNIT_HOUSEHOLDS),
}


def _to_float(raw: object) -> float | None:
    """Excel cells here are numbers or numeric text. Anything else is not a count."""
    if isinstance(raw, bool) or raw is None or raw == "":
        return None
    try:
        return float(str(raw).replace(",", ""))
    except ValueError:
        return None


def parse_workbook(
    path: Path,
    *,
    table_id: str,
    columns: dict[str, tuple[str, str]],
) -> list[Observation]:
    """Read every geography sheet of one NISRA workbook (counts table only)."""
    workbook = load_workbook(path, data_only=True, read_only=True)
    out: list[Observation] = []
    try:
        for sheet_name, level in SHEET_LEVELS.items():
            if sheet_name not in workbook.sheetnames:
                continue  # MS-A26 has no DZ / SDZ / DEA sheets
            notes_cache: dict[str, str] = {}
            kinds_by_index: dict[int, tuple[str, str]] = {}
            in_counts = False
            for row in workbook[sheet_name].iter_rows(values_only=True):
                first = clean_label(row[0]) if row and row[0] is not None else ""
                if first.startswith(f"{table_id}a:"):
                    in_counts = True
                    continue
                if first.startswith(f"{table_id}b:"):
                    break  # percentages start here
                if not in_counts or not first:
                    continue
                if first == "Geography":
                    kinds_by_index = {}
                    for idx, heading in enumerate(row):
                        label = clean_label(heading)
                        if idx >= 2 and label:
                            if label not in columns:
                                raise ValueError(
                                    f"{path.name} sheet {sheet_name}: unexpected column "
                                    f"{label!r}"
                                )
                            kinds_by_index[idx] = columns[label]
                    continue
                code = str(row[1]).strip() if row[1] is not None else ""
                if not code:
                    continue
                for idx, (kind, unit) in kinds_by_index.items():
                    value = _to_float(row[idx] if idx < len(row) else None)
                    if kind not in notes_cache:
                        notes_cache[kind] = notes_line(
                            series=table_id,
                            kind=kind,
                            geo_level=level,
                            boundary_version="census2021",
                            measure_type="average" if kind == "average_size" else "stock",
                            census_day=PERIOD,
                            nation="northern_ireland",
                        )
                    out.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=PERIOD,
                            period_end=PERIOD,
                            geography_code=code,
                            geography_label=first,
                            value=value,
                            unit=unit,
                            observation_status="final" if value is not None else "missing",
                            source_version=SOURCE_VERSION,
                            notes=notes_cache[kind],
                        )
                    )
            if not kinds_by_index:
                raise ValueError(f"{path.name} sheet {sheet_name}: no header row found")
    finally:
        workbook.close()
    require(out, f"{INDICATOR_ID} {table_id}")
    return out


class NiCensusHouseholdsConnector(PinnedConnector):
    pins = (PIN_E02, PIN_A26)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Census households by size and composition (Northern Ireland)",
            sector="people-society",
            publisher=PUBLISHER,
            source_url=LANDING_E02,
            series_id="MS-E02 household size; MS-A26 household composition (Census 2021)",
            geography=(
                "Northern Ireland (country, 11 local government districts, 80 district "
                "electoral areas, 462 wards, 222 named settlements plus the ELSEWHERE IN "
                "NI row (not a place), 850 super data zones, 3,780 data zones; "
                "composition has no DEA, SDZ or DZ sheet)"
            ),
            frequency="census",
            unit="households",
            definition=(
                "Households in Northern Ireland with at least one usual resident on "
                "Census Day 2021 (21 March 2021), by number of usual residents (MS-E02: "
                "1 to 5 and 6 or more) and by household composition (MS-A26: one person, "
                "couple, lone parent and other households, by age and dependent "
                "children). MS-E02 also publishes usual residents living in households "
                "and the average household size. Counts of households, not dwellings, "
                "rooms or bedrooms."
            ),
            licence=LICENCE,
            agent_owner="people",
            connector_module="people.connectors.ni_census_households",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Read table a (counts) on every geography sheet of MS-E02 and MS-A26; "
                "skip table b (percentages). Units by kind: counts of households "
                "(unit=households) for every kind except residents_in_households "
                "(unit=persons (usual residents)) and average_size (unit=persons per "
                "household); the unit is the per-row unit column, never sum value "
                "across kinds. kind=total|size_1…size_6_plus|"
                "residents_in_households|average_size (series=MS-E02) and "
                "kind=total|one_person_*|married_couple_*|cohabiting_couple_*|"
                "lone_parent_*|other_* (series=MS-A26). nation=northern_ireland; "
                "boundary_version=census2021; no derived values; the published "
                "average household size is copied, not recomputed. kind="
                "one_person_under_66 is the published 'One person household: Other' "
                "(the only other group once 'Aged 66 and over' is taken out)."
            ),
            caveats=(
                "Northern Ireland Census 2021 (Census Day 21 March 2021, NISRA). Not "
                "comparable with the England and Wales Census 2021 tables (ONS, "
                "TS017 and TS003, same Census Day) or the Scotland Census 2022 tables "
                "(NRS, Census Day 20 March 2022) except where the definition is the "
                "same: only household sizes 1 to 5 line up (the top band is 6 or more "
                "here but 8 or more in England and Wales and in Scotland), and the "
                "composition groups differ (this table splits lone parents by sex and "
                "has an 'other family composition' group; students are 'all in "
                "full-time education'). Do not add the nations into a UK total without "
                "labelling the census years and producers. Disclosure control: MS-E02 "
                "and MS-A26 give different totals for the same geography (Northern "
                "Ireland 768,804 vs 768,808 households), so use each table's own total "
                "and never subtract one table from the other. Geographies are not "
                "nested (district electoral areas, wards and settlements overlap) and "
                "do not add up across levels; settlements exist only where 500 or more "
                "usual residents live and their counts are approximated from data zones "
                "and grid squares (NISRA notes 2 to 4 in MS-E02; 4 to 6 in MS-A26). The "
                "settlement sheet also has a catch-all row ELSEWHERE IN NI (code "
                "N11999999, stored as geo_level=settlement) for everyone outside a "
                "settlement of 500 or more usual residents: 161,748 households, 21% of "
                "Northern Ireland. It is not a place; do not rank or map it as a "
                "settlement. MS-A26 was corrected on 7 "
                "September 2023 (data corrections DC002 and DC003; the pinned file is "
                "the corrected version). Household size is not overcrowding or "
                "occupancy (Housing & Land owns those). The top band is 6 or more "
                "people (MS-E02) and the household-size mean cannot be worked out "
                "exactly from the bands; the published average household size is "
                "provided as its own row (kind=average_size)."
            ),
            revision_notes=(
                "MS-E02 first published 22 Sep 2022 (phase 1); data zone, super data zone "
                "and district electoral area sheets added 31 May 2023; ward and "
                "settlement sheets added in the 30 Nov 2023 re-issue. MS-A26: the NISRA "
                "page gives 16 Mar 2023 as the date published (the manifest date) and "
                "the workbook cover gives 21 Mar 2023 as first publication; corrected "
                "7 Sep 2023, ward and settlement sheets added 30 Nov 2023. Pinned files "
                "are the versions served on 2 Dec 2026 (HTTP Last-Modified 30 Nov 2023)."
            ),
            related_indicator_ids=[
                "census-household-size",
                "census-household-composition",
                "scotland-census-households",
            ],
            status_note=(
                "Loaded to Postgres as release 392 after Validation re-check "
                "2026-12-02 (13 pass / 1 warn; the ELSEWHERE IN NI row is not a place "
                "and must be excluded by code, N11999999)."
            ),
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        rows = parse_workbook(
            self.data_root / PIN_E02.raw_path, table_id="MS-E02", columns=E02_COLUMNS
        )
        rows += parse_workbook(
            self.data_root / PIN_A26.raw_path, table_id="MS-A26", columns=A26_COLUMNS
        )
        rows.sort(key=lambda o: (o.geography_code, o.notes))
        return rows

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        infos = (
            SourceInfo(
                PIN_E02.raw_path,
                "nisra-census2021-ms-e02",
                "Census 2021 MS-E02 Household size",
                LANDING_E02,
            ),
            SourceInfo(
                PIN_A26.raw_path,
                "nisra-census2021-ms-a26",
                "Census 2021 MS-A26 Household composition - households",
                LANDING_A26,
            ),
        )
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher=PUBLISHER,
            licence=LICENCE,
            evidence=evidence,
            infos=infos,
        )


def _lookup(rows: Sequence[Observation]) -> dict[tuple[str, str, str], float | None]:
    """(series, kind, geography_code) -> value, for the built-in checks."""
    out: dict[tuple[str, str, str], float | None] = {}
    for obs in rows:
        parts = dict(p.split("=", 1) for p in obs.notes.split("; "))
        out[(parts["series"], parts["kind"], obs.geography_code)] = obs.value
    return out


def run_checks(rows: Sequence[Observation]) -> list[str]:
    """Reconcile values to cells read from the raw workbooks; raise on any miss.

    Cell references are the raw Excel cells (sheet!cell) at the time of pinning.
    """
    by = _lookup(rows)
    ni = "N92000002"
    belfast = "N09000003"
    checks: list[tuple[str, float, float | None]] = [
        ("MS-E02 NI!C10 all households", 768_804.0, by[("MS-E02", "total", ni)]),
        ("MS-E02 NI!D10 one person", 234_649.0, by[("MS-E02", "size_1", ni)]),
        ("MS-E02 NI!J10 residents in households", 1_876_827.0,
         by[("MS-E02", "residents_in_households", ni)]),
        ("MS-E02 LGD!C12 Belfast households", 149_208.0, by[("MS-E02", "total", belfast)]),
        ("MS-A26 NI!C10 all households", 768_808.0, by[("MS-A26", "total", ni)]),
        ("MS-A26 NI!D10 one person 66+", 91_674.0, by[("MS-A26", "one_person_66_plus", ni)]),
        ("MS-A26 NI!E10 one person other", 142_975.0,
         by[("MS-A26", "one_person_under_66", ni)]),
        ("MS-A26 LGD!D12 Belfast one person 66+", 17_197.0,
         by[("MS-A26", "one_person_66_plus", belfast)]),
    ]
    lines: list[str] = []
    for label, expected, got in checks:
        if got is None or abs(got - expected) > 0.5:
            raise SystemExit(f"CHECK FAIL {label}: expected {expected}, got {got}")
        lines.append(f"ok  {label} = {got:,.0f}")

    # The size bands add up to the table's own total at Northern Ireland level.
    bands = sum(
        by[("MS-E02", k, ni)] or 0.0
        for k in ("size_1", "size_2", "size_3", "size_4", "size_5", "size_6_plus")
    )
    if bands != by[("MS-E02", "total", ni)]:
        raise SystemExit(f"CHECK FAIL size bands {bands} != total")
    lines.append(f"ok  MS-E02 NI size bands sum to total ({bands:,.0f})")

    # One-person households agree across the two tables (disclosure control aside).
    one_a26 = (by[("MS-A26", "one_person_66_plus", ni)] or 0.0) + (
        by[("MS-A26", "one_person_under_66", ni)] or 0.0
    )
    one_e02 = by[("MS-E02", "size_1", ni)] or 0.0
    if abs(one_a26 - one_e02) > 5:
        raise SystemExit(f"CHECK FAIL one-person households {one_a26} vs {one_e02}")
    lines.append(
        f"ok  one-person households MS-A26 {one_a26:,.0f} vs MS-E02 {one_e02:,.0f}"
    )

    # Published average = residents / households (tiny tolerance for rounding).
    avg = by[("MS-E02", "average_size", ni)] or 0.0
    calc = (by[("MS-E02", "residents_in_households", ni)] or 0.0) / (
        by[("MS-E02", "total", ni)] or 1.0
    )
    if abs(avg - calc) > 0.001:
        raise SystemExit(f"CHECK FAIL average size {avg} vs {calc}")
    lines.append(f"ok  average household size {avg:.3f} = residents / households")

    # The 11 district totals are close to, but not exactly, the national total.
    lgd_sum = sum(
        v or 0.0 for (s, k, c), v in by.items() if s == "MS-E02" and k == "total" and c.startswith("N09")
    )
    if abs(lgd_sum - 768_804.0) > 25:
        raise SystemExit(f"CHECK FAIL LGD totals sum {lgd_sum}")
    lines.append(f"ok  11 LGD totals sum to {lgd_sum:,.0f} (NI 768,804; disclosure control)")
    return lines


def main() -> None:
    connector = NiCensusHouseholdsConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    for line in run_checks(observations):
        print(line)
    missing = sum(1 for o in observations if o.observation_status == "missing")
    print(f"observations: {len(observations)} (missing: {missing})")
    for item in evidence:
        print(f"{item.path} sha256={item.checksum_sha256}")


if __name__ == "__main__":
    main()
