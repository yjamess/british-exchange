"""ONS Families and households 2025 — regional sister tables (LFS survey estimates).

Approach (plain language):
1. The UK workbook we already pin (``familiesandhouseholdsuk2025.xlsx``) has no
   regional tables, so two *separate* ONS files are pinned here:
   - "Households by household size, regions of England and GB constituent countries"
   - "Families by family type, regions of England and GB constituent countries"
   Both were released on 17 April 2026 and cover 2015-2025 (not 1996).
2. Each workbook has one sheet per place: the nine English regions, England,
   Wales and Scotland. Every sheet has the same shape: one row per category and,
   for each year, three columns (Estimate, CV, CI+/-).
3. We read those sheets with one loop and write one row per
   place x year x category. Counts are published in thousands, so they are
   multiplied by 1000. Average household size is kept as published.

Things to remember when reading the numbers (what the ONS workbooks state):
- These are Labour Force Survey (LFS) *survey estimates* for the April to June
  quarter, not Census counts. Each estimate carries a CV class (a-d) and a 95%
  CI: read them before using a number.
- There is no UK or Northern Ireland row (ONS no longer publishes LFS family and
  household estimates for Northern Ireland). The Wales and Scotland figures are
  there so GB countries can be compared; the official household estimates come
  from the Welsh Government and National Records of Scotland.
- ONS says totals may not sum because of rounding.
- LFS weighting changed from 2020 because of COVID-19.

Analyst notes (our own wording, not from ONS): regional samples are smaller than
the UK sample, so regional estimates are less precise; these figures are not a
dwelling count; the series starts in 2015, not 1996.

See https://docs.python.org/3/library/pathlib.html and the ONS quality guide:
https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/methodologies/familiesandhouseholdsqmi
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._pinned import (
    NOT_PUBLISHED_FLAGS,
    Pin,
    PinnedConnector,
    clean_label,
    cv_class,
    estimate_triplets,
    notes_line,
    ons_file_url,
    require,
    to_number,
)
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "lfs-regional-households-and-families"
NOTION_URL = "https://app.notion.com/p/42a65471768581df8c3ac3f0d5906176"
RELEASE_DATE = "2026-04-17"
LANDING_HOUSEHOLDS = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "families/datasets/householdsbyhouseholdsizeregionsofenglandandgbconstituentcountries"
)
LANDING_FAMILIES = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "families/datasets/familiesbyfamilytyperegionsofenglandandgbconstituentcountries"
)
_DATASETS = "/peoplepopulationandcommunity/birthsdeathsandmarriages/families/datasets"
HOUSEHOLDS_PIN = Pin(
    url=ons_file_url(
        f"{_DATASETS}/householdsbyhouseholdsizeregionsofenglandandgbconstituentcountries/"
        "2025/householdsizebyregionscountries2025.xlsx"
    ),
    raw_path="raw/2026-12-02/householdsizebyregionscountries2025.xlsx",
    sha256="a9db3df47cd05072a1d51c5f222da4e9c5cfa19af88f22b903a6032e72b80720",
    release_date=RELEASE_DATE,
)
FAMILIES_PIN = Pin(
    url=ons_file_url(
        f"{_DATASETS}/familiesbyfamilytyperegionsofenglandandgbconstituentcountries/"
        "2025/familiesbyregionscountries2025.xlsx"
    ),
    raw_path="raw/2026-12-02/familiesbyregionscountries2025.xlsx",
    sha256="e7660351194a85c1ecea731ddced843e238222af0d5379d029958b31a37bbb0b",
    release_date=RELEASE_DATE,
)
SOURCE_VERSION = (
    "Families and households in the UK 2025, regional datasets (LFS Q2, Apr 2026)"
)

# Sheet name -> (GSS code, label, geo_level, comparison_only)
# Wales and Scotland are included so GB countries can be compared; the official
# household estimates come from the Welsh Government and National Records of Scotland.
PLACES: dict[str, tuple[str, str, str, bool]] = {
    "North_East": ("E12000001", "North East", "region", False),
    "North_West": ("E12000002", "North West", "region", False),
    "Yorkshire_and_The_Humber": ("E12000003", "Yorkshire and The Humber", "region", False),
    "East_Midlands": ("E12000004", "East Midlands", "region", False),
    "West_Midlands": ("E12000005", "West Midlands", "region", False),
    "East": ("E12000006", "East of England", "region", False),
    "London": ("E12000007", "London", "region", False),
    "South_East": ("E12000008", "South East", "region", False),
    "South_West": ("E12000009", "South West", "region", False),
    "England": ("E92000001", "England", "country", False),
    "Wales": ("W92000004", "Wales", "country", True),
    "Scotland": ("S92000003", "Scotland", "country", True),
}

# Household-size rows: cleaned label -> (household_size, unit, scale).
# "six" and "seven_plus" are the two parts of "six_plus": never add them together.
HOUSEHOLD_ROWS: dict[str, tuple[str, str, float]] = {
    "one person": ("one", "households", 1000.0),
    "two people": ("two", "households", 1000.0),
    "three people": ("three", "households", 1000.0),
    "four people": ("four", "households", 1000.0),
    "five people": ("five", "households", 1000.0),
    "six or more people": ("six_plus", "households", 1000.0),
    "six people": ("six", "households", 1000.0),
    "seven or more people": ("seven_plus", "households", 1000.0),
    "all households": ("all", "households", 1000.0),
    "average household size (number of people)": (
        "average",
        "people per household",
        1.0,
    ),
}

# Family rows. Top-level rows end in "family"; the rows beneath say which kind
# of children the family has.
FAMILY_TYPES: dict[str, str] = {
    "married couple family": "married_couple",
    "civil partner couple family": "civil_partner_couple",
    "opposite-sex cohabiting couple family": "cohabiting_opposite_sex",
    "same-sex cohabiting couple family": "cohabiting_same_sex",
    "lone parent family": "lone_parent",
    "lone mother family": "lone_mother",
    "lone father family": "lone_father",
    "all families": "all",
}
CHILDREN: dict[str, str] = {
    "no children": "none",
    "dependent children": "dependent",
    "non-dependent children only": "non_dependent_only",
    # ONS merges these two for civil partner and same-sex cohabiting families
    # (note 3) because the samples are small. Keep them as one category.
    "no children or non-dependent children only": "none_or_non_dependent_only",
}


def _header_index(rows: Sequence[tuple[object, ...]], prefix: str) -> int:
    """Row number of the table header (first cell starts with ``prefix``)."""
    return next(
        i for i, r in enumerate(rows) if r and isinstance(r[0], str) and r[0].startswith(prefix)
    )


def _observation(
    *,
    sheet: str,
    year: int,
    value: float | None,
    unit: str,
    flag: str,
    notes: str,
) -> Observation:
    code, label, _level, _comparison = PLACES[sheet]
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=f"{year}-01-01",
        period_end=f"{year}-12-31",
        geography_code=code,
        geography_label=label,
        value=value,
        unit=unit,
        observation_status="final" if value is not None else "missing",
        source_version=SOURCE_VERSION,
        notes=notes,
    )


def _common_notes(sheet: str) -> dict[str, object]:
    _code, _label, level, comparison = PLACES[sheet]
    return {
        "geo_level": level,
        "comparison_only": "yes" if comparison else "",
        "measure_type": "survey",
        "basis": "survey_estimate",
        "source": "LFS_Q2",
    }


def parse_households(path: Path) -> list[Observation]:
    """Households by household size, for each place and year."""
    wb = load_workbook(path, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        for sheet in PLACES:
            rows = list(wb[sheet].iter_rows(values_only=True))
            header_idx = _header_index(rows, "Number of households")
            cols = estimate_triplets(rows[header_idx])
            for row in rows[header_idx + 1 :]:
                if not row or row[0] is None:
                    continue
                spec = HOUSEHOLD_ROWS.get(clean_label(row[0]).lower())
                if spec is None:
                    continue
                size, unit, scale = spec
                for year, c in sorted(cols.items()):
                    value, flag = to_number(row[c["est"]])
                    if flag in NOT_PUBLISHED_FLAGS:
                        continue
                    ci, _ = to_number(row[c["ci"]]) if "ci" in c else (None, "")
                    notes = notes_line(
                        series="FH-LFS-REG-HH",
                        kind="households_by_size" if size != "average" else "average_household_size",
                        household_size=size if size != "average" else "",
                        cv=cv_class(row[c["cv"]]) if "cv" in c else "",
                        ci95=None if ci is None else f"{ci * scale:g}",
                        gap=flag,
                        **_common_notes(sheet),
                    )
                    out.append(
                        _observation(
                            sheet=sheet,
                            year=year,
                            value=None if value is None else value * scale,
                            unit=unit,
                            flag=flag,
                            notes=notes,
                        )
                    )
    finally:
        wb.close()
    return out


def parse_families(path: Path) -> list[Observation]:
    """Families by family type and presence of children, for each place and year."""
    wb = load_workbook(path, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        for sheet in PLACES:
            rows = list(wb[sheet].iter_rows(values_only=True))
            header_idx = _header_index(rows, "Number of families")
            cols = estimate_triplets(rows[header_idx])
            family = ""
            for row in rows[header_idx + 1 :]:
                if not row or row[0] is None:
                    continue
                label = clean_label(row[0]).lower()
                if label in FAMILY_TYPES:
                    family, children = FAMILY_TYPES[label], "all"
                elif label in CHILDREN and family:
                    children = CHILDREN[label]
                else:
                    continue
                for year, c in sorted(cols.items()):
                    value, flag = to_number(row[c["est"]])
                    if flag in NOT_PUBLISHED_FLAGS:
                        continue
                    ci, _ = to_number(row[c["ci"]]) if "ci" in c else (None, "")
                    notes = notes_line(
                        series="FH-LFS-REG-FAM",
                        kind="families",
                        family_type=family,
                        children=children,
                        cv=cv_class(row[c["cv"]]) if "cv" in c else "",
                        ci95=None if ci is None else f"{ci * 1000:g}",
                        gap=flag,
                        **_common_notes(sheet),
                    )
                    out.append(
                        _observation(
                            sheet=sheet,
                            year=year,
                            value=None if value is None else value * 1000.0,
                            unit="families",
                            flag=flag,
                            notes=notes,
                        )
                    )
    finally:
        wb.close()
    return out


class LfsRegionalHouseholdsFamiliesConnector(PinnedConnector):
    pins = (HOUSEHOLDS_PIN, FAMILIES_PIN)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Households and families by region (England regions, Wales, Scotland; LFS survey estimate)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=LANDING_HOUSEHOLDS,
            series_id=(
                "Households by household size, regions of England and GB constituent "
                "countries 2025; Families by family type, regions of England and GB "
                "constituent countries 2025"
            ),
            geography=(
                "Nine regions of England, England, Wales and Scotland "
                "(no UK total and no Northern Ireland in these tables)"
            ),
            frequency="annual",
            unit="households / families / people per household",
            definition=(
                "Labour Force Survey survey estimates (April–June quarter) of "
                "households by household size (one to six or more people, plus "
                "average household size) and of families by family type and "
                "presence of children, for the regions of England, England, "
                "Wales and Scotland, 2015–2025. Each estimate carries an ONS CV "
                "class (a–d) and a 95% confidence interval."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.lfs_regional_households_families",
            curated_path="curated/observations.csv",
            update_cadence="annual (Families and households bulletin)",
            raw_evidence=list(evidence),
            transformations=(
                "Read the 12 place sheets in each workbook (header row = 'Number "
                "of households/families'). Counts published in thousands are "
                "scaled ×1000; CI+/- is scaled the same way; average household "
                "size is kept as published. kind=households_by_size / "
                "average_household_size / families; household_size=six and "
                "seven_plus are the parts of six_plus (never summed with it). "
                "[x]/[z]/blank cells are skipped; [u] and [w] cells are kept as "
                "missing with gap= recording the symbol. cv= holds only the CV "
                "class a–d. Wales and Scotland carry comparison_only=yes. "
                "ONS 'East' is labelled East of England (E12000006)."
            ),
            caveats=(
                "Survey estimates from the Labour Force Survey, not Census "
                "counts. Each figure is for the April to June quarter of the "
                "year; the period columns run 1 January to 31 December only to "
                "match families-and-households, so read each year as the April "
                "to June snapshot. Every estimate has a CV class and a 95% "
                "confidence interval: check cv= and ci95= on every row. Wales and "
                "Scotland figures are published so GB countries can be compared; "
                "the official household estimates come from the Welsh Government "
                "and National Records of Scotland. No UK total and no Northern "
                "Ireland (ONS no longer publishes LFS family and household "
                "estimates for Northern Ireland). ONS says totals may not sum "
                "because of rounding. Dependent / non-dependent children follow "
                "the ONS definitions in notes 5 and 6. LFS weighting changed from "
                "2020 because of COVID-19. "
                "(Analyst note, not from ONS) Regional samples are smaller than "
                "the UK sample, so regional estimates are less precise. "
                "(Analyst note, not from ONS) Many small groups (civil partner, "
                "same-sex cohabiting, lone father, six or more people) are CV "
                "class d in our rows. "
                "(Analyst note, not from ONS) Not a dwelling count (Housing owns "
                "stock). "
                "(Analyst note, not from ONS) These figures will not match Census "
                "2021 household counts. "
                "(Analyst note, not from ONS) The series starts in 2015, not 1996."
            ),
            revision_notes=(
                "2025 edition released 2026-04-17 (ONS cover sheet). "
                "(Analyst note, not from ONS) Earlier editions (2021–2024) "
                "exist as separate files and are not used. "
                "(Analyst note, not from ONS) Next release to be announced."
            ),
            related_indicator_ids=[
                "families-and-households",
                "families-dependent-children",
                "census-household-size",
                "census-household-composition",
            ],
            status_note=(
                "Regional sister tables of the Families and households bulletin "
                "2025 (Q2 2025 survey)."
            ),
            notion_registry_url=NOTION_URL,
        )

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        """One row per raw workbook: where it came from, when, and its checksum."""
        infos = (
            SourceInfo(
                HOUSEHOLDS_PIN.raw_path,
                "ons-lfs-regional-households-by-size-2025",
                "Households by household size, regions of England and GB constituent countries (2025)",
                LANDING_HOUSEHOLDS,
            ),
            SourceInfo(
                FAMILIES_PIN.raw_path,
                "ons-lfs-regional-families-by-type-2025",
                "Families by family type, regions of England and GB constituent countries (2025)",
                LANDING_FAMILIES,
            ),
        )
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="Office for National Statistics",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=infos,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        out = parse_households(self.data_root / HOUSEHOLDS_PIN.raw_path)
        out += parse_families(self.data_root / FAMILIES_PIN.raw_path)
        require(out, INDICATOR_ID)
        out.sort(key=lambda o: (o.geography_code, o.notes, o.period_end))
        return out


# --------------------------------------------------------------------------
# Built-in checks. ``raw_cell`` reads the workbook directly (sheet + row label +
# column header), a different route from the parser, so agreement means the
# parser read the right cell.
# --------------------------------------------------------------------------


def raw_cell(path: Path, sheet: str, row_label: str, header: str, *, occurrence: int = 1) -> object:
    """Return the raw cell under ``header`` on the ``occurrence``-th row whose cleaned label is ``row_label``."""
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        rows = list(wb[sheet].iter_rows(values_only=True))
    finally:
        wb.close()
    head = next(r for r in rows if r and isinstance(r[0], str) and r[0].startswith("Number of"))
    col = next(i for i, c in enumerate(head) if isinstance(c, str) and c.strip() == header)
    seen = 0
    for row in rows:
        if row and row[0] is not None and clean_label(row[0]).lower() == row_label.lower():
            seen += 1
            if seen == occurrence:
                return row[col]
    raise KeyError(f"{row_label!r} #{occurrence} not found on {sheet}")


def _pick(obs: Sequence[Observation], code: str, needle: str, year: int = 2025) -> float | None:
    for o in obs:
        if o.geography_code == code and o.period_end == f"{year}-12-31" and needle in o.notes:
            return o.value
    raise KeyError(f"no row for {code} {needle} {year}")


def run_checks(data_root: Path, obs: Sequence[Observation]) -> list[str]:
    """Raise SystemExit on any failure; return the lines to print."""
    hh = data_root / HOUSEHOLDS_PIN.raw_path
    fam = data_root / FAMILIES_PIN.raw_path
    lines: list[str] = []

    # 1) Spot checks: curated value equals the raw cell (x1000 for thousands).
    # (sheet, place code, workbook, raw row label, which row with that label, note text, scale)
    spot = (
        ("North_East", "E12000001", hh, "One person", 1, "kind=households_by_size; household_size=one;", 1000.0),
        ("London", "E12000007", hh, "All households", 1, "kind=households_by_size; household_size=all;", 1000.0),
        ("England", "E92000001", hh, "Average household size (number of people)", 1, "kind=average_household_size;", 1.0),
        ("North_East", "E12000001", fam, "Married couple family", 1, "kind=families; family_type=married_couple; children=all;", 1000.0),
        # "Dependent children" appears under Married (#1), Civil partner (#2),
        # Opposite-sex cohabiting (#3), Same-sex cohabiting (#4), Lone parent (#5).
        ("East_Midlands", "E12000004", fam, "Dependent children", 5, "kind=families; family_type=lone_parent; children=dependent;", 1000.0),
    )
    for sheet, code, path, label, nth, needle, scale in spot:
        raw = raw_cell(path, sheet, label, "2025 Estimate", occurrence=nth)
        expected = float(raw) * scale  # type: ignore[arg-type]
        got = _pick(obs, code, needle)
        if got != expected:
            raise SystemExit(f"QA fail {sheet} {label}: curated {got} != raw {expected}")
        lines.append(f"spot ok: {sheet} / {label} (#{nth}) 2025 = {got:,.2f} (raw cell {raw})")

    # 2) CV class and CI come through for one row.
    cv = raw_cell(hh, "North_East", "One person", "2025 CV")
    ci = raw_cell(hh, "North_East", "One person", "2025 CI+/-")
    note = next(
        o.notes
        for o in obs
        if o.geography_code == "E12000001"
        and o.period_end == "2025-12-31"
        and "household_size=one;" in o.notes
    )
    if f"cv={cv};" not in note or f"ci95={float(ci) * 1000:g};" not in note:  # type: ignore[arg-type]
        raise SystemExit(f"QA fail cv/ci: {note}")
    lines.append(f"cv/ci ok: North East one-person households cv={cv}, ci95=±{float(ci) * 1000:,.0f}")  # type: ignore[arg-type]

    # 3) Internal consistency: nine regions add up to England (rounding allows a few thousand).
    region_codes = [c for c, _l, lvl, _x in PLACES.values() if lvl == "region"]
    for needle, label in (
        ("kind=households_by_size; household_size=all;", "all households"),
        ("kind=families; family_type=all; children=all;", "all families"),
    ):
        total = sum(_pick(obs, c, needle) or 0.0 for c in region_codes)
        england = _pick(obs, "E92000001", needle) or 0.0
        if abs(total - england) > 9_000:
            raise SystemExit(f"QA fail regions vs England {label}: {total} vs {england}")
        lines.append(f"sum of 9 regions {label} 2025 = {total:,.0f} vs England {england:,.0f}")

    # 4) Sizes one..five + six_plus add to all households (within rounding).
    for code in ("E12000001", "E92000001"):
        parts = sum(
            _pick(obs, code, f"kind=households_by_size; household_size={s};") or 0.0
            for s in ("one", "two", "three", "four", "five", "six_plus")
        )
        total = _pick(obs, code, "kind=households_by_size; household_size=all;") or 0.0
        if abs(parts - total) > 6_000:
            raise SystemExit(f"QA fail size parts vs all for {code}: {parts} vs {total}")
        lines.append(f"size parts vs all ({code}) = {parts:,.0f} vs {total:,.0f}")
    return lines


def main() -> None:
    connector = LfsRegionalHouseholdsFamiliesConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    for line in run_checks(connector.data_root, observations):
        print(line)
    print(f"observations: {len(observations)}")
    for item in evidence:
        print(f"checksum={item.checksum_sha256}  {item.path}")


if __name__ == "__main__":
    main()
