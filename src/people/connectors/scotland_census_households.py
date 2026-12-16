"""Scotland Census 2022 — households by size (UV406) and composition (UV113).

Approach (plain language):
1. Pin one official National Records of Scotland (NRS) download:
   ``Census-2022-Output-Area-v1.zip`` from scotlandscensus.gov.uk. It holds one CSV
   per census table with a row for every output area (about 46,000 small areas of
   roughly 50 households). The UK Data Service copies of the same tables, which
   also carry Scotland and council-area rows, answered 403 Forbidden
   on 2 Dec 2026, so those levels are not downloaded.
2. Read table UV406 (household size) and UV113 (household composition -
   households). UV113 is the single-variable composition table; the
   multivariate MV101 named earlier is not needed.
3. Turn every column heading into a short ``kind`` with a lookup table. If NRS
   renames or moves a column, the connector stops instead of mislabelling.
4. Add one Scotland row per kind, clearly marked ``derived=sum_of_output_areas``,
   because the zip has no nation row. This is the only derived value.
5. Write TWO curated files (AGENTS.md "Cloud completeness"):
   - ``curated/observations.csv``: only the 35 derived Scotland rows (loads to Postgres).
   - ``curated/output_areas.csv``: the 1,622,705 output-area rows (about 470 MB, so it
     goes to Supabase Storage, not Postgres rows). Same columns as observations.csv.

Dash rule (owner decision, 2 Dec 2026): the source prints a dash (-) and the number 0
never appears. No NRS document defines the dash, so this is an assumption, not an NRS
statement: written confirmation from NRS is pending. With dash = 0 the output areas
add up to 2,508,542 households, within 0.03% of NRS's unrounded 2,509,269, and a dash
meaning "hidden" would leave a visible gap. Dashes therefore become ``0`` with
``zero_symbol=dash`` in the notes. Cells have had cell-key perturbation, so parts need
not add up to totals.

Census Day 2022 (20 March 2022), Scotland only. Separate from England and Wales
(Census Day 2021) and Northern Ireland (``ni-census-households``).

Run (from ``src``)::

    uv run python -m people.connectors.scotland_census_households
"""

from __future__ import annotations

import csv
import zipfile
from io import StringIO
from pathlib import Path
from typing import Sequence

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation, write_observations_csv
from britain_exchange.paths import PEOPLE_DATA

from ._pinned import Pin, PinnedConnector, notes_line, require
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "scotland-census-households"
UNIT = "households"
SOURCE_VERSION = "Scotland's Census 2022 UV406 / UV113 (NRS output area v1)"
PERIOD = "2022-03-20"
NOTION_URL = "https://app.notion.com/p/42a6547176858183a199feae42037f82"
LICENCE = "Open Government Licence v3.0"
PUBLISHER = "National Records of Scotland (Scotland's Census)"
LANDING = "https://www.scotlandscensus.gov.uk/documents/2022-output-area-data/"

PIN = Pin(
    url=(
        "https://www.scotlandscensus.gov.uk/media/"
        "zz85kfinmf97whklasd98gfkadft5hj4f_Topic2H_20241120_1747/"
        "Census-2022-Output-Area-v1.zip"
    ),
    raw_path="raw/2026-12-02/Census-2022-Output-Area-v1.zip",
    sha256="6e1673bafa2d31a4342a767bb96872639697232706c0fa4cde5250da71afc58f",
    # UV406 was first published on 2024-05-21; UV113 was published on 2024-08-01 with
    # the Demography and migration topic. The manifest keeps the later date; both
    # dates are in revision_notes.
    release_date="2024-08-01",
    content_type="application/x-zip-compressed",
)

# Derived rows carry this note; it is how the two curated files are told apart.
DERIVED_NOTE = "derived=sum_of_output_areas"
OUTPUT_AREAS_FILE = "curated/output_areas.csv"
# Storage key, live and checked by download on 2 Dec 2026 (archive_data gzips files over 45 MB and adds ".gz").
ARCHIVE_PATH = (
    "bx-data-archive/people/scotland-census-households/curated/output_areas.csv.gz"
)
OUTPUT_AREA_COUNT = 46_363
KIND_COUNT = 35  # 9 household sizes + 26 compositions

SCOTLAND_CODE = "S92000003"
SCOTLAND_LABEL = "Scotland"

SIZE_COLUMNS: dict[str, str] = {
    "All occupied household spaces": "total",
    "One person": "size_1",
    "Two people": "size_2",
    "Three people": "size_3",
    "Four people": "size_4",
    "Five people": "size_5",
    "Six people": "size_6",
    "Seven people": "size_7",
    "Eight or more people": "size_8_plus",
}

_ONE_FAMILY = "One family household: "
_MARRIED = _ONE_FAMILY + "Married or civil partnership couple: "
_COHAB = _ONE_FAMILY + "Cohabiting couple: "
_LONE = _ONE_FAMILY + "Lone parent family: "
_OTHER = "Other household types: "
COMPOSITION_COLUMNS: dict[str, str] = {
    "All households": "total",
    "One person household: Total": "one_person",
    "One person household: Aged 66 and over": "one_person_66_plus",
    "One person household: Aged under 66": "one_person_under_66",
    _ONE_FAMILY + "Total": "one_family",
    _ONE_FAMILY + "All aged 66 and over": "one_family_all_66_plus",
    _MARRIED + "Total": "married_couple",
    _MARRIED + "No children": "married_couple_no_children",
    _MARRIED + "One dependent child": "married_couple_one_dep",
    _MARRIED + "Two or more dependent children": "married_couple_two_plus_dep",
    _MARRIED + "All children non-dependent": "married_couple_non_dep",
    _COHAB + "Total": "cohabiting_couple",
    _COHAB + "No children": "cohabiting_couple_no_children",
    _COHAB + "One dependent child": "cohabiting_couple_one_dep",
    _COHAB + "Two or more dependent children": "cohabiting_couple_two_plus_dep",
    _COHAB + "All children non-dependent": "cohabiting_couple_non_dep",
    _LONE + "Total": "lone_parent",
    _LONE + "One dependent child": "lone_parent_one_dep",
    _LONE + "Two or more dependent children": "lone_parent_two_plus_dep",
    _LONE + "All children non-dependent": "lone_parent_non_dep",
    _OTHER + "Total": "other_household",
    _OTHER + "One dependent child": "other_one_dep",
    _OTHER + "Two or more dependent children": "other_two_plus_dep",
    _OTHER + "All full-time students": "other_all_students",
    _OTHER + "All aged 66 and over": "other_all_66_plus",
    _OTHER + "Other": "other_other",
}

# (zip member, series id, heading -> kind)
TABLES: tuple[tuple[str, str, dict[str, str]], ...] = (
    ("UV406 - Household size.csv", "UV406", SIZE_COLUMNS),
    ("UV113 - Household composition - Households.csv", "UV113", COMPOSITION_COLUMNS),
)


def _read_table(
    archive: zipfile.ZipFile, member: str, columns: dict[str, str]
) -> tuple[list[str], list[list[str]]]:
    """Return (kinds in column order, data rows) for one NRS table CSV.

    The file starts with three title lines, then a header row whose first cell is
    empty, then one row per output area, then copyright lines.
    """
    text = archive.read(member).decode("utf-8-sig")
    kinds: list[str] = []
    data: list[list[str]] = []
    for row in csv.reader(StringIO(text)):
        if not row:
            continue
        if not kinds and row[0] == "" and len(row) > 1:
            for heading in row[1:]:
                if heading not in columns:
                    raise ValueError(f"{member}: unexpected column {heading!r}")
                kinds.append(columns[heading])
            continue
        if kinds and row[0].startswith("S00"):
            if len(row) != len(kinds) + 1:
                raise ValueError(f"{member}: {row[0]} has {len(row) - 1} cells")
            data.append(row)
    if not kinds or not data:
        raise ValueError(f"{member}: header or rows not found")
    return kinds, data


def parse_zip(zip_path: Path) -> list[Observation]:
    """Output-area observations plus one derived Scotland row per kind."""
    out: list[Observation] = []
    with zipfile.ZipFile(zip_path) as archive:
        for member, series, columns in TABLES:
            kinds, data = _read_table(archive, member, columns)
            notes_cache: dict[tuple[str, bool], str] = {}
            totals = [0.0] * len(kinds)

            def notes_for(kind: str, *, dash: bool) -> str:
                key = (kind, dash)
                if key not in notes_cache:
                    notes_cache[key] = notes_line(
                        series=series,
                        kind=kind,
                        geo_level="oa",
                        boundary_version="oa2022",
                        measure_type="stock",
                        census_day=PERIOD,
                        nation="scotland",
                        zero_symbol="dash" if dash else "",
                    )
                return notes_cache[key]

            for row in data:
                code = row[0]
                for idx, kind in enumerate(kinds):
                    cell = row[idx + 1].strip()
                    if cell == "-":
                        value: float | None = 0.0
                        dash = True
                    elif cell.isdigit():
                        value = float(cell)
                        dash = False
                    else:
                        value = None  # not a count we can read: keep it visible
                        dash = False
                    if value is not None:
                        totals[idx] += value
                    out.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=PERIOD,
                            period_end=PERIOD,
                            geography_code=code,
                            geography_label=code,  # NRS publishes no area name
                            value=value,
                            unit=UNIT,
                            observation_status="final" if value is not None else "missing",
                            source_version=SOURCE_VERSION,
                            notes=notes_for(kind, dash=dash),
                        )
                    )
            for idx, kind in enumerate(kinds):
                out.append(
                    Observation(
                        indicator_id=INDICATOR_ID,
                        period_start=PERIOD,
                        period_end=PERIOD,
                        geography_code=SCOTLAND_CODE,
                        geography_label=SCOTLAND_LABEL,
                        value=totals[idx],
                        unit=UNIT,
                        observation_status="final",
                        source_version=SOURCE_VERSION,
                        notes=notes_line(
                            series=series,
                            kind=kind,
                            geo_level="country",
                            boundary_version="oa2022",
                            measure_type="stock",
                            census_day=PERIOD,
                            nation="scotland",
                            derived=DERIVED_NOTE.split("=", 1)[1],
                        ),
                    )
                )
    require(out, INDICATOR_ID)
    return out


class ScotlandCensusHouseholdsConnector(PinnedConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=600.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Census households by size and composition (Scotland)",
            sector="people-society",
            publisher=PUBLISHER,
            source_url=LANDING,
            series_id="UV406 household size; UV113 household composition - households (Census 2022)",
            geography=(
                "Scotland (derived: sum of output areas) and 46,363 output areas "
                "(2022 boundaries); no council-area rows in the pinned file"
            ),
            frequency="census",
            unit=UNIT,
            definition=(
                "Households with at least one usual resident in Scotland on Census Day "
                "2022 (20 March 2022), by number of people (UV406: 1 to 7 and 8 or more) "
                "and by household composition (UV113: one person, one family and other "
                "households, by age and dependent children). Counts of households, "
                "not dwellings, rooms or bedrooms."
            ),
            licence=LICENCE,
            agent_owner="people",
            connector_module="people.connectors.scotland_census_households",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Read UV406 and UV113 from the NRS output-area zip; every column heading "
                "maps to a kind (UV406: total|size_1…size_8_plus; UV113: total|"
                "one_person*|one_family*|married_couple*|cohabiting_couple*|"
                "lone_parent*|other*). A dash in the source becomes 0 with "
                "zero_symbol=dash. geo_level=oa rows are as published (label = the "
                "output area code, NRS gives no name). The geo_level=country Scotland "
                "row is derived (derived=sum_of_output_areas) because the zip has no "
                "nation row; it is the sum of perturbed cells. nation=scotland; "
                "boundary_version=oa2022. Two curated files, same columns: "
                "curated/observations.csv holds only the 35 derived Scotland rows "
                "(Postgres); curated/output_areas.csv holds the 1,622,705 "
                "output-area rows (Supabase Storage)."
            ),
            caveats=(
                "Scotland Census 2022 (Census Day 20 March 2022, National Records of "
                "Scotland). Not comparable with the England and Wales Census 2021 "
                "tables (ONS TS017 and TS003, Census Day 21 March 2021) or the Northern "
                "Ireland Census 2021 tables (NISRA MS-E02 and MS-A26) except where the "
                "definition is the same: household sizes 1 to 5 line up with Northern "
                "Ireland, sizes 1 to 7 and 8 or more with England and Wales, while "
                "composition groups differ (here lone parents are one group, other "
                "households split out all full-time students; Northern Ireland splits "
                "lone parents by sex). Do not add the nations into a UK total without "
                "labelling the census years and producers. "
                "Dash treated as zero (zero_symbol=dash): NRS prints '-' for zero. "
                "No NRS document defines the dash; the owner decided on 2 Dec 2026 to "
                "load it as zero, pending written confirmation from NRS. The data "
                "support this (the number 0 never appears; with dash = 0 the "
                "output areas add up to within 0.03% of NRS's total). "
                "The Scotland row is derived by summing output areas "
                "(derived=sum_of_output_areas): 2,508,542 households, against NRS's "
                "unrounded 2,509,269 (727 lower, -0.03%; NRS's rounded headline is "
                "2,509,300). Treat the derived total as approximate and prefer the NRS "
                "published Scotland and council-area figures once the UK Data Service "
                "file is reachable. "
                "Output-area figures are perturbed by cell-key rounding and do not "
                "always add to their totals (an output area's size bands can differ "
                "from its total by several households); use the published total "
                "cell. Output areas hold about 50 households each, so single cells are "
                "noisy. The output-area file (curated/output_areas.csv, 1,622,705 "
                "rows) is not in Postgres. Output-area rows are held in Supabase "
                "Storage, bucket bx-data-archive, key "
                "people/scotland-census-households/curated/output_areas.csv.gz "
                "(sha256 c417fbdd517daae3e1d8d6299f5d0f9e7cd30445b38281f3d0984807e639eba0; "
                "checked by download 2 Dec 2026). Household size is not overcrowding or occupancy "
                "(Housing & Land owns those)."
            ),
            revision_notes=(
                "Pinned zip 'Census-2022-Output-Area-v1.zip' (73,578,316 bytes, HTTP "
                "Last-Modified 21 Jul 2026; the CSVs inside are dated 16 May 2024 for "
                "UV406 and 30 Jul 2024 for UV113). UV406 first published 21 May 2024; "
                "UV113 published with Demography and migration on 1 Aug 2024. "
                "official_release_date is the later of the two (2024-08-01). "
                "Blocked route: statistics.ukdataservice.ac.uk returned HTTP 403 "
                "Forbidden on 2 Dec 2026 for the dataset page, its CKAN API and the "
                "'All of Scotland' resource."
            ),
            related_indicator_ids=[
                "census-household-size",
                "census-household-composition",
                "ni-census-households",
            ],
            status_note=(
                "Totals (35 derived rows) loaded to Postgres as release 391 after "
                "Validation re-check 2026-12-02. Output-area rows are held in Storage "
                "(bx-data-archive), not in Postgres."
            ),
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_zip(self.data_root / PIN.raw_path)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        info = SourceInfo(
            PIN.raw_path,
            "nrs-census2022-output-area-v1",
            "Scotland's Census 2022 output area topic tables (UV406 household size, "
            "UV113 household composition)",
            LANDING,
        )
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher=PUBLISHER,
            licence=LICENCE,
            evidence=evidence,
            infos=(info,),
        )


def run_checks(rows: Sequence[Observation]) -> list[str]:
    """Reconcile values to the raw CSV cells and to NRS published headlines."""
    by: dict[tuple[str, str, str], float | None] = {}
    oa_count: dict[str, int] = {}
    for obs in rows:
        parts = dict(p.split("=", 1) for p in obs.notes.split("; "))
        by[(parts["series"], parts["kind"], obs.geography_code)] = obs.value
        if parts["kind"] == "total" and parts["geo_level"] == "oa":
            oa_count[parts["series"]] = oa_count.get(parts["series"], 0) + 1

    # Raw cells, read by eye from the CSVs (output area, table, column -> value).
    raw_checks: list[tuple[str, tuple[str, str, str], float]] = [
        ("UV406 S00135307 all occupied household spaces", ("UV406", "total", "S00135307"), 62.0),
        ("UV406 S00135307 one person", ("UV406", "size_1", "S00135307"), 22.0),
        ("UV406 S00135308 eight or more (dash = 0)", ("UV406", "size_8_plus", "S00135308"), 0.0),
        ("UV113 S00135307 one person household: total", ("UV113", "one_person", "S00135307"), 22.0),
        ("UV113 S00181669 all households", ("UV113", "total", "S00181669"), 50.0),
        ("UV113 S00181668 lone parent: total", ("UV113", "lone_parent", "S00181668"), 6.0),
    ]
    lines: list[str] = []
    for label, key, expected in raw_checks:
        got = by[key]
        if got is None or got != expected:
            raise SystemExit(f"CHECK FAIL {label}: expected {expected}, got {got}")
        lines.append(f"ok  raw cell {label} = {got:,.0f}")

    for series in ("UV406", "UV113"):
        if oa_count.get(series) != 46_363:
            raise SystemExit(f"CHECK FAIL {series} output areas {oa_count.get(series)}")
    lines.append("ok  46,363 output areas in both tables")

    total_406 = by[("UV406", "total", SCOTLAND_CODE)] or 0.0
    total_113 = by[("UV113", "total", SCOTLAND_CODE)] or 0.0
    if total_406 != 2_508_542.0 or total_406 != total_113:
        raise SystemExit(f"CHECK FAIL Scotland totals {total_406} / {total_113}")
    lines.append(f"ok  derived Scotland households UV406 = UV113 = {total_406:,.0f}")

    # NRS unrounded household count (NRS quality assurance report): 2,509,269.
    unrounded = 2_509_269.0
    if abs(total_406 - unrounded) / unrounded > 0.0005:
        raise SystemExit(f"CHECK FAIL derived {total_406} vs NRS unrounded {unrounded}")
    lines.append(
        f"ok  derived {total_406:,.0f} is {total_406 - unrounded:+,.0f} "
        f"({(total_406 - unrounded) / unrounded:+.3%}) vs NRS unrounded {unrounded:,.0f}"
    )

    # NRS headline figures are rounded (first release 14 Sep 2023, demography report
    # 1 Aug 2024): 2,509,300 households; 930,000 one person; 856,000 two people.
    published = (
        ("households", "total", 2_509_300.0, 1_000.0),
        ("one-person households", "size_1", 930_000.0, 1_000.0),
        ("two-person households", "size_2", 856_000.0, 1_000.0),
    )
    for name, kind, headline, tolerance in published:
        mine = by[("UV406", kind, SCOTLAND_CODE)] or 0.0
        if abs(mine - headline) > tolerance:
            raise SystemExit(f"CHECK FAIL {name}: derived {mine} vs NRS {headline}")
        lines.append(f"ok  derived {name} {mine:,.0f} within {tolerance:,.0f} of NRS {headline:,.0f}")
    return lines


def split_rows(
    rows: Sequence[Observation],
) -> tuple[list[Observation], list[Observation]]:
    """Return ``(derived Scotland rows, output-area rows)``.

    The derived rows are the ones whose notes say ``derived=sum_of_output_areas``.
    """
    derived = [o for o in rows if DERIVED_NOTE in o.notes]
    output_areas = [o for o in rows if DERIVED_NOTE not in o.notes]
    return derived, output_areas


def main() -> None:
    connector = ScotlandCensusHouseholdsConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    # Checks run on every row first, so nothing is written if they fail.
    check_lines = run_checks(observations)
    derived, output_areas = split_rows(observations)
    if len(derived) != KIND_COUNT or len(output_areas) != OUTPUT_AREA_COUNT * KIND_COUNT:
        raise SystemExit(
            f"CHECK FAIL split: {len(derived)} derived, {len(output_areas)} output-area rows"
        )
    if any(o.geography_code != SCOTLAND_CODE for o in derived):
        raise SystemExit("CHECK FAIL split: a derived row is not Scotland")
    check_lines.append(
        f"ok  split: {len(derived)} derived Scotland rows (observations.csv) + "
        f"{len(output_areas):,} output-area rows (output_areas.csv)"
    )

    # observations.csv = derived rows only (Postgres); output_areas.csv = Storage.
    connector.write_hand_off(evidence, derived)
    write_observations_csv(connector.data_root / OUTPUT_AREAS_FILE, output_areas)
    connector.write_register(evidence)
    for line in check_lines:
        print(line)
    missing = sum(1 for o in observations if o.observation_status == "missing")
    print(
        f"observations.csv: {len(derived)} rows; output_areas.csv: {len(output_areas):,} "
        f"rows (missing: {missing})"
    )
    for item in evidence:
        print(f"{item.path} sha256={item.checksum_sha256}")


if __name__ == "__main__":
    main()
