"""Census 2021 — households containing dependent children (local authorities).

Approach (plain language):
1. Use the one ONS workbook we downloaded (pinned by its SHA-256 checksum).
2. Read sheet "1b": one row per local authority x number of dependent children
   (none, one, two, three or more), with seven count columns: six household
   types plus the "Total number of households".
3. Write every cell as one observation. ONS rounds counts to the nearest 5 and
   replaces counts under 10 with ``c``. A ``c`` cell is stored as ``missing``
   with no value -- never as zero, because zero would be a false claim.
4. Use sheet "1a" (England and Wales totals) only as a cross-check, not as data.

The numbers are *households*, not people. A "dependent child" is defined by
ONS (workbook cover sheet) as a person aged 0 to 15, or aged 16 to 18 in
full-time education, who lives in a family with their parent(s) or
grandparent(s). So households with a 16-18 year-old in full-time education
*are* counted as containing a dependent child, unless that young person has a
spouse, partner or child in the household.

Beginner notes: ``openpyxl`` reads Excel files
(https://openpyxl.readthedocs.io/en/stable/); ``from __future__ import
annotations`` makes type hints cheap (PEP 563 / PEP 649).
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._pinned import Pin, PinnedConnector, clean_label, notes_line, to_number
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "households-with-dependent-children-census-2021"
LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "families/datasets/householdscontainingdependentchildrencensus2021"
)
PIN = Pin(
    url=(
        "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
        "birthsdeathsandmarriages/families/datasets/"
        "householdscontainingdependentchildrencensus2021/census2021/"
        "householdscontainingdependentchildrencensus2021.xlsx"
    ),
    raw_path=(
        "raw/2026-12-02/householdscontainingdependentchildrencensus2021.xlsx"
    ),
    sha256="b4b1c64674662eff2c4eaa3e3a6798cef4eb610d8e3b96d078bf6d7513ba1ab0",
    release_date="2024-03-05",  # dataset page "Release date" and cover sheet
)
PUBLISHER = "Office for National Statistics"
# The cover sheet says only "the Open Government Licence" (no version number).
LICENCE = (
    "Open Government Licence (version not stated on the cover sheet; "
    "ONS standard OGL)"
)
SOURCE_VERSION = "ONS Households containing dependent children: Census 2021 (5 Mar 2024)"
PERIOD = "2021-03-21"  # Census Day
UNIT = "households"
NOTION_URL = "https://app.notion.com/p/42a65471768581388987e9d1032f7bf3"  # registry row

# Row label in column C of table 1b -> short key stored in the notes.
DEPENDENT_CHILDREN: dict[str, str] = {
    "No dependent children": "none",
    "One dependent child": "one",
    "Two dependent children": "two",
    "Three or more dependent children": "three_plus",
}
# Column header in table 1b -> short key stored in the notes.
HOUSEHOLD_TYPES: dict[str, str] = {
    "Single family household: Lone parent (female)": "lone_parent_female",
    "Single family household: Lone parent (male)": "lone_parent_male",
    "Single family household: Non-step couple": "non_step_couple",
    "Single family household: Step couple": "step_couple",
    "Single family household: Lone step-parent": "lone_step_parent",
    "Other household types": "other",
    "Total number of households": "all",
}
FIRST_HEADER = "Local authority code (2022)"
TABLE_1A_TOTAL_HEADER = "Total number of households"

# Quoted from the workbook "Notes" sheet (note 1) and cover sheet.
NOTE_ROUNDING = (
    "To ensure that individuals cannot be identified in the data, population "
    "counts have been rounded to the nearest five and counts under 10 have been "
    "suppressed. 'c' is used to denote that data has been removed to meet "
    "disclosure control requirements."
)
NOTE_TOTALS = "The total number of households may differ in each table due to rounding."
NOTE_DEPENDENT_CHILD = (
    "A dependent child is a person aged 0 to 15 years in a household or a person "
    "aged 16 to 18 years who is in full-time education and lives in a family with "
    "their parent, parents, grandparent or grandparents. It does not include any "
    "person aged 16 to 18 years who has a spouse, partner or child living in the "
    "household."
)


def _geo_group(code: str) -> str:
    """England (E06/E07/E08/E09) or Wales (W06) local authority."""
    return {"E": "england", "W": "wales"}[code[0]]


def _cell(raw: object) -> tuple[float | None, str]:
    """Return ``(value, flag)`` for one cell.

    This workbook writes suppression as a bare ``c`` (not ``[c]``), which the
    shared ``to_number`` helper reports as ``"text"``. We handle ``c`` here,
    so the shared helper stays untouched, and let everything else fall through.
    """
    if isinstance(raw, str) and raw.strip().lower() == "c":
        return None, "c"
    return to_number(raw)


def parse_table_1b(path: Path) -> list[Observation]:
    """Turn sheet 1b into one Observation per cell (9,268 expected)."""
    workbook = load_workbook(path, read_only=True, data_only=True)
    out: list[Observation] = []
    header: list[str] | None = None
    for row in workbook["1b"].iter_rows(values_only=True):
        first = clean_label(row[0])
        if first == FIRST_HEADER:  # find the header by text, not by row number
            header = [clean_label(cell) for cell in row]
            continue
        if header is None or not first:
            continue  # title lines above the header, blank rows
        code, name, children_label = first, clean_label(row[1]), clean_label(row[2])
        children = DEPENDENT_CHILDREN[children_label]  # KeyError = unknown label
        for index, column in enumerate(header[3:], start=3):
            household_type = HOUSEHOLD_TYPES[column]  # KeyError = unknown column
            value, flag = _cell(row[index])
            if value is None and flag != "c":
                raise ValueError(f"Unexpected cell {row[index]!r} at {code} {children_label}")
            if value is None and household_type == "all":
                raise ValueError(f"A total is suppressed at {code} {children_label}")
            out.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=PERIOD,
                    period_end=PERIOD,
                    geography_code=code,
                    geography_label=name,
                    value=value,
                    unit=UNIT,
                    observation_status="final" if value is not None else "missing",
                    source_version=SOURCE_VERSION,
                    notes=notes_line(
                        series="Census 2021 Households containing dependent children, Table 1b",
                        kind="households_by_dependent_children",
                        dependent_children=children,
                        household_type=household_type,
                        geo_level="local_authority",
                        geo_group=_geo_group(code),
                        boundary_version="la2022",
                        measure_type="stock",
                        census_day=PERIOD,
                        rounding="nearest_5",
                        gap=flag,  # "c" for suppressed cells, empty otherwise
                        unit=UNIT,
                    ),
                )
            )
    workbook.close()
    if header is None:
        raise ValueError("Table 1b header row not found")
    return out


def read_table_1a_totals(path: Path) -> dict[str, float]:
    """England and Wales totals by dependent-children band (cross-check only)."""
    workbook = load_workbook(path, read_only=True, data_only=True)
    totals: dict[str, float] = {}
    for row in workbook["1a"].iter_rows(values_only=True):
        label = clean_label(row[0])
        if label in DEPENDENT_CHILDREN:
            totals[DEPENDENT_CHILDREN[label]] = float(row[3])  # "Total number of households"
    workbook.close()
    if len(totals) != 4:
        raise ValueError("Table 1a: expected four dependent-children rows")
    return totals


class HouseholdsDependentChildrenCensusConnector(PinnedConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Households containing dependent children, Census 2021 (local authorities)",
            sector="people-society",
            publisher=PUBLISHER,
            source_url=LANDING,
            series_id="Households containing dependent children: Census 2021, Table 1b",
            geography="England and Wales: 331 lower-tier local authorities (2022 boundaries)",
            frequency="census",
            unit=UNIT,
            definition=(
                "Households on Census Day (21 March 2021) by the number of dependent "
                "children living in the household (none, one, two, three or more) and "
                "by household type (lone parent female / male, non-step couple, step "
                "couple, lone step-parent, other household types) plus the total. "
                "Counts of households, not people."
            ),
            licence=LICENCE,
            agent_owner="people",
            connector_module="people.connectors.households_dependent_children_census",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Read sheet 1b with openpyxl; one Observation per cell. "
                "kind=households_by_dependent_children; "
                "dependent_children=none|one|two|three_plus; "
                "household_type=all|lone_parent_female|lone_parent_male|non_step_couple|"
                "step_couple|lone_step_parent|other (household_type=all is the ONS "
                "'Total number of households' column and is the headline). "
                "Suppressed cells ('c') are stored as value=empty, "
                "observation_status=missing, gap=c. No values are derived or imputed. "
                "Sheet 1a (England and Wales totals) is used only as a check and is "
                "not in the curated file."
            ),
            caveats=(
                "Counts are rounded to the nearest 5 by ONS. Quoted: "
                f"\"{NOTE_ROUNDING}\" About 904 of 9,268 cells (all in the household "
                "type columns, none in the totals) are suppressed and kept as missing, "
                "not zero; summing the household types of a row will not give its total. "
                "Counts are households, not people or children. "
                f"Quoted: \"{NOTE_TOTALS}\" This table's 331 local-authority totals "
                "sum to 24,783,260 households, 60 more than the England and Wales "
                "total in Table 1a of the same workbook (24,783,200), and they differ "
                "from the Census totals in RM197 (24,783,220) and TS003 (24,783,199). "
                "Use each table's own total; never subtract one table from another. "
                "The workbook has no England, Wales or England-and-Wales rows in 1b: "
                "do not add local authorities to make national figures. "
                "Definition of dependent child (workbook cover sheet): "
                f"\"{NOTE_DEPENDENT_CHILD}\" So households whose only child is a "
                "16 to 18 year-old in full-time education are counted as having a "
                "dependent child; non-dependent children (adult children) are not. "
                "'Other household types': workbook note 4 reads \"Households "
                "containing only those aged 66-and-over have been categorised as "
                "'other household types'.\" British Exchange reading of note 4 "
                "(not the workbook's wording): the column holds the households that "
                "are not one of the five single-family types shown beside it. "
                "British Exchange reading of the dependent-child definition quoted "
                "above: in the \"No dependent children\" band, the lone-parent and "
                "couple columns are families whose children are all non-dependent, "
                "that is aged 16 or over and not in full-time education, or with "
                "their own spouse, partner or child living in the household. "
                "Census Day was 21 March 2021 (England and Wales). Local authority "
                "geography is as of 2022 (workbook note 5), not later boundaries. "
                "England and Wales only: Scotland (2022) and Northern Ireland (2021) "
                "are separate sources."
            ),
            revision_notes=(
                "Pinned ONS workbook, Census 2021 edition, released 5 March 2024 "
                "(dataset page 'Release date' and cover sheet 'Date of publication'). "
                "Part of 'Children in families in England and Wales: Census 2021'."
            ),
            related_indicator_ids=[
                "census-household-composition",
                "census-household-size",
                "families-dependent-children",
            ],
            status_note="Counted at the 2021 Census (Census Day 21 March 2021).",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_table_1b(self.data_root / PIN.raw_path)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        info = SourceInfo(
            PIN.raw_path,
            "ons-households-containing-dependent-children-census2021",
            "Households containing dependent children: Census 2021 (workbook, tables 1a-1d)",
            LANDING,
        )
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher=PUBLISHER,
            licence=LICENCE,
            evidence=evidence,
            infos=(info,),
        )


def _find(rows: Sequence[Observation], code: str, children: str, household_type: str) -> Observation:
    """Find one cell; raises StopIteration if it does not exist."""
    needle = f"dependent_children={children}; household_type={household_type};"
    return next(o for o in rows if o.geography_code == code and needle in o.notes)


def run_checks(rows: Sequence[Observation], table_1a: dict[str, float]) -> list[str]:
    """Return ``ok`` lines, or raise SystemExit on the first failed check."""
    lines: list[str] = []

    # 1. Cells read by eye from the raw sheet (code, children, type -> value).
    spot_cells: tuple[tuple[str, str, str, float | None], ...] = (
        ("E06000001", "none", "all", 29630.0),  # Hartlepool, no dependent children, total
        ("E06000001", "one", "lone_parent_female", 1615.0),
        ("E06000002", "none", "non_step_couple", 11770.0),  # Middlesbrough
        ("W06000023", "two", "other", 310.0),  # Powys
        ("W06000024", "three_plus", "all", 970.0),  # Merthyr Tydfil
        ("E06000001", "one", "lone_step_parent", None),  # suppressed ('c') -> missing
        ("W06000024", "three_plus", "lone_parent_male", None),  # suppressed
    )
    for code, children, kind, expected in spot_cells:
        obs = _find(rows, code, children, kind)
        if obs.value != expected:
            raise SystemExit(f"CELL FAIL {code} {children} {kind}: {obs.value} != {expected}")
        if (expected is None) != (obs.observation_status == "missing"):
            raise SystemExit(f"STATUS FAIL {code} {children} {kind}: {obs.observation_status}")
        lines.append(f"ok  cell {code} {children} {kind} = {expected}")

    # 2. Shape: 331 local authorities x 4 bands x 7 columns, and the suppression count.
    codes = {o.geography_code for o in rows}
    england = sum(1 for c in codes if c.startswith("E"))
    wales = sum(1 for c in codes if c.startswith("W"))
    if (len(codes), england, wales, len(rows)) != (331, 309, 22, 9268):
        raise SystemExit(f"SHAPE FAIL: {len(codes)} LAs ({england} E, {wales} W), {len(rows)} rows")
    missing = [o for o in rows if o.observation_status == "missing"]
    if len(missing) != 904 or any("household_type=all;" in o.notes for o in missing):
        raise SystemExit(f"SUPPRESSION FAIL: {len(missing)} missing (expected 904, none totals)")
    lines.append("ok  331 LAs (309 E, 22 W) x 4 bands x 7 columns = 9,268 rows; 904 missing, none are totals")

    # 3. LA totals add up to the stated England-and-Wales totals within rounding.
    totals = [o for o in rows if "household_type=all;" in o.notes]
    grand = sum(o.value or 0.0 for o in totals)
    if grand != 24_783_260.0:
        raise SystemExit(f"GRAND TOTAL FAIL: {grand:,.0f} != 24,783,260")
    lines.append(f"ok  sum of 1,324 LA totals = {grand:,.0f} (24,783,260 as validated)")
    for children, stated in table_1a.items():
        mine = sum(o.value or 0.0 for o in totals if f"dependent_children={children};" in o.notes)
        # Each LA total is rounded to 5 (error up to 2.5) and ONS also adjusts for
        # disclosure, so allow 25 households per band; observed gaps are 10 to 20.
        if abs(mine - stated) > 25:
            raise SystemExit(f"BAND FAIL {children}: LA sum {mine:,.0f} vs table 1a {stated:,.0f}")
        lines.append(f"ok  {children}: LA sum {mine:,.0f} vs table 1a {stated:,.0f} (diff {mine - stated:+,.0f})")
    stated_total = sum(table_1a.values())
    if abs(grand - stated_total) > 100:
        raise SystemExit(f"TOTAL FAIL: LA sum {grand:,.0f} vs table 1a {stated_total:,.0f}")
    lines.append(f"ok  all bands: LA sum {grand:,.0f} vs table 1a {stated_total:,.0f} (diff {grand - stated_total:+,.0f})")

    # 4. Row level: with nothing suppressed, the six types add up to the total (+-15).
    by_row: dict[tuple[str, str], dict[str, float | None]] = {}
    for obs in rows:
        notes = dict(part.split("=", 1) for part in obs.notes.split("; "))
        by_row.setdefault((obs.geography_code, notes["dependent_children"]), {})[
            notes["household_type"]
        ] = obs.value
    complete = worst = 0
    for cells in by_row.values():
        if any(v is None for v in cells.values()):
            continue
        complete += 1
        parts = sum(v for k, v in cells.items() if k != "all" and v is not None)
        worst = max(worst, abs(parts - (cells["all"] or 0.0)))
    if worst > 15:  # six cells each rounded to 5: at most 6 x 2.5
        raise SystemExit(f"ROW FAIL: a row's types differ from its total by {worst}")
    lines.append(f"ok  {complete} rows with no suppression: types sum to total within {worst:,.0f} (limit 15)")
    return lines


def main() -> None:
    connector = HouseholdsDependentChildrenCensusConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    table_1a = read_table_1a_totals(connector.data_root / PIN.raw_path)
    for line in run_checks(observations, table_1a):
        print(line)
    missing = sum(1 for o in observations if o.observation_status == "missing")
    print(f"observations: {len(observations)} (missing: {missing})")
    for item in evidence:
        print(f"{item.path} sha256={item.checksum_sha256}")


if __name__ == "__main__":
    main()
