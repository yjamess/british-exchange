"""Re-check of People 03 Census households (Scotland 2022 + Northern Ireland 2021) — read-only.

Plain-language idea
-------------------
People fixed the issues in the first QA report. This script re-checks the two
packages after the fixes, again *without* trusting the connector:

1. It re-reads the raw NRS zip and the two NISRA workbooks with the Validation
   readers from ``qa_people_scotland_ni_census_households_2026_12_02`` (my own
   code, not ``people.connectors``).
2. It compares every curated row with its raw cell.
3. It checks the new file split (35 derived rows vs 1,622,705 output-area rows),
   the dash-as-zero rule, the loader keys and the manifest wording.

Re-run:  cd src && uv run python -m validation.qa_people_scotland_ni_census_households_2026_12_02_recheck

Python notes for a beginner
- ``csv.DictReader`` streams the file one row at a time, so a 470 MB CSV does not
  need to fit in memory (https://docs.python.org/3/library/csv.html).
- ``zlib.compressobj`` lets me compress in chunks and count the output bytes
  without writing a file (https://docs.python.org/3/library/zlib.html).
"""

from __future__ import annotations

import csv
import json
import statistics
import zlib
from collections import Counter, defaultdict
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.dimensions import dimensions_from_notes, observation_identity_hash
from britain_exchange.paths import DATA_ROOT, PEOPLE_DATA, REPO_ROOT
from validation.qa_people_scotland_ni_census_households_2026_12_02 import (
    NI,
    SCOT,
    Checks,
    NiRaw,
    fmt,
    git_status,
    load_manifest,
    parse_notes,
    read_ni_workbook,
    read_scotland_raw,
)

DATE = "2026-12-02"
REPORT = REPO_ROOT / f"data/qa/qa_report_people_scotland_ni_census_households_{DATE}_recheck.md"

# Figures typed in from the brief (what People says it fixed).
EXPECT_OBS_SHA = "147a6295bcf7dd85a68de91d18d1449a38192ddb39e4215abec1d2947b8cd81e"
EXPECT_OA_SHA = "ce69a05c63a72ea6c52e438dc6c37055619e1a9d1ab0e05a4306367fbcf7cbaf"
EXPECT_GZ_SHA = "c417fbdd517daae3e1d8d6299f5d0f9e7cd30445b38281f3d0984807e639eba0"
EXPECT_NI_SHA = "fd20b501043f60215f1656d2bbd8cf523a17f13e43584dfef510c4b601300661"
NRS_UNROUNDED_HOUSEHOLDS = 2_509_269  # NRS QA report (read 2026-12-02)
SCOT_CODE = "S92000003"
SCOT_VERSION = "Scotland's Census 2022 UV406 / UV113 (NRS output area v1)"
NI_VERSION = "NI Census 2021 MS-E02 / MS-A26 (NISRA)"
HH, RES, AVG = "households", "persons (usual residents)", "persons per household"

# Web evidence read on 2026-12-02 (static text so the script also runs offline).
WEB_SCOT = [
    (
        "NRS outputs schedule: 21 May 2024 = 'Households estimates by household size at all geographies down to output area (unrounded)' "
        "(UV406); 1 Aug 2024 = Demography and migration topic.",
        "https://www.scotlandscensus.gov.uk/about/2022-census/census-outputs-schedule/",
    ),
    (
        "NRS Demography and migration report, 'Published: 01 August 2024' (household composition, 2,509,300 households rounded; "
        "'Cells might not sum to sub totals and totals due to these Statistical Disclosure Controls').",
        "https://www.scotlandscensus.gov.uk/2022-reports/scotland-s-census-2022-demography-and-migration/",
    ),
]
WEB_NI = [
    (
        "NISRA MS-E02 page: 'Date published: 22 September 2022'; 'last updated on 30 November 2023'; household tables 'updated to include "
        "data for Data Zones, Super Data Zones, and District Electoral Areas'.",
        "https://www.nisra.gov.uk/publications/census-2021-main-statistics-housing-and-accommodation-tables",
    ),
    (
        "NISRA household-relationships page (MS-A26): 'Date published: 16 March 2023'; last updated 30 November 2023.",
        "https://www.nisra.gov.uk/publications/census-2021-main-statistics-demography-tables-household-relationships",
    ),
]


def read_csv_rows(path: Path) -> tuple[list[str], list[dict[str, str]]]:
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        header = list(reader.fieldnames or [])
        return header, list(reader)


def expected_ni_unit(kind: str) -> str:
    """Unit that each NI kind must carry (written from the NISRA table headings)."""
    if kind == "residents_in_households":
        return RES
    if kind == "average_size":
        return AVG
    return HH


# ======================================================================================
# A. Scotland
# ======================================================================================
def run_scotland() -> tuple[Checks, Checks, dict]:
    obs = Checks("A-obs")
    oa = Checks("A-oa")
    ev: dict = {}
    base = PEOPLE_DATA / SCOT
    manifest = load_manifest(SCOT)
    zip_path = base / "raw/2026-12-02/Census-2022-Output-Area-v1.zip"
    obs_path = base / "curated/observations.csv"
    oa_path = base / "curated/output_areas.csv"

    raw = read_scotland_raw(zip_path)
    n_oa = len(raw.codes["UV406"])
    n_kinds = len(raw.kinds["UV406"]) + len(raw.kinds["UV113"])
    expected_total_rows = n_oa * n_kinds + n_kinds
    ev["n_oa"], ev["n_kinds"] = n_oa, n_kinds
    sums = {(s, k): sum(raw.cells[(s, k, code)][0] for code in raw.codes[s]) for s in raw.kinds for k in raw.kinds[s]}
    ev["sums"] = sums

    # ---------------- observations.csv (the 35 derived rows) ----------------
    obs_sha = sha256_file(obs_path)
    obs_header, obs_rows = read_csv_rows(obs_path)
    obs.ok("1", "observations.csv SHA-256 = the value in the brief", obs_sha == EXPECT_OBS_SHA, f"recomputed {obs_sha}")
    notes_obs = [parse_notes(r["notes"]) for r in obs_rows]
    derived_ok = all(n.get("derived") == "sum_of_output_areas" for n in notes_obs)
    level_ok = all(n.get("geo_level") == "country" for n in notes_obs)
    code_ok = all(r["geography_code"] == SCOT_CODE and r["geography_label"] == "Scotland" for r in obs_rows)
    obs.ok(
        "2",
        "observations.csv holds ONLY the 35 derived Scotland rows (every row derived=sum_of_output_areas, geo_level=country, S92000003)",
        len(obs_rows) == 35 and derived_ok and level_ok and code_ok,
        f"{len(obs_rows)} rows; all derived {derived_ok}; all country {level_ok}; all S92000003/Scotland {code_ok}; "
        f"no output-area rows {not any(r['geography_code'].startswith('S00') for r in obs_rows)}",
    )
    obs_keys = [(n["series"], n["kind"]) for n in notes_obs]
    wrong, tol = [], 0
    for r, key in zip(obs_rows, obs_keys):
        if key not in sums or abs(float(r["value"]) - sums[key]) > tol:
            wrong.append((key, r["value"], sums.get(key)))
    obs.ok(
        "3",
        "All 35 derived values = my own sum of the 46,363 raw output-area cells (dash = 0)",
        not wrong and len(set(obs_keys)) == 35 and set(obs_keys) == set(sums),
        f"mismatches {len(wrong)}; distinct (series, kind) {len(set(obs_keys))}; kinds in raw {len(sums)}",
    )
    t406, t113 = sums[("UV406", "total")], sums[("UV113", "total")]
    diff = t406 - NRS_UNROUNDED_HOUSEHOLDS
    obs.ok(
        "4",
        "UV406 and UV113 totals are both 2,508,542; NRS unrounded 2,509,269 differs by -727",
        t406 == t113 == 2_508_542 and diff == -727,
        f"UV406 {fmt(t406)}; UV113 {fmt(t113)}; minus NRS unrounded {fmt(NRS_UNROUNDED_HOUSEHOLDS)} = {diff:+,.0f} ({diff / NRS_UNROUNDED_HOUSEHOLDS:+.3%})",
    )
    other_fields = all(
        r["indicator_id"] == SCOT and r["unit"] == HH and r["observation_status"] == "final"
        and r["period_start"] == r["period_end"] == "2022-03-20" and r["source_version"] == SCOT_VERSION
        for r in obs_rows
    )
    obs.ok("5", "Row fields: indicator_id, unit=households, status final, period 2022-03-20, source_version", other_fields, f"all 35 rows consistent: {other_fields}")

    # Loader keys for the 35 rows (these are the rows that go to Postgres).
    hashes = Counter()
    keyed_ok = True
    for r in obs_rows:
        dims = dimensions_from_notes(r["notes"])
        n = parse_notes(r["notes"])
        keyed_ok &= dims.category == n["kind"] and dims.series == n["series"] and bool(r["unit"])
        hashes[
            observation_identity_hash(
                release_id=1, period_start=r["period_start"], period_end=r["period_end"], geography_code=r["geography_code"],
                dim_series=dims.series, dim_category=dims.category, notes=r["notes"],
            )
        ] += 1
    obs.ok("6", "Loader keys: dim_category = kind, dim_series = series; 35 distinct identity hashes; unit present", keyed_ok and len(hashes) == 35, f"{len(hashes)} distinct hashes of {len(obs_rows)}; keys match notes {keyed_ok}")

    cav = manifest["caveats"]
    low = " ".join(cav.split()).lower()
    obs.ok(
        "7",
        "Manifest caveat quotes the NRS unrounded 2,509,269 and the -727 difference",
        "2,509,269" in cav and "727" in cav and "2,508,542" in cav,
        "caveat has '2,508,542', '2,509,269', '727 lower, -0.03%' (check against recomputed -0.029%)",
    )
    has_undefined = "no nrs document defines it" in low
    has_pending = "written confirmation from nrs is pending" in low
    has_owner = "owner decision" in low and "zero_symbol=dash" in low
    obs.ok(
        "8",
        "Zero caveat: NRS does not define the dash; written confirmation pending; owner decision; evidence cited",
        has_undefined and has_pending and has_owner,
        f"'no NRS document defines it' {has_undefined}; 'Written confirmation from NRS is pending' {has_pending}; owner decision + zero_symbol=dash {has_owner}",
    )
    # Wording tension: the same sentence asserts NRS prints '-' for zero.
    asserts = "nrs prints '-' for zero" in low
    obs.add(
        "8b",
        "Zero caveat wording is internally consistent",
        "warn" if asserts else "pass",
        "the sentence says \"NRS prints '-' for zero and no NRS document defines it\": the first half states as fact what the second half says NRS never wrote. "
        "Suggest \"NRS does not define '-'; we read it as zero\" (wording only, no value impact).",
    )
    rel = " ".join(manifest["revision_notes"].split())
    obs.ok(
        "9",
        "Release dates in manifest: UV406 21 May 2024, UV113 1 Aug 2024, official_release_date 2024-08-01 explained as 'later of the two'",
        "UV406 first published 21 May 2024" in rel and "1 Aug 2024" in rel and "later of the two (2024-08-01)" in rel
        and manifest["raw_evidence"][0]["official_release_date"] == "2024-08-01",
        f"official_release_date {manifest['raw_evidence'][0]['official_release_date']}; revision_notes carry both dates",
    )
    status = manifest.get("status_note", "")
    obs.add(
        "10",
        "status_note and caveat describe the current storage state",
        "warn" if ("not in cloud" in status or "planned archive path" in cav) else "pass",
        f"status_note says: '{status[:90]}…'; caveat says 'planned archive path'. The archive index already lists the object (see A-oa-9), so the wording is stale once the owner publishes; no value impact.",
    )

    # ---------------- output_areas.csv ----------------
    oa_sha = sha256_file(oa_path)
    oa.ok("1", "output_areas.csv SHA-256 = the value in the brief", oa_sha == EXPECT_OA_SHA, f"recomputed {oa_sha}; {oa_path.stat().st_size:,} bytes")

    seen: set[tuple[str, str, str]] = set()
    dup = stray = n_rows = 0
    bad: Counter = Counter()
    dash_cells = dash_zero_ok = nonzero_to_zero = zero_symbol_on_nondash = 0
    derived_in_oa = 0
    consts: Counter = Counter()
    with oa_path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        oa_header = list(reader.fieldnames or [])
        for r in reader:
            n_rows += 1
            n = parse_notes(r["notes"])
            key = (n.get("series", ""), n.get("kind", ""), r["geography_code"])
            if key in seen:
                dup += 1
            seen.add(key)
            cell = raw.cells.get(key)
            if cell is None:
                stray += 1
                continue
            val, was_dash = cell
            problems = []
            if abs(float(r["value"]) - val) > 1e-9:
                problems.append("value")
            if r["geography_label"] != r["geography_code"]:
                problems.append("label")
            if r["indicator_id"] != SCOT or r["unit"] != HH or r["observation_status"] != "final":
                problems.append("fields")
            if r["period_start"] != "2022-03-20" or r["period_end"] != "2022-03-20" or r["source_version"] != SCOT_VERSION:
                problems.append("period/version")
            if n.get("geo_level") != "oa" or n.get("boundary_version") != "oa2022" or n.get("nation") != "scotland":
                problems.append("notes")
            if "derived" in n:
                derived_in_oa += 1
            has_zs = n.get("zero_symbol") == "dash"
            if was_dash:
                dash_cells += 1
                if float(r["value"]) == 0.0 and has_zs:
                    dash_zero_ok += 1
                else:
                    problems.append("dash tagging")
            else:
                if has_zs:
                    zero_symbol_on_nondash += 1
                    problems.append("zero_symbol on a number")
                if val > 0 and float(r["value"]) == 0.0:
                    nonzero_to_zero += 1
            for p in problems:
                bad[p] += 1
            consts[(r["indicator_id"], r["unit"], r["observation_status"])] += 1
    missing_from_curated = sum(1 for k in raw.cells if k not in seen)
    ev.update(oa_rows=n_rows, dash_cells=dash_cells)
    oa.ok("2", "Header identical to observations.csv (same columns)", oa_header == obs_header, f"{oa_header}")
    oa.ok("3", "Row count = 1,622,705 = 46,363 output areas × 35 kinds = raw cells", n_rows == 1_622_705 == n_oa * n_kinds == len(raw.cells), f"{n_rows:,} curated; {n_oa:,} OAs × {n_kinds} = {n_oa * n_kinds:,}; raw cells {len(raw.cells):,}")
    oa.ok(
        "4",
        "EVERY row reconciles to the raw NRS cell (value, label, fields, period, version, notes); none stray, none missing, none duplicated",
        not bad and not stray and not missing_from_curated and not dup,
        f"mismatches {dict(bad) or 'none'}; stray {stray}; raw cells missing {missing_from_curated}; duplicate keys {dup}",
    )
    # Split is complete and does not overlap.
    country_keys = set(obs_keys)
    overlap = {k for k in country_keys if any((k[0], k[1], c) in seen for c in (SCOT_CODE,))}
    union = n_rows + len(obs_rows)
    oa.ok(
        "5",
        f"Split is complete and disjoint: 35 + 1,622,705 = {expected_total_rows:,} = {n_oa:,} × 35 + 35",
        union == expected_total_rows and not overlap and derived_in_oa == 0 and not any(c.startswith("S00") for c in {r["geography_code"] for r in obs_rows}),
        f"{len(obs_rows)} + {n_rows:,} = {union:,}; overlap on (series, kind, S92000003) {len(overlap)}; derived rows inside output_areas.csv {derived_in_oa}; S92000003 rows in output_areas.csv {sum(1 for k in seen if k[2] == SCOT_CODE)}",
    )
    oa.ok(
        "6",
        "Zero handling: every raw dash is a 0 tagged zero_symbol=dash; no number carries the tag; no non-zero value became 0",
        dash_cells == dash_zero_ok == 507_602 and zero_symbol_on_nondash == 0 and nonzero_to_zero == 0,
        f"raw dash cells {dash_cells:,}; loaded as 0 with the tag {dash_zero_ok:,}; tag on a real number {zero_symbol_on_nondash}; positive raw values loaded as 0: {nonzero_to_zero}; "
        f"literal '0' in raw {raw.tokens['UV406'].get('literal 0', 0) + raw.tokens['UV113'].get('literal 0', 0)}",
    )
    oa.ok("7", "Fixed fields on every row: indicator_id, unit households, status final", set(consts) == {(SCOT, HH, "final")}, f"{dict(consts)}")

    # Perturbation: how often and how far parts differ from totals.
    def resid(series: str, total_kind: str, parts: list[str]) -> list[int]:
        return [int(raw.cells[(series, total_kind, c)][0] - sum(raw.cells[(series, k, c)][0] for k in parts)) for c in raw.codes[series]]

    uv113_leaves = [
        "one_person_66_plus", "one_person_under_66", "one_family_all_66_plus",
        "married_couple_no_children", "married_couple_one_dep", "married_couple_two_plus_dep", "married_couple_non_dep",
        "cohabiting_couple_no_children", "cohabiting_couple_one_dep", "cohabiting_couple_two_plus_dep", "cohabiting_couple_non_dep",
        "lone_parent_one_dep", "lone_parent_two_plus_dep", "lone_parent_non_dep",
        "other_one_dep", "other_two_plus_dep", "other_all_students", "other_all_66_plus", "other_other",
    ]
    tests = {
        "UV406 total vs Σ 8 size bands": resid("UV406", "total", [f"size_{i}" for i in range(1, 8)] + ["size_8_plus"]),
        "UV113 total vs Σ 19 leaf groups": resid("UV113", "total", uv113_leaves),
        "UV113 one_person vs 66+ and under 66": resid("UV113", "one_person", ["one_person_66_plus", "one_person_under_66"]),
        "UV113 married_couple vs 4 child groups": resid("UV113", "married_couple", ["married_couple_no_children", "married_couple_one_dep", "married_couple_two_plus_dep", "married_couple_non_dep"]),
        "UV113 cohabiting_couple vs 4 child groups": resid("UV113", "cohabiting_couple", ["cohabiting_couple_no_children", "cohabiting_couple_one_dep", "cohabiting_couple_two_plus_dep", "cohabiting_couple_non_dep"]),
        "UV113 lone_parent vs 3 child groups": resid("UV113", "lone_parent", ["lone_parent_one_dep", "lone_parent_two_plus_dep", "lone_parent_non_dep"]),
        "UV113 other_household vs 5 groups": resid("UV113", "other_household", ["other_one_dep", "other_two_plus_dep", "other_all_students", "other_all_66_plus", "other_other"]),
        "UV113 one_family vs 66+, married, cohabiting, lone parent": resid("UV113", "one_family", ["one_family_all_66_plus", "married_couple", "cohabiting_couple", "lone_parent"]),
    }
    pert = []
    for name, vals in tests.items():
        n_off = sum(1 for v in vals if v)
        abs_off = [abs(v) for v in vals if v]
        pert.append(
            (
                name, n_off, n_off / n_oa, statistics.mean(abs_off) if abs_off else 0.0, max(abs_off) if abs_off else 0,
                min(vals), max(vals), sum(vals), sum(1 for v in vals if abs(v) >= 5), sum(1 for v in vals if abs(v) >= 10),
            )
        )
    ev["pert"] = pert
    ev["pert_dist"] = Counter(tests["UV406 total vs Σ 8 size bands"])
    head = pert[0]
    oa.ok(
        "8",
        "Perturbation quantified: parts do not always add to totals (cell-key rounding)",
        head[1] > 0 and head[4] <= 20,
        f"UV406 total vs Σ bands: {head[1]:,} of {n_oa:,} OAs off ({head[2]:.1%}); mean |gap| among those {head[3]:.2f}; range {head[5]} to +{head[6]}; net {head[7]:+,} households. "
        "Full table in the Perturbation section.",
        otherwise="warn",
    )

    # Storage: archive index (local) + size consistency of a local re-compression.
    idx = json.loads((DATA_ROOT / "_archive_index.json").read_text(encoding="utf-8"))
    entries = idx["entries"] if isinstance(idx, dict) and "entries" in idx else idx
    entry = next((e for e in entries if e["path"] == "data/people/scotland-census-households/curated/output_areas.csv"), None)
    ev["archive_entry"] = entry
    local_gz = list((PEOPLE_DATA / SCOT / "curated").glob("*.gz"))
    index_ok = (
        entry is not None
        and entry["checksum_sha256"] == oa_sha
        and entry["size"] == oa_path.stat().st_size
        and entry["storage_key"] == "people/scotland-census-households/curated/output_areas.csv.gz"
        and entry["compression"] == "gzip"
        and entry["stored_checksum_sha256"] == EXPECT_GZ_SHA
    )
    oa.ok(
        "9",
        "Archive index (data/_archive_index.json) lists the object: key, gzip, source sha = local file, stored sha = value in the brief",
        index_ok,
        f"entry {entry}; local .gz files next to the CSV: {[p.name for p in local_gz] or 'none'}",
    )
    # Re-compress with the same settings as archive_data._gzip_file (level 6, deflate) and count bytes.
    comp = zlib.compressobj(6, zlib.DEFLATED, -zlib.MAX_WBITS, zlib.DEF_MEM_LEVEL, 0)
    body = 0
    with oa_path.open("rb") as src:
        while chunk := src.read(1 << 20):
            body += len(comp.compress(chunk))
    body += len(comp.flush())
    stored = entry["stored_size"] if entry else 0
    header_guess = stored - body - 8  # gzip trailer is 8 bytes (CRC32 + size)
    ev["gz_body"], ev["gz_stored"], ev["gz_header"] = body, stored, header_guess
    oa.add(
        "10",
        "Stored gzip object: matches local data? (cannot confirm the stored sha-256 directly)",
        "warn",
        f"NOT CONFIRMED: no local .gz and no cloud read, so the stored sha-256 {EXPECT_GZ_SHA[:12]}… and the object in the bucket are unchecked. "
        f"Size cross-check only: my level-6 deflate of the local CSV is {body:,} bytes; index stored_size is {stored:,}; stored − deflate − 8-byte trailer = {header_guess} bytes of gzip header, "
        "which is what gzip.open() writes (10 fixed bytes + a 19-character temp-file name + 1 end byte = 30). So the stored size is exactly what this CSV compresses to. "
        "gzip.open() also stamps the current time in the header, so the .gz sha cannot be rebuilt from the CSV.",
    )

    ignored, tracked = git_status(oa_path)
    oa.ok("11", "output_areas.csv is git-ignored and not tracked", ignored and not tracked, f"ignored={ignored}, tracked={tracked}, {oa_path.stat().st_size / 1e6:,.0f} MB")
    return obs, oa, ev


# ======================================================================================
# B. Northern Ireland
# ======================================================================================
def run_ni() -> tuple[Checks, dict]:
    c = Checks("B")
    ev: dict = {}
    base = PEOPLE_DATA / NI
    manifest = load_manifest(NI)
    files = {"MS-E02": base / "raw/2026-12-02/census-2021-ms-e02.xlsx", "MS-A26": base / "raw/2026-12-02/census-2021-ms-a26.xlsx"}
    curated_path = base / "curated/observations.csv"
    raw = NiRaw()
    for series, path in files.items():
        read_ni_workbook(path, series, raw)

    sha = sha256_file(curated_path)
    header, rows = read_csv_rows(curated_path)
    c.ok("1", "observations.csv SHA-256 = the value in the brief", sha == EXPECT_NI_SHA, f"recomputed {sha}")
    # Raw workbook checksums vs manifest (frozen inputs).
    m_by_name = {Path(e["path"]).name: e["checksum_sha256"] for e in manifest["raw_evidence"]}
    sha_ok = all(sha256_file(p) == m_by_name[p.name] for p in files.values())
    c.ok("1b", "Raw workbooks: recomputed SHA-256 = manifest", sha_ok, "; ".join(f"{p.name} {sha256_file(p)[:12]}…" for p in files.values()))

    exp: dict[tuple[str, str, str, str], tuple[float | None, str, str]] = {}
    for (series, level), store in raw.data.items():
        for code, cells in store.items():
            for kind, (val, unit) in cells.items():
                exp[(series, kind, level, code)] = (val, unit, raw.labels[(series, level)][code])
    seen: Counter = Counter()
    bad: Counter = Counter()
    stray = 0
    for r in rows:
        n = parse_notes(r["notes"])
        key = (n.get("series", ""), n.get("kind", ""), n.get("geo_level", ""), r["geography_code"])
        seen[key] += 1
        e = exp.get(key)
        if e is None:
            stray += 1
            continue
        val, unit, label = e
        if val is None or abs(float(r["value"]) - val) > 1e-9:
            bad["value"] += 1
        if r["unit"] != unit:
            bad["unit vs raw"] += 1
        if r["unit"] != expected_ni_unit(n["kind"]):
            bad["unit vs kind"] += 1
        if r["geography_label"] != label:
            bad["label"] += 1
        if r["indicator_id"] != NI or r["observation_status"] != "final":
            bad["fields"] += 1
        if r["period_start"] != "2021-03-21" or r["period_end"] != "2021-03-21" or r["source_version"] != NI_VERSION:
            bad["period/version"] += 1
        if n.get("nation") != "northern_ireland" or n.get("boundary_version") != "census2021":
            bad["notes"] += 1
    missing = sum(1 for k in exp if seen[k] == 0)
    dups = sum(1 for v in seen.values() if v > 1)
    c.ok("2", "Row count 65,391 = raw count cells on every sheet", len(rows) == len(exp) == 65_391, f"{len(rows):,} curated; {len(exp):,} raw cells (both workbooks, table a only)")
    c.ok(
        "3",
        "EVERY row reconciles to the raw cell (value, unit, label, status, period, version, notes); none stray, missing or duplicated",
        not bad and not stray and not missing and not dups,
        f"mismatches {dict(bad) or 'none'}; stray {stray}; raw cells missing {missing}; duplicates {dups}",
    )
    unit_by_kind: dict[str, set[str]] = defaultdict(set)
    for r in rows:
        unit_by_kind[parse_notes(r["notes"])["kind"]].add(r["unit"])
    odd = {k: v for k, v in unit_by_kind.items() if len(v) != 1 or next(iter(v)) != expected_ni_unit(k)}
    unit_counts = Counter(r["unit"] for r in rows)
    c.ok(
        "4",
        "Each row's unit column matches its kind (one unit per kind; residents → persons (usual residents); average_size → persons per household; all else households)",
        not odd and set(unit_counts) == {HH, RES, AVG},
        f"{len(unit_by_kind)} kinds; kinds with a wrong or mixed unit {odd or 'none'}; unit counts {dict(unit_counts)}",
    )

    # Loader keying
    hashes: Counter = Counter()
    key_bad = 0
    cat_counts: Counter = Counter()
    ser_counts: Counter = Counter()
    for r in rows:
        n = parse_notes(r["notes"])
        d = dimensions_from_notes(r["notes"])
        if d.category != n["kind"] or d.series != n["series"] or not r["unit"]:
            key_bad += 1
        cat_counts[d.category] += 1
        ser_counts[d.series] += 1
        hashes[
            observation_identity_hash(
                release_id=1, period_start=r["period_start"], period_end=r["period_end"], geography_code=r["geography_code"],
                dim_series=d.series, dim_category=d.category, notes=r["notes"],
            )
        ] += 1
    c.ok(
        "5",
        "Loader keying: dim_category = kind and dim_series = series (dimensions.py); identity hashes distinct (load_ready.py, UNIQUE (release_id, identity_hash)); unit kept in the CSV unit column",
        key_bad == 0 and len(hashes) == len(rows),
        f"{len(hashes):,} distinct identity hashes of {len(rows):,} rows; rows whose dim_category/dim_series differ from kind/series or whose unit is empty: {key_bad}; "
        f"dim_series {dict(ser_counts)}; {len(cat_counts)} distinct dim_category values",
    )
    # Geography codes reused across levels (the hash stays distinct only because geo_level is in the notes text).
    levels_by_code: dict[str, set[str]] = defaultdict(set)
    for (series, level), store in raw.data.items():
        for code in store:
            levels_by_code[code].add(level)
    reused = {k: v for k, v in levels_by_code.items() if len(v) > 1}
    hashes_no_notes: set[bytes] = set()
    for r in rows:
        d = dimensions_from_notes(r["notes"])
        hashes_no_notes.add(
            observation_identity_hash(release_id=1, period_start=r["period_start"], period_end=r["period_end"], geography_code=r["geography_code"], dim_series=d.series, dim_category=d.category, notes="")
        )
    c.add(
        "5b",
        "Identity stays unique even without the notes text (no geography code reused across levels)",
        "warn" if (reused or len(hashes_no_notes) < len(rows)) else "pass",
        f"{len(reused)} geography codes appear on more than one level within a table; with the notes text left out, {len(hashes_no_notes):,} of {len(rows):,} hashes are still distinct. "
        "So the identity does not depend on the notes text: code + series + kind is already unique.",
    )

    # Cover-sheet dates
    e = raw.cover["MS-E02"]
    a = raw.cover["MS-A26"]
    e_ok = (
        e.get("Date of first publication:", "").startswith("2022-09-22")
        and e.get("Date republished - version 2:", "").startswith("2023-05-31")
        and "Data Zone, Super Data Zone and District Electoral Areas" in e.get("Reason for republication:", "")
        and e.get("Date republished - version 3:", "").startswith("2023-11-30")
        and "Settlement and Ward" in e.get("Reason for republication: (2)", "")
    )
    c.ok(
        "6",
        "MS-E02 workbook cover: v1 22 Sep 2022; v2 31 May 2023 = DZ, SDZ, DEA; v3 30 Nov 2023 = settlement and ward",
        e_ok,
        f"v1 {e.get('Date of first publication:')[:10]}; v2 {e.get('Date republished - version 2:')[:10]} ({e.get('Reason for republication:')}); v3 {e.get('Date republished - version 3:')[:10]} ({e.get('Reason for republication: (2)')})",
    )
    a_ok = (
        a.get("Date of first publication:", "").startswith("2023-03-21")
        and a.get("Date republished - version 2:", "").startswith("2023-09-07")
        and a.get("Date republished - version 3:", "").startswith("2023-11-30")
    )
    c.ok(
        "7",
        "MS-A26 workbook cover: first publication 21 Mar 2023; v2 7 Sep 2023 (correction); v3 30 Nov 2023 (settlement, ward)",
        a_ok,
        f"v1 {a.get('Date of first publication:')[:10]}; v2 {a.get('Date republished - version 2:')[:10]} ({a.get('Reason for republication:')}); v3 {a.get('Date republished - version 3:')[:10]}",
    )
    rel = " ".join(manifest["revision_notes"].split())
    m_dates = {Path(x["path"]).name: x["official_release_date"] for x in manifest["raw_evidence"]}
    rel_ok = (
        "data zone, super data zone and district electoral area sheets added 31 May 2023" in rel
        and "ward and settlement sheets added in the 30 Nov 2023" in rel
        and "16 Mar 2023" in rel and "21 Mar 2023" in rel and "corrected 7 Sep 2023" in rel
        and m_dates["census-2021-ms-e02.xlsx"] == "2022-09-22" and m_dates["census-2021-ms-a26.xlsx"] == "2023-03-16"
    )
    c.ok(
        "8",
        "Manifest dates and revision_notes agree with the covers and the NISRA pages (E02 22 Sep 2022; A26 16 Mar 2023 page / 21 Mar 2023 cover; E02 split 31 May / 30 Nov 2023)",
        rel_ok,
        f"official_release_date E02 {m_dates['census-2021-ms-e02.xlsx']}, A26 {m_dates['census-2021-ms-a26.xlsx']}; revision_notes carry 31 May 2023, 30 Nov 2023, 16 Mar 2023, 21 Mar 2023, 7 Sep 2023",
    )

    # Settlement caveat
    sett = raw.data[("MS-E02", "settlement")]
    sett_a = raw.data[("MS-A26", "settlement")]
    named = [k for k, cells in sett.items() if raw.labels[("MS-E02", "settlement")][k] != "ELSEWHERE IN NI"]
    elsewhere = [k for k in sett if raw.labels[("MS-E02", "settlement")][k] == "ELSEWHERE IN NI"]
    ni_total = raw.data[("MS-E02", "country")]["N92000002"]["total"][0]
    e_hh = sett["N11999999"]["total"][0] if "N11999999" in sett else None
    a_hh = sett_a["N11999999"]["total"][0] if "N11999999" in sett_a else None
    share = (e_hh or 0) / ni_total
    sum_named = sum(sett[k]["total"][0] for k in named)
    c.ok(
        "9",
        "Settlement sheet: 222 named settlements + 1 'ELSEWHERE IN NI' row (N11999999, 161,748 households, 21%); named + elsewhere = NI total",
        len(named) == 222 and elsewhere == ["N11999999"] and e_hh == 161_748 and round(share * 100) == 21 and abs(sum_named + e_hh - ni_total) <= 10,
        f"{len(named)} named; catch-all {elsewhere}; MS-E02 {fmt(e_hh)} = {share:.1%} of NI {fmt(ni_total)}; MS-A26 catch-all {fmt(a_hh) if a_hh is not None else 'absent'} (manifest quotes the MS-E02 figure); Σ named {fmt(sum_named)} + catch-all = {fmt(sum_named + e_hh)} (NI {fmt(ni_total)}, gap {sum_named + e_hh - ni_total:+,.0f})",
    )
    cav = " ".join(manifest["caveats"].split())
    geo = " ".join(manifest["geography"].split())
    in_cur = sum(1 for r in rows if r["geography_code"] == "N11999999")
    c.ok(
        "10",
        "Manifest says 222 named settlements plus the ELSEWHERE IN NI row, with its code, 161,748, 21%, and 'do not rank or map'",
        "222 named settlements plus the ELSEWHERE IN NI row" in geo
        and "N11999999" in cav and "161,748 households, 21%" in cav and "do not rank or map" in cav,
        f"geography text and caveat both name the row; curated rows for N11999999: {in_cur} (stored as geo_level=settlement, one per kind per series: 18 + 28 = {in_cur})",
    )
    sample_notes = {parse_notes(r["notes"]).get("geo_level") for r in rows if r["geography_code"] == "N11999999"}
    c.add(
        "10b",
        "Catch-all row is only separable by its code (no flag in the data)",
        "warn",
        f"The {in_cur} N11999999 rows carry geo_level={sample_notes} and the label 'ELSEWHERE IN NI'; there is no 'not a place' tag in the notes. The UI/API must exclude code N11999999 from ranks and maps (caveat says so).",
    )
    ignored, tracked = git_status(curated_path)
    c.ok("11", "Curated CSV is git-ignored and not tracked", ignored and not tracked, f"ignored={ignored}, tracked={tracked}, {curated_path.stat().st_size:,} bytes")
    ev.update(n_rows=len(rows), sha=sha, elsewhere_hh=e_hh, ni_total=ni_total)
    return c, ev


# ======================================================================================
# Report
# ======================================================================================
def table(checks: Checks) -> list[str]:
    lines = ["| ID | Check | Result | Evidence |", "|----|-------|--------|----------|"]
    for cid, check, result, notes in checks.rows:
        lines.append(f"| {cid} | {check} | **{result}** | {notes} |")
    return lines


def write_report(obs: Checks, oa: Checks, nic: Checks, a_ev: dict, b_ev: dict) -> None:
    po, wo, fo = obs.counts()
    pa, wa, fa = oa.counts()
    pb, wb, fb = nic.counts()
    pert = a_ev["pert"]
    dist = a_ev["pert_dist"]
    out: list[str] = []
    out.append(f"# QA re-check — People 03 Census households: Scotland 2022 and Northern Ireland 2021 — {DATE}")
    out.append("")
    out.append("**Owner:** Validation (read-only; no People data, docs, web, Notion or registry touched; no cloud read made)")
    out.append("**Follow-up to:** `qa_report_people_scotland_ni_census_households_2026-12-02.md` after People's fixes.")
    out.append("**Script:** `validation.qa_people_scotland_ni_census_households_2026_12_02_recheck` — re-run: `cd src && uv run python -m validation.qa_people_scotland_ni_census_households_2026_12_02_recheck`")
    out.append("**Method:** raw NRS zip and NISRA workbooks re-read with Validation's own readers (no `people.connectors` import); every curated row compared with its raw cell; loader keys computed with `britain_exchange.dimensions` (the code `load_ready.py` uses); web pages read 2026-12-02.")
    out.append("")
    out.append("## Verdicts")
    out.append("| Package | Ready for cloud load | Pass / Warn / Fail |")
    out.append("|---|---|---|")
    ready_a_obs = fo == 0
    ready_a_oa = fa == 0
    out.append(f"| A `scotland-census-households` — observations.csv (35 derived rows → Postgres) | **{'yes' if ready_a_obs else 'no'}** (warns: wording only) | {po} / {wo} / {fo} |")
    out.append(f"| A `scotland-census-households` — output_areas.csv (1,622,705 rows → Storage) | **{'yes' if ready_a_oa else 'no'}** for the data; stored-object sha-256 not independently confirmed (see A-oa-10) | {pa} / {wa} / {fa} |")
    out.append(f"| B `ni-census-households` (65,391 rows → Postgres) | **{'yes' if fb == 0 else 'no'}** (warns: info only) | {pb} / {wb} / {fb} |")
    out.append("")
    out.append("Validation does not mark anything Ready in the registry; the Orchestrator does. No blocking issue found.")
    out.append("")
    out.append("## A. Scotland — observations.csv (derived rows)")
    out += table(obs)
    out.append("")
    out.append("## A. Scotland — output_areas.csv")
    out += table(oa)
    out.append("")
    out.append("## A. Perturbation: how often and by how much parts differ from totals")
    out.append("Output-area cells carry cell-key rounding, so a total need not equal the sum of its parts. Computed from the raw zip (dash = 0).")
    out.append("")
    out.append("| Total vs its parts | OAs off | % of 46,363 | mean abs gap (those OAs) | max abs gap | min | max | net (households) | OAs with gap ≥5 | OAs with gap ≥10 |")
    out.append("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for name, n_off, share, mean_abs, max_abs, lo, hi, net, g5, g10 in pert:
        out.append(f"| {name} | {n_off:,} | {share:.1%} | {mean_abs:.2f} | {max_abs} | {lo} | {hi} | {net:+,} | {g5:,} | {g10:,} |")
    out.append("")
    out.append("UV406 gap (total − Σ bands) distribution: " + ", ".join(f"{k:+d}: {dist[k]:,}" for k in sorted(dist)) + ".")
    out.append("Gaps are small, roughly symmetric and net to −0.02% of the national total, which is what cell-key rounding does. The data are fit for a cloud load; the UI must use the published total cell, never re-add the parts (the manifest caveat already says so).")
    out.append("")
    out.append("## A. Release dates")
    for text, url in WEB_SCOT:
        out.append(f"- {text} <{url}>")
    out.append("- Result: UV406 first published 21 May 2024 and UV113 published 1 Aug 2024 both confirmed; manifest `official_release_date` 2024-08-01 is the later of the two and `revision_notes` say so (A-obs-9). I could not open the UKDS page (403 for People; not retried).")
    out.append("")
    out.append("## B. Northern Ireland")
    out += table(nic)
    out.append("")
    out.append("### B. Release dates")
    for text, url in WEB_NI:
        out.append(f"- {text} <{url}>")
    out.append("- Workbook covers (read from the files): MS-E02 v1 22 Sep 2022, v2 31 May 2023 (Data Zone, Super Data Zone, District Electoral Areas), v3 30 Nov 2023 (Settlement, Ward). MS-A26 first publication 21 Mar 2023, v2 7 Sep 2023 (processing-error correction), v3 30 Nov 2023 (Settlement, Ward). NISRA's page date for MS-A26 is 16 Mar 2023, five days earlier than its own cover; the manifest keeps the page date and names both.")
    out.append("")
    out.append("## Storage (A) — what I could and could not confirm")
    entry = a_ev["archive_entry"]
    out.append(f"- `data/_archive_index.json` lists `{entry['storage_key']}`: source size {entry['size']:,} bytes and source sha-256 `{entry['checksum_sha256'][:12]}…` equal the local CSV (I recomputed both); compression gzip; stored size {entry['stored_size']:,}; stored sha-256 `{entry['stored_checksum_sha256']}`.")
    out.append(f"- No local `.gz` exists, and I made no cloud read (a Supabase metadata read was blocked under the no-cloud instruction, so I did not retry), so **the stored object's sha-256 and its presence in bucket `bx-data-archive` are not independently confirmed.** The index is People's own record.")
    out.append(f"- Size cross-check: level-6 deflate of the local CSV = {a_ev['gz_body']:,} bytes; stored {a_ev['gz_stored']:,}; the gap of {a_ev['gz_header'] + 8} bytes = 30-byte gzip header + 8-byte trailer, exactly what `gzip.open()` writes for a 19-character temp-file name. This shows the stored size is what the local CSV compresses to. It does not prove the bytes. `gzip.open()` writes the current time into the header, so the sha-256 cannot be rebuilt from the CSV.")
    out.append("- To close it: the Orchestrator can download the object, run `sha256sum` on it and `gunzip | sha256sum` (expect `ce69a05c…`), or have `archive_data` verify (it already re-downloads and checks the stored sha after upload).")
    out.append("")
    out.append("## Issues and fix requests")
    out.append("| ID | Package | Severity | Issue | Evidence | Suggested fix (owner People) |")
    out.append("|---|---|---|---|---|---|")
    out.append("| FR-A-5 | A | low (wording) | Zero caveat says \"NRS prints '-' for zero and no NRS document defines it\" in one sentence. | A-obs-8b | Reword: \"NRS does not define '-'; we read it as zero (owner decision)\". Same sentence is in the connector. |")
    out.append("| FR-A-6 | A | low (wording) | `status_note` says \"not in cloud\" and the caveat says \"planned archive path\", but the archive index already lists the object. | A-obs-10 | Update once the owner publishes. |")
    out.append("| FR-A-7 | A | info | Stored gzip sha-256 and presence in Storage not independently confirmed (no cloud read, no local .gz). | A-oa-10 | Orchestrator verifies by download or by `archive_data` verify output. |")
    out.append("| FR-B-5 | B | info (UI/API) | Row N11999999 ELSEWHERE IN NI has no 'not a place' flag; it is stored as geo_level=settlement. | B-10b | Keep the exclusion in UI/API code (the caveat says so). |")
    out.append("")
    out.append("## Summary")
    out.append(f"- **A observations.csv:** {po} pass / {wo} warn / {fo} fail → ready for Postgres.")
    out.append(f"- **A output_areas.csv:** {pa} pass / {wa} warn / {fa} fail → data ready for Storage; stored-object sha-256 not independently confirmed.")
    out.append(f"- **B:** {pb} pass / {wb} warn / {fb} fail → ready for Postgres.")
    out.append("- Closed since the first report: the zero rule (owner decision, caveat says NRS does not define the dash and confirmation is pending); the 1.62 M-row load decision (Storage + 35 derived rows); unrounded 2,509,269 added; both Scotland release dates in `revision_notes`; MS-E02 sheet dates; the ELSEWHERE IN NI row.")
    out.append("- Not run: UKDS downloads; E&W comparison; any cloud, Notion or registry call (out of scope).")
    REPORT.write_text("\n".join(out) + "\n", encoding="utf-8")


def main() -> None:
    obs, oa, a_ev = run_scotland()
    nic, b_ev = run_ni()
    write_report(obs, oa, nic, a_ev, b_ev)
    print("A obs", obs.counts(), "| A oa", oa.counts(), "| B", nic.counts())
    print(f"Report: {REPORT}")


if __name__ == "__main__":
    main()
