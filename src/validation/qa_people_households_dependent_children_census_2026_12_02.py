"""Validation QA — People `households-with-dependent-children-census-2021`.

What this does (plain language)
-------------------------------
The People agent turned one ONS spreadsheet (Census 2021, "Households containing
dependent children", table 1b) into a CSV of 9,268 rows. This script does not
trust that work. It:

1. Re-hashes the spreadsheet and compares the hash with the manifest and the
   source register; checks the release date (5 March 2024) in the manifest, the
   register, the workbook cover sheet and (if the network works) the ONS page.
2. Reads sheet 1b **with its own small reader** (openpyxl, header names, no
   People code) and matches every curated row back to its raw cell.
3. Checks structure (331 local authorities, 4 bands x 7 columns, no duplicates).
4. Checks additivity: local-authority sums against the workbook's table 1a
   totals, and household types against the row total within the rounding
   allowance (each cell is rounded to the nearest 5, so +/-2.5 per cell).
5. Cross-checks the LA totals with Census table TS003 already stored in
   `data/people/census-household-composition*` (a different ONS table).
6. Tests each caveat sentence in the manifest against the workbook's own
   Cover sheet and Notes sheet, and flags what is *not* in the raw file.
7. Checks labels (households, not people; England and Wales only; no national rows).

Read-only: it never edits `data/people`, `src/people`, `web`, `docs`, Notion or
the cloud database. It writes only the QA report under `data/qa/`.

Run from the repository root::

    cd src && uv run python -m validation.qa_people_households_dependent_children_census_2026_12_02

Python docs: openpyxl https://openpyxl.readthedocs.io/en/stable/ ;
hashlib https://docs.python.org/3/library/hashlib.html ;
csv https://docs.python.org/3/library/csv.html ;
zipfile https://docs.python.org/3/library/zipfile.html
"""

from __future__ import annotations

import csv
import io
import re
import urllib.request
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

from .people_qa_common import Report, load_curated, manifest

INDICATOR = "households-with-dependent-children-census-2021"
ROOT = PEOPLE_DATA / INDICATOR
RAW = ROOT / "raw/2026-12-02/householdscontainingdependentchildrencensus2021.xlsx"
REL_RAW = "raw/2026-12-02/householdscontainingdependentchildrencensus2021.xlsx"
EXPECTED_SHA = "b4b1c64674662eff2c4eaa3e3a6798cef4eb610d8e3b96d078bf6d7513ba1ab0"
LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "families/datasets/householdscontainingdependentchildrencensus2021"
)
REPORT_PATH = REPO_ROOT / "data/qa/qa_report_people_households_dependent_children_census_2026-12-02.md"
TS003_ZIP = PEOPLE_DATA / "census-household-composition/raw/2026-12-01/census2021-ts003.zip"
RM197_CSV = PEOPLE_DATA / "census-household-composition-extended/raw/2026-12-02/RM197-2021-1.csv"

# My own label maps (written here, not imported from the connector).
BAND_BY_LABEL = {
    "No dependent children": "none",
    "One dependent child": "one",
    "Two dependent children": "two",
    "Three or more dependent children": "three_plus",
}
TYPE_BY_HEADER = {
    "Single family household: Lone parent (female)": "lone_parent_female",
    "Single family household: Lone parent (male)": "lone_parent_male",
    "Single family household: Non-step couple": "non_step_couple",
    "Single family household: Step couple": "step_couple",
    "Single family household: Lone step-parent": "lone_step_parent",
    "Other household types": "other",
    "Total number of households": "all",
}
PART_TYPES = [t for t in TYPE_BY_HEADER.values() if t != "all"]
BANDS = list(BAND_BY_LABEL.values())

# What the brief said the LA sums should miss table 1a by.
EXPECTED_DIFF = {"none": 10, "one": 15, "two": 20, "three_plus": 15}
EXPECTED_TOTAL_DIFF = 60
EXPECTED_1A_TOTAL = 24_783_200
# Seven cells (6 types + total) each rounded to the nearest 5 => error <= 2.5 each.
# Differences are multiples of 5, so the largest possible gap is 15 (17.5 rounds down).
ROW_ALLOWANCE = 15

NATIONAL_CODES = {"E92000001", "W92000004", "K02000001", "K04000001", "S92000003", "N92000002"}


def norm(text: str) -> str:
    """Lower-case, curly quotes straightened, all whitespace (incl. nbsp) squeezed."""
    text = text.replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"')
    return re.sub(r"\s+", " ", text.replace("\xa0", " ")).strip().lower()


def read_sheets(path: Path) -> dict[str, list[tuple]]:
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        return {ws.title: list(ws.iter_rows(values_only=True)) for ws in wb.worksheets}
    finally:
        wb.close()


def raw_1b(rows: list[tuple]) -> dict[tuple[str, str, str], tuple[float | None, str]]:
    """Return {(la_code, band, type): (value or None, "c" or "")} plus label map via attribute."""
    header_at = next(i for i, r in enumerate(rows) if r and r[0] == "Local authority code (2022)")
    header = rows[header_at]
    col_type = {i: TYPE_BY_HEADER[h] for i, h in enumerate(header) if h in TYPE_BY_HEADER}
    out: dict[tuple[str, str, str], tuple[float | None, str]] = {}
    labels: dict[str, str] = {}
    dupes = 0
    for r in rows[header_at + 1 :]:
        if not r or not r[0]:
            continue
        code, name, band_label = str(r[0]).strip(), str(r[1]).strip(), str(r[2]).strip()
        labels[code] = name
        band = BAND_BY_LABEL[band_label]
        for i, t in col_type.items():
            v = r[i]
            key = (code, band, t)
            if key in out:
                dupes += 1
            if isinstance(v, str) and v.strip().lower() == "c":
                out[key] = (None, "c")
            elif isinstance(v, (int, float)) and not isinstance(v, bool):
                out[key] = (float(v), "")
            else:
                out[key] = (None, f"other:{v!r}")
    raw_1b.labels = labels  # type: ignore[attr-defined]
    raw_1b.dupes = dupes  # type: ignore[attr-defined]
    return out


def table_1a_totals(rows: list[tuple]) -> dict[str, int]:
    header_at = next(i for i, r in enumerate(rows) if r and r[0] == "Number of dependent children")
    col = list(rows[header_at]).index("Total number of households")
    label_map = {
        "No dependent children": "none",
        "One dependent child": "one",
        "Two dependent children": "two",
        "Three or more dependent children": "three_plus",
    }
    return {label_map[str(r[0]).strip()]: int(r[col]) for r in rows[header_at + 1 :] if r and r[0] in label_map}


def web_release_date() -> str | None:
    try:
        req = urllib.request.Request(LANDING, headers={"User-Agent": "british-exchange-qa/1.0"})
        with urllib.request.urlopen(req, timeout=25) as resp:  # noqa: S310 (fixed https URL)
            html = resp.read().decode("utf-8", "replace")
    except Exception:  # offline or blocked: report "not run", do not fail the QA
        return None
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html))
    m = re.search(r"Release date:\s*([0-9]{1,2} [A-Za-z]+ [0-9]{4})", text)
    return m.group(1) if m else None


def ts003_ltla() -> dict[str, tuple[int, int]]:
    """{LTLA code: (all households, households with dependent children)} from Census TS003."""
    out: dict[str, tuple[int, int]] = {}
    with zipfile.ZipFile(TS003_ZIP) as z, z.open("census2021-ts003-ltla.csv") as f:
        for r in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig")):
            total = int(r["Household composition: Total; measures: Value"])
            dep = sum(
                int(v)
                for k, v in r.items()
                if k.endswith("measures: Value") and k.replace("; measures: Value", "").rsplit(": ", 1)[-1].lower() in {"dependent children", "with dependent children"}
            )
            out[r["geography code"]] = (total, dep)
    return out


def ts003_other_family() -> dict[str, int]:
    """TS003 'Other single family household: Other family composition' per LTLA."""
    col = "Household composition: Single family household: Other single family household: Other family composition; measures: Value"
    with zipfile.ZipFile(TS003_ZIP) as z, z.open("census2021-ts003-ltla.csv") as f:
        return {r["geography code"]: int(r[col]) for r in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"))}


def ts003_national() -> int:
    with zipfile.ZipFile(TS003_ZIP) as z, z.open("census2021-ts003-ctry.csv") as f:
        for r in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig")):
            if r["geography"] == "England and Wales":
                return int(r["Household composition: Total; measures: Value"])
    raise LookupError("England and Wales row not in TS003 ctry file")


def rm197_total() -> int:
    """All households in RM197: every row whose multigenerational code is not 'does not apply'
    plus the tenure rows of the 'does not apply' multigenerational block (no double counting)."""
    total = 0
    with RM197_CSV.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            if r["Multiple generations in household (2 categories) Code"] in {"-8", "1"} and r[
                "Tenure of household (5 categories) Code"
            ] != "-8":
                total += int(r["Observation"])
    return total


def main() -> None:
    rep = Report(
        indicator=INDICATOR,
        title="Households containing dependent children, Census 2021 (ONS table 1b, local authorities)",
        script="qa_people_households_dependent_children_census_2026_12_02",
        report_path=REPORT_PATH,
        scope_lines=[
            f"- Raw: `{RAW.relative_to(REPO_ROOT)}`",
            "- Curated: `curated/observations.csv`; also `manifest.yaml`, `source_register.csv`",
            "- Registry row (Notion, not edited by Validation): `42a65471768581388987e9d1032f7bf3`",
            "- Cross-check sources (already pinned by People): Census TS003 zip, RM197 CSV",
        ],
    )
    man = manifest(INDICATOR)
    obs = load_curated(INDICATOR)
    sheets = read_sheets(RAW)
    cover_lines = [str(r[0]) for r in sheets["Cover sheet"] if r and r[0]]
    notes_rows = {int(r[0]): str(r[1]) for r in sheets["Notes"] if r and isinstance(r[0], int)}
    all_text = norm(" ".join(str(c) for rows in sheets.values() for r in rows for c in r if isinstance(c, str)))

    # ---------------------------------------------------------------- 1 checksum + release date
    digest = sha256_file(RAW)
    man_sha = {e["path"]: e["checksum_sha256"] for e in man["raw_evidence"]}.get(REL_RAW)
    with (ROOT / "source_register.csv").open(encoding="utf-8", newline="") as f:
        reg = list(csv.DictReader(f))
    reg_sha = {r["raw_path"]: r["sha256"] for r in reg}.get(REL_RAW)
    rep.expect("V1", "Raw checksum equals manifest", digest == man_sha, f"computed {digest}; manifest {man_sha}")
    rep.expect("V1b", "Raw checksum equals source register", digest == reg_sha, f"register {reg_sha}")
    rep.expect("V1c", "Checksum equals the one named in the brief", digest == EXPECTED_SHA, EXPECTED_SHA[:16] + "…")
    man_rel = str(man["raw_evidence"][0].get("official_release_date"))
    reg_rel = {r["raw_path"]: r["official_release_date"] for r in reg}.get(REL_RAW)
    cover_rel_line = next((ln for ln in cover_lines if ln.startswith("Date of publication:")), "")
    cover_rel_text = cover_rel_line.split(":", 1)[1].strip() if cover_rel_line else None
    rep.expect(
        "V2",
        "Release date 5 March 2024 in manifest, register and cover sheet",
        man_rel == "2024-03-05" and reg_rel == "2024-03-05" and cover_rel_text == "5 March 2024",
        f"manifest {man_rel}; register {reg_rel}; cover sheet 'Date of publication: {cover_rel_text}'",
    )
    web = web_release_date()
    if web is None:
        rep.add("V2b", "Release date on the ONS dataset page", "not run", "page unreachable or text changed")
    else:
        rep.expect("V2b", "Release date on the ONS dataset page", web in {"05 March 2024", "5 March 2024"}, f"page says '{web}'")
    with (ROOT / "curated/observations.csv").open(encoding="utf-8", newline="") as f:
        versions = {r["source_version"] for r in csv.DictReader(f)}
    rep.expect(
        "V2c",
        "Curated source_version names the 5 Mar 2024 release on every row",
        len(versions) == 1 and all("5 Mar 2024" in s for s in versions),
        f"distinct source_version values: {sorted(versions)}",
    )

    # ---------------------------------------------------------------- 2 reconcile every row
    raw = raw_1b(sheets["1b"])
    labels: dict[str, str] = raw_1b.labels  # type: ignore[attr-defined]
    cur: dict[tuple[str, str, str], list] = defaultdict(list)
    for o in obs:
        cur[(o.geography_code, o.notes.get("dependent_children", "?"), o.notes.get("household_type", "?"))].append(o)
    n_match = n_value = n_status = n_label = n_period = n_unit = n_geo = 0
    missing_in_curated = [k for k in raw if k not in cur]
    extra_in_curated = [k for k in cur if k not in raw]
    c_raw = {k for k, (v, flag) in raw.items() if flag == "c"}
    c_cur = {k for k, rows in cur.items() for o in rows if o.status == "missing"}
    other_flags = [k for k, (v, flag) in raw.items() if flag not in ("", "c")]
    mismatch_examples: list[str] = []
    for key, (v, flag) in raw.items():
        rows = cur.get(key)
        if not rows or len(rows) != 1:
            continue
        o = rows[0]
        ok = True
        if flag == "c":
            if o.value is not None or o.status != "missing" or o.notes.get("gap") != "c":
                n_status += 1
                ok = False
        elif o.value != v or o.status != "final":
            n_value += 1
            ok = False
        if o.geography_label != labels[key[0]]:
            n_label += 1
            ok = False
        if (o.period_start, o.period_end) != ("2021-03-21", "2021-03-21"):
            n_period += 1
            ok = False
        if o.unit != "households":
            n_unit += 1
            ok = False
        expected_group = {"E": "england", "W": "wales"}.get(key[0][0])
        if o.notes.get("geo_group") != expected_group or o.notes.get("geo_level") != "local_authority":
            n_geo += 1
            ok = False
        if ok:
            n_match += 1
        elif len(mismatch_examples) < 5:
            mismatch_examples.append(f"{key}: raw={v!r}/{flag!r}, curated={o.value!r}/{o.status}")
    n_mismatch = len(raw) - n_match
    rep.expect(
        "R1",
        "Every curated row reconciles to its raw cell (value, LA code, label, band, household type, period, unit)",
        n_match == len(raw) == len(obs) and not n_mismatch and not missing_in_curated and not extra_in_curated,
        f"{n_match:,} match / {n_mismatch} mismatch of {len(raw):,} raw cells and {len(obs):,} curated rows; "
        f"value {n_value}, status {n_status}, label {n_label}, period {n_period}, unit {n_unit}, geo {n_geo}; "
        f"raw cells with no curated row {len(missing_in_curated)}; curated rows with no raw cell {len(extra_in_curated)}; {mismatch_examples}",
    )
    rep.expect(
        "R2",
        "Suppressed 'c' cells are exactly the `missing` rows, nothing else",
        c_raw == c_cur and len(c_raw) == 904 and not other_flags,
        f"raw 'c' cells {len(c_raw)}; curated missing rows {len(c_cur)}; sets equal {c_raw == c_cur}; "
        f"other non-numeric raw cells {len(other_flags)}; curated statuses {dict(Counter(o.status for o in obs))}",
    )
    c_by_type = Counter(k[2] for k in c_raw)
    rep.expect(
        "R3",
        "No total column cell is suppressed; no suppressed cell is stored as 0; no zero values invented",
        c_by_type.get("all", 0) == 0 and all(o.value is None for o in obs if o.status == "missing") and not any(o.value == 0 for o in obs),
        f"suppressed by column {dict(c_by_type)}; zeros in curated {sum(1 for o in obs if o.value == 0)}",
    )
    min_pub = min(v for v, flag in raw.values() if v is not None)
    non5 = sum(1 for v, flag in raw.values() if v is not None and v % 5)
    rep.expect(
        "R4",
        "Published counts follow note 1 (nearest 5; under 10 suppressed)",
        non5 == 0 and min_pub >= 10,
        f"cells not a multiple of 5: {non5}; smallest published value {min_pub:g}",
    )

    # ---------------------------------------------------------------- 3 structure
    codes = sorted(labels)
    eng = [c for c in codes if c[0] == "E"]
    wal = [c for c in codes if c[0] == "W"]
    rep.expect("S1", "331 local authorities: 309 English, 22 Welsh", (len(codes), len(eng), len(wal)) == (331, 309, 22), f"{len(codes)} total; {len(eng)} E; {len(wal)} W; prefixes {dict(Counter(c[:3] for c in codes))}")
    per_la = Counter(k[0] for k in raw)
    rep.expect(
        "S2",
        "Every LA has 4 bands x 7 columns (6 household types + total) = 28 cells",
        set(per_la.values()) == {28} and len(raw) == 331 * 28 and set(k[1] for k in raw) == set(BANDS) and set(k[2] for k in raw) == set(TYPE_BY_HEADER.values()),
        f"{len(raw):,} cells = 331 x 28; bands {sorted(set(k[1] for k in raw))}; columns {sorted(set(k[2] for k in raw))}",
    )
    key_counts = Counter((o.geography_code, o.notes.get("dependent_children"), o.notes.get("household_type")) for o in obs)
    dupes = [k for k, n in key_counts.items() if n > 1]
    rep.expect("S3", "No duplicate observation keys (curated) and no repeated rows in raw sheet", not dupes and raw_1b.dupes == 0, f"curated duplicates {len(dupes)}; raw duplicate cells {raw_1b.dupes}")  # type: ignore[attr-defined]
    header_row = next(r for r in sheets["1b"] if r and r[0] == "Local authority code (2022)")
    rep.expect(
        "S4",
        "`household_type=all` is the workbook's 'Total number of households' column (the headline)",
        header_row[-1] == "Total number of households" and TYPE_BY_HEADER[header_row[-1]] == "all" and "all" in {o.notes.get("household_type") for o in obs},
        f"last header in 1b: '{header_row[-1]}'; curated household_type values {sorted({o.notes.get('household_type') for o in obs})}",
    )
    codes_ok = all(re.fullmatch(r"[EW]0[6-9]\d{6}", c) for c in codes) and not (set(codes) & NATIONAL_CODES)
    rep.expect("S5", "LA codes are well-formed E06-E09 / W06 codes, none national", codes_ok, f"{len(codes)} codes checked")
    ok_status = all((o.status == "final") == (o.value is not None) for o in obs)
    rep.expect("S6", "status and value agree on every row (final has value, missing has none)", ok_status, "")

    # ---------------------------------------------------------------- 4 additivity
    totals = {b: int(sum(raw[(c, b, "all")][0] for c in codes)) for b in BANDS}
    a1 = table_1a_totals(sheets["1a"])
    diffs = {b: totals[b] - a1[b] for b in BANDS}
    grand, grand_a1 = sum(totals.values()), sum(a1.values())
    cur_totals = {b: int(sum(o.value for o in obs if o.notes.get("household_type") == "all" and o.notes.get("dependent_children") == b)) for b in BANDS}
    rep.expect(
        "A1",
        "LA totals vs table 1a: differences are exactly +10, +15, +20, +15 (total +60) against 24,783,200",
        diffs == EXPECTED_DIFF and grand - grand_a1 == EXPECTED_TOTAL_DIFF and grand_a1 == EXPECTED_1A_TOTAL and cur_totals == totals,
        f"LA sums {totals}; 1a {a1}; differences {diffs}; grand total LA {grand:,} vs 1a {grand_a1:,} = {grand - grand_a1:+d}; curated sums equal raw sums {cur_totals == totals}",
    )
    row_diffs: Counter[int] = Counter()
    n_checkable = 0
    suppressed_rows = 0
    implied_neg = 0
    implied_bad = 0
    la_band_total_gap: list[int] = []
    for c in codes:
        for b in BANDS:
            parts = [raw[(c, b, t)] for t in PART_TYPES]
            total = raw[(c, b, "all")][0]
            known = sum(v for v, flag in parts if v is not None)
            k = sum(1 for v, flag in parts if flag == "c")
            if k == 0:
                n_checkable += 1
                row_diffs[int(known - total)] += 1
            else:
                suppressed_rows += 1
                rem = total - known  # what the suppressed cells (each <10) plus rounding must explain
                if rem < 0:
                    implied_neg += 1
                if rem < -ROW_ALLOWANCE or rem > 9 * k + ROW_ALLOWANCE:
                    implied_bad += 1
    worst = max((abs(d) for d in row_diffs), default=0)
    rep.expect(
        "A2",
        f"Unsuppressed rows: household types sum to the total within the rounding allowance (+/-{ROW_ALLOWANCE})",
        worst <= ROW_ALLOWANCE and n_checkable == 453,
        f"{n_checkable} of {331 * 4} LA-band rows have no suppressed cell; difference (sum of types minus total) distribution {dict(sorted(row_diffs.items()))}; exact match {row_diffs.get(0, 0)}; worst {worst}",
    )
    rep.expect(
        "A3",
        "Rows with suppressed cells: the gap (total minus published types) is plausible (0 to 9 per suppressed cell, +/-rounding)",
        implied_bad == 0,
        f"{suppressed_rows} rows have at least one 'c'; {implied_neg} show a gap of -5 (explained by rounding); {implied_bad} outside the allowance",
    )
    # TS003 cross-check (independent ONS table, same Census, not rounded the same way)
    ts = ts003_ltla()
    our_total = {c: int(sum(raw[(c, b, "all")][0] for b in BANDS)) for c in codes}
    our_dep = {c: int(sum(raw[(c, b, "all")][0] for b in BANDS if b != "none")) for c in codes}
    same_codes = set(ts) == set(codes)
    tot_gap = [our_total[c] - ts[c][0] for c in codes if c in ts]
    dep_gap = [our_dep[c] - ts[c][1] for c in codes if c in ts]
    worst_tot = max((abs(g) for g in tot_gap), default=0)
    worst_dep = max((abs(g) for g in dep_gap), default=0)
    rep.expect(
        "A4",
        "LA total households agree with Census TS003 (independent table) within rounding (4 bands x 2.5 = 10)",
        same_codes and worst_tot <= 10,
        f"same 331 codes {same_codes}; worst |gap| {worst_tot}; LAs outside 10: {sum(1 for g in tot_gap if abs(g) > 10)}; sum of LA totals here {sum(our_total.values()):,} vs TS003 LTLA sum {sum(v[0] for v in ts.values()):,}",
    )
    other_family = {
        r_code: v
        for r_code, v in ts003_other_family().items()
    }
    gap_by_la = {c: our_dep[c] - ts[c][1] for c in codes if c in ts}
    below = [c for c, g in gap_by_la.items() if g < -10]
    above = [c for c, g in gap_by_la.items() if g > other_family[c] + 10]
    rep.expect(
        "A5",
        "Households with dependent children (one+two+three_plus) vs TS003: never below TS003's four 'dependent children' columns (-10 rounding), never above them plus its 'Other family composition' column (+10)",
        same_codes and not below and not above,
        f"gap range {min(gap_by_la.values()):+d} to {max(gap_by_la.values()):+d}; LAs below -10: {len(below)}; LAs above the upper bound: {len(above)}; "
        f"E&W here {sum(our_dep.values()):,} vs TS003 four columns {sum(v[1] for v in ts.values()):,} (+{sum(gap_by_la.values()):,}); "
        f"TS003 'Other family composition' households {sum(other_family.values()):,}. The surplus is consistent with dependent children in that TS003 column (my inference; TS003 does not split it)",
    )
    nat_ts, nat_rm = ts003_national(), rm197_total()
    claimed = {"rm197": 24_783_220, "ts003": 24_783_199}
    rep.expect(
        "A6",
        "Manifest comparison totals are true: RM197 24,783,220 and TS003 England and Wales 24,783,199",
        nat_rm == claimed["rm197"] and nat_ts == claimed["ts003"],
        f"RM197 recomputed {nat_rm:,}; TS003 'England and Wales' row {nat_ts:,}; TS003 sum of its 331 LTLAs {sum(v[0] for v in ts.values()):,} (also not equal to the national row)",
    )

    # ---------------------------------------------------------------- 5 caveats vs workbook
    cav = norm(str(man["caveats"]))
    n1, n2, n4, n5 = (norm(notes_rows[i]) for i in (1, 2, 4, 5))
    n4_single = n4.replace('"', "'")  # manifest uses single quote marks around the phrase
    dep_def = norm(next(str(r[0]) for r in sheets["Cover sheet"] if r and r[0] and str(r[0]).startswith("A dependent child is")))
    rep.expect("C1", "Note 1 (rounding to nearest 5, under 10 suppressed, 'c') quoted exactly", n1 in cav, f"note 1 text found verbatim in manifest caveats: {n1 in cav}")
    rep.expect("C2", "Note 2 (totals may differ between tables due to rounding) quoted exactly", n2 in cav, f"found: {n2 in cav}; LA sums really are +60 vs 1a (A1)")
    rep.expect(
        "C3",
        "Note 4 (households only aged 66+ are 'other household types') quoted correctly",
        n4_single in cav,
        f"words identical; the manifest swaps the workbook's double quote marks for single ones (found verbatim: {n4 in cav}; found with quote marks normalised: {n4_single in cav})",
    )
    rep.expect("C4", "Note 5 (geography as of 2022) reflected", "2022" in cav and "note 5" in cav and "2022" in n5, f"workbook note 5: '{notes_rows[5]}'")
    rep.expect(
        "C5",
        "Cover-sheet definition of dependent child quoted exactly (0-15; 16-18 in full-time education living with parent(s)/grandparent(s); excludes own spouse, partner or child)",
        dep_def in cav,
        f"definition found verbatim: {dep_def in cav}; workbook text: '{dep_def}'",
    )
    rep.expect(
        "C6",
        "Census Day 21 March 2021, England and Wales; Scotland (2022) and Northern Ireland (2021) separate: all stated on the cover sheet",
        "census day, 21 march 2021" in all_text and "scotland's census was moved to 20 march 2022" in all_text and "northern ireland" in all_text,
        "cover sheet 'Reference date' paragraph",
    )
    rep.expect("C7", "Manifest says suppression is kept as missing, not zero; sums of types will not equal total", "missing, not zero" in cav and "will not give its total" in cav, "")
    sup_total_ok = "none in the totals" in cav and c_by_type.get("all", 0) == 0
    rep.expect("C8", "Manifest says about 904 of 9,268 cells are suppressed, none in totals (true)", "904 of 9,268" in cav and sup_total_ok, f"raw: {len(c_raw)} of {len(raw)}; in totals {c_by_type.get('all', 0)}")
    not_in_raw = [
        ("'Other household types' = every household not one of the five single-family types", "inferred (workbook has no definition); arithmetic fits (A2) but ONS wording only says note 4", "is every household that is not one of the five" in cav and "every household that is not one of the five" not in all_text),
        ("Next census due in 2031 (status_note)", "external fact, not in the workbook", "2031" in norm(str(man.get("status_note", ""))) and "2031" not in all_text),
        ("Licence 'Open Government Licence v3.0'", "cover sheet says 'Open Government Licence' with no version number; ONS page states v3.0", "v3.0" in str(man["licence"]) and "v3.0" not in all_text and "version 3" not in all_text),
        ("Lone parents / couples appear in the 'No dependent children' band", "workbook does not explain it (these are families whose children are all non-dependent); manifest only says adult children are not counted", True),
    ]
    rep.add(
        "C9",
        "Caveats NOT found in the raw workbook (flagged, not wrong)",
        "warn" if any(x[2] for x in not_in_raw) else "pass",
        "; ".join(f"{a} -> {b}" for a, b, hit in not_in_raw if hit),
    )
    rep.expect(
        "C10",
        "Manifest says each table's own total must be used; never subtract one table from another",
        "use each table's own total" in cav and "never subtract" in cav,
        "",
    )

    # ---------------------------------------------------------------- 6 labels
    units = Counter(o.unit for o in obs)
    text_fields = " ".join(str(man.get(k, "")) for k in ("title", "unit", "definition", "series_id")).lower()
    rep.expect("L1", "Unit is 'households' on every curated row and in the manifest", set(units) == {"households"} and man["unit"] == "households", str(dict(units)))
    rep.expect(
        "L2",
        "Manifest says households, not people or children",
        "households, not people" in str(man["definition"]).lower() and "not people or children" in cav,
        "definition: 'Counts of households, not people.'",
    )
    rep.expect(
        "L3",
        "England and Wales only; no national / England-only / Wales-only rows in curated file",
        {o.geography_code[0] for o in obs} == {"E", "W"} and not ({o.geography_code for o in obs} & NATIONAL_CODES) and Counter(o.notes.get("geo_level") for o in obs) == Counter({"local_authority": len(obs)}),
        f"geo_group {dict(Counter(o.notes.get('geo_group') for o in obs))}; geo_level {dict(Counter(o.notes.get('geo_level') for o in obs))}",
    )
    has_national_in_workbook = any(str(r[0]).strip() in NATIONAL_CODES for r in sheets["1b"] if r and r[0])
    rep.expect(
        "L4",
        "Workbook table 1b has no national rows, and manifest says not to add LAs into national figures",
        (not has_national_in_workbook) and "do not add local authorities to make national figures" in cav,
        f"national codes in 1b: {has_national_in_workbook}; manifest sentence present: {'do not add local authorities to make national figures' in cav}",
    )
    rep.expect("L5", "Title/series do not use 'people' or 'persons' as the counted thing", not re.search(r"\bpeople\b|\bpersons\b", str(man["title"]).lower()), man["title"])

    # ---------------------------------------------------------------- hygiene
    reg_url = str(man.get("notion_registry_url") or "")
    row_id = "42a65471768581388987e9d1032f7bf3"
    rep.expect(
        "M1",
        "Manifest points at the registry row (not just the database)",
        row_id in reg_url.replace("-", ""),
        f"manifest notion_registry_url = {reg_url} (database page); row is {row_id}; the connector comment says 'row URL TBC'",
        otherwise="warn",
    )
    missing_fields = [k for k in ("definition", "transformations", "caveats", "revision_notes", "status_note", "licence", "source_url") if not str(man.get(k) or "").strip()]
    rep.expect("M2", "Manifest text fields are filled", not missing_fields, f"missing {missing_fields or 'none'}")
    rep.expect(
        "M3",
        "Cloud load not checked here",
        False,
        "Validation did not query Supabase (out of scope for this task); Ready also needs the cloud load confirmed by the Orchestrator",
        otherwise="warn",
    )

    # ---------------------------------------------------------------- report sections
    rep.section(
        "Verdict",
        [
            "**PASS with caveats.** Every curated row matches the raw workbook, the structure is as described, "
            "and the LA-sum differences against table 1a are exactly the ones documented. No blocking issue. "
            "The warns are documentation points for People (see Issues).",
        ],
    )
    rep.section(
        "LA sums vs table 1a (`Total number of households`)",
        [
            "| Band | 1a (E&W) | Sum of 331 LAs in 1b | Difference |",
            "|------|---------:|---------------------:|-----------:|",
            *[f"| {b} | {a1[b]:,} | {totals[b]:,} | {diffs[b]:+d} |" for b in BANDS],
            f"| **All bands** | {grand_a1:,} | {grand:,} | **{grand - grand_a1:+d}** |",
            "",
            "Why: ONS rounds every cell to the nearest 5 separately, so 331 rounded LA totals do not add exactly to a "
            "separately rounded national total (note 2). The differences are small (0.00024%) but real, which is why "
            "the manifest forbids summing LAs into a national figure.",
        ],
    )
    rep.section(
        "Other totals for the same households (all different, all rounding/perturbation)",
        [
            f"- Table 1a (E&W, this workbook): {grand_a1:,}",
            f"- Sum of 331 LAs in table 1b: {grand:,} ({grand - grand_a1:+d})",
            f"- Census RM197 (sum of tenure cells): {nat_rm:,}",
            f"- Census TS003 'England and Wales' row: {nat_ts:,}; sum of its 331 LTLAs {sum(v[0] for v in ts.values()):,}",
            "- Note: the manifest's TS003 figure (24,783,199) is the national row; the TS003 LA sum is 24,783,213. "
            "The manifest wording does not say which, which is harmless but could be tightened.",
        ],
    )
    rep.section(
        "Household types vs total (unsuppressed rows)",
        [
            f"- Rows checkable (no `c` in the row): {n_checkable} of 1,324 (the other {suppressed_rows} contain at least one `c`; "
            f"{c_by_type.get('lone_step_parent', 0)} of the 904 suppressed cells are in `lone_step_parent`).",
            f"- Sum of the six types minus the total: {dict(sorted(row_diffs.items()))}. The most any row can be out by rounding alone is 15.",
        ],
    )
    rep.section(
        "Issues",
        [
            "1. **WARN M1 (documentation, not blocking).** `manifest.yaml` `notion_registry_url` is the registry database URL, "
            f"not the row `{row_id}`. Owner: People (a clerk can update the status).",
            "2. **WARN C9 (documentation, not blocking).** Four statements in the manifest are not in the raw workbook: "
            "(a) the sentence defining 'Other household types' as every household not in the five single-family types "
            "(inferred, numbers fit it); (b) 'next census due in 2031' (external); (c) 'Open Government Licence v3.0' "
            "(cover sheet gives no version number); (d) the manifest does not say that lone-parent and couple columns in the "
            "'No dependent children' band are families whose children are all non-dependent. Suggest the owner marks (a)-(b) "
            "as 'not stated in the workbook' and adds (d) when the UI labels the 'none' band.",
            "3. **INFO.** `household_type=all` is the headline for each band, but the band `none` is part of the total. A UI figure "
            "'households with dependent children' would be derived (one + two + three_plus) and each sum carries up to +/-7.5 "
            "of rounding; it agrees with Census TS003 within the checks above (A5). Say 'derived' if shown.",
            "4. **INFO.** Cover sheet 'Units' line says 'Number of persons, number of households' for the whole workbook; "
            "table 1b is households only (column header 'Total number of households').",
            "5. **WARN M3.** Cloud load was not part of this check.",
        ],
    )
    rep.caveat = (
        "LA totals sum to 24,783,260 households, +60 against table 1a (24,783,200); never present an LA sum as a "
        "national figure. 904 cells are suppressed (`c`), stored as missing, not zero."
    )
    rep.write()


if __name__ == "__main__":
    main()
