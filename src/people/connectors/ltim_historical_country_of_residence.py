"""ONS LTIM Table 2.02 -- migration by country of last or next residence, 1991-2019.

This is the *discontinued* survey-based series. ONS stopped it after 2019.

Approach (plain language):
1. Pin two ONS workbooks. They hold the same table in two editions, because
   ONS changed how countries are grouped in 2016 and kept each grouping in the
   edition that used it:

   =======  ==========================  =========  ===========================
   series   grouping                     years      workbook (sheet)
   =======  ==========================  =========  ===========================
   old      EU / Commonwealth / Other    1991-2015  Dec 2016 edition (2.02a)
   new      EU / geographic regions      2004-2019  Nov 2020 edition (2.02)
   =======  ==========================  =========  ===========================

2. Walk each sheet top to bottom. A sheet is a stack of blocks: area (United
   Kingdom, then England and Wales) -> flow (Inflow, Outflow, Balance) -> one row
   per year. Each group has an estimate column followed by a "+/-CI" column.
3. Emit one observation per area x flow x group x year, for the estimate
   (``bound=central``) and the published 95% interval (``bound=ci95``).

Things this connector keeps honest (each also in the manifest caveats):
- The two groupings are **different classifications**. Each gets its own
  ``series=`` so they cannot be mixed by accident, and nothing is summed or
  matched across them.
- Country of last or next residence is where the migrant came from or went to.
  It is not nationality and not country of birth.
- Values are thousands in the source; here they are persons. Emigration is
  published as a negative number and is stored as a positive count, like the
  other LTIM indicators. Net is signed.
- ``z`` (not applicable) and ``:`` (not available) are left **absent**, never
  written as zero.
- The 2011 Census revised the UK All-countries net figure (2001-2011). The
  groups were not revised, so they do not sum to the revised net. Both the
  revised figure and the original one are kept, labelled ``revision=``.
- The interval is the published "+/-CI" half-width. It is not turned into a
  lower and upper bound here.

Python note: ``typing.NamedTuple`` gives a tiny immutable record with named
fields (https://docs.python.org/3/library/typing.html#typing.NamedTuple).

Run::

    uv run python -m people.connectors.ltim_historical_country_of_residence
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from pathlib import Path
from typing import NamedTuple, Sequence

import xlrd

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "ltim-historical-country-of-residence"
UNIT = "persons"
NOTION_URL = "https://app.notion.com/42965471768581ee9023dec5cffb5827"
RAW_DIR = "raw/2026-12-01"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "internationalmigration/datasets/"
    "longterminternationalmigrationcountryoflastornextresidencetable202"
)
_FILE_BASE = "https://www.ons.gov.uk/file?uri=/" + SOURCE_LANDING.split(".uk/", 1)[1]

UK = ("K02000001", "United Kingdom", "uk")
EW = ("K04000001", "England and Wales", "ew")
AREAS = {"United Kingdom": UK, "England and Wales": EW}
FLOWS = {"Inflow": "immigration", "Outflow": "emigration", "Balance": "net"}
METHOD_BREAK = "2019"
THOUSAND = 1000.0


class Col(NamedTuple):
    """One group: where it sits in the sheet and where it sits in the hierarchy.

    ``hdr`` is (row, text): the header cell that must start with ``text``. It is
    the guard that makes a shifted column fail instead of silently mislabelling.
    ``complete`` says the children shown add up to this group (within rounding).
    """

    col: int
    kind: str
    label: str
    level: int
    parent: str | None
    complete: bool
    hdr: tuple[int, str]


@dataclass(frozen=True)
class Spec:
    grouping: str  # "old" | "new"
    filename: str
    url: str
    sha256: str
    sheet: str
    source_table: str
    vintage: str  # ISO date of the ONS edition
    first_year: int
    last_year: int
    orig_col: int  # "Original Estimates" column (UK net, census-revised years)
    ci_header_row: int  # the row that reads "Estimate | +/-CI" under each group
    columns: tuple[Col, ...]
    series: str = field(init=False)

    def __post_init__(self) -> None:
        object.__setattr__(self, "series", f"LTIM-2.02-{self.grouping}")


NEW_COLUMNS: tuple[Col, ...] = (
    Col(1, "all", "All countries", 0, None, True, (15, "All countries")),
    Col(4, "eu", "European Union", 1, "all", True, (16, "European Union")),
    Col(6, "eu15", "EU15", 2, "eu", True, (16, "European Union EU15")),
    Col(8, "eu8", "EU8", 2, "eu", True, (16, "European Union EU8")),
    Col(10, "eu2", "EU2 (Bulgaria, Romania)", 2, "eu", True, (16, "European Union EU2")),
    Col(12, "eu_other", "EU other (Malta, Cyprus, Croatia)", 2, "eu", True,
        (16, "European Union Other")),
    Col(15, "non_eu", "Non-EU", 1, "all", True, (16, "All")),
    Col(17, "other_europe", "Other Europe", 2, "non_eu", True, (16, "Other Europe")),
    Col(19, "asia", "Asia", 2, "non_eu", True, (16, "Asia")),
    Col(21, "middle_east_central_asia", "Middle East and Central Asia", 3, "asia", True,
        (17, "Middle East and Central Asia")),
    Col(23, "east_asia", "East Asia", 3, "asia", True, (17, "East Asia")),
    Col(25, "south_asia", "South Asia", 3, "asia", True, (17, "South Asia")),
    Col(27, "south_east_asia", "South East Asia", 3, "asia", True, (17, "South East Asia")),
    Col(30, "rest_of_world", "Rest of the World", 2, "non_eu", True,
        (16, "Rest of the World")),
    Col(32, "sub_saharan_africa", "Sub-Saharan Africa", 3, "rest_of_world", True,
        (17, "Sub-Saharan Africa")),
    Col(34, "north_africa", "North Africa", 3, "rest_of_world", True, (17, "North Africa")),
    Col(36, "north_america", "North America", 3, "rest_of_world", True,
        (17, "North America")),
    Col(38, "central_south_america", "Central and South America", 3, "rest_of_world", True,
        (17, "Central and South America")),
    Col(40, "oceania", "Oceania", 3, "rest_of_world", True, (17, "Oceania")),
)

OLD_COLUMNS: tuple[Col, ...] = (
    Col(1, "all", "All countries", 0, None, True, (11, "All countries")),
    # "European Union" shows only EU15 and EU8 here, so its children are not complete.
    Col(4, "eu", "European Union", 1, "all", False, (11, "European Union")),
    Col(6, "eu15", "EU15", 2, "eu", True, (12, "European Union EU15")),
    Col(8, "eu8", "EU8", 2, "eu", True, (12, "European Union EU8")),
    Col(11, "non_eu", "Non-EU", 1, "all", True, (11, "Non-European Union")),
    Col(13, "commonwealth", "Commonwealth", 2, "non_eu", True, (12, "Commonwealth")),
    Col(15, "old_commonwealth", "Old Commonwealth", 3, "commonwealth", True,
        (13, "Old Commonwealth")),
    Col(17, "australia", "Australia", 4, "old_commonwealth", True, (14, "Australia")),
    Col(19, "canada", "Canada", 4, "old_commonwealth", True, (14, "Canada")),
    Col(21, "new_zealand", "New Zealand", 4, "old_commonwealth", True, (14, "New Zealand")),
    Col(23, "south_africa", "South Africa", 4, "old_commonwealth", True, (14, "South Africa")),
    Col(26, "new_commonwealth", "New Commonwealth", 3, "commonwealth", True,
        (13, "New Commonwealth")),
    Col(28, "other_african", "Other African", 4, "new_commonwealth", True,
        (14, "Other African")),
    Col(30, "indian_subcontinent", "Indian Subcontinent", 4, "new_commonwealth", True,
        (14, "Indian Subcontinent")),
    Col(32, "new_commonwealth_other", "New Commonwealth other", 4, "new_commonwealth",
        True, (14, "Other")),
    Col(35, "other_foreign", "Other Foreign", 2, "non_eu", True, (12, "Other Foreign")),
    Col(37, "remainder_of_europe", "Remainder of Europe", 3, "other_foreign", True,
        (13, "Remainder of Europe")),
    Col(39, "united_states", "United States of America", 3, "other_foreign", True,
        (13, "United States of America")),
    Col(41, "rest_of_america", "Rest of America", 3, "other_foreign", True,
        (13, "Rest of America")),
    Col(43, "middle_east", "Middle East", 3, "other_foreign", True, (13, "Middle East")),
    Col(45, "other_foreign_other", "Other Foreign other", 3, "other_foreign", True,
        (13, "Other")),
)

SPECS: dict[str, Spec] = {
    "new": Spec(
        grouping="new",
        filename="2.02ltimcountryoflastornextresidence2004to2019.xls",
        url=f"{_FILE_BASE}/current/2.02ltimcountryoflastornextresidence2004to2019.xls",
        sha256="0ad65efb37d4c8db9ba5b6f1b7bda0be672856e73fc3079706a19cd61cac6fc0",
        sheet="Table 2.02",
        source_table="2.02",
        vintage="2020-11-26",
        first_year=2004,
        last_year=2019,
        orig_col=42,
        ci_header_row=18,
        columns=NEW_COLUMNS,
    ),
    "old": Spec(
        grouping="old",
        filename="2.02ltimcountryoflastornextresidence1991to2015.xls",
        url=(
            f"{_FILE_BASE}/current/previous/v3/"
            "2.02ltimcountryoflastornextresidence1991to2015.xls"
        ),
        sha256="6d39a103741f58ef64fa4128b535c07039b637a98bb7b64266b41abbbb727f32",
        sheet="Table 2.02a",
        source_table="2.02a",
        vintage="2016-12-01",
        first_year=1991,
        last_year=2015,
        orig_col=48,
        ci_header_row=15,
        columns=OLD_COLUMNS,
    ),
}

# Published cells that the source marks "z" or ":" (counted per sheet, estimate
# and CI columns together). Locked so a change in the file shows up as an error.
EXPECTED_NOT_APPLICABLE = {"new": 36, "old": 156}
EXPECTED_NOT_AVAILABLE = {"new": 8, "old": 11}
# "z" is only ever the EU2 / EU8 columns before those countries joined.
LAST_YEAR_NOT_APPLICABLE = {"eu2": 2006, "eu8": 2003}

# Years whose UK All-countries net was revised after the 2011 Census.
REVISED_YEARS = {"new": range(2004, 2012), "old": range(2001, 2012)}

# Published values (thousands) read by eye from the ONS sheets:
# (grouping, area, flow, kind, year, bound) -> thousands.
SPOT_CHECKS: dict[tuple[str, str, str, str, int, str], float] = {
    ("new", "uk", "immigration", "all", 2019, "central"): 681.0,
    ("new", "uk", "immigration", "all", 2019, "ci95"): 45.0,
    ("new", "uk", "immigration", "all", 2004, "central"): 589.0,
    ("new", "uk", "emigration", "all", 2019, "central"): 368.0,
    ("new", "uk", "net", "all", 2019, "central"): 313.0,
    ("new", "ew", "immigration", "all", 2019, "central"): 622.0,
    ("new", "ew", "emigration", "all", 2019, "central"): 340.0,
    ("new", "ew", "net", "all", 2019, "central"): 281.0,
    ("new", "uk", "immigration", "eu", 2019, "central"): 208.0,
    ("new", "uk", "immigration", "eu2", 2019, "central"): 46.0,
    ("new", "uk", "immigration", "asia", 2019, "central"): 310.0,
    ("new", "uk", "net", "all", 2008, "central"): 229.0,  # census revised
    ("old", "uk", "immigration", "all", 1991, "central"): 329.0,
    ("old", "uk", "emigration", "all", 1991, "central"): 285.0,
    ("old", "uk", "net", "all", 1991, "central"): 44.0,
    ("old", "uk", "immigration", "all", 2015, "central"): 631.0,
    ("old", "uk", "immigration", "commonwealth", 2015, "central"): 141.0,
    ("old", "uk", "net", "all", 2003, "central"): 185.0,  # census revised
}
# The original (pre-census) UK net, read from the far-right columns.
ORIGINAL_NET_CHECKS: dict[tuple[str, int], tuple[float, float]] = {
    ("new", 2008): (163.0, 57.0),
    ("old", 2008): (163.0, 57.0),
    ("old", 2003): (148.0, 46.0),
}

TRANSFORMATIONS = (
    "Read ONS Table 2.02 (new groupings, Nov 2020 edition, 2004-2019) and "
    "Table 2.02a (old groupings, Dec 2016 edition, 1991-2015). For each area "
    "(UK, England and Wales), flow (Inflow, Outflow, Balance), group and "
    "calendar year, emit the published estimate (bound=central) and the "
    "published +/-CI (bound=ci95). Thousands are multiplied by 1,000 to give "
    "persons. Outflows are published negative and are stored positive. "
    "Cells marked z or : are left absent. The UK All-countries net for the "
    "census-revised years is emitted twice: the revised figure "
    "(revision=census_2011_revised, no interval published) and the original "
    "(revision=original, with its interval)."
)
CAVEATS = (
    "Discontinued after 2019: ONS no longer publishes this survey-based "
    "series, and it must not be joined to the administrative-data LTIM series "
    "(year ending June 2012 onward) -- they use different methods. "
    "Two classifications: old groupings (EU, Commonwealth, Other Foreign; "
    "1991-2015) and new groupings (EU, Other Europe, Asia, Rest of the World; "
    "2004-2019). They overlap in 2004-2015 but are different sets of "
    "countries (for example Gibraltar, the Vatican, Armenia, Azerbaijan, "
    "Georgia, Malta and Cyprus move between groups), so group figures must "
    "not be compared or merged across them. "
    "'Country of last or next residence' is where the migrant came from or "
    "went to; it is not nationality or country of birth. "
    "EU membership is as at the time of migration (EU15, then EU25 from 2004, "
    "EU27 from 2007, EU28 from July 2013), so 'EU' is not one fixed set of "
    "countries; 1991-1994 use the EU15 grouping for comparison only. "
    "The 2011 Census revised the UK net figure for 2001-2011; the groups were "
    "not revised, so groups do not sum to the revised net for those years "
    "(they do sum to the original). The revised figure has no published "
    "interval. "
    "Estimates come from the International Passenger Survey with adjustments; "
    "the +/-CI is the published 95% interval for the survey component and is "
    "not a full uncertainty bound. Rounded to the nearest thousand, so small "
    "groups read as 0 or 1,000 and parts may not sum exactly. "
    "Old-grouping 2001-2007 estimates were revised by ONS in November 2009."
)


# ---------------------------------------------------------------- reading ---


class ParseStats(NamedTuple):
    cells: int
    not_applicable: int
    not_available: int
    na_last_year: dict[str, int]


def _text(value: object) -> str:
    return str(value).replace("\xa0", " ").strip()


def check_headers(sheet: xlrd.sheet.Sheet, spec: Spec) -> None:
    """Every column must still sit under the header we expect."""
    for col in spec.columns:
        row, expected = col.hdr
        got = _text(sheet.cell_value(row, col.col))
        if not got.startswith(expected):
            raise ValueError(
                f"{spec.sheet}: column {col.col} ({col.kind}) header {got!r} "
                f"does not start with {expected!r}. The layout may have changed."
            )
        ci_header = _text(sheet.cell_value(spec.ci_header_row, col.col + 1))
        if "CI" not in ci_header:
            raise ValueError(
                f"{spec.sheet}: column {col.col + 1} should be '+/-CI', got {ci_header!r}"
            )


def _year(label: str) -> int | None:
    """Year rows read 2004.0 or '2015'; anything else is not a year row."""
    text = label.replace(".0", "")
    return int(text) if text.isdigit() and len(text) == 4 else None


def _number(value: object, *, context: str) -> float | None:
    """A float, or None for the source's own markers z / :. Anything else is an error."""
    if isinstance(value, float):
        return value
    text = _text(value)
    if text in {"z", ":"}:
        return None
    raise ValueError(f"{context}: unexpected cell {value!r}")


def _notes(
    spec: Spec,
    col: Col,
    *,
    area: str,
    flow: str,
    bound: str,
    revision: str,
) -> str:
    return (
        f"series={spec.series}; grouping={spec.grouping}; source_table={spec.source_table}; "
        f"kind={col.kind}; label={col.label}; level={col.level}; "
        f"parent={col.parent or ''}; children_complete={str(col.complete).lower()}; "
        f"area={area}; flow={flow}; bound={bound}; revision={revision}; "
        f"vintage={spec.vintage}; period_type=calendar_year; "
        f"method_break={METHOD_BREAK}; measure_type=flow_survey"
    )


def _observation(
    spec: Spec,
    col: Col,
    *,
    area: tuple[str, str, str],
    flow: str,
    bound: str,
    year: int,
    thousands: float,
    revision: str = "as_published",
) -> Observation:
    code, label, area_key = area
    # Outflows are published negative; store a positive count (see module docstring).
    persons = (abs(thousands) if flow == "emigration" and bound == "central" else thousands)
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=date(year, 1, 1),
        period_end=date(year, 12, 31),
        geography_code=code,
        geography_label=label,
        value=persons * THOUSAND,
        unit=UNIT,
        observation_status="final",
        source_version=f"ONS LTIM Table {spec.source_table} ({spec.vintage})",
        notes=_notes(spec, col, area=area_key, flow=flow, bound=bound, revision=revision),
    )


def parse_sheet(path: Path, spec: Spec) -> tuple[list[Observation], ParseStats]:
    """Parse one grouping's sheet. Raises ValueError on anything unexpected."""
    book = xlrd.open_workbook(path)
    if spec.sheet not in book.sheet_names():
        raise ValueError(f"Missing sheet {spec.sheet!r}")
    sheet = book.sheet_by_name(spec.sheet)
    check_headers(sheet, spec)

    out: list[Observation] = []
    cells = not_applicable = not_available = 0
    na_last_year: dict[str, int] = defaultdict(int)
    area: tuple[str, str, str] | None = None
    flow: str | None = None
    years_seen: dict[tuple[str, str], list[int]] = defaultdict(list)

    for r in range(sheet.nrows):
        first = _text(sheet.cell_value(r, 0))
        if first in AREAS:
            area, flow = AREAS[first], None
            continue
        if first in FLOWS:
            flow = FLOWS[first]
            continue
        year = _year(first)
        if year is None or area is None or flow is None:
            continue
        years_seen[(area[2], flow)].append(year)

        # The census revision shows as an "Original Estimates" pair on UK net rows.
        orig_est = sheet.cell_value(r, spec.orig_col)
        orig_ci = sheet.cell_value(r, spec.orig_col + 1)
        has_original = isinstance(orig_est, float)

        for col in spec.columns:
            revision = "as_published"
            if col.kind == "all" and has_original:
                if area[2] != "uk" or flow != "net" or year not in REVISED_YEARS[spec.grouping]:
                    raise ValueError(f"{spec.sheet} {first}: unexpected original estimate")
                revision = "census_2011_revised"
            for offset, bound in ((0, "central"), (1, "ci95")):
                cells += 1
                context = f"{spec.sheet} {area[2]} {flow} {col.kind} {year} {bound}"
                value = _number(sheet.cell_value(r, col.col + offset), context=context)
                if value is None:
                    marker = _text(sheet.cell_value(r, col.col + offset))
                    if marker == "z":
                        not_applicable += 1
                        na_last_year[col.kind] = max(na_last_year[col.kind], year)
                    else:
                        not_available += 1
                    continue
                out.append(
                    _observation(
                        spec, col, area=area, flow=flow, bound=bound, year=year,
                        thousands=value, revision=revision,
                    )
                )

        if has_original:
            all_col = spec.columns[0]
            ci_value = _number(orig_ci, context=f"{spec.sheet} original CI {year}")
            for bound, value in (("central", orig_est), ("ci95", ci_value)):
                if value is None:
                    raise ValueError(f"{spec.sheet} {year}: original {bound} missing")
                out.append(
                    _observation(
                        spec, all_col, area=area, flow="net", bound=bound, year=year,
                        thousands=value, revision="original",
                    )
                )

    # Every area x flow block must cover exactly the published years.
    wanted = list(range(spec.first_year, spec.last_year + 1))
    for key in ((a, f) for a in ("uk", "ew") for f in FLOWS.values()):
        if years_seen.get(key) != wanted:
            raise ValueError(f"{spec.sheet} {key}: years {years_seen.get(key)} != {wanted}")
    return out, ParseStats(cells, not_applicable, not_available, dict(na_last_year))


def parse_all(data_root: Path) -> tuple[list[Observation], dict[str, ParseStats]]:
    observations: list[Observation] = []
    stats: dict[str, ParseStats] = {}
    for key, spec in SPECS.items():
        rows, stat = parse_sheet(data_root / RAW_DIR / spec.filename, spec)
        observations.extend(rows)
        stats[key] = stat
    return observations, stats


# ----------------------------------------------------------------- checks ---


def _fields(notes: str) -> dict[str, str]:
    pairs = (part.split("=", 1) for part in notes.split(";") if "=" in part)
    return {k.strip(): v.strip() for k, v in pairs}


def check_observations(
    observations: list[Observation], stats: dict[str, ParseStats]
) -> None:
    """Fail loudly if the parse does not match what the publisher printed."""
    for key, spec in SPECS.items():
        stat = stats[key]
        n_years = spec.last_year - spec.first_year + 1
        expected_cells = len(spec.columns) * n_years * len(AREAS) * len(FLOWS) * 2
        if stat.cells != expected_cells:
            raise ValueError(f"{key}: read {stat.cells} cells, expected {expected_cells}")
        if stat.not_applicable != EXPECTED_NOT_APPLICABLE[key]:
            raise ValueError(f"{key}: {stat.not_applicable} 'z' cells")
        if stat.not_available != EXPECTED_NOT_AVAILABLE[key]:
            raise ValueError(f"{key}: {stat.not_available} ':' cells")
        for kind, last in stat.na_last_year.items():
            if LAST_YEAR_NOT_APPLICABLE.get(kind, -1) < last:
                raise ValueError(f"{key}: 'z' for {kind} as late as {last}")
        # Every cell is either emitted, marked z/:, or an extra original-net row.
        emitted = sum(1 for o in observations if _fields(o.notes)["grouping"] == key)
        extras = 2 * len(REVISED_YEARS[key])
        if emitted != stat.cells - stat.not_applicable - stat.not_available + extras:
            raise ValueError(f"{key}: emitted rows do not reconcile with cells read")

    index: dict[tuple[str, str, str, str, int, str, str], float] = {}
    for obs in observations:
        f = _fields(obs.notes)
        if obs.value is None:
            raise ValueError(f"missing value: {obs.notes}")
        ident = (f["grouping"], f["area"], f["flow"], f["kind"], obs.period_start.year,
                 f["bound"], f["revision"])
        if ident in index:
            raise ValueError(f"duplicate observation identity: {ident}")
        index[ident] = obs.value
        if f["flow"] != "net" and f["bound"] == "central" and obs.value < 0:
            raise ValueError(f"negative flow stored: {obs.notes}")
        if f["bound"] == "ci95" and obs.value < 0:
            raise ValueError(f"negative interval: {obs.notes}")

    # Spot checks against values read by eye from the published sheets.
    for (grouping, area, flow, kind, year, bound), expected in SPOT_CHECKS.items():
        revision = (
            "census_2011_revised"
            if (flow, kind, area) == ("net", "all", "uk")
            and year in REVISED_YEARS[grouping]
            else "as_published"
        )
        got = index.get((grouping, area, flow, kind, year, bound, revision))
        if got != expected * THOUSAND:
            raise ValueError(f"spot check {grouping}/{area}/{flow}/{kind}/{year}: {got}")
    for (grouping, year), (est, ci) in ORIGINAL_NET_CHECKS.items():
        for bound, expected in (("central", est), ("ci95", ci)):
            got = index.get((grouping, "uk", "net", "all", year, bound, "original"))
            if got != expected * THOUSAND:
                raise ValueError(f"original net {grouping}/{year}/{bound}: {got}")

    _check_hierarchy(index)
    _check_net_identity(index)


def _check_hierarchy(index: dict[tuple[str, str, str, str, int, str, str], float]) -> None:
    """Where the children shown are complete, they add up to the parent (within rounding).

    Where they are not complete, they can only add up to *less* than the parent.
    This is what proves the column map is right: a mis-mapped column breaks it.
    """
    for key, spec in SPECS.items():
        children: dict[str, list[Col]] = defaultdict(list)
        for col in spec.columns:
            if col.parent:
                children[col.parent].append(col)
        parents = {c.kind: c for c in spec.columns}
        for area in ("uk", "ew"):
            for flow in ("immigration", "emigration"):
                for year in range(spec.first_year, spec.last_year + 1):
                    for parent_kind, kids in children.items():
                        parent = index[(key, area, flow, parent_kind, year, "central", "as_published")]
                        total = sum(
                            index.get((key, area, flow, k.kind, year, "central", "as_published"), 0.0)
                            for k in kids
                        )
                        tolerance = (len(kids) + 1) * 500.0
                        if parents[parent_kind].complete:
                            if abs(parent - total) > tolerance:
                                raise ValueError(
                                    f"{key} {area} {flow} {year} {parent_kind}: "
                                    f"{parent} vs children {total}"
                                )
                        elif total > parent + tolerance:
                            raise ValueError(
                                f"{key} {area} {flow} {year} {parent_kind}: "
                                f"children {total} exceed {parent}"
                            )


def _check_net_identity(index: dict[tuple[str, str, str, str, int, str, str], float]) -> None:
    """Inflow minus outflow equals the published net (the original one where revised)."""
    for key, spec in SPECS.items():
        for area in ("uk", "ew"):
            for year in range(spec.first_year, spec.last_year + 1):
                imm = index[(key, area, "immigration", "all", year, "central", "as_published")]
                emi = index[(key, area, "emigration", "all", year, "central", "as_published")]
                revised = area == "uk" and year in REVISED_YEARS[key]
                net = index[
                    (key, area, "net", "all", year, "central",
                     "original" if revised else "as_published")
                ]
                if abs((imm - emi) - net) > 1500.0:
                    raise ValueError(f"{key} {area} {year}: {imm} - {emi} != net {net}")


# -------------------------------------------------------------- connector ---


class LtimHistoricalCountryOfResidenceConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=INDICATOR_ID,
            title="LTIM migration by country of last or next residence, 1991-2019 (discontinued)",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="LTIM Table 2.02 / 2.02a (old and new country groupings)",
            geography="United Kingdom (K02000001) and England and Wales (K04000001)",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Long-term international immigration, emigration and net migration "
                "by country of last or next residence group, calendar years "
                "1991-2015 (old Commonwealth-based groups) and 2004-2019 (new "
                "geographic groups), with the published 95% interval. The "
                "discontinued International Passenger Survey based series."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module=__name__,
            curated_path="curated/observations.csv",
            update_cadence="discontinued (last edition 26 November 2020)",
            raw_evidence=list(evidence),
            transformations=TRANSFORMATIONS,
            caveats=CAVEATS,
            revision_notes=(
                "New-grouping series: ONS edition of 26 November 2020 (2004-2019). "
                "Old-grouping series: edition of 1 December 2016 (1991-2015), the "
                "last edition to carry the old groupings. The 2011 Census revision "
                "of UK net migration (2001-2011) is carried in both editions."
            ),
            status_note=(
                "Series is closed. The 1991-2003 years exist only under the old "
                "groupings; the new groupings begin in 2004."
            ),
            related_indicator_ids=[
                "long-term-international-immigration",
                "long-term-international-emigration",
                "long-term-international-net-migration",
                "ltim-migration-by-nationality",
            ],
            notion_registry_url=NOTION_URL,
        )

    def ensure_pins(self) -> list[RawEvidence]:
        evidence: list[RawEvidence] = []
        for spec in SPECS.values():
            rel = f"{RAW_DIR}/{spec.filename}"
            path = self.data_root / rel
            if path.is_file():
                digest = sha256_file(path)
            else:
                digest = self.fetch_url(
                    spec.url, rel, official_release_date=spec.vintage
                ).evidence.checksum_sha256
            if digest != spec.sha256:
                raise RuntimeError(
                    f"Checksum mismatch for {spec.filename}: expected {spec.sha256}, got {digest}"
                )
            evidence.append(
                RawEvidence(
                    path=rel,
                    retrieved_at=datetime.now(timezone.utc).isoformat(),
                    checksum_sha256=digest,
                    content_type="application/vnd.ms-excel",
                    official_release_date=spec.vintage,
                    source_url=spec.url,
                )
            )
        return evidence

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        observations, stats = parse_all(self.data_root)
        check_observations(observations, stats)
        return observations


def main() -> None:
    connector = LtimHistoricalCountryOfResidenceConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    by_series: dict[str, int] = defaultdict(int)
    for obs in observations:
        by_series[_fields(obs.notes)["series"]] += 1
    print(f"{INDICATOR_ID}: wrote {len(observations)} observations")
    for series, count in sorted(by_series.items()):
        print(f"  {series}: {count} rows")
    for item in evidence:
        print(f"  sha256 {item.checksum_sha256[:12]}… {item.path}")


if __name__ == "__main__":
    main()
