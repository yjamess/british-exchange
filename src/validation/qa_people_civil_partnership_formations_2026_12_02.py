"""Validation QA — People `civil-partnership-formations` (ONS, England and Wales, 2005-2023).

What this does (plain language)
-------------------------------
1. Hashes the raw workbook itself (hashlib) and compares it with the manifest
   and the source register.
2. Re-reads the workbook with openpyxl, working out *for itself* which column
   means what (from the header text, not from the connector's column numbers)
   and which cell each value lives in. Every one of the curated rows is then
   matched to its raw cell: value, year, partnership type, sex, geography code,
   place name, and the ``cell=`` pointer People wrote in the notes column.
3. Re-does the sums: Table 1 = same-sex + opposite-sex, male + female = same-sex
   total, nine regions = England, England + Wales = England and Wales.
4. Checks the part-year rules (2005 same-sex, 2019 opposite-sex).
5. Searches the workbook's Cover Sheet and Notes for every claim made in the
   manifest caveats, and checks units / labels.

Read-only: it never edits People data. It does not import ``people.connectors``.

Run (from the repo root):
    cd src && uv run python -m validation.qa_people_civil_partnership_formations_2026_12_02

Python notes: ``hashlib`` (https://docs.python.org/3/library/hashlib.html) for
SHA-256, ``collections.Counter`` for counting, ``openpyxl`` for reading .xlsx
(https://openpyxl.readthedocs.io/).
"""

from __future__ import annotations

import csv
import hashlib
import re
from collections import Counter, defaultdict
from pathlib import Path

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

from .people_qa_common import Report, load_curated, manifest

INDICATOR = "civil-partnership-formations"
ROOT = PEOPLE_DATA / INDICATOR
RAW = ROOT / "raw/2026-12-02/cpformationsworkbook2023.xlsx"
EXPECTED_SHA = "782d9455735697d485c3cf51388ef9796fd41d22da70e1925a7b825b3ae8b615"
REPORT_PATH = REPO_ROOT / "data/qa/qa_report_people_civil_partnership_formations_2026-12-02.md"

# My own place -> code map (the codes ONS prints in Table 8 column A).
PLACES = {
    "england and wales": ("K04000001", "England and Wales"),
    "england": ("E92000001", "England"),
    "wales": ("W92000004", "Wales"),
}
EW, ENG, WAL = "K04000001", "E92000001", "W92000004"
SEX_WORD = {"total": "all", "male": "male", "female": "female"}

# key = (geography_code, partnership, sex, year)
Key = tuple[str, str, str, int]
Raw = dict[Key, tuple[float, str, str]]  # value, "sheet!cell", place name as printed


def num(value: object) -> float | None:
    """A real number gives a float; a symbol like '[z]', text or blank gives None."""
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    return None


def year_of(value: object) -> int | None:
    try:
        return int(str(value).strip())
    except ValueError:
        return None


def read_raw(path: Path) -> tuple[Raw, dict[str, dict[str, object]], Counter[str]]:
    """Return (cells I expect curated rows for, Table-8 country rows, symbols seen in used cells)."""
    wb = load_workbook(path, data_only=True)
    raw: Raw = {}
    symbols: Counter[str] = Counter()
    t1_extra: dict[str, dict[str, object]] = {"t1": {}, "country8": {}}

    def keep(key: Key, value: object, ref: str, name: str) -> None:
        v = num(value)
        if v is None:
            symbols[str(value).strip() if value is not None else "blank"] += 1
        else:
            raw[key] = (v, ref, name)

    # ---- Table 1: Year | Month | Total | Same-sex | Opposite-sex -------------------------------
    ws = wb["1"]
    rows = list(ws.iter_rows(values_only=True))
    head = next(i for i, r in enumerate(rows) if r[0] and str(r[0]).strip() == "Year")
    heads = [str(c or "").replace("\n", " ").strip().lower() for c in rows[head]]
    assert heads[2] == "total" and heads[3] == "same-sex" and heads[4] == "opposite-sex", heads
    for i, r in enumerate(rows[head + 1 :], start=head + 2):
        y = year_of(r[0])
        if y is not None and str(r[1]).strip() == "Total":
            keep((EW, "all", "all", y), r[2], f"1!C{i}", "England and Wales")
            t1_extra["t1"][str(y)] = (num(r[3]), r[4])  # type: ignore[assignment]

    # ---- Tables 2a / 2b: header text "Total\nEngland and Wales" etc. ---------------------------
    for sheet, partnership in (("2a", "same_sex"), ("2b", "opposite_sex")):
        rows = list(wb[sheet].iter_rows(values_only=True))
        head = next(i for i, r in enumerate(rows) if r[0] and str(r[0]).strip() == "Year")
        cols: dict[int, tuple[str, str, str]] = {}
        for idx, text in enumerate(rows[head]):
            if idx < 2 or text is None:
                continue
            kind, place = [p.strip().lower() for p in str(text).split("\n")]
            code, name = PLACES[place]
            cols[idx] = (code, SEX_WORD[kind], name)
        for i, r in enumerate(rows[head + 1 :], start=head + 2):
            y = year_of(r[0])
            if y is None or str(r[1]).strip() != "Total":
                continue
            for idx, (code, sex, name) in cols.items():
                keep((code, partnership, sex, y), r[idx], f"{sheet}!{get_column_letter(idx + 1)}{i}", name)

    # ---- Tables 8a / 8b: one row per area, one column per year (+ sex) --------------------------
    for sheet, partnership in (("8a", "same_sex"), ("8b", "opposite_sex")):
        rows = list(wb[sheet].iter_rows(values_only=True))
        head = next(i for i, r in enumerate(rows) if r[0] and str(r[0]).strip() == "Area code")
        cols8: dict[int, tuple[int, str]] = {}
        for idx, text in enumerate(rows[head]):
            m = re.match(r"^\s*(\d{4})\s*\n\s*(Total|Male|Female)\s*$", str(text or ""))
            if m:
                cols8[idx] = (int(m.group(1)), SEX_WORD[m.group(2).lower()])
        for i, r in enumerate(rows[head + 1 :], start=head + 2):
            geo = str(r[2] or "").strip()
            if geo == "Region":
                for idx, (y, sex) in cols8.items():
                    keep((str(r[0]).strip(), partnership, sex, y), r[idx], f"{sheet}!{get_column_letter(idx + 1)}{i}", str(r[1]).strip())
            elif geo == "Country":
                for idx, (y, sex) in cols8.items():
                    t1_extra["country8"][f"{sheet}|{r[0]}|{sex}|{y}"] = num(r[idx])
    wb.close()
    return raw, t1_extra, symbols


def sheet_texts(path: Path) -> dict[str, str]:
    """Lower-case text of every sheet, so a caveat can be searched sheet by sheet."""
    wb = load_workbook(path, read_only=True, data_only=True)
    out: dict[str, str] = {}
    try:
        for ws in wb.worksheets:
            parts = [str(c) for row in ws.iter_rows(values_only=True) for c in row if isinstance(c, str)]
            out[ws.title] = " ".join(parts).lower().replace("\u2019", "'")
    finally:
        wb.close()
    return out


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    rep = Report(
        indicator=INDICATOR,
        title="People `civil-partnership-formations` (ONS civil partnership formations, England and Wales, 2023 data tables, released 2025-11-18)",
        script="qa_people_civil_partnership_formations_2026_12_02",
        report_path=REPORT_PATH,
        caveat="Data stop at 2023. Regions only from 2008 (same-sex) and 2019 (opposite-sex). Counts are partnerships formed, not people.",
    )
    man = manifest(INDICATOR)
    obs = load_curated(INDICATOR)
    rep.scope_lines += [
        f"- Raw: `{RAW.relative_to(REPO_ROOT)}`",
        f"- Curated: `data/people/{INDICATOR}/curated/observations.csv` ({len(obs)} rows) and `manifest.yaml`",
        "- Method: workbook re-read with openpyxl, columns mapped from header text, every row matched to its cell. No `people.connectors` import.",
    ]

    # ---------------- V1: checksum ------------------------------------------------------------
    digest = sha256(RAW)
    mf = {e["path"]: e["checksum_sha256"] for e in man["raw_evidence"]}
    with (ROOT / "source_register.csv").open(encoding="utf-8", newline="") as f:
        reg = list(csv.DictReader(f))
    rel = RAW.relative_to(ROOT).as_posix()
    rep.expect("V1a", "Raw SHA-256 equals the value in the brief", digest == EXPECTED_SHA, f"computed {digest}")
    rep.expect("V1b", "Raw SHA-256 equals manifest.yaml", mf.get(rel) == digest, f"manifest {mf.get(rel)}")
    rep.expect(
        "V1c",
        "Raw SHA-256 equals source_register.csv",
        len(reg) == 1 and reg[0]["sha256"] == digest and reg[0]["raw_path"] == rel,
        f"{len(reg)} register row(s); sha256 {reg[0]['sha256'][:16] if reg else 'none'}…; raw_path {reg[0]['raw_path'] if reg else 'none'}",
    )

    raw, extra, symbols = read_raw(RAW)
    texts = sheet_texts(RAW)

    # ---------------- V2: reconcile every row to its cell ---------------------------------------
    cur: dict[Key, object] = {}
    dup_keys: list[Key] = []
    bad_rows: list[str] = []
    for o in obs:
        key = (o.geography_code, o.notes.get("partnership", "?"), o.notes.get("sex", "?"), int(o.period_start[:4]))
        if key in cur:
            dup_keys.append(key)
        cur[key] = o
    matches = 0
    for key, (value, ref, name) in raw.items():
        o = cur.get(key)
        if o is None:
            bad_rows.append(f"{key}: raw {value} at {ref} has no curated row")
            continue
        y = key[3]
        problems = []
        if o.value is None or abs(o.value - value) > 1e-9:  # type: ignore[attr-defined]
            problems.append(f"value {o.value} vs raw {value}")  # type: ignore[attr-defined]
        if (o.period_start, o.period_end) != (f"{y}-01-01", f"{y}-12-31"):  # type: ignore[attr-defined]
            problems.append(f"dates {o.period_start}..{o.period_end}")  # type: ignore[attr-defined]
        if o.notes.get("cell") != ref:  # type: ignore[attr-defined]
            problems.append(f"cell note {o.notes.get('cell')} vs {ref}")  # type: ignore[attr-defined]
        if o.geography_label.strip().lower() != name.strip().lower():  # type: ignore[attr-defined]
            problems.append(f"label {o.geography_label!r} vs {name!r}")  # type: ignore[attr-defined]
        if o.notes.get("kind") != "formations":  # type: ignore[attr-defined]
            problems.append("kind != formations")
        if problems:
            bad_rows.append(f"{key} {ref}: " + "; ".join(problems))
        else:
            matches += 1
    extra_cur = [k for k in cur if k not in raw]
    rep.expect(
        "V2a",
        "Independent raw count equals curated row count",
        len(raw) == len(obs) == 682,
        f"{len(raw)} raw cells I expect (T1 19 + T2a 171 + T2b 15 + T8a regions 432 + T8b regions 45 = 682); {len(obs)} curated rows",
    )
    rep.expect(
        "V2b",
        "Every curated row matches its raw cell (value, year, partnership, sex, geography code, place name, cell pointer)",
        matches == len(raw) and not bad_rows and not extra_cur,
        f"{matches} match / {len(bad_rows)} mismatch of {len(raw)} raw cells; curated rows with no raw cell: {len(extra_cur)}; first problems: {bad_rows[:3]}",
    )
    rep.expect(
        "V2c",
        "Symbols in the cells used",
        not symbols,
        f"non-number symbols in region/country/Table 1 total cells used: {dict(symbols) or 'none'}",
    )
    rep.expect(
        "V2d",
        "Year-column quirk: Table 1 prints 2019 as text '2019'; row exists",
        (EW, "all", "all", 2019) in cur,
        f"2019 all-types value {getattr(cur.get((EW, 'all', 'all', 2019)), 'value', None)} (raw Table 1 C65 = 1165)",
    )

    # ---------------- V3: keys, years, coverage ---------------------------------------------------
    full_ident = Counter((o.period_start, o.period_end, o.geography_code, o.raw_notes) for o in obs)
    dim_ident = Counter(
        (o.period_start, o.geography_code, o.notes.get("partnership"), o.notes.get("sex"), o.notes.get("kind")) for o in obs
    )
    rep.expect("V3a", "No duplicate (indicator, period, geography, partnership, sex, kind)", not dup_keys and max(dim_ident.values()) == 1, f"{sum(1 for v in dim_ident.values() if v > 1)} duplicate keys")
    rep.expect(
        "V3b",
        "Cloud identity: every row's (period, geography, full notes text) is unique",
        max(full_ident.values()) == 1,
        "migration 004 hashes the full notes string, so rows differ even though they share a place and year",
    )
    years = sorted({int(o.period_start[:4]) for o in obs})
    rep.expect("V3c", "Years are 2005-2023, each a calendar year", years == list(range(2005, 2024)) and all(o.period_end == f"{o.period_start[:4]}-12-31" for o in obs), f"{years[0]}..{years[-1]}, {len(years)} distinct years")
    cover: dict[str, set[int]] = defaultdict(set)
    for (code, part, sex, y) in cur:
        cover[f"{part}/{'region' if code.startswith('E12') else 'country'}"].add(y)
    cov_txt = "; ".join(f"{k} {min(v)}-{max(v)} ({len(v)} yrs)" for k, v in sorted(cover.items()))
    rep.expect(
        "V3d",
        "Coverage is gap-free inside each series",
        all(sorted(v) == list(range(min(v), max(v) + 1)) for v in cover.values()),
        cov_txt,
    )
    rep.expect("V3e", "Fields complete: no empty value, code, label, unit; status = final", all(o.value is not None and o.geography_code and o.geography_label and o.unit and o.status == "final" for o in obs), f"statuses {dict(Counter(o.status for o in obs))}")
    rep.expect("V3f", "Values are whole numbers >= 0", all(o.value is not None and o.value >= 0 and float(o.value).is_integer() for o in obs), f"min {min(o.value for o in obs)}, max {max(o.value for o in obs)}; zero-valued rows {sum(1 for o in obs if o.value == 0)}")  # type: ignore[type-var]
    expected_zero = sum(1 for v in raw.values() if v[0] == 0)
    rep.expect("V3g", "Zeros are real zeros in the raw cells", sum(1 for o in obs if o.value == 0) == expected_zero, f"{expected_zero} raw zero cells")

    def val(code: str, part: str, sex: str, y: int) -> float | None:
        o = cur.get((code, part, sex, y))
        return o.value if o is not None else None  # type: ignore[attr-defined]

    # ---------------- V4: sums ---------------------------------------------------------------------
    t1_bad = []
    for y in range(2005, 2024):
        same, opp, tot = val(EW, "same_sex", "all", y), val(EW, "opposite_sex", "all", y), val(EW, "all", "all", y)
        if tot != (same or 0) + (opp or 0):
            t1_bad.append((y, tot, same, opp))
    rep.expect("V4a", "Table 1 total = same-sex + opposite-sex, each year 2005-2023 (curated)", not t1_bad, f"19 years tested; failures {t1_bad}")
    t1_raw_bad = []
    for ys, (same, opp) in extra["t1"].items():  # type: ignore[misc]
        y = int(ys)
        same_v = same
        opp_v = opp if isinstance(opp, (int, float)) else 0.0
        if val(EW, "all", "all", y) != (same_v or 0) + opp_v:
            t1_raw_bad.append(y)
        if same_v != val(EW, "same_sex", "all", y):
            t1_raw_bad.append(f"{y}: Table 1 same-sex col vs Table 2a")
        if isinstance(opp, (int, float)) and opp != val(EW, "opposite_sex", "all", y):
            t1_raw_bad.append(f"{y}: Table 1 opposite col vs Table 2b")
    rep.expect("V4b", "Raw Table 1 own same-sex / opposite-sex columns agree with Tables 2a / 2b and with the total", not t1_raw_bad, f"failures {t1_raw_bad}")
    mf_bad = []
    places = [EW, ENG, WAL] + sorted({k[0] for k in cur if k[0].startswith("E12")})
    n_mf = 0
    for code in places:
        for y in range(2005, 2024):
            t, m, f = val(code, "same_sex", "all", y), val(code, "same_sex", "male", y), val(code, "same_sex", "female", y)
            if t is None and m is None and f is None:
                continue
            n_mf += 1
            if t != (m or 0) + (f or 0):
                mf_bad.append((code, y, t, m, f))
    rep.expect("V4c", "Male + female = same-sex total, every place and year", not mf_bad, f"{n_mf} place-years tested (3 countries + 9 regions); failures {mf_bad[:3]}")
    reg_bad = []
    n_reg = 0
    regions = sorted({k[0] for k in cur if k[0].startswith("E12")})
    for part, sexes, ys in (("same_sex", ("all", "male", "female"), range(2008, 2024)), ("opposite_sex", ("all",), range(2019, 2024))):
        for sex in sexes:
            for y in ys:
                total = sum(val(r, part, sex, y) or 0 for r in regions)
                n_reg += 1
                if total != val(ENG, part, sex, y):
                    reg_bad.append((part, sex, y, total, val(ENG, part, sex, y)))
    rep.expect(
        "V4d",
        "Nine English regions sum to England (curated), each year and partnership type",
        len(regions) == 9 and not reg_bad,
        f"{len(regions)} regions; {n_reg} year-type-sex sums tested (same-sex all/male/female 2008-2023 = 48, opposite-sex 2019-2023 = 5); failures {reg_bad[:3]}",
    )
    ew_bad = []
    n_ew = 0
    for part, sexes, ys in (("same_sex", ("all", "male", "female"), range(2005, 2024)), ("opposite_sex", ("all",), range(2019, 2024))):
        for sex in sexes:
            for y in ys:
                n_ew += 1
                if val(ENG, part, sex, y) is None or (val(ENG, part, sex, y) or 0) + (val(WAL, part, sex, y) or 0) != val(EW, part, sex, y):
                    ew_bad.append((part, sex, y))
    rep.expect("V4e", "England + Wales = England and Wales (curated)", not ew_bad, f"{n_ew} sums tested; failures {ew_bad[:3]}")
    c8_bad = []
    n_c8 = 0
    for k, v in extra["country8"].items():  # type: ignore[union-attr]
        sheet, code, sex, y = k.split("|")
        part = "same_sex" if sheet == "8a" else "opposite_sex"
        n_c8 += 1
        if v != val(code, part, sex, int(y)):
            c8_bad.append(k)
    rep.expect("V4f", "Table 8's own country rows (E&W, England, Wales) equal Tables 2a / 2b", not c8_bad, f"{n_c8} cells compared; failures {c8_bad[:3]}")

    # ---------------- V5: part-years and the opposite-sex start ---------------------------------------
    early_opp = [k for k in cur if k[1] == "opposite_sex" and k[3] < 2019]
    rep.expect("V5a", "No opposite-sex values before 2019", not early_opp, f"{len(early_opp)} early rows; opposite-sex years present {sorted({k[3] for k in cur if k[1] == 'opposite_sex'})}")
    raw_opp_z = sum(1 for y in range(2005, 2019) if str(extra["t1"][str(y)][1]).strip() == "[z]")  # type: ignore[index]
    rep.expect("V5b", "Raw Table 1 shows [z] (not applicable), not 0, for opposite-sex 2005-2018, and curated has no zero there", raw_opp_z == 14 and not any(o.value == 0 and o.notes.get("partnership") == "opposite_sex" and int(o.period_start[:4]) < 2019 for o in obs), f"{raw_opp_z} of 14 years are [z]")
    rep.expect("V5c", "2019 opposite-sex = 171 (E&W), 159 England, 12 Wales", (val(EW, "opposite_sex", "all", 2019), val(ENG, "opposite_sex", "all", 2019), val(WAL, "opposite_sex", "all", 2019)) == (171.0, 159.0, 12.0), "raw 2b!C65/D65/E65 = 171 / 159 / 12; Note 6 says there was 1 day (31 Dec 2019)")
    part_rows = Counter((o.notes.get("partnership"), int(o.period_start[:4]), o.notes.get("part_year", "")) for o in obs if o.notes.get("part_year"))
    exp_part = {("same_sex", 2005, "yes"): 9, ("all", 2005, "yes"): 1, ("opposite_sex", 2019, "yes"): 12, ("all", 2019, "opposite_sex"): 1}
    rep.expect("V5d", "part_year label is on exactly the part-year rows and nowhere else", dict(part_rows) == exp_part, f"found {dict(part_rows)}; expected {exp_part} (2005 same-sex: 3 places x 3 sexes; 2019 opposite-sex: 3 countries + 9 regions)")
    unflagged = [k for k, o in cur.items() if (k[1], k[3]) in {("same_sex", 2005), ("opposite_sex", 2019)} and o.notes.get("part_year") != "yes"]  # type: ignore[attr-defined]
    rep.expect("V5e", "Every same-sex 2005 and opposite-sex 2019 row is labelled part_year=yes", not unflagged, f"{len(unflagged)} unlabelled")
    rep.expect("V5f", "Same-sex 2005 count (E&W) 1,857 = male 1,228 + female 629", (val(EW, "same_sex", "all", 2005), val(EW, "same_sex", "male", 2005), val(EW, "same_sex", "female", 2005)) == (1857.0, 1228.0, 629.0), "raw 2a!C247/D247/E247")

    # ---------------- V6: caveat claims against the workbook ---------------------------------------------
    notes_t, cover_t = texts["Notes"], texts["Cover Sheet"]

    def note_text(n: int) -> str:
        m = re.search(rf"note {n} (.*?)(?= note {n + 1} |$)", notes_t, re.S)
        return m.group(1) if m else ""

    claims = [
        ("V6a", "Note 1: first opposite-sex partnership 31 December 2019; 2019 is a part-year", "note 1", ["31 december 2019", "part-year"]),
        ("V6b", "Note 2: first same-sex partnership 21 December 2005; 2005 is a part-year", "note 2", ["21 december 2005", "part-year"]),
        ("V6c", "Note 16: figures on geographic boundaries as at April 2023", "note 16", ["boundaries as at april 2023"]),
        ("V6d", "Note 20: minimum age 18 from 27 February 2023; 2023 includes 16-17 year olds before then", "note 20", ["27 february 2023", "18 years", "16 or 17"]),
    ]
    for cid, label, key, needles in claims:
        n = int(key.split()[1])
        body = note_text(n)
        rep.expect(cid, label, bool(body) and all(s in body for s in needles), f"Notes sheet, {key}: \"{body.strip()[:140]}…\"")
    cover_claims = [
        ("V6e", "Pandemic: 2020 and 2021 counts may be affected by restrictions", ["2020 and 2021", "coronavirus"]),
        ("V6f", "Same-sex marriage possible since 29 March 2014", ["29 march 2014"]),
        ("V6g", "Conversion of a civil partnership to marriage from 10 December 2014", ["10 december 2014"]),
        ("V6h", "Formed in England and Wales only; residents formed abroad excluded; non-residents formed here included", ["england and wales only", "non-residents are included"]),
        ("V6i", "Release date 18 November 2025", ["18 november 2025"]),
        ("V6j", "Series title equals the Cover Sheet title", ["civil partnership formations in england and wales: 2023 data tables"]),
    ]
    for cid, label, needles in cover_claims:
        ok = all(s in cover_t for s in needles)
        rep.expect(cid, label, ok, f"found on the Cover Sheet: {needles}" if ok else f"NOT found on the Cover Sheet: {needles}")
    caveat = man["caveats"]
    cites_bulletin = "ONS bulletin" in caveat
    rep.add(
        "V6k",
        "Source label for the 2014 dates",
        "warn" if cites_bulletin else "pass",
        "Manifest cites '(ONS bulletin)' for 29 March / 10 December 2014, but both dates are on the workbook's Cover Sheet (Legislations section), not in a bulletin file we hold. The facts are right; the citation label should say 'ONS Cover Sheet'.",
    )
    special = "18 civil partnerships were formed under special arrangements" in cover_t
    rep.add(
        "V6l",
        "2005 part-year wording ('21-31 December')",
        "warn" if special else "pass",
        "Note 2 and Note 6 say routine formations began 21 December 2005 (11 days). The Cover Sheet adds that 18 partnerships (all in England and Wales) were formed earlier under special arrangements. The caveat says only '21-31 December' and does not say whether those 18 sit inside the 1,857. Not a number error; the caveat is slightly incomplete.",
    )
    note20_sheets = [t for t in texts if t not in ("Notes", "Cover Sheet", "Contents") and "[note 20]" in texts[t]]
    note16_sheets = [t for t in texts if t not in ("Notes", "Cover Sheet", "Contents") and "[note 16]" in texts[t]]
    note20_on_used = {"1", "2a", "2b", "8a", "8b"} & set(note20_sheets)
    rep.add(
        "V6m",
        "Note 20 is attached to which tables?",
        "warn" if not note20_on_used else "pass",
        f"[note 20] appears on sheets {note20_sheets or 'none'}; [note 16] on {note16_sheets}. The 2023 under-18 point is a workbook note but is not tagged on the tables People ingested (1, 2a, 2b, 8a, 8b), so the caveat applies it by inference. Reasonable, but say so.",
    )
    rep.expect("V6n", "Note 16 is tagged on Tables 8a and 8b (regions), as the manifest says", {"8a", "8b"} <= set(note16_sheets), f"sheets {note16_sheets}")
    rep.expect("V6o", "Manifest claim '171 formations' in 2019 and '[z] opposite-sex before 2019' hold", "171 formations" in caveat and raw_opp_z == 14, "see V5b/V5c")
    rep.expect("V6p", "Manifest claim 'only symbol is [z]; no [x], [u] or blank in the cells used'", not symbols, f"used-cell symbols {dict(symbols) or 'none'}; [z] appears only in Table 1's unused opposite-sex column ({raw_opp_z} cells) and in district rows (not ingested)")
    reg_years = sorted({k[3] for k in cur if k[0].startswith("E12") and k[1] == "same_sex"})
    definition_overclaims = "2005–2023" in man["definition"] and reg_years[0] > 2005
    rep.add(
        "V6q",
        "Manifest definition vs actual coverage",
        "warn" if definition_overclaims else "pass",
        f"Definition says 'each calendar year, 2005-2023 ... and the nine English regions'. In fact regions start in {reg_years[0]} (same-sex, Table 8a is 2008-2023) and in 2019 (opposite-sex); countries run 2005-2023 (same-sex) and 2019-2023 (opposite-sex). Coverage per series: {cov_txt}. Wording should state the regional start year.",
    )

    # ---------------- V7: units and labels ----------------------------------------------------------------
    units = Counter(o.unit for o in obs)
    rep.expect("V7a", "Unit on every row is 'civil partnerships formed'", dict(units) == {"civil partnerships formed": len(obs)} and man["unit"] == "civil partnerships formed", f"{dict(units)}; manifest unit '{man['unit']}'")
    bad_words = [f for f in ("unit", "title", "series_id") if re.search(r"people|persons|partners\b", str(man[f]), re.I)]
    rep.expect("V7b", "Unit/title/series do not call the count 'people' or 'partners'", not bad_words, f"title '{man['title']}'")
    definition_ok = "one partnership (couple), not one person" in man["definition"].lower().replace("\n", " ")
    rep.expect("V7c", "Definition says one count = one partnership (couple), not one person", definition_ok, man["definition"][-90:])
    people_ctx = [m.group(0) for m in re.finditer(r".{30}\bpeople\b.{25}", caveat)]
    rep.expect("V7d", "'people' appears in the caveats only to say what the count is NOT", all("not the number of people" in c or "16" in c for c in people_ctx), f"{people_ctx}")
    rep.expect("V7e", "Every row says kind=formations; sex=male/female is only used for same-sex couples", all(o.notes.get("kind") == "formations" for o in obs) and all(o.notes.get("sex") == "all" for o in obs if o.notes.get("partnership") != "same_sex"), "sex=male|female appears only with partnership=same_sex; manifest transformations explains it means male couples / female couples")
    rep.add(
        "V7f",
        "'sex' column wording for downstream UI",
        "warn",
        "The notes key sex=male / sex=female on a partnership count means MALE COUPLES / FEMALE COUPLES (both partners male or both female), not 'men' or 'women' as people. The manifest says so; any chart label must say 'male couples' / 'female couples'.",
    )
    rep.expect("V7g", "Registry URL present in manifest", man.get("notion_registry_url", "").endswith("42a6547176858153894ee71816a1c4e9"), man.get("notion_registry_url", ""))
    with (ROOT / "curated/observations.csv").open(encoding="utf-8", newline="") as f:
        csv_rows = list(csv.DictReader(f))
    rep.expect("V7h", "source_version on every row = manifest series_id; indicator_id constant", {r["source_version"] for r in csv_rows} == {man["series_id"]} and {r["indicator_id"] for r in csv_rows} == {INDICATOR}, f"source_version {sorted({r['source_version'] for r in csv_rows})}")

    # ---------------- Sections -----------------------------------------------------------------------------
    passes, warns, fails = rep.counts()
    verdict = "Ready recommendation confirmed" if fails == 0 else "Ready recommendation NOT confirmed"
    rep.scope_lines.insert(0, f"- **Verdict: {verdict}** — {passes} pass / {warns} warn / {fails} fail (warns are wording issues only; see below).")
    rep.section(
        "Reconciliation counts",
        [
            f"- Raw cells expected: {len(raw)} (Table 1: 19; Table 2a: 171; Table 2b: 15; Table 8a regions: 432; Table 8b regions: 45).",
            f"- **{matches} matches / {len(bad_rows)} mismatches**; curated rows with no raw cell: {len(extra_cur)}.",
            f"- Coverage: {cov_txt}.",
        ],
    )
    rep.section(
        "Registry status (not edited)",
        [
            "- Notion registry row `42a6547176858153894ee71816a1c4e9` is Scoping. Validation did not edit it. Orchestrator hand-off: move it Scoping → Ingesting, then → Validation, then Ready only after the cloud load.",
        ],
    )
    rep.section(
        "Cloud-load blockers",
        ["- None found." if fails == 0 else "- See fails above."]
        + ["- Not checked here: this script does not touch the cloud database. The series is not Ready for UI until it is loaded to Supabase and read back."],
    )
    rep.write()


if __name__ == "__main__":
    main()
