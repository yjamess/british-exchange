"""Census 2021 household composition, extended splits (England and Wales stocks).

Approach (plain language):
Release 362 (``census_household_composition``) only publishes the headline
TS003 categories. This connector adds the deeper splits from three official
tables, without touching release 362:

1. **TS003** (the zip already pinned for release 362, copied, not downloaded
   again): the other 15-category columns - couples with no children, with
   dependent children, or with only non-dependent children; lone parents;
   "other related" households; other households with dependent children;
   one-person households under 66; single-family households aged 66+.
2. **RM006**: household type by the age of the youngest dependent child.
3. **RM197**: multi-generational households (summed over the four tenure
   cells, because the table only publishes the count by tenure).

RM006 and RM197 are not in the Nomis bulk list (it only holds TS tables), so
they are downloaded from the ONS file store. They exist only for local
authorities (no country or region rows), so those rows are ``geo_level=la``.

Everything is a Census Day stock of households. ``[x]`` or blank cells are
skipped (not turned into zeros). Derived rows (sums) say so in ``notes``.

Pattern: https://docs.python.org/3/library/csv.html
"""

from __future__ import annotations

import csv
import time
import zipfile
from io import StringIO
from pathlib import Path
from typing import Sequence

import httpx

from britain_exchange.connector import FetchResult
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._pinned import (
    NOT_PUBLISHED_FLAGS,
    Pin,
    PinnedConnector,
    notes_line,
    require,
    to_number,
)
from .census_household_composition import MEMBERS as TS003_MEMBERS
from ._source_register import SourceInfo, write_source_register
from .census_household_composition import _geo_level

INDICATOR_ID = "census-household-composition-extended"
SOURCE_LANDING = "https://www.ons.gov.uk/datasets/TS003"
NOTION_URL = "https://app.notion.com/p/42a654717685815eb20be5f185ba7a33"
SOURCE_VERSION = "Census 2021 TS003 v1 + RM006 v1 + RM197 v1"
PERIOD = "2021-03-21"
UNIT = "households"
BOUNDARY = "census2021"

# TS003: copied from the release 362 pin (same file, same checksum).
TS003_PIN = Pin(
    url="https://www.nomisweb.co.uk/output/census/2021/census2021-ts003.zip",
    raw_path="raw/2026-12-02/census2021-ts003.zip",
    sha256="86f1a4097a2e1cd69e162cd5d36f75ce2f23c05e5da70a81075e36fbde9c92f1",
    release_date="2022-12-13",  # ONS API release_date, version 1; zip "Issued:"
    content_type="application/zip",
    copy_from=PEOPLE_DATA
    / "census-household-composition"
    / "raw/2026-12-01/census2021-ts003.zip",
)
RM006_PIN = Pin(
    url="https://download.ons.gov.uk/downloads/datasets/RM006/editions/2021/versions/1.csv",
    raw_path="raw/2026-12-02/RM006-2021-1.csv",
    sha256="cce89dde16be72683c0560ea4610071e06e1418fd0cf3842e6f6ed299f09a21c",
    release_date="2023-04-25",  # ONS API release_date, version 1; txt "Issued:"
    content_type="text/csv",
)
RM197_PIN = Pin(
    url="https://download.ons.gov.uk/downloads/datasets/RM197/editions/2021/versions/1.csv",
    raw_path="raw/2026-12-02/RM197-2021-1.csv",
    sha256="002f93374606741788866a2f29efc7935d1486b62edb3c78d91e333148e98fbe",
    release_date="2023-04-25",  # ONS API release_date, version 1; txt "Issued:"
    content_type="text/csv",
)

# ---- TS003 -----------------------------------------------------------------
# (kind, column text after "Household composition: "). The kind names for the
# categories release 362 already has are NOT repeated here except ``total``
# (so this indicator has its own denominator).
_P = "Household composition: "
_SF = "Single family household: "
TS003_KINDS: tuple[tuple[str, str], ...] = (
    ("total", "Total"),
    ("one_person_under_66", "One person household: Other"),  # ONS label "Other"
    ("single_family_66_plus", _SF + "All aged 66 years and over"),
    ("married_no_children", _SF + "Married or civil partnership couple: No children"),
    (
        "married_dependent_children",
        _SF + "Married or civil partnership couple: Dependent children",
    ),
    (
        "married_non_dependent_children",
        _SF + "Married or civil partnership couple: All children non-dependent",
    ),
    ("cohabiting_no_children", _SF + "Cohabiting couple family: No children"),
    (
        "cohabiting_dependent_children",
        _SF + "Cohabiting couple family: With dependent children",
    ),
    (
        "cohabiting_non_dependent_children",
        _SF + "Cohabiting couple family: All children non-dependent",
    ),
    (
        "lone_parent_dependent_children",
        _SF + "Lone parent family: With dependent children",
    ),
    (
        "lone_parent_non_dependent_children",
        _SF + "Lone parent family: All children non-dependent",
    ),
    # Version 1 files this under single family; version 4 under "Other
    # household types: Other related household". Same values.
    (
        "other_related_household",
        _SF + "Other single family household: Other family composition",
    ),
    ("other_household_dependent_children", "Other household types: With dependent children"),
    (
        "other_household_students_or_66_plus",
        "Other household types: Other, including all full-time students and "
        "all aged 66 years and over",
    ),
)
# The four cells that together are "households with dependent children".
DEPENDENT_CHILDREN_KINDS: tuple[str, ...] = (
    "married_dependent_children",
    "cohabiting_dependent_children",
    "lone_parent_dependent_children",
    "other_household_dependent_children",
)

# ---- RM006 -----------------------------------------------------------------
# ONS code -> our label. Code "-8" ("Does not apply") is skipped.
RM006_AGE: dict[str, str] = {
    "0": "none",  # no dependent children in household
    "1": "0_4",
    "2": "5_9",
    "3": "10_15",
    "4": "16_18",
}
RM006_TYPE: dict[str, str] = {
    "1": "one_person",
    "2": "married_or_civil_couple",
    "3": "cohabiting_couple",
    "4": "lone_parent",
    "5": "multi_person",
}

OBS_COLUMN = "Observation"
LA_COL = "Lower tier local authorities Code"
LA_NAME_COL = "Lower tier local authorities"


def _make_observation(
    *,
    code: str,
    label: str,
    value: float | None,
    flag: str = "",
    **note_fields: object,
) -> Observation:
    """Build one observation. ``note_fields`` become the ``key=value`` notes."""
    notes = notes_line(
        **note_fields,
        geo_level=_geo_level(code),
        boundary_version=BOUNDARY,
        measure_type="stock",
        census_day=PERIOD,
        unit=UNIT,
        gap=flag,
    )
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=PERIOD,
        period_end=PERIOD,
        geography_code=code,
        geography_label=label,
        value=value,
        unit=UNIT,
        observation_status="final" if value is not None else "missing",
        source_version=SOURCE_VERSION,
        notes=notes,
    )


def parse_ts003(zip_path: Path) -> list[Observation]:
    """Extra TS003 columns for country, region and LTLA (wide CSV, one row per place)."""
    out: list[Observation] = []
    with zipfile.ZipFile(zip_path) as archive:
        for member, want_level in TS003_MEMBERS:
            text = archive.read(member).decode("utf-8-sig")
            for row in csv.DictReader(StringIO(text)):
                code = (row.get("geography code") or "").strip()
                if not code or _geo_level(code) != want_level:
                    continue
                label = (row.get("geography") or "").strip()
                values: dict[str, float] = {}
                for kind, suffix in TS003_KINDS:
                    value, flag = to_number(row.get(f"{_P}{suffix}; measures: Value"))
                    if flag in NOT_PUBLISHED_FLAGS:
                        continue
                    if value is not None:
                        values[kind] = value
                    out.append(
                        _make_observation(
                            code=code, label=label, value=value, flag=flag,
                            series="TS003", kind=kind,
                        )
                    )
                # Derived headline: all four "dependent children" cells added up.
                if all(k in values for k in DEPENDENT_CHILDREN_KINDS):
                    out.append(
                        _make_observation(
                            code=code, label=label,
                            value=sum(values[k] for k in DEPENDENT_CHILDREN_KINDS),
                            series="TS003", kind="with_dependent_children",
                            derived="sum_of_4_ts003_dependent_children_cells",
                        )
                    )
    require(out, "TS003 extended")
    return out


def parse_rm006(csv_path: Path) -> list[Observation]:
    """RM006: household type x age of youngest dependent child (LTLA only)."""
    out: list[Observation] = []
    totals: dict[str, float] = {}
    names: dict[str, str] = {}
    text = csv_path.read_text(encoding="utf-8-sig")
    for row in csv.DictReader(StringIO(text)):
        age = RM006_AGE.get(row["Dependent children in household and their age (B) (6 categories) Code"])
        hh_type = RM006_TYPE.get(row["Household type (6 categories) Code"])
        if age is None or hh_type is None:  # "Does not apply" structural rows
            continue
        code = row[LA_COL].strip()
        names[code] = row[LA_NAME_COL].strip()
        value, flag = to_number(row[OBS_COLUMN])
        if flag in NOT_PUBLISHED_FLAGS:
            continue
        if value is not None:
            totals[code] = totals.get(code, 0.0) + value
        out.append(
            _make_observation(
                code=code, label=names[code], value=value, flag=flag,
                series="RM006", kind="hh_type_by_youngest_child",
                hh_type=hh_type, age=age,
            )
        )
    for code, total in totals.items():
        out.append(
            _make_observation(
                code=code, label=names[code], value=total,
                series="RM006", kind="total",
                derived="sum_of_25_rm006_cells",
            )
        )
    require(out, "RM006")
    return out


def parse_rm197(csv_path: Path) -> list[Observation]:
    """RM197: multi-generational households by tenure, summed to a total per LTLA.

    ONS publishes the 2-category flag as "Is a multi-generational household"
    (code 1) and "Does not apply" (code -8). The -8 cells are the *other*
    households, not blanks: the eight cells add up to roughly the TS003 total.
    """
    multi: dict[str, float] = {}
    others: dict[str, float] = {}
    names: dict[str, str] = {}
    text = csv_path.read_text(encoding="utf-8-sig")
    for row in csv.DictReader(StringIO(text)):
        if row["Tenure of household (5 categories) Code"] == "-8":
            continue  # structural zero row
        code = row[LA_COL].strip()
        names[code] = row[LA_NAME_COL].strip()
        value, flag = to_number(row[OBS_COLUMN])
        if value is None:
            if flag in NOT_PUBLISHED_FLAGS:
                continue
            raise ValueError(f"RM197 unexpected symbol [{flag}] for {code}")
        bucket = multi if row["Multiple generations in household (2 categories) Code"] == "1" else others
        bucket[code] = bucket.get(code, 0.0) + value
    out: list[Observation] = []
    for code in sorted(multi):
        derived = "sum_of_4_rm197_tenure_cells"
        out.append(
            _make_observation(
                code=code, label=names[code], value=multi[code],
                series="RM197", kind="multigenerational", derived=derived,
            )
        )
        out.append(
            _make_observation(
                code=code, label=names[code], value=multi[code] + others[code],
                series="RM197", kind="total",
                derived="sum_of_8_rm197_tenure_cells",
            )
        )
    require(out, "RM197")
    return out


class CensusHouseholdCompositionExtendedConnector(PinnedConnector):
    pins = (TS003_PIN, RM006_PIN, RM197_PIN)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def fetch_url(
        self, url: str, relative_raw_path: str, *, official_release_date: str = ""
    ) -> FetchResult:
        """Download once; on a network error wait 5 seconds and retry once."""
        try:
            return super().fetch_url(
                url, relative_raw_path, official_release_date=official_release_date
            )
        except httpx.HTTPError:
            time.sleep(5)
            return super().fetch_url(
                url, relative_raw_path, official_release_date=official_release_date
            )

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Census household composition: extended splits (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="TS003 + RM006 + RM197 Census 2021",
            geography=(
                "England and Wales: country, region and LTLA for TS003 rows; "
                "LTLA only for RM006 and RM197 rows"
            ),
            frequency="census",  # same value as the other census indicators
            unit=UNIT,
            definition=(
                "Households on Census Day 2021 split by family type and children "
                "(TS003 15-category composition), by household type and the age "
                "of the youngest dependent child (RM006), and the count of "
                "multi-generational households (RM197). Stocks of households - "
                "not LFS survey estimates and not dwelling tenure."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.census_household_composition_extended",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "TS003: parse extra columns of the country, region and LTLA CSVs "
                "already pinned for release 362; derived kind=with_dependent_children "
                "is the sum of four TS003 cells. RM006: skip 'Does not apply' rows; "
                "hh_type= and age= note keys; derived kind=total is the sum of the "
                "25 cells. RM197: kind=multigenerational is the sum of the four "
                "tenure cells, kind=total the sum of all eight. Cells marked [x] or "
                "blank are skipped, never turned into zero. Release 362 is not "
                "changed."
            ),
            caveats=(
                "England and Wales only. Totals do not add up across geographies "
                "(ONS disclosure control: record swapping and small count "
                "perturbation); use each place's own total, never sum or subtract "
                "across places or across tables (TS003, RM006 and RM197 totals "
                "differ slightly for the same place). The one-person count in "
                "this file (RM006 household type 'one person') differs from "
                "TS017 at 111 of 331 LTLAs (by up to 4). The TS003 'one person "
                "household' count, which is in release 362 "
                "(census-household-composition) and not in this file, differs "
                "from TS017 at 49 of 343 geography codes (by up to 3); that "
                "comparison applies to release 362 only. RM006 household type "
                "is NOT the TS003 composition. For England and Wales, RM006 "
                "'married or civil couple household' is 10,296,799 and the "
                "TS003 married couple family count is 7,516,491. The main "
                "reason is that TS003 puts 2,283,288 'single family household: "
                "all aged 66 years and over' households in a category of their "
                "own, while RM006 keeps them under couples. ONS also classifies "
                "a multi-family household in RM006 by priority (married, civil "
                "partnership, cohabiting, lone parent; a family with dependent "
                "children first). Never mix the two. "
                "RM006 age is the youngest dependent child; the number of "
                "dependent children (1, 2, 3 or more) is not in any of these "
                "tables (it is in the separate indicator "
                "households-with-dependent-children-census-2021). People aged "
                "66 and over in 'other' households cannot be "
                "separated: TS003 merges them with full-time student households. "
                "RM006 shows non-zero counts of one-person households with "
                "dependent children: 603 cells holding 3,597 households in "
                "total, up to 207 in West Suffolk (age 0 to 4), with 111 in "
                "Tendring and 98 in South Cambridgeshire; these are counts as "
                "published, not adjusted here. ONS documents a cluster of "
                "'child-only households' in 'Demography and migration quality "
                "information for Census 2021' (section 'Child-only "
                "households', last revised 6 September 2023): \"Where needed, "
                "we have made national adjustments for children aged 0 to 2 "
                "years. This is because people completing the census often "
                "forget to add their babies. The estimates are still valid, "
                "however, in some instances the data are showing a "
                "higher-than-expected number of child-only households. This is "
                "clustered to the East of England and affects the household "
                "reference person, sex and resident age. In some cases, this "
                "is correct for example where a child is the usual resident "
                "born in the UK but has parents who are short-term "
                "residents.\" That page does not name RM006 or any place, and "
                "this file does not test the explanation. RM197 "
                "multi-generational means more than two "
                "generations of the same family in one household; the 'does not "
                "apply' cells are read as the other households (they sum to the "
                "TS003 total within a few households). RM006 and RM197 have only "
                "local authority rows; they are not in the Nomis bulk files and "
                "come from the ONS file store. TS003 'other related household' is "
                "filed under single family household in version 1 and under "
                "'other household types' in version 4 (same values). Versions: "
                "all pins are ONS version 1. TS003 pin is release date "
                "2022-12-13; latest is version 4 (2023-11-16). RM006 pin is "
                "release date 2023-04-25 and version 1 is the latest. RM197 pin "
                "is release date 2023-04-25; latest is version 2 (2023-04-28), "
                "whose CSV has the same SHA-256 as the version 1 download "
                "(identical numbers). ONS lists no alerts or changes for any."
            ),
            revision_notes=(
                "TS003 version 1 (copied from the release 362 pin), RM006 version "
                "1 and RM197 version 1 from the ONS file store."
            ),
            related_indicator_ids=[
                "census-household-composition",
                "census-household-size",
                "families-dependent-children",
                "living-alone-by-age-sex",
            ],
            status_note=(
                "Scoping to Ingesting build, not Ready: needs Validation and "
                "cloud load. The split by number of dependent children (1, 2 and "
                "3 or more) is not in this file; it is in the separate "
                "indicator households-with-dependent-children-census-2021 (ONS "
                "'Households containing dependent children: Census 2021', 5 "
                "March 2024, Table 1b, local authority level)."
            ),
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        root = self.data_root
        rows = (
            parse_ts003(root / TS003_PIN.raw_path)
            + parse_rm006(root / RM006_PIN.raw_path)
            + parse_rm197(root / RM197_PIN.raw_path)
        )
        keys = [(o.geography_code, o.notes) for o in rows]
        if len(keys) != len(set(keys)):
            raise ValueError("Duplicate (geography_code, notes) keys")
        rows.sort(key=lambda o: (o.geography_code, o.notes))
        return rows

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        """Write ``source_register.csv``: one row per pinned raw file."""
        infos = (
            SourceInfo(
                TS003_PIN.raw_path,
                "ons-census2021-ts003",
                "Census 2021 TS003 Household composition (Nomis bulk zip, "
                "copied from the release 362 pin)",
                SOURCE_LANDING,
            ),
            SourceInfo(
                RM006_PIN.raw_path,
                "ons-census2021-rm006",
                "Census 2021 RM006 Household type by age of youngest dependent child",
                "https://www.ons.gov.uk/datasets/RM006",
            ),
            SourceInfo(
                RM197_PIN.raw_path,
                "ons-census2021-rm197",
                "Census 2021 RM197 Multiple generations in household by tenure",
                "https://www.ons.gov.uk/datasets/RM197",
            ),
        )
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="Office for National Statistics",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=infos,
        )


def _value(rows: dict[tuple[str, str], float | None], code: str, notes_part: str) -> float:
    """Find one value by place code and a ``series=..; kind=..`` fragment."""
    matches = [
        v for (c, n), v in rows.items() if c == code and notes_part in n and v is not None
    ]
    if len(matches) != 1:
        raise SystemExit(f"Expected one row for {code} / {notes_part}, got {len(matches)}")
    return matches[0]


def main() -> None:
    connector = CensusHouseholdCompositionExtendedConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)

    rows = {(o.geography_code, o.notes): o.value for o in observations}
    # Spot checks: numbers copied by hand from the raw files.
    # England and Wales, TS003 (census2021-ts003-ctry.csv, row K04000001).
    ew = "K04000001"
    spots = {
        "married with dependent children": (
            _value(rows, ew, "series=TS003; kind=married_dependent_children;"),
            3_535_421.0,
        ),
        "lone parent with dependent children": (
            _value(rows, ew, "series=TS003; kind=lone_parent_dependent_children;"),
            1_719_350.0,
        ),
        "single family aged 66+": (
            _value(rows, ew, "series=TS003; kind=single_family_66_plus;"),
            2_283_288.0,
        ),
        "households with dependent children (derived)": (
            _value(rows, ew, "series=TS003; kind=with_dependent_children;"),
            7_032_130.0,
        ),
        # Hartlepool (E06000001): RM006 and RM197 raw CSV cells.
        "Hartlepool RM006 one-person, no children": (
            _value(rows, "E06000001", "kind=hh_type_by_youngest_child; hh_type=one_person; age=none;"),
            13_611.0,
        ),
        "Hartlepool RM197 multigenerational (derived)": (
            _value(rows, "E06000001", "series=RM197; kind=multigenerational;"),
            859.0,
        ),
    }
    failures = [name for name, (got, want) in spots.items() if got != want]
    if failures:
        raise SystemExit(f"Spot checks failed: {failures}")
    print(f"observations: {len(observations)}")
    for name, (got, _want) in spots.items():
        print(f"OK {name}: {got:,.0f}")
    for item in evidence:
        print(f"{item.path} sha256={item.checksum_sha256}")


if __name__ == "__main__":
    main()
