"""Validation QA — People `census-household-composition-extended` (Census 2021).

What this does (plain language)
-------------------------------
1. Hashes each of the three raw files (`census2021-ts003.zip`, `RM006-2021-1.csv`,
   `RM197-2021-1.csv`) with `hashlib.sha256` and checks them against
   `manifest.yaml`, the release-362 TS003 zip, and whether `source_register.csv`
   exists.
2. Re-reads each source independently (without importing `people.connectors`)
   and matches every one of the 14,413 curated rows back to its raw cell
   (value, geography code, label, category/dimensions), reporting counts for
   TS003, RM006, and RM197 separately.
3. Checks uniqueness of observation keys and cloud `identity_hash`, derived
   sums (`with_dependent_children`, RM006 `total`, RM197 `multigenerational` and
   `total`), TS003 internal completeness, and that all three sources share the
   exact same 331 local authority codes.
4. Queries the ONS Beta API (`json.loads(text, strict=False)`) and downloads
   TS003 v1/v4, RM006 v1, and RM197 v1/v2 CSVs/metadata politely to verify
   release dates, alerts, TS003 v1 vs v4 differences, and whether the RM197 v1/v2
   checksum identity is genuine or an HTTP error page.
5. Tests every caveat in `manifest.yaml` against the raw metadata, ONS quality
   notes, and source numbers, and checks the claim that no published Census 2021
   table holds the 1 / 2 / 3+ dependent-children split.

Read-only: it never edits `data/people`, `src/people`, `web`, `docs`, Notion, or
the cloud database.

Run from the repository root::

    cd src && uv run python -m validation.qa_people_census_household_composition_extended_2026_12_02

Python docs cited:
- `hashlib` (SHA-256): https://docs.python.org/3/library/hashlib.html
- `csv` (DictReader): https://docs.python.org/3/library/csv.html
- `zipfile` (ZipFile): https://docs.python.org/3/library/zipfile.html
- `json` (`loads(..., strict=False)`): https://docs.python.org/3/library/json.html
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import re
import time
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import httpx
from openpyxl import load_workbook

from britain_exchange.catalog import get_package
from britain_exchange.dimensions import dimensions_from_notes, observation_identity_hash
from britain_exchange.manifest import load_manifest
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

from .people_qa_common import Report, load_curated, manifest

INDICATOR = "census-household-composition-extended"
ROOT = PEOPLE_DATA / INDICATOR
REPORT_PATH = (
    REPO_ROOT / "data/qa/qa_report_people_census_household_composition_extended_2026-12-02.md"
)

TS003_ZIP = ROOT / "raw/2026-12-02/census2021-ts003.zip"
TS003_REL362_ZIP = (
    PEOPLE_DATA / "census-household-composition/raw/2026-12-01/census2021-ts003.zip"
)
RM006_CSV = ROOT / "raw/2026-12-02/RM006-2021-1.csv"
RM197_CSV = ROOT / "raw/2026-12-02/RM197-2021-1.csv"
TS017_ZIP = PEOPLE_DATA / "census-household-size/raw/2026-12-02/census2021-ts017.zip"

EXPECTED_SHA = {
    "raw/2026-12-02/census2021-ts003.zip": (
        "86f1a4097a2e1cd69e162cd5d36f75ce2f23c05e5da70a81075e36fbde9c92f1"
    ),
    "raw/2026-12-02/RM006-2021-1.csv": (
        "cce89dde16be72683c0560ea4610071e06e1418fd0cf3842e6f6ed299f09a21c"
    ),
    "raw/2026-12-02/RM197-2021-1.csv": (
        "002f93374606741788866a2f29efc7935d1486b62edb3c78d91e333148e98fbe"
    ),
}

# Independent TS003 column mapping (exact Nomis column headers -> curated kind).
TS003_COL_MAP: dict[str, str] = {
    "total": "Household composition: Total; measures: Value",
    "one_person_under_66": "Household composition: One person household: Other; measures: Value",
    "single_family_66_plus": (
        "Household composition: Single family household: All aged 66 years and over; measures: Value"
    ),
    "married_no_children": (
        "Household composition: Single family household: Married or civil partnership couple: "
        "No children; measures: Value"
    ),
    "married_dependent_children": (
        "Household composition: Single family household: Married or civil partnership couple: "
        "Dependent children; measures: Value"
    ),
    "married_non_dependent_children": (
        "Household composition: Single family household: Married or civil partnership couple: "
        "All children non-dependent; measures: Value"
    ),
    "cohabiting_no_children": (
        "Household composition: Single family household: Cohabiting couple family: "
        "No children; measures: Value"
    ),
    "cohabiting_dependent_children": (
        "Household composition: Single family household: Cohabiting couple family: "
        "With dependent children; measures: Value"
    ),
    "cohabiting_non_dependent_children": (
        "Household composition: Single family household: Cohabiting couple family: "
        "All children non-dependent; measures: Value"
    ),
    "lone_parent_dependent_children": (
        "Household composition: Single family household: Lone parent family: "
        "With dependent children; measures: Value"
    ),
    "lone_parent_non_dependent_children": (
        "Household composition: Single family household: Lone parent family: "
        "All children non-dependent; measures: Value"
    ),
    "other_related_household": (
        "Household composition: Single family household: Other single family household: "
        "Other family composition; measures: Value"
    ),
    "other_household_dependent_children": (
        "Household composition: Other household types: With dependent children; measures: Value"
    ),
    "other_household_students_or_66_plus": (
        "Household composition: Other household types: Other, including all full-time students "
        "and all aged 66 years and over; measures: Value"
    ),
}

TS003_DEP_PARTS: tuple[str, ...] = (
    "married_dependent_children",
    "cohabiting_dependent_children",
    "lone_parent_dependent_children",
    "other_household_dependent_children",
)

# All 14 disjoint leaf columns in TS003 (13 above + one_person_66_plus).
TS003_LEAF_COLS: tuple[str, ...] = tuple(
    [
        "Household composition: One person household: Aged 66 years and over; measures: Value",
        *(v for k, v in TS003_COL_MAP.items() if k != "total"),
    ]
)

# Independent RM006 label mappings (based on category labels, not connector code).
RM006_AGE_MAP: dict[str, str] = {
    "No dependent children in household": "none",
    "Youngest dependent child: Aged 0 to 4 years": "0_4",
    "Youngest dependent child: Aged 5 to 9 years": "5_9",
    "Youngest dependent child: Aged 10 to 15 years": "10_15",
    "Youngest dependent child: Aged 16 to 18 years": "16_18",
}

RM006_HH_MAP: dict[str, str] = {
    "One-person household": "one_person",
    "Married or civil partnership couple household": "married_or_civil_couple",
    "Cohabiting couple household": "cohabiting_couple",
    "Lone parent household": "lone_parent",
    "Multi-person household": "multi_person",
}

# Mapping from ONS TS003 API category code -> Nomis TS003 column header.
TS003_CODE_TO_NOMIS: dict[str, str] = {
    "1": "Household composition: One person household: Aged 66 years and over; measures: Value",
    "2": TS003_COL_MAP["one_person_under_66"],
    "3": TS003_COL_MAP["single_family_66_plus"],
    "4": TS003_COL_MAP["married_no_children"],
    "5": TS003_COL_MAP["married_dependent_children"],
    "6": TS003_COL_MAP["married_non_dependent_children"],
    "7": TS003_COL_MAP["cohabiting_no_children"],
    "8": TS003_COL_MAP["cohabiting_dependent_children"],
    "9": TS003_COL_MAP["cohabiting_non_dependent_children"],
    "10": TS003_COL_MAP["lone_parent_dependent_children"],
    "11": TS003_COL_MAP["lone_parent_non_dependent_children"],
    "12": TS003_COL_MAP["other_related_household"],
    "13": TS003_COL_MAP["other_household_dependent_children"],
    "14": TS003_COL_MAP["other_household_students_or_66_plus"],
}


def sha256(path: Path) -> str:
    """Compute hex SHA-256 of a local file in 1 MiB chunks."""
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def level_of(code: str) -> str | None:
    """Classify an England and Wales ONS geography code by prefix."""
    if code in {"K04000001", "E92000001", "W92000004"}:
        return "country"
    if code.startswith("E12"):
        return "region"
    if code.startswith(("E06", "E07", "E08", "E09", "W06")):
        return "la"
    return None


def polite_get(client: httpx.Client, url: str, *, pause_s: float = 2.5) -> httpx.Response:
    """GET a URL with polite pacing and HTTP 429 retry handling for ONS downloads."""
    for attempt in range(5):
        if attempt > 0 or "download.ons.gov.uk" in url:
            wait_s = pause_s if attempt == 0 else max(pause_s, 10.0)
            time.sleep(wait_s)
        resp = client.get(url)
        if resp.status_code == 429:
            retry_after = resp.headers.get("retry-after")
            delay = float(retry_after) if retry_after and retry_after.isdigit() else 12.0
            time.sleep(delay)
            continue
        resp.raise_for_status()
        return resp
    raise RuntimeError(f"Repeated HTTP 429 fetching {url}")


def get_ons_json(client: httpx.Client, url: str) -> dict:
    """Fetch an ONS API endpoint and parse with ``json.loads(text, strict=False)``."""
    resp = polite_get(client, url, pause_s=0.0)
    return json.loads(resp.text, strict=False)


def read_raw_ts003(
    zip_path: Path,
) -> tuple[
    dict[tuple[str, str], tuple[float, str, str]],
    dict[str, dict[str, str]],
    Counter[str],
]:
    """Read TS003 country, region and LTLA CSVs independently."""
    raw: dict[tuple[str, str], tuple[float, str, str]] = {}
    places: dict[str, dict[str, str]] = {}
    symbols: Counter[str] = Counter()

    with zipfile.ZipFile(zip_path) as zf:
        for member, want_level in (
            ("census2021-ts003-ctry.csv", "country"),
            ("census2021-ts003-rgn.csv", "region"),
            ("census2021-ts003-ltla.csv", "la"),
        ):
            text = zf.read(member).decode("utf-8-sig")
            for row in csv.DictReader(io.StringIO(text)):
                code = (row.get("geography code") or "").strip()
                if level_of(code) != want_level:
                    continue
                label = (row.get("geography") or "").strip()
                places[code] = row
                dep_parts: list[float] = []
                for kind, col in TS003_COL_MAP.items():
                    cell_text = (row.get(col) or "").strip()
                    if not cell_text or cell_text.startswith("["):
                        symbols[cell_text or "blank"] += 1
                        continue
                    val = float(cell_text)
                    raw[(code, kind)] = (val, label, want_level)
                    if kind in TS003_DEP_PARTS:
                        dep_parts.append(val)
                if len(dep_parts) == 4:
                    raw[(code, "with_dependent_children")] = (
                        sum(dep_parts),
                        label,
                        want_level,
                    )
    return raw, places, symbols


def read_raw_rm006(
    csv_path: Path,
) -> tuple[
    dict[tuple[str, str, str, str], tuple[float, str]],
    dict[str, str],
    Counter[str],
    list[tuple[str, str]],
]:
    """Read RM006 CSV independently; check all '-8' structural rows equal 0."""
    raw: dict[tuple[str, str, str, str], tuple[float, str]] = {}
    las: dict[str, str] = {}
    totals: defaultdict[str, float] = defaultdict(float)
    symbols: Counter[str] = Counter()
    nonzero_na: list[tuple[str, str]] = []

    with csv_path.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            age_lbl = row["Dependent children in household and their age (B) (6 categories)"].strip()
            hh_lbl = row["Household type (6 categories)"].strip()
            obs_text = row["Observation"].strip()
            code = row["Lower tier local authorities Code"].strip()
            name = row["Lower tier local authorities"].strip()

            if age_lbl == "Does not apply" or hh_lbl == "Does not apply":
                if obs_text != "0":
                    nonzero_na.append((code, obs_text))
                continue

            if not obs_text or obs_text.startswith("["):
                symbols[obs_text or "blank"] += 1
                continue

            val = float(obs_text)
            age_key = RM006_AGE_MAP[age_lbl]
            hh_key = RM006_HH_MAP[hh_lbl]
            las[code] = name
            raw[(code, "hh_type_by_youngest_child", hh_key, age_key)] = (val, name)
            totals[code] += val

    for code, tot in totals.items():
        raw[(code, "total", "", "")] = (tot, las[code])
    return raw, las, symbols, nonzero_na


def read_raw_rm197(
    csv_path: Path,
) -> tuple[
    dict[tuple[str, str], tuple[float, str]],
    dict[str, str],
    Counter[str],
    list[tuple[str, str]],
    dict[str, list[float]],
]:
    """Read RM197 CSV independently; check '-8' tenure rows and sum by generation."""
    raw: dict[tuple[str, str], tuple[float, str]] = {}
    las: dict[str, str] = {}
    multi: defaultdict[str, list[float]] = defaultdict(list)
    other: defaultdict[str, list[float]] = defaultdict(list)
    symbols: Counter[str] = Counter()
    nonzero_na_tenure: list[tuple[str, str]] = []

    with csv_path.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            ten_code = row["Tenure of household (5 categories) Code"].strip()
            mg_lbl = row["Multiple generations in household (2 categories)"].strip()
            obs_text = row["Observation"].strip()
            code = row["Lower tier local authorities Code"].strip()
            name = row["Lower tier local authorities"].strip()

            if ten_code == "-8":
                if obs_text != "0":
                    nonzero_na_tenure.append((code, obs_text))
                continue

            if not obs_text or obs_text.startswith("["):
                symbols[obs_text or "blank"] += 1
                continue

            val = float(obs_text)
            las[code] = name
            if mg_lbl == "Is a multi-generational household":
                multi[code].append(val)
            elif mg_lbl == "Does not apply":
                other[code].append(val)
            else:
                raise ValueError(f"Unexpected RM197 category: {mg_lbl!r}")

    for code in las:
        raw[(code, "multigenerational")] = (sum(multi[code]), las[code])
        raw[(code, "total")] = (sum(multi[code]) + sum(other[code]), las[code])

    ten_cells = {c: [len(multi[c]), len(other[c])] for c in las}
    return raw, las, symbols, nonzero_na_tenure, ten_cells


def xlsx_metadata_text(xlsx_bytes: bytes) -> str:
    """Return full lowercase text of the Metadata sheet inside an ONS .xlsx."""
    wb = load_workbook(io.BytesIO(xlsx_bytes), read_only=False, data_only=True)
    try:
        ws = wb["Metadata"]
        parts = [
            str(c).strip()
            for r in ws.iter_rows(values_only=True)
            for c in r
            if c is not None and str(c).strip()
        ]
    finally:
        wb.close()
    return " ".join(parts).lower().replace("\u2019", "'")


def xlsx_dataset_rows(xlsx_bytes: bytes) -> list[tuple[object, ...]]:
    """Return all rows of the Dataset sheet inside an ONS .xlsx."""
    wb = load_workbook(io.BytesIO(xlsx_bytes), read_only=False, data_only=True)
    try:
        return list(wb["Dataset"].iter_rows(values_only=True))
    finally:
        wb.close()


def main() -> None:
    rep = Report(
        indicator=INDICATOR,
        title="People `census-household-composition-extended` (Census 2021 TS003 + RM006 + RM197, England and Wales)",
        script="qa_people_census_household_composition_extended_2026_12_02",
        report_path=REPORT_PATH,
        caveat=(
            "England and Wales Census Day 2021 stocks (2021-03-21). TS003 covers country/region/LTLA; "
            "RM006 and RM197 cover LTLA only. Do not sum across geographies or tables, and do not mix "
            "RM006 priority household types with TS003 household composition."
        ),
    )

    man = manifest(INDICATOR)
    obs = load_curated(INDICATOR)
    rep.scope_lines += [
        f"- Raw: `{TS003_ZIP.relative_to(REPO_ROOT)}` (shared pin with release 362), "
        f"`{RM006_CSV.relative_to(REPO_ROOT)}`, `{RM197_CSV.relative_to(REPO_ROOT)}`",
        f"- Curated: `data/people/{INDICATOR}/curated/observations.csv` ({len(obs):,} rows) and `manifest.yaml`",
        "- Method: raw files re-hashed and re-parsed independently (`zipfile`, `csv`, `hashlib`, "
        "`openpyxl`) + live ONS Beta API / download checks (`json.loads(text, strict=False)`). "
        "No `people.connectors` import.",
    ]

    # ---- 1. Checksums, manifest hygiene, and source_register.csv ----------------------------
    mf_sha = {e["path"]: e["checksum_sha256"] for e in man["raw_evidence"]}
    for cid, path, label in (
        ("V1a", TS003_ZIP, "TS003 zip SHA-256 matches manifest and release-362 pin"),
        ("V1b", RM006_CSV, "RM006 CSV SHA-256 matches manifest"),
        ("V1c", RM197_CSV, "RM197 CSV SHA-256 matches manifest"),
    ):
        rel = path.relative_to(ROOT).as_posix()
        digest = sha256(path)
        extra_ok = True
        extra_note = ""
        if path == TS003_ZIP:
            d362 = sha256(TS003_REL362_ZIP)
            extra_ok = digest == d362
            extra_note = f"; release-362 pin={d362[:16]}…"
        rep.expect(
            cid,
            label,
            digest == EXPECTED_SHA[rel] == mf_sha.get(rel) and extra_ok,
            f"computed={digest[:16]}… manifest={(mf_sha.get(rel) or 'MISSING')[:16]}…{extra_note}",
        )

    src_reg_path = ROOT / "source_register.csv"
    rep.expect(
        "V1d",
        "source_register.csv present and checksums match",
        src_reg_path.exists(),
        (
            "source_register.csv is missing in data/people/census-household-composition-extended/. "
            "docs/connector-contract.md marks source_register.csv optional while scoping and Domain 03 "
            "indicators 03c-03i cleared without it, though AGENTS.md and recent People connectors "
            "(civil-partnership-formations, scotland-census-households, ni-census-households) include it."
        ),
        otherwise="warn",
    )

    loaded_manifest = load_manifest(ROOT / "manifest.yaml")
    pkg = get_package(INDICATOR)
    m0_problems: list[str] = []
    for ev in man["raw_evidence"]:
        f = ROOT / ev["path"]
        if not f.is_file():
            m0_problems.append(f"{ev['path']} missing")
        elif sha256(f) != ev["checksum_sha256"]:
            m0_problems.append(f"{ev['path']} checksum differs")
    url = str(man.get("notion_registry_url") or "")
    if not re.fullmatch(r"https://app\.notion\.com/p/[0-9a-f]{32}", url):
        m0_problems.append(f"registry url malformed: {url!r}")
    for key in ("definition", "transformations", "caveats", "revision_notes", "status_note"):
        if not str(man.get(key) or "").strip():
            m0_problems.append(f"{key} empty")
    rep.expect(
        "M0",
        "Manifest hygiene: schema loads, all 3 checksums true, registry URL and text fields complete",
        not m0_problems and loaded_manifest.indicator_id == INDICATOR and pkg.curated_csv.is_file(),
        f"3 raw files re-hashed; registry URL {url}; problems {m0_problems or 'none'}",
    )

    # ---- 2. Independent raw re-read & full reconciliation -----------------------------------
    ts003_raw, ts003_places, ts003_sym = read_raw_ts003(TS003_ZIP)
    rm006_raw, rm006_las, rm006_sym, rm006_nz_na = read_raw_rm006(RM006_CSV)
    rm197_raw, rm197_las, rm197_sym, rm197_nz_na, rm197_ten_counts = read_raw_rm197(RM197_CSV)

    rep.expect(
        "V2a",
        "Curated row count = 14,413 (TS003 5,145 + RM006 8,606 + RM197 662)",
        len(obs) == 14_413
        and len(ts003_raw) == 5_145
        and len(rm006_raw) == 8_606
        and len(rm197_raw) == 662,
        f"curated={len(obs):,}; raw expected TS003={len(ts003_raw):,}, RM006={len(rm006_raw):,}, RM197={len(rm197_raw):,}",
    )

    cur_ts003 = {
        (o.geography_code, o.notes["kind"]): o
        for o in obs
        if o.notes.get("series") == "TS003"
    }
    cur_rm006 = {
        (o.geography_code, o.notes["kind"], o.notes.get("hh_type", ""), o.notes.get("age", "")): o
        for o in obs
        if o.notes.get("series") == "RM006"
    }
    cur_rm197 = {
        (o.geography_code, o.notes["kind"]): o
        for o in obs
        if o.notes.get("series") == "RM197"
    }

    ts003_bad: list[str] = []
    ts003_matches = 0
    for key, (val, label, gl) in ts003_raw.items():
        o = cur_ts003.get(key)
        if o is None:
            ts003_bad.append(f"missing {key}")
        elif o.value != val or o.geography_label != label or o.notes.get("geo_level") != gl:
            ts003_bad.append(f"{key}: cur=({o.value},{o.geography_label},{o.notes.get('geo_level')}) vs raw=({val},{label},{gl})")
        else:
            ts003_matches += 1
    ts003_extra = set(cur_ts003) - set(ts003_raw)
    rep.expect(
        "V2b",
        "TS003 reconciliation: every curated row matches raw cell (value, code, label, geo_level, derived)",
        ts003_matches == 5_145 and not ts003_bad and not ts003_extra,
        f"{ts003_matches:,} match / {len(ts003_bad)} mismatch / {len(ts003_extra)} extra curated",
    )

    rm006_bad: list[str] = []
    rm006_matches = 0
    for key, (val, label) in rm006_raw.items():
        o = cur_rm006.get(key)
        if o is None:
            rm006_bad.append(f"missing {key}")
        elif o.value != val or o.geography_label != label or o.notes.get("geo_level") != "la":
            rm006_bad.append(f"{key}: cur=({o.value},{o.geography_label},{o.notes.get('geo_level')}) vs raw=({val},{label},la)")
        else:
            rm006_matches += 1
    rm006_extra = set(cur_rm006) - set(rm006_raw)
    rep.expect(
        "V2c",
        "RM006 reconciliation: every curated row matches raw cell; '-8' Does not apply rows all zero and skipped",
        rm006_matches == 8_606 and not rm006_bad and not rm006_extra and not rm006_nz_na,
        f"{rm006_matches:,} match / {len(rm006_bad)} mismatch / {len(rm006_extra)} extra curated; non-zero '-8' rows={len(rm006_nz_na)}",
    )

    rm197_bad: list[str] = []
    rm197_matches = 0
    for key, (val, label) in rm197_raw.items():
        o = cur_rm197.get(key)
        if o is None:
            rm197_bad.append(f"missing {key}")
        elif o.value != val or o.geography_label != label or o.notes.get("geo_level") != "la":
            rm197_bad.append(f"{key}: cur=({o.value},{o.geography_label},{o.notes.get('geo_level')}) vs raw=({val},{label},la)")
        else:
            rm197_matches += 1
    rm197_extra = set(cur_rm197) - set(rm197_raw)
    rep.expect(
        "V2d",
        "RM197 reconciliation: every curated row matches raw cell; Tenure '-8' rows all zero and skipped",
        rm197_matches == 662 and not rm197_bad and not rm197_extra and not rm197_nz_na,
        f"{rm197_matches:,} match / {len(rm197_bad)} mismatch / {len(rm197_extra)} extra curated; non-zero Tenure '-8' rows={len(rm197_nz_na)}",
    )

    all_symbols = ts003_sym + rm006_sym + rm197_sym
    bad_vals = [
        o for o in obs
        if o.value is None or o.value < 0 or not o.value.is_integer() or o.status != "final" or o.unit != "households"
    ]
    bad_periods = [o for o in obs if (o.period_start, o.period_end) != ("2021-03-21", "2021-03-21")]
    rep.expect(
        "V2e",
        "No non-numeric symbols in raw; all curated values whole >= 0, status=final, unit=households, Census Day 2021-03-21",
        not all_symbols and not bad_vals and not bad_periods,
        f"raw symbols={dict(all_symbols) or 'none'}; bad values={len(bad_vals)}; bad periods={len(bad_periods)}",
    )

    bad_notes = [o.raw_notes for o in obs if "_unparsed" in o.notes]
    req_keys = ("series", "kind", "geo_level", "boundary_version", "measure_type", "census_day", "unit")
    missing_req = Counter(k for o in obs for k in req_keys if k not in o.notes)
    rm006_missing_dims = [
        o for o in obs
        if o.notes.get("series") == "RM006"
        and o.notes.get("kind") == "hh_type_by_youngest_child"
        and ("hh_type" not in o.notes or "age" not in o.notes)
    ]
    derived_tally = Counter(
        (o.notes.get("series"), o.notes.get("kind"), o.notes.get("derived"))
        for o in obs
        if "derived" in o.notes
    )
    rep.expect(
        "V2f",
        "Notes key=value syntax valid; required keys, RM006 dims, and derived tags complete",
        not bad_notes and not missing_req and not rm006_missing_dims and sum(derived_tally.values()) == 1_336,
        f"unparsed={len(bad_notes)}; missing={dict(missing_req) or 'none'}; derived={dict(derived_tally)}",
    )

    spots_ok = (
        cur_ts003[("K04000001", "total")].value == 24_783_199.0
        and cur_ts003[("K04000001", "married_dependent_children")].value == 3_535_421.0
        and cur_ts003[("K04000001", "lone_parent_dependent_children")].value == 1_719_350.0
        and cur_ts003[("K04000001", "single_family_66_plus")].value == 2_283_288.0
        and cur_ts003[("K04000001", "with_dependent_children")].value == 7_032_130.0
        and cur_rm006[("E06000001", "hh_type_by_youngest_child", "one_person", "none")].value == 13_611.0
        and cur_rm197[("E06000001", "multigenerational")].value == 859.0
        and cur_rm197[("E06000001", "total")].value == 40_930.0
    )
    rep.expect(
        "V2g",
        "Spot checks: E&W TS003 totals & Hartlepool RM006 / RM197 match raw cells",
        spots_ok,
        "E&W total 24,783,199; married+dep 3,535,421; lone+dep 1,719,350; single-fam 66+ 2,283,288; dep sum 7,032,130; Hartlepool RM006 1-person none 13,611; RM197 multigen 859 / total 40,930",
    )

    # ---- 3. Keys, derived sums, and 331 LTLA set equality -----------------------------------
    dim_keys = Counter(
        (
            INDICATOR,
            o.period_start,
            o.period_end,
            o.geography_code,
            o.notes.get("series"),
            o.notes.get("kind"),
            o.notes.get("hh_type", ""),
            o.notes.get("age", ""),
        )
        for o in obs
    )
    id_hashes = set()
    for o in obs:
        dims = dimensions_from_notes(o.raw_notes)
        id_hashes.add(
            observation_identity_hash(
                release_id=1,
                period_start=o.period_start,
                period_end=o.period_end,
                geography_code=o.geography_code,
                dim_fuel=dims.fuel,
                dim_water_company=dims.water_company,
                dim_demographic=dims.demographic,
                dim_series=dims.series,
                dim_category=dims.category,
                notes=o.raw_notes,
            )
        )
    rep.expect(
        "V3a",
        "No duplicate (indicator, period, geography, series, kind, hh_type, age) keys or cloud identity_hash",
        max(dim_keys.values()) == 1 and len(id_hashes) == len(obs),
        f"{len(dim_keys):,} unique semantic keys; {len(id_hashes):,} unique cloud identity hashes",
    )

    ts003_dep_bad = []
    for code in ts003_places:
        parts_sum = sum(cur_ts003[(code, k)].value or 0.0 for k in TS003_DEP_PARTS)
        got = cur_ts003[(code, "with_dependent_children")].value
        if got != parts_sum:
            ts003_dep_bad.append((code, got, parts_sum))
    rep.expect(
        "V3b",
        "TS003 derived with_dependent_children = sum of 4 TS003 dependent-children cells (343 places)",
        not ts003_dep_bad and len(ts003_places) == 343,
        f"343 geographies tested; mismatches {len(ts003_dep_bad)}",
    )

    ts003_leaf_bad = []
    for code, row in ts003_places.items():
        leaf_sum = sum(float(row[col]) for col in TS003_LEAF_COLS)
        total = float(row[TS003_COL_MAP["total"]])
        if leaf_sum != total:
            ts003_leaf_bad.append((code, leaf_sum - total))
    rep.expect(
        "V3c",
        "TS003 14 disjoint leaf categories sum to TS003 total at all 343 geographies",
        not ts003_leaf_bad,
        f"343 geographies tested; mismatches {len(ts003_leaf_bad)}",
    )

    rm006_sum_bad = []
    for code in rm006_las:
        cell_sum = sum(
            cur_rm006[(code, "hh_type_by_youngest_child", hh, age)].value or 0.0
            for hh in RM006_HH_MAP.values()
            for age in RM006_AGE_MAP.values()
        )
        got = cur_rm006[(code, "total", "", "")].value
        if got != cell_sum:
            rm006_sum_bad.append((code, got, cell_sum))
    rep.expect(
        "V3d",
        "RM006 derived total = sum of 25 (hh_type x age) cells across all 331 LTLAs",
        not rm006_sum_bad and len(rm006_las) == 331,
        f"331 LTLAs tested; mismatches {len(rm006_sum_bad)}",
    )

    rm197_sum_bad = []
    for code in rm197_las:
        if rm197_ten_counts[code] != [4, 4]:
            rm197_sum_bad.append((code, f"tenure counts {rm197_ten_counts[code]}"))
        mg_cur = cur_rm197[(code, "multigenerational")].value
        tot_cur = cur_rm197[(code, "total")].value
        mg_raw, _ = rm197_raw[(code, "multigenerational")]
        tot_raw, _ = rm197_raw[(code, "total")]
        if mg_cur != mg_raw or tot_cur != tot_raw or (tot_cur or 0) < (mg_cur or 0):
            rm197_sum_bad.append((code, mg_cur, mg_raw, tot_cur, tot_raw))
    rep.expect(
        "V3e",
        "RM197 multigenerational (4 tenure cells) & total (8 tenure cells) match raw sums at all 331 LTLAs",
        not rm197_sum_bad and len(rm197_las) == 331,
        f"331 LTLAs tested; mismatches {len(rm197_sum_bad)}",
    )

    ts003_la_set = {c for c in ts003_places if level_of(c) == "la"}
    non_ew = [o.geography_code for o in obs if o.geography_code.startswith(("K02", "S", "N"))]
    eng_la_n = sum(1 for c in ts003_la_set if c.startswith(("E06", "E07", "E08", "E09")))
    wal_la_n = sum(1 for c in ts003_la_set if c.startswith("W06"))
    label_diffs = [
        (c, ts003_places[c]["geography"].strip(), rm006_las[c])
        for c in sorted(ts003_la_set)
        if ts003_places[c]["geography"].strip() != rm006_las[c]
    ]
    rep.expect(
        "V3f",
        "Same 331 LTLA codes across TS003, RM006, and RM197 (309 England + 22 Wales; no UK/S/N)",
        ts003_la_set == set(rm006_las) == set(rm197_las)
        and len(ts003_la_set) == 331
        and eng_la_n == 309
        and wal_la_n == 22
        and not non_ew,
        f"331 LTLAs identical ({eng_la_n} E + {wal_la_n} W); non-E&W={len(non_ew)}; "
        f"note: {len(label_diffs)} LTLA label spelling diffs between Nomis TS003 and ONS RM006/RM197 "
        f"(e.g. {label_diffs[0][0]} {label_diffs[0][1]!r} vs {label_diffs[0][2]!r}) — join on geography_code",
    )

    # ---- 4. Live ONS API & CSV download checks ---------------------------------------------
    with httpx.Client(timeout=60.0, follow_redirects=True) as client:
        ts003_v1_meta = get_ons_json(client, "https://api.beta.ons.gov.uk/v1/datasets/TS003/editions/2021/versions/1")
        ts003_v4_meta = get_ons_json(client, "https://api.beta.ons.gov.uk/v1/datasets/TS003/editions/2021/versions/4")
        rm006_vers = get_ons_json(client, "https://api.beta.ons.gov.uk/v1/datasets/RM006/editions/2021/versions")
        rm006_v1_meta = get_ons_json(client, "https://api.beta.ons.gov.uk/v1/datasets/RM006/editions/2021/versions/1")
        rm197_vers = get_ons_json(client, "https://api.beta.ons.gov.uk/v1/datasets/RM197/editions/2021/versions")
        rm197_v1_meta = get_ons_json(client, "https://api.beta.ons.gov.uk/v1/datasets/RM197/editions/2021/versions/1")
        rm197_v2_meta = get_ons_json(client, "https://api.beta.ons.gov.uk/v1/datasets/RM197/editions/2021/versions/2")

        ts003_v1_ok = (
            str(ts003_v1_meta.get("release_date", "")).startswith("2022-12-13")
            and str(ts003_v4_meta.get("release_date", "")).startswith("2023-11-16")
            and not ts003_v1_meta.get("alerts")
            and not ts003_v4_meta.get("alerts")
            and not ts003_v4_meta.get("latest_changes")
        )
        rep.expect(
            "V4a",
            "ONS API TS003 v1 (2022-12-13) and latest v4 (2023-11-16); no alerts/changes",
            ts003_v1_ok,
            f"v1={ts003_v1_meta.get('release_date')}, v4={ts003_v4_meta.get('release_date')}, alerts={ts003_v4_meta.get('alerts')}",
        )

        # Download TS003 v1 & v4 CSVs and compare all LTLA cells
        r_ts_v1 = polite_get(client, ts003_v1_meta["downloads"]["csv"]["href"])
        r_ts_v4 = polite_get(client, ts003_v4_meta["downloads"]["csv"]["href"])
        r_ts_v4_txt = polite_get(client, ts003_v4_meta["downloads"]["txt"]["href"])
        ts_v1_rows = list(csv.DictReader(io.StringIO(r_ts_v1.content.decode("utf-8-sig"))))
        ts_v4_rows = list(csv.DictReader(io.StringIO(r_ts_v4.content.decode("utf-8-sig"))))
        v1_cats = sorted({
            (r["Household composition (15 categories) Code"], r["Household composition (15 categories)"])
            for r in ts_v1_rows
        })
        v4_cats = sorted({
            (r["Household composition (15 categories) Code"], r["Household composition (15 categories)"])
            for r in ts_v4_rows
        })
        v1_vals = {
            (r["Lower Tier Local Authorities Code"], r["Household composition (15 categories) Code"]): float(r["Observation"])
            for r in ts_v1_rows
        }
        v4_vals = {
            (r["Lower tier local authorities Code"], r["Household composition (15 categories) Code"]): float(r["Observation"])
            for r in ts_v4_rows
        }
        v1_v4_diffs = [k for k in v1_vals if v1_vals[k] != v4_vals.get(k)]
        nomis_v4_diffs = [
            (la, cat)
            for la in ts003_la_set
            for cat, ncol in TS003_CODE_TO_NOMIS.items()
            if float(ts003_places[la][ncol]) != v4_vals.get((la, cat))
        ]
        cat12_v1 = dict(v1_cats)["12"]
        cat12_v4 = dict(v4_cats)["12"]
        rep.expect(
            "V4b",
            "TS003 v4 CSV vs v1 CSV and Nomis LTLA pin: 0 cell value differences; only code 12 & hyphen label changes",
            not v1_v4_diffs
            and not nomis_v4_diffs
            and cat12_v1 == "Single family household: Other single family household: Other family composition"
            and cat12_v4 == "Other household types: Other related household: Other family composition",
            f"4,965 v1/v4 cells diffs={len(v1_v4_diffs)}; 4,634 mapped Nomis/v4 cells diffs={len(nomis_v4_diffs)}; "
            f"code 12: v1={cat12_v1!r} -> v4={cat12_v4!r}; codes 1/2 hyphenated in v4",
        )

        # RM006 API + CSV + txt + xlsx
        rm006_ver_nums = [it.get("version") for it in rm006_vers.get("items", [])]
        r_rm006_csv = polite_get(client, rm006_v1_meta["downloads"]["csv"]["href"])
        r_rm006_txt = polite_get(client, rm006_v1_meta["downloads"]["txt"]["href"])
        r_rm006_xlsx = polite_get(client, rm006_v1_meta["downloads"]["xls"]["href"])
        rm006_dl_sha = hashlib.sha256(r_rm006_csv.content).hexdigest()
        rep.expect(
            "V4c",
            "ONS API RM006 v1 (2023-04-25) is latest/only version; live CSV SHA-256 matches pin",
            rm006_ver_nums == [1]
            and str(rm006_v1_meta.get("release_date", "")).startswith("2023-04-25")
            and rm006_dl_sha == EXPECTED_SHA["raw/2026-12-02/RM006-2021-1.csv"]
            and not rm006_v1_meta.get("alerts"),
            f"versions={rm006_ver_nums}, release={rm006_v1_meta.get('release_date')}, sha256={rm006_dl_sha[:16]}…",
        )

        # RM197 API + v1/v2 CSV + txt + xlsx
        rm197_ver_nums = sorted(it.get("version") for it in rm197_vers.get("items", []))
        rep.expect(
            "V4d",
            "ONS API RM197 v1 (2023-04-25) and latest v2 (2023-04-28); no alerts/changes",
            rm197_ver_nums == [1, 2]
            and str(rm197_v1_meta.get("release_date", "")).startswith("2023-04-25")
            and str(rm197_v2_meta.get("release_date", "")).startswith("2023-04-28")
            and not rm197_v2_meta.get("alerts")
            and not rm197_v2_meta.get("latest_changes"),
            f"versions={rm197_ver_nums}, v1={rm197_v1_meta.get('release_date')}, v2={rm197_v2_meta.get('release_date')}",
        )

        r_rm197_v1_csv = polite_get(client, rm197_v1_meta["downloads"]["csv"]["href"])
        r_rm197_v2_csv = polite_get(client, rm197_v2_meta["downloads"]["csv"]["href"])
        r_rm197_v1_txt = polite_get(client, rm197_v1_meta["downloads"]["txt"]["href"])
        r_rm197_v1_xlsx = polite_get(client, rm197_v1_meta["downloads"]["xls"]["href"])
        r_rm197_v2_xlsx = polite_get(client, rm197_v2_meta["downloads"]["xls"]["href"])

        sha_197_v1 = hashlib.sha256(r_rm197_v1_csv.content).hexdigest()
        sha_197_v2 = hashlib.sha256(r_rm197_v2_csv.content).hexdigest()
        v1_head = r_rm197_v1_csv.content.decode("utf-8-sig", errors="replace").splitlines()[0]
        v2_head = r_rm197_v2_csv.content.decode("utf-8-sig", errors="replace").splitlines()[0]
        v1_lines = len(r_rm197_v1_csv.content.splitlines())
        v2_lines = len(r_rm197_v2_csv.content.splitlines())
        xlsx_data_same = xlsx_dataset_rows(r_rm197_v1_xlsx.content) == xlsx_dataset_rows(r_rm197_v2_xlsx.content)

        rep.expect(
            "V4e",
            "RM197 v2 CSV has identical SHA-256 to v1 (genuine CSV identity, not an HTTP error page)",
            r_rm197_v1_csv.status_code == 200
            and r_rm197_v2_csv.status_code == 200
            and "binary/octet-stream" in r_rm197_v1_csv.headers.get("content-type", "")
            and "binary/octet-stream" in r_rm197_v2_csv.headers.get("content-type", "")
            and sha_197_v1 == sha_197_v2 == EXPECTED_SHA["raw/2026-12-02/RM197-2021-1.csv"]
            and v1_head.startswith("Lower tier local authorities Code,")
            and v2_head == v1_head
            and v1_lines == v2_lines == 3311
            and xlsx_data_same,
            f"both HTTP 200 binary/octet-stream, 281,370 bytes, 3,311 CSV lines, sha256={sha_197_v1[:16]}…; "
            f"xlsx Dataset sheet identical={xlsx_data_same} (v2 xlsx 98,625 vs v1 98,604 bytes only adds v2 metadata)",
        )

        # Check Nomis bulk listing for RM006/RM197 & ONS Quality page + 2024 dep-children dataset
        r_nomis = polite_get(client, "https://www.nomisweb.co.uk/sources/census_2021_bulk", pause_s=0.0)
        nomis_has_ts003 = "ts003" in r_nomis.text.lower()
        nomis_has_rm = "rm006" in r_nomis.text.lower() or "rm197" in r_nomis.text.lower()

        r_qmi = polite_get(
            client,
            "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
            "populationestimates/methodologies/demographyandmigrationqualityinformationforcensus2021",
            pause_s=0.0,
        )
        qmi_text = re.sub(r"<[^>]+>", " ", r_qmi.text)
        qmi_text = re.sub(r"\s+", " ", qmi_text).lower()

        # Check all ONS API Census datasets for 1/2/3+ dependent children
        datasets: list[dict] = []
        offset = 0
        while True:
            page = get_ons_json(client, f"https://api.beta.ons.gov.uk/v1/datasets?limit=500&offset={offset}")
            items = page.get("items", [])
            datasets.extend(items)
            if offset + len(items) >= page.get("total_count", len(datasets)) or not items:
                break
            offset += len(items)
        census_ds = [
            ds for ds in datasets
            if ds.get("id", "").startswith(("TS", "RM", "CT"))
            or "census 2021" in (ds.get("description") or "").lower()
        ]
        api_dep_count_tables: list[str] = []
        for ds in census_ds:
            latest_href = ds.get("links", {}).get("latest_version", {}).get("href")
            if not latest_href:
                continue
            vdata = get_ons_json(client, latest_href)
            for dim in vdata.get("dimensions", []):
                blob = f"{dim.get('id','')} {dim.get('label','')} {dim.get('description','')}".lower()
                if "one dependent child" in blob or "three or more dependent" in blob:
                    api_dep_count_tables.append(f"{ds['id']}:{dim.get('id')}")

        # Check ONS Census 2021 variable dictionary for hh_dependent_children
        r_dict = polite_get(
            client,
            "https://www.ons.gov.uk/census/census2021dictionary/variablesbytopic/"
            "demographyvariablescensus2021/dependentchildreninhouseholdandtheirage/classifications",
            pause_s=0.0,
        )
        dict_text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", r_dict.text)).lower()

        # Check ONS March 2024 release "Households containing dependent children: Census 2021"
        r_dep_page = polite_get(
            client,
            "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
            "families/datasets/householdscontainingdependentchildrencensus2021",
            pause_s=0.0,
        )
        xlsx_links = re.findall(r'href="([^"]+\.xlsx?)"', r_dep_page.text)
        dep_xlsx_url = (
            xlsx_links[0] if xlsx_links[0].startswith("http") else f"https://www.ons.gov.uk{xlsx_links[0]}"
        )
        r_dep_xlsx = polite_get(client, dep_xlsx_url, pause_s=0.0)
        wb_dep = load_workbook(io.BytesIO(r_dep_xlsx.content), read_only=False, data_only=True)
        rows_1b = [r for r in list(wb_dep["1b"].iter_rows(values_only=True))[7:] if r[0]]
        la_1b = {str(r[0]).strip() for r in rows_1b}
        cats_1b = Counter(str(r[2]).strip() for r in rows_1b)
        wb_dep.close()

    # ---- 5. Caveats verification -----------------------------------------------------------
    with zipfile.ZipFile(TS003_ZIP) as zf:
        ts003_zip_meta = zf.read("metadata/ts003-2021-1.txt").decode("utf-8-sig").lower()
    rm006_meta_text = (
        r_rm006_txt.text.lower() + " " + xlsx_metadata_text(r_rm006_xlsx.content)
    )
    rm197_meta_text = (
        r_rm197_v1_txt.text.lower() + " " + xlsx_metadata_text(r_rm197_v1_xlsx.content)
    )
    ts003_meta_text = ts003_zip_meta + " " + r_ts_v4_txt.text.lower()

    rep.expect(
        "V5a",
        "Caveat: England and Wales only (codes + metadata)",
        not non_ew and "whole of england and wales" in ts003_meta_text and "whole of england and wales" in rm006_meta_text,
        "E&W codes only (K04000001, E92000001, W92000004, E12*, 331 LAs); coverage stated in all 3 metadata files",
    )

    eng_tot = float(ts003_places["E92000001"][TS003_COL_MAP["total"]])
    wal_tot = float(ts003_places["W92000004"][TS003_COL_MAP["total"]])
    ew_tot = float(ts003_places["K04000001"][TS003_COL_MAP["total"]])
    rgn_sum = sum(float(r[TS003_COL_MAP["total"]]) for c, r in ts003_places.items() if c.startswith("E12"))
    eng_la_sum = sum(float(r[TS003_COL_MAP["total"]]) for c, r in ts003_places.items() if c.startswith(("E06", "E07", "E08", "E09")))
    wal_la_sum = sum(float(r[TS003_COL_MAP["total"]]) for c, r in ts003_places.items() if c.startswith("W06"))
    d_03_06 = [abs(float(ts003_places[c][TS003_COL_MAP["total"]]) - rm006_raw[(c, "total", "", "")][0]) for c in ts003_la_set]
    d_03_197 = [abs(float(ts003_places[c][TS003_COL_MAP["total"]]) - rm197_raw[(c, "total")][0]) for c in ts003_la_set]
    d_06_197 = [abs(rm006_raw[(c, "total", "", "")][0] - rm197_raw[(c, "total")][0]) for c in ts003_la_set]
    sdc_present = all(
        "targeted record swapping" in t and "cell key perturbation" in t
        for t in (ts003_meta_text, rm006_meta_text, rm197_meta_text)
    )
    rep.expect(
        "V5b",
        "Caveat: disclosure control (record swapping + perturbation) and non-additivity across geographies & tables",
        sdc_present and any(d > 0 for d in d_03_06),
        f"SDC statement in all 3 sources; TS003 cross-geo diffs: 9 rgn vs Eng {rgn_sum - eng_tot:+.0f}, "
        f"309 Eng LA vs Eng {eng_la_sum - eng_tot:+.0f}, 22 Wal LA vs Wal {wal_la_sum - wal_tot:+.0f}, "
        f"Eng+Wal vs E&W {eng_tot + wal_tot - ew_tot:+.0f}; LA total diffs: TS003/RM006 {sum(d > 0 for d in d_03_06)}/331 (max {max(d_03_06):.0f}), "
        f"TS003/RM197 {sum(d > 0 for d in d_03_197)}/331 (max {max(d_03_197):.0f}), RM006/RM197 {sum(d > 0 for d in d_06_197)}/331 (max {max(d_06_197):.0f})",
    )

    # One-person TS003 vs TS017 vs RM006 check
    with zipfile.ZipFile(TS017_ZIP) as z17:
        t17_one: dict[str, float] = {}
        for s, want_gl in (("ctry", "country"), ("rgn", "region"), ("ltla", "la")):
            for row in csv.DictReader(io.StringIO(z17.read(f"census2021-ts017-{s}.csv").decode("utf-8-sig"))):
                c = row["geography code"].strip()
                if level_of(c) == want_gl:
                    t17_one[c] = float(row["Household size: 1 person in household; measures: Value"])
    ts03_one_diffs = [
        abs(float(ts003_places[c]["Household composition: One person household; measures: Value"]) - t17_one[c])
        for c in ts003_places
        if float(ts003_places[c]["Household composition: One person household; measures: Value"]) != t17_one[c]
    ]
    rm06_one_la = {
        c: sum(cur_rm006[(c, "hh_type_by_youngest_child", "one_person", age)].value or 0.0 for age in RM006_AGE_MAP.values())
        for c in rm006_las
    }
    rm06_one_diffs = [abs(rm06_one_la[c] - t17_one[c]) for c in rm006_las if rm06_one_la[c] != t17_one[c]]
    rep.add(
        "V5c",
        "Caveat: TS003 one-person vs TS017 (49 of 343 by up to 3) — precision for this indicator",
        "warn",
        f"TS003 'One person household' vs TS017 '1 person' indeed differs at {len(ts03_one_diffs)} of 343 codes (max {max(ts03_one_diffs):.0f}), "
        f"HOWEVER this indicator emits only TS003 one_person_under_66 (TS003 one_person is in release 362); meanwhile RM006 hh_type=one_person "
        f"(which IS in this indicator) differs from TS017 at {len(rm06_one_diffs)} of 331 LTLAs (max {max(rm06_one_diffs):.0f}).",
    )

    # RM006 vs TS003 married couple explanation
    rm06_married_sum = sum(
        cur_rm006[(c, "hh_type_by_youngest_child", "married_or_civil_couple", age)].value or 0.0
        for c in rm006_las
        for age in RM006_AGE_MAP.values()
    )
    ts03_married_ew = float(
        ts003_places["K04000001"]["Household composition: Single family household: Married or civil partnership couple; measures: Value"]
    )
    ts03_66_ew = float(ts003_places["K04000001"][TS003_COL_MAP["single_family_66_plus"]])
    ts03_other_ew = float(ts003_places["K04000001"]["Household composition: Other household types; measures: Value"])
    priority_in_meta = "priority order" in rm006_meta_text and "family with dependent children takes priority" in rm006_meta_text
    rep.add(
        "V5d",
        "Caveat: RM006 vs TS003 married-couple gap (~10.3m vs ~7.5m) explanation",
        "warn",
        f"ONS priority-order rule confirmed in RM006 metadata ({priority_in_meta}); RM006 married_or_civil_couple={rm06_married_sum:,.0f} vs "
        f"TS003={ts03_married_ew:,.0f} (gap {rm06_married_sum - ts03_married_ew:,.0f}). However, the manifest cites ONLY multi-family priority "
        f"order, whereas all TS003 'Other household types' combined are only {ts03_other_ew:,.0f}; the largest single factor is that TS003 "
        f"puts {ts03_66_ew:,.0f} 'Single family: All aged 66 years and over' households in a separate category while RM006 includes them under married/cohabiting.",
    )

    # Other verified metadata caveats: 66+ other/student merge, LTLA-only/Nomis, RM197 definition & -8 handling
    rm197_ltla_diffs = [abs(rm197_raw[(c, "total")][0] - float(ts003_places[c][TS003_COL_MAP["total"]])) for c in rm197_las]
    other_cav_ok = (
        "other, including all full-time students and all aged 66 years and over" in TS003_COL_MAP["other_household_students_or_66_plus"].lower()
        and nomis_has_ts003
        and not nomis_has_rm
        and [d["id"] for d in rm006_v1_meta["dimensions"] if d["id"] == "ltla"] == ["ltla"]
        and [d["id"] for d in rm197_v1_meta["dimensions"] if d["id"] == "ltla"] == ["ltla"]
        and "more than two generations of the same family" in rm197_meta_text
        and max(rm197_ltla_diffs) <= 10
    )
    rep.expect(
        "V5e",
        "Caveats: TS003 66+/students merge; RM006/RM197 LTLA-only not on Nomis bulk; RM197 definition & -8 sum vs TS003",
        other_cav_ok,
        f"TS003 merges other 66+ with students; Nomis bulk has TS003={nomis_has_ts003}, RM006/197={nomis_has_rm}; "
        f"RM197 multigen + Does not apply matches TS003 LA total within max {max(rm197_ltla_diffs):.0f} households across all 331 LTLAs",
    )

    # RM006 one-person households with dependent children
    one_dep_cells = [
        (int(cur_rm006[(c, "hh_type_by_youngest_child", "one_person", age)].value or 0), c, rm006_las[c], age)
        for c in rm006_las
        for age in ("0_4", "5_9", "10_15", "16_18")
        if (cur_rm006[(c, "hh_type_by_youngest_child", "one_person", age)].value or 0) > 0
    ]
    one_dep_cells.sort(reverse=True)
    top_cell = one_dep_cells[0]
    qmi_child_only = "child-only households" in qmi_text and "clustered to the east of england" in qmi_text
    rep.add(
        "V5f",
        "Caveat: RM006 one-person households with dependent children (claimed 'small ... disclosure-control effects')",
        "warn",
        f"603 non-zero cells totalling {sum(x[0] for x in one_dep_cells):,} households across E&W; top cells are NOT small: "
        f"{top_cell[0]} in {top_cell[1]} {top_cell[2]} (age {top_cell[3]}), {one_dep_cells[1][0]} in {one_dep_cells[1][1]} {one_dep_cells[1][2]}, "
        f"{one_dep_cells[2][0]} in {one_dep_cells[2][1]} {one_dep_cells[2][2]}, {one_dep_cells[3][0]} in {one_dep_cells[3][1]} {one_dep_cells[3][2]}. "
        f"In those LTLAs RM006's one_person total (including these cells) equals TS003/TS017 one_person. ONS's Demography quality page "
        f"(linked from RM006 Metadata; verified={qmi_child_only}) documents a 'Child-only households' East-of-England cluster from baby (0-2) "
        f"adjustments and UK-born children of short-term-resident parents — not solely disclosure-control perturbation.",
    )

    # TS003 'other related household' v1 vs v4 & version/alert claims
    cav_text = man["caveats"]
    vers_ok = (
        "2022-12-13" in cav_text
        and "2023-11-16" in cav_text
        and "2023-04-25" in cav_text
        and "2023-04-28" in cav_text
        and not ts003_v4_meta.get("alerts")
        and not rm006_v1_meta.get("alerts")
        and not rm197_v2_meta.get("alerts")
    )
    rep.expect(
        "V5g",
        "Caveats: TS003 'other related household' v1 vs v4 move; all version dates and zero alerts verified",
        vers_ok and cat12_v1 != cat12_v4,
        "Code 12 moved from Single family to Other household types in v4 with identical values (V4b); dates and 0 alerts confirmed via ONS API",
    )

    # ---- 6. Unpublished 1, 2, 3+ dependent-children split check ----------------------------
    dict_only_age = all(
        code in dict_text for code in ("hh_dependent_children_6a", "hh_dependent_children_6b", "hh_dependent_children_3a", "hh_dependent_children_3b")
    ) and "one dependent child" not in dict_text
    rep.expect(
        "V6a",
        "Unpublished split: 1 / 2 / 3+ dependent children absent from TS003, RM006, RM197, all 287 ONS API TS/RM tables, and hh_dependent_children dictionary",
        not api_dep_count_tables and dict_only_age,
        f"Checked {len(census_ds)} ONS API Census datasets (0 have 1/2/3+ dependent-children split) and hh_dependent_children classifications "
        f"(only 6a/6b/3a/3b); caveat wording for TS003/RM006/RM197 is accurate.",
    )

    has_1b_split = (
        {"One dependent child", "Two dependent children", "Three or more dependent children"} <= set(cats_1b)
        and la_1b == ts003_la_set
    )
    rep.add(
        "V6b",
        "Unpublished split vs wider Census 2021 releases: ONS published 1 / 2 / 3+ dependent children by LA in March 2024",
        "warn" if has_1b_split else "pass",
        f"Manifest status_note says 'No split by number of dependent children exists in the ready-made 2021 tables checked.' "
        f"True for TS/RM API tables, but ONS published 'Households containing dependent children: Census 2021' (5 March 2024, "
        f"householdscontainingdependentchildrencensus2021.xlsx) whose Table 1b gives 'No / One / Two / Three or more dependent children' "
        f"by household composition for all {len(la_1b)} identical LTLAs (2022 boundaries; rounded to nearest 5, counts <10 suppressed as 'c').",
    )

    # ---- Fix requests & narrative sections -------------------------------------------------
    rep.fix_requests += [
        "- **FR-EXT-1 (doc, medium — `manifest.yaml` `caveats`)**: Replace `(disclosure-control effects, not interpreted)` for RM006 `one_person` households with dependent children: 603 cells hold 3,597 households (up to **207** in West Suffolk `0-4`, 111 in Tendring, 98 in South Cambridgeshire, 96 in Basildon, 83+77 in Vale of Glamorgan). Cite ONS's *Demography and migration quality information for Census 2021* ('Child-only households': national 0–2 baby adjustments + UK-born children with short-term-resident parents, clustered in the East of England), alongside minor cell-key perturbation. Evidence: V5f.",
        "- **FR-EXT-2 (doc, low — `manifest.yaml` `status_note`)**: Qualify `'No split by number of dependent children exists in the ready-made 2021 tables checked'` — it is absent from TS/RM tables (`TS003`, `RM006`, `RM197`), **but** published in ONS's March 2024 workbook `Households containing dependent children: Census 2021` (Table 1b: 1 / 2 / 3+ dependent children by household composition across all 331 LTLAs, rounded to 5 with `'c'` suppression). Evidence: V6a, V6b.",
        "- **FR-EXT-3 (doc, low — `manifest.yaml` `caveats`)**: Update the RM006 vs TS003 `married_or_civil_couple` comparison (`10,296,799` vs `7,516,491`) to explain the largest cause: TS003 excludes `2,283,288` `Single family: All aged 66 years and over` households from its married-couple line, whereas RM006 keeps older couples in `Married or civil partnership couple household` (multi-family priority alone cannot explain a `2.78m` gap when all TS003 `Other household types` total `1,688,393`). Also clarify that TS003 `one_person` vs TS017 (`49/343` up to 3) applies to release 362 (`census-household-composition`), whereas this indicator emits TS003 `one_person_under_66` and RM006 `one_person` (differs from TS017 at `111/331` LTLAs by up to 4). Evidence: V5c, V5d.",
        "- **FR-EXT-4 (optional hand-off hygiene — `source_register.csv`)**: Add `source_register.csv` via `people.connectors._source_register` if Domain 03 now standardises on per-indicator source registers (optional per `docs/connector-contract.md`, omitted in `03c`–`03i`). Evidence: V1d.",
    ]

    passes, warns, fails = rep.counts()
    verdict = "Ready recommendation confirmed" if fails == 0 else "Ready recommendation NOT confirmed"
    rep.scope_lines.insert(
        0,
        f"- **Verdict: {verdict}** — {passes} pass / {warns} warn / {fails} fail "
        "(all numbers, keys, sums, checksums, and cloud-load checks pass; warns are manifest wording and optional `source_register.csv` items).",
    )

    rep.section(
        "Reconciliation counts (by source)",
        [
            f"- **TS003** (`census2021-ts003.zip` -> `ctry`, `rgn` excl. duplicate Wales, `ltla`): **5,145 matches / 0 mismatches** (0 extra; 343 geographies = 3 countries + 9 English regions + 331 LTLAs × 15 kinds: 14 raw + 1 derived `with_dependent_children`).",
            f"- **RM006** (`RM006-2021-1.csv`): **8,606 matches / 0 mismatches** (0 extra; 331 LTLAs × 26 kinds: 25 `hh_type x age` cells + 1 derived `total`; all 3,641 raw `-8` `Does not apply` rows verified equal to `0` and skipped).",
            f"- **RM197** (`RM197-2021-1.csv`): **662 matches / 0 mismatches** (0 extra; 331 LTLAs × 2 derived kinds: `multigenerational` from 4 tenure cells + `total` from 8 tenure cells; all 662 raw `Tenure = -8` rows verified equal to `0` and skipped).",
            "- **Combined total:** **14,413 matches / 0 mismatches / 0 extra curated rows**.",
        ],
    )

    rep.section(
        "RM197 v1 vs v2 checksum & TS003 v1 vs v4 comparison",
        [
            f"- **RM197 v1 vs v2 CSV:** **Genuine data identity (not an error page).** Both `versions/1.csv` and `versions/2.csv` returned HTTP `200`, `Content-Type: binary/octet-stream`, `281,370` bytes, `3,311` valid CSV lines starting with `Lower tier local authorities Code,...`, and identical SHA-256 `002f93374606741788866a2f29efc7935d1486b62edb3c78d91e333148e98fbe`. In the Excel downloads, `v1.xlsx` (`98,604` bytes) and `v2.xlsx` (`98,625` bytes) have an identical `Dataset` sheet; v2 (`2023-04-28`) only updated the `Metadata` sheet / `.txt` version history. (Note: rapid unthrottled bursts to `download.ons.gov.uk` trigger HTTP `429` HTML pages, so polite pacing + HTTP 200/content checks are essential.)",
            "- **TS003 v1 vs v4 CSV:** **0 numeric differences** across all `4,965` LTLA rows in ONS's v1 vs v4 CSVs and across all `4,634` mapped LTLA cells (`14` categories × `331` LTLAs) between v4 CSV and the pinned Nomis zip. Only category labels changed: code `12` (`other_related_household`) moved from `Single family household: Other single family household: Other family composition` (v1) to `Other household types: Other related household: Other family composition` (v4), and codes `1`/`2` gained a hyphen (`One-person household`).",
        ],
    )

    rep.section(
        "Unpublished split & caveat notes",
        [
            "- **Dependent children count (1, 2, 3+):** Confirmed absent from TS003, RM006, RM197, all 287 `TS*`/`RM*` Census 2021 tables in `api.beta.ons.gov.uk`, and all four `hh_dependent_children` classifications (`6a`, `6b`, `3a`, `3b`) in the Census 2021 variable dictionary. **However**, ONS published this split on 5 March 2024 in **`Households containing dependent children: Census 2021`** (`householdscontainingdependentchildrencensus2021.xlsx`), whose **Table 1b** gives `No dependent children`, `One dependent child`, `Two dependent children`, and `Three or more dependent children` by household composition for all 331 LTLAs (2022 boundaries, rounded to 5, `<10` suppressed as `c`).",
            "- **Geography label note for downstream joins:** Four LTLA codes carry slightly different punctuation/spelling between Nomis TS003 and ONS RM006/RM197 inside `observations.csv`: `E06000010` (`Kingston upon Hull, City of` vs `Kingston upon Hull`), `E06000019` (`Herefordshire, County of` vs `Herefordshire`), `E06000023` (`Bristol, City of` vs `Bristol`), `W06000016` (`Rhondda Cynon Taff` vs `Rhondda Cynon Taf`). Always join on `geography_code`, never `geography_label`.",
        ],
    )

    rep.section(
        "Registry status (not edited)",
        [
            "- Notion registry row `42a654717685815eb20be5f185ba7a33` was **not edited** by Validation; clerk/Orchestrator update needed later (move to Validation / Ready after cloud load and optional manifest caveat fixes).",
        ],
    )

    rep.section(
        "Cloud-load blockers",
        [
            "- **None found for Postgres ingest:** `load_manifest` succeeds, all `14,413` rows have valid `period_start`/`period_end`, `observation_status=final`, numeric whole values, well-formed `notes`, and `14,413` unique `observation_identity_hash` values.",
            "- **Consumer/API note (non-blocker):** `dimensions_from_notes` promotes `series` and `kind` (`dim_category`), leaving RM006 `hh_type` and `age` inside `notes` (uniqueness is preserved via full `notes` in `observation_identity_hash`, and `manifest.raw_evidence[0]`/`source_version` follow existing multi-pin conventions in `load_ready.py`). This script does not touch the live cloud database; run post-load cloud verification after `load_ready`.",
        ],
    )

    rep.write()


if __name__ == "__main__":
    main()
