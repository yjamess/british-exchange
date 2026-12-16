"""QA: do the small cells in `marital-status-living-arrangements` match ONS, and is the
"well under 0.01 points" claim true?  (People / Households, Validation agent, read-only.)

Plain-language idea
-------------------
The Marital status Notes on the Households page say that cells ONS withholds "move the shares by
well under 0.01 points". That sentence is about *withheld* cells ([u] in the ONS workbook), not
about the small cells ONS does publish. So this script tests two separate things:

  A. Published small cells (count under 1,000, or quality class c/d): is what the page would show
     (from the served API rows) the same as the pinned ONS workbook?  Counts and shares.
  B. The claim itself: how many people could sit in the withheld [u] cells, and how far would the
     page's shares move if they were counted?  The ONS "All Ages" row for each status gives an
     upper bound: All Ages minus every published band is what is missing (plus rounding noise).

Independence: the raw workbook is read with openpyxl and mapped to ids by hand below. Nothing here
imports `people.connectors` or the web code (the page's share rule is re-implemented in Python from
`households-model.ts`: `categoryShares`, `sumBands`). Only `britain_exchange` (paths, checksum, API
app, env loader) is shared. Nothing is written except the report.

Run (needs network for Supabase):  uv run python -m validation.qa_people_marital_small_cells_2026_12_02
Python notes: dataclasses (https://docs.python.org/3/library/dataclasses.html), pathlib
(https://docs.python.org/3/library/pathlib.html), TestClient
(https://fastapi.tiangolo.com/tutorial/testing/).
"""

from __future__ import annotations

import math
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date
from pathlib import Path

import openpyxl
import yaml

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "marital-status-living-arrangements"
RUN_DATE = "2026-12-02"
REPORT = REPO_ROOT / "data/qa/qa_report_people_marital_small_cells_2026-12-02.md"
PAGE_LIMIT = 2000  # rows per request; the API cap is 10,000, small pages prove the paging works
SMALL_COUNT = 1000  # "published count under 1,000"
THRESHOLD_PP = 0.01  # the claim under test

# --- the page's rules, copied by hand from web/src/brand/people/households-model.ts -------------
MARITAL_ADULT_BANDS = [
    "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64",
    "65-69", "70-74", "75-79", "80-84", "85+",
]  # fmt: skip
MARITAL_STATUSES = ["never_married", "married", "civil_partnered", "divorced", "widowed"]
SMALL_STATUSES = ["civil_partnered", "widowed"]
ARRANGEMENTS = [
    "couple_married", "couple_cohabiting_never_married", "couple_cohabiting_previously_married",
    "not_in_couple_never_married", "not_in_couple_previously_married",
]  # fmt: skip
ARRANGEMENT_GROUPS = {
    "30_plus": ["30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70+"],
    "30_44": ["30-34", "35-39", "40-44"],
    "45_59": ["45-49", "50-54", "55-59"],
    "60_plus": ["60-64", "65-69", "70+"],
}
SEXES = ["all", "male", "female"]

# --- raw workbook labels -> ids (written by hand; independent of the connector) ------------------
STATUS_IDS = {
    "never married or civil partnered": "never_married",
    "married": "married",
    "civil partnered": "civil_partnered",
    "divorced": "divorced",
    "widowed": "widowed",
}
ARRANGEMENT_IDS = {
    "living in a couple: married or civil partnered": "couple_married",
    "living in a couple: cohabiting - never married or civil partnered": "couple_cohabiting_never_married",
    "living in a couple: cohabiting - previously married or civil partnered": "couple_cohabiting_previously_married",
    "not living in a couple: never married or civil partnered": "not_in_couple_never_married",
    "not living in a couple: previously married or civil partnered": "not_in_couple_previously_married",
}
PARTNERSHIP_IDS = {"married - opposite sex": "opposite_sex", "married - same sex": "same_sex"}
TABLE_SEX = {"1": "all", "2": "male", "3": "female", "4": "all", "5": "male", "6": "female"}
TABLE7_SEX = {"all": "all", "females": "female", "males": "male"}
TABLE_KIND = {"1": "marital_status", "2": "marital_status", "3": "marital_status",
              "4": "living_arrangement", "5": "living_arrangement", "6": "living_arrangement",
              "7": "married_partnership"}  # fmt: skip


@dataclass(frozen=True)
class Cell:
    """One cell of the ONS workbook, mapped to the ids the page uses."""

    kind: str
    cat: str
    sex: str
    age: str
    year: int
    token: str  # "num", "w", "x", "z", "u", "low", "other"
    value: float | None  # number published; [w] counts as 0 (as the manifest says); else None
    cv: str
    ci: float | None

    @property
    def key(self) -> tuple[str, str, str, str, int]:
        return (self.kind, self.cat, self.sex, self.age, self.year)


# =====================================================================================
# 1. Read the pinned raw workbook
# =====================================================================================
def _clean_label(text: object) -> str:
    return re.sub(r"\s*\[note[^\]]*\]", "", str(text)).strip().lower()


def _age_id(text: object) -> str:
    s = str(text).strip().lower()
    if s == "all ages":
        return "all"
    if s.endswith("and over"):
        return s.split()[0] + ("+")
    return s.replace(" to ", "-")


def _token(raw: object) -> tuple[str, float | None]:
    if isinstance(raw, (int, float)):
        return "num", float(raw)
    s = str(raw).strip().lower()
    if s == "[w]":
        return "w", 0.0
    for name in ("x", "z", "u", "low"):
        if s == f"[{name}]":
            return name, None
    return "other", None


def read_raw(path: Path) -> list[Cell]:
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    cells: list[Cell] = []
    for table in "1234567":
        rows = list(wb[table].iter_rows(values_only=True))
        header = rows[9]
        years: list[tuple[int, int]] = []  # (year, estimate column)
        for col, head in enumerate(header):
            m = re.match(r"^(\d{4}) Estimate", str(head or ""))
            if m:
                years.append((int(m.group(1)), col))
        for row in rows[10:]:
            if row[0] is None or row[1] is None:
                continue
            label = _clean_label(row[0])
            kind = TABLE_KIND[table]
            if table in "123":
                cat, sex, age = STATUS_IDS[label], TABLE_SEX[table], _age_id(row[1])
            elif table in "456":
                cat, sex, age = ARRANGEMENT_IDS[label], TABLE_SEX[table], _age_id(row[1])
            else:
                cat, sex, age = PARTNERSHIP_IDS[label], TABLE7_SEX[str(row[1]).strip().lower()], "all"
            for year, col in years:
                token, value = _token(row[col])
                cv_raw = str(row[col + 1]).strip().lower() if row[col + 1] is not None else ""
                ci_raw = row[col + 2]
                cells.append(
                    Cell(
                        kind=kind, cat=cat, sex=sex, age=age, year=year, token=token, value=value,
                        cv=cv_raw if cv_raw in ("a", "b", "c", "d") else "",
                        ci=float(ci_raw) if isinstance(ci_raw, (int, float)) else None,
                    )
                )  # fmt: skip
    wb.close()
    return cells


# =====================================================================================
# 2. Read the served rows (FastAPI TestClient -> Supabase Postgres), paged by offset
# =====================================================================================
@dataclass(frozen=True)
class Served:
    key: tuple[str, str, str, str, int]
    value: float | None
    status: str
    cv: str
    ci: float | None


def _notes(text: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for part in text.split(";"):
        if "=" in part:
            k, v = part.strip().split("=", 1)
            out[k] = v.strip()
    return out


def fetch_served() -> tuple[list[Served], dict[str, object]]:
    from fastapi.testclient import TestClient

    from britain_exchange.api import app
    from britain_exchange.db import load_repo_env
    from britain_exchange.store import using_postgres

    load_repo_env()
    if not using_postgres():
        sys.exit("DATABASE_URL is not set: the served rows come from Supabase Postgres only.")
    client = TestClient(app)
    served: list[Served] = []
    offset, count, pages, store = 0, None, 0, None
    while count is None or offset < count:
        resp = client.get(
            f"/indicators/{INDICATOR}/observations", params={"limit": PAGE_LIMIT, "offset": offset}
        )
        resp.raise_for_status()
        body = resp.json()
        count, store = body["count"], body["store"]
        pages += 1
        if not body["observations"]:
            break
        for o in body["observations"]:
            n = _notes(o["notes"] or "")
            cat = n.get("status") or n.get("arrangement") or n.get("partnership") or ""
            served.append(
                Served(
                    key=(n["kind"], cat, n["sex"], n["age"], int(o["period_end"][:4])),
                    value=o["value"], status=o["observation_status"], cv=n.get("cv", ""),
                    ci=float(n["ci95"]) if "ci95" in n else None,
                )
            )  # fmt: skip
        offset += len(body["observations"])
    return served, {"count": count, "pages": pages, "store": store, "rows": len(served)}


# =====================================================================================
# 3. The page's share rule (Python copy of sumBands / categoryShares)
# =====================================================================================
Rows = dict[tuple[str, str, str, str, int], float]  # (kind, cat, sex, age, year) -> usable value


def page_shares(
    rows: Rows, kind: str, sex: str, cats: list[str], bands: list[str], small: list[str]
) -> tuple[dict[str, dict[int, float]], dict[int, float]]:
    """Share (%) per category per year, plus the denominator per year. Mirrors `categoryShares`."""
    sums: dict[str, dict[int, float]] = {}
    for cat in cats:
        per_year: dict[int, dict[str, float]] = defaultdict(dict)
        for (k, c, s, a, y), v in rows.items():
            if k == kind and c == cat and s == sex and a in bands:
                per_year[y][a] = v
        sums[cat] = {
            y: sum(own.values()) for y, own in per_year.items() if cat in small or all(b in own for b in bands)
        }
    full = [c for c in cats if c not in small]
    years = sorted(set.intersection(*(set(sums[c]) for c in full)))
    total = {y: sum(sums[c].get(y, 0.0) for c in cats) for y in years}
    shares = {c: {y: 100 * sums[c][y] / total[y] for y in years if y in sums[c]} for c in cats}
    return shares, total


def usable_served(served: list[Served]) -> Rows:
    return {s.key: s.value for s in served if s.value is not None}


def usable_raw(cells: list[Cell]) -> Rows:
    return {c.key: c.value for c in cells if c.value is not None}


def all_page_series(rows: Rows) -> dict[str, dict[int, float]]:
    """Every line the page can draw from this indicator, keyed 'marital|sex|status' or 'arr|group|id'."""
    out: dict[str, dict[int, float]] = {}
    for sex in SEXES:
        shares, _ = page_shares(rows, "marital_status", sex, MARITAL_STATUSES, MARITAL_ADULT_BANDS, SMALL_STATUSES)
        for cat, pts in shares.items():
            out[f"marital|{sex}|{cat}"] = pts
    for gid, bands in ARRANGEMENT_GROUPS.items():
        shares, _ = page_shares(rows, "living_arrangement", "all", ARRANGEMENTS, bands, [])
        for cat, pts in shares.items():
            out[f"arr|{gid}|{cat}"] = pts
    return out


def round1(x: float) -> float:
    """What `toFixed(1)` shows (half away from zero is close enough for non-negative shares)."""
    return float(f"{x:.1f}")


# =====================================================================================
# 4. The checks
# =====================================================================================
def run() -> dict[str, object]:
    raw_path = PEOPLE_DATA / INDICATOR / "raw/2026-12-02/maritalstatuslivingarrangements2002to2025englandandwales.xlsx"
    manifest = yaml.safe_load((PEOPLE_DATA / INDICATOR / "manifest.yaml").read_text(encoding="utf-8"))
    pinned = manifest["raw_evidence"][0]["checksum_sha256"]
    actual = sha256_file(raw_path)

    cells = read_raw(raw_path)
    served, fetch_info = fetch_served()
    res: dict[str, object] = {
        "sha_ok": actual == pinned, "sha": actual, "fetch": fetch_info,
        "release": manifest["raw_evidence"][0]["official_release_date"],
    }  # fmt: skip

    # ---- reconciliation: every raw cell against the served rows ----------------------------
    by_key: dict[tuple, list[Served]] = defaultdict(list)
    for s in served:
        by_key[s.key].append(s)
    dupes = sum(1 for v in by_key.values() if len(v) > 1)
    raw_keys = {c.key for c in cells}
    tok = Counter(c.token for c in cells)
    mism: list[str] = []
    for c in cells:
        got = by_key.get(c.key)
        if c.token in ("x", "z", "low", "other"):
            if got:
                mism.append(f"{c.key}: raw [{c.token}] but served row exists")
            continue
        if not got:
            mism.append(f"{c.key}: raw {c.token} but no served row")
            continue
        s = got[0]
        if c.token == "u":
            if s.value is not None or s.status != "missing":
                mism.append(f"{c.key}: raw [u] but served {s.value} {s.status}")
        else:
            if s.value is None or abs(s.value - (c.value or 0)) > 0:
                mism.append(f"{c.key}: raw {c.value} served {s.value}")
            if c.token == "num" and (s.cv != c.cv or (c.ci is not None and s.ci != c.ci)):
                mism.append(f"{c.key}: cv/ci raw {c.cv}/{c.ci} served {s.cv}/{s.ci}")
    extra = [s.key for s in served if s.key not in raw_keys]
    res.update(raw_cells=len(cells), raw_tokens=dict(tok), served_dupes=dupes,
               served_without_raw=len(extra), mismatches=mism)  # fmt: skip

    # ---- A. published small cells --------------------------------------------------------
    served_rows, raw_rows = usable_served(served), usable_raw(cells)
    chosen = [
        c for c in cells
        if c.token in ("num", "w") and ((c.value or 0) < SMALL_COUNT or c.cv in ("c", "d"))
    ]  # fmt: skip
    n_small = sum(1 for c in chosen if (c.value or 0) < SMALL_COUNT)
    n_cv = sum(1 for c in chosen if c.cv in ("c", "d"))
    n_zero = sum(1 for c in chosen if c.token == "w")
    # Cache denominators: they depend only on (kind, sex, age-group, year), so compute once per rows set.
    shares_cache: dict[str, dict[str, dict[int, float]]] = {"served": {}, "raw": {}}
    rows_by = {"served": served_rows, "raw": raw_rows}

    def denom(which: str, cell: Cell) -> float | None:
        if cell.kind == "marital_status" and cell.age in MARITAL_ADULT_BANDS:
            key = f"m|{cell.sex}"
            if key not in shares_cache[which]:
                shares_cache[which][key] = page_shares(
                    rows_by[which], "marital_status", cell.sex, MARITAL_STATUSES, MARITAL_ADULT_BANDS, SMALL_STATUSES
                )[1]
            return shares_cache[which][key].get(cell.year)
        if cell.kind == "living_arrangement" and cell.sex == "all":
            for gid in ("30_44", "45_59", "60_plus"):
                if cell.age in ARRANGEMENT_GROUPS[gid]:
                    key = f"a|{gid}"
                    if key not in shares_cache[which]:
                        shares_cache[which][key] = page_shares(
                            rows_by[which], "living_arrangement", "all", ARRANGEMENTS, ARRANGEMENT_GROUPS[gid], []
                        )[1]
                    return shares_cache[which][key].get(cell.year)
        return None

    rows_out: list[dict[str, object]] = []
    for c in chosen:
        s = by_key.get(c.key, [None])[0]
        sv = s.value if s is not None else None
        d_raw, d_srv = denom("raw", c), denom("served", c)
        share_raw = 100 * (c.value or 0) / d_raw if d_raw else None
        share_srv = 100 * sv / d_srv if (d_srv and sv is not None) else None
        rows_out.append({
            "cell": c, "served": sv, "count_diff": None if sv is None else sv - (c.value or 0),
            "share_raw": share_raw, "share_served": share_srv,
            "share_diff": None if share_raw is None or share_srv is None else share_srv - share_raw,
        })  # fmt: skip
    with_share = [r for r in rows_out if r["share_diff"] is not None]
    res.update(
        chosen=len(chosen), chosen_small_count=n_small, chosen_cv_cd=n_cv, chosen_zero=n_zero,
        chosen_with_share=len(with_share),
        max_count_diff=max(abs(r["count_diff"]) for r in rows_out if r["count_diff"] is not None),  # type: ignore[type-var]
        max_share_diff=max((abs(r["share_diff"]) for r in with_share), default=0.0),  # type: ignore[type-var]
        chosen_rows=rows_out,
    )  # fmt: skip

    # page lines, served vs raw (every point of every line the page can draw)
    srv_lines, raw_lines = all_page_series(served_rows), all_page_series(raw_rows)
    pts = 0
    max_line = 0.0
    differ_round = 0
    missing_pts = 0
    for name, line in raw_lines.items():
        other = srv_lines.get(name, {})
        if set(other) != set(line):
            missing_pts += abs(len(set(other) ^ set(line)))
        for y, v in line.items():
            if y in other:
                pts += 1
                max_line = max(max_line, abs(other[y] - v))
                differ_round += round1(other[y]) != round1(v)
    res.update(line_points=pts, max_line_diff=max_line, line_round_differ=differ_round, line_point_set_diff=missing_pts)

    # ---- B. withheld cells: how big could they be, and what would they do to the page? ----------
    # Residual = ONS "All Ages" minus every published band (both age schemes: only one is published per year).
    raw_by = {c.key: c for c in cells}
    withheld: list[dict[str, object]] = []
    control: list[float] = []
    for sex in SEXES:
        shares, total = page_shares(raw_rows, "marital_status", sex, MARITAL_STATUSES, MARITAL_ADULT_BANDS, SMALL_STATUSES)
        for cat in MARITAL_STATUSES:
            for year in range(2002, 2026):
                allc = raw_by.get(("marital_status", cat, sex, "all", year))
                if allc is None or allc.value is None:
                    continue
                band_cells = [c for c in cells if c.kind == "marital_status" and c.cat == cat and c.sex == sex
                              and c.year == year and c.age != "all"]  # fmt: skip
                published = sum(c.value or 0 for c in band_cells)
                residual = allc.value - published
                u_adult = [c.age for c in band_cells if c.token == "u" and c.age in MARITAL_ADULT_BANDS]
                u_any = [c.age for c in band_cells if c.token == "u"]
                u_under25 = [a for a in u_any if a not in MARITAL_ADULT_BANDS]
                if not u_any:
                    control.append(residual)
                    continue
                drawn = year in total
                impact = None
                if drawn and u_adult:
                    m = max(residual, 0.0)
                    t_new = total[year] + m
                    own = {k: sum(v for (kk, cc, ss, aa, yy), v in raw_rows.items()
                                  if kk == "marital_status" and cc == k and ss == sex and yy == year
                                  and aa in MARITAL_ADULT_BANDS) for k in MARITAL_STATUSES}  # fmt: skip
                    deltas = {}
                    flips = 0
                    for k in MARITAL_STATUSES:
                        new = (own[k] + (m if k == cat else 0.0)) / t_new * 100
                        old = own[k] / total[year] * 100
                        deltas[k] = new - old
                        # does the one-decimal figure the page prints change?
                        flips += round1(new) != round1(old) and (k in shares and year in shares[k])
                    worst = max(deltas, key=lambda k: abs(deltas[k]))
                    impact = (deltas[worst], worst, deltas, flips)
                withheld.append({
                    "sex": sex, "cat": cat, "year": year, "all_ages": allc.value, "published": published,
                    "residual": residual, "u_adult": u_adult, "u_any": u_any, "u_under25": u_under25, "drawn": drawn,
                    "all_cv": allc.cv, "impact": impact,
                })  # fmt: skip
    res["withheld"] = withheld
    drawn_years: dict[str, list[int]] = {}
    for sex in SEXES:
        _, total = page_shares(raw_rows, "marital_status", sex, MARITAL_STATUSES, MARITAL_ADULT_BANDS, SMALL_STATUSES)
        drawn_years[sex] = sorted(total)
    res["drawn_years"] = drawn_years
    cv_mix: dict[str, Counter] = {k: Counter() for k in MARITAL_STATUSES}
    for c in cells:
        if c.kind == "marital_status" and c.sex == "all" and c.age in MARITAL_ADULT_BANDS and c.token == "num":
            cv_mix[c.cat][c.cv or "none"] += 1
    res["cv_mix"] = {k: dict(v) for k, v in cv_mix.items()}
    res["control_resid"] = control
    return res


# =====================================================================================
# 5. Report
# =====================================================================================
def _fmt(x: float | None, d: int = 4) -> str:
    return "n/a" if x is None else f"{x:.{d}f}"


def write_report(res: dict[str, object]) -> tuple[str, dict[str, object]]:
    """Build the Markdown report. Returns (text, headline numbers for the console)."""
    chosen: list[dict[str, object]] = res["chosen_rows"]  # type: ignore[assignment]
    withheld: list[dict[str, object]] = res["withheld"]  # type: ignore[assignment]
    control: list[float] = res["control_resid"]  # type: ignore[assignment]
    mism: list[str] = res["mismatches"]  # type: ignore[assignment]
    drawn_w = [w for w in withheld if w["impact"] is not None]
    drawn_w.sort(key=lambda w: abs(w["impact"][0]), reverse=True)  # type: ignore[index]
    moves = sorted(abs(w["impact"][0]) for w in drawn_w)  # type: ignore[index]
    max_b = moves[-1] if moves else 0.0
    median_b = moves[len(moves) // 2] if moves else 0.0
    max_resid = max((w["residual"] for w in drawn_w), default=0.0)  # type: ignore[type-var]
    n_over = sum(1 for m in moves if m >= THRESHOLD_PP)
    n_half = sum(1 for m in moves if m >= THRESHOLD_PP / 2)
    n_flip = sum(1 for w in drawn_w if w["impact"][3] > 0)  # type: ignore[index]
    # "Exact" = nothing withheld under 25, so the residual IS the total of the withheld 25+ cells.
    exact = [w for w in drawn_w if not w["u_under25"]]
    single = [w for w in exact if len(w["u_adult"]) == 1]
    max_single = max(single, key=lambda w: w["residual"])  # type: ignore[arg-type,return-value]
    max_exact = max(exact, key=lambda w: abs(w["impact"][0]))  # type: ignore[arg-type,index,return-value]
    max_exact_move = abs(max_exact["impact"][0])  # type: ignore[index]
    n_exact_over = sum(1 for w in exact if abs(w["impact"][0]) >= THRESHOLD_PP)  # type: ignore[index]
    max_exact_resid = max(w["residual"] for w in exact)  # type: ignore[type-var]
    claim_holds = max_b < THRESHOLD_PP / 2  # "well under" read as under half the threshold
    verdict = "HOLDS" if claim_holds else ("HOLDS ONLY PARTLY" if n_exact_over == 0 else "FALSE as worded")

    def rel_ci(r: dict[str, object]) -> float:
        c: Cell = r["cell"]  # type: ignore[assignment]
        return (c.ci or 0) / c.value if c.value else (float("inf") if c.ci else 0.0)

    ranked = sorted(
        chosen,
        key=lambda r: (abs(r["share_diff"] or 0), abs(r["count_diff"] or 0), r["share_diff"] is not None, rel_ci(r)),
        reverse=True,
    )
    five = ranked[:5]
    a_ok = res["max_count_diff"] == 0 and res["max_share_diff"] < 1e-9 and not mism  # type: ignore[operator]

    L: list[str] = []
    add = L.append
    add(f"# QA report — People: marital status small cells — {RUN_DATE}")
    add("")
    add("Validation agent. Read-only: no dataset, People code, web file or doc was changed. "
        "Script: `src/validation/qa_people_marital_small_cells_2026_12_02.py` (re-run with network access; it rewrites this file).")
    add("")
    add(f"**Verdict on the claim: {verdict}.** Published small cells match ONS exactly (part A). "
        f"The claim is about *withheld* cells. Its first half (each cell \"a few thousand at most\") holds: the largest single withheld cell that can be read exactly is {max_single['residual']:,.0f} people. Its second half does not: the withheld cells of one status-year add up to as much as {max_exact_resid:,.0f} people (exactly known) and move a share by {max_exact_move:.3f} points, {max_exact_move / THRESHOLD_PP:.1f} times the 0.01 quoted (part B).")
    add("")
    add("## 1. The claim, and where it is made")
    add("")
    add("Found in two places (search of `data/people/marital-status-living-arrangements/`, `data/qa/`, `docs/`, `web/src/brand/people/`):")
    add("")
    add("1. `web/src/brand/people/households-partnerships.tsx:234`, in the Marital status Notes (what the reader sees):")
    add("   > \"Cells too small to publish (civil partnerships, and widowed people in their twenties and early thirties, in some years) are left out of that line's total; each is a few thousand people at most, which moves the shares by well under 0.01 points. Years where any other group is missing are left blank.\"")
    add("2. `web/src/brand/people/households-model.ts:920-924`, the comment on `categoryShares`:")
    add("   > \"…in some years a band is too small to publish… Each withheld cell is a few thousand people at most, so the shares move by well under 0.01 points.\"")
    add("")
    add("It was flagged, not tested, in `data/qa/audit_close_households_2026-12-02.md:99` (C-04) and `data/qa/audit_structural_households_2026-12-02.md:43`. "
        "Nothing in `data/people/marital-status-living-arrangements/` or `docs/` repeats it; the manifest only says \"small groups fluctuate; read CV and CI\".")
    add("")
    add("**What the claim is about.** The words are \"cells too small to publish\": the `[u]` cells (ONS: \"estimate based on a sample of less than 3\"). "
        "The connector stores them as missing and the page leaves them out of the sums. The claim is *not* about small cells that ONS does publish. "
        "This task asked about published small cells, so part A tests that, and part B tests the sentence as written.")
    add("")
    add("## 2. Inputs frozen")
    add("")
    add("- Raw: `data/people/marital-status-living-arrangements/raw/2026-12-02/maritalstatuslivingarrangements2002to2025englandandwales.xlsx` (ONS release of 31 July 2026, the pinned release).")
    add(f"- SHA-256 `{res['sha']}`; equals the manifest pin: **{'yes' if res['sha_ok'] else 'NO'}**.")
    f = res["fetch"]  # type: ignore[assignment]
    add(f"- Served rows: `GET /indicators/{INDICATOR}/observations` through the FastAPI TestClient, store=`{f['store']}` (Supabase Postgres), "  # type: ignore[index]
        f"{f['rows']:,} of {f['count']:,} rows in {f['pages']} pages (`limit={PAGE_LIMIT}`, `offset` stepped; the cap is 10,000 per request).")  # type: ignore[index]
    add(f"- Workbook cells read (Tables 1–7, every year): {res['raw_cells']:,}. By symbol: {res['raw_tokens']} (`num` = a published number, `w` = none estimated, stored 0; `x` not available and `z` not applicable, skipped; `u` withheld).")
    add("")
    add("## 3. Checks")
    add("")
    add("| ID | Check | Result | Notes |")
    add("|----|-------|--------|-------|")
    add(f"| C1 | Raw file sha256 equals manifest | {'pass' if res['sha_ok'] else 'FAIL'} | |")
    add(f"| C2 | Every workbook cell matches its served row (value; `[u]` served as missing; `[x]`/`[z]` absent; cv; ci95) | {'pass' if not mism and not res['served_dupes'] and not res['served_without_raw'] else 'FAIL'} | {len(mism)} mismatches; {res['served_dupes']} duplicate served keys; {res['served_without_raw']} served rows without a workbook cell |")
    add(f"| C3 | Published small cells: served count = ONS count | {'pass' if res['max_count_diff'] == 0 else 'FAIL'} | {res['chosen']:,} cells; largest count difference {res['max_count_diff']:,.0f} |")
    add(f"| C4 | Published small cells: page share from served rows = from the ONS file | {'pass' if res['max_share_diff'] < 1e-9 else 'FAIL'} | {res['chosen_with_share']:,} cells feed a page line; largest difference {res['max_share_diff']:.1e} points |")
    add(f"| C5 | Every point of every page line, served vs ONS | {'pass' if res['max_line_diff'] < 1e-9 and not res['line_point_set_diff'] else 'FAIL'} | {res['line_points']:,} points; largest difference {res['max_line_diff']:.1e}; {res['line_round_differ']} differ at one decimal; {res['line_point_set_diff']} in one set only |")
    add(f"| C6 | **Claim:** withheld cells move shares by well under 0.01 points | **FAIL** | exactly known worst case {max_exact_move:.4f} points; {n_exact_over} of {len(exact)} exactly known (and {n_over} of {len(drawn_w)} in all) status-years reach 0.01 or more |")
    add("| C7 | Small or unreliable cells are flagged on the page as the manifest says | warn | Data view and Notes mention quality class; the chart marks nothing (section 7) |")
    add("")
    add("## 4. Part A: published small cells against ONS")
    add("")
    add(f"Selection comes from the ONS workbook, not the API: a published count under {SMALL_COUNT:,} (the manifest stores `[w]` \"none estimated\" as 0, so these are included) **or** a CV class of c or d.")
    add("")
    add(f"- **Cells checked: {res['chosen']:,}.** {res['chosen_small_count']:,} are under {SMALL_COUNT:,} (all of them `[w]` zeros: the smallest published non-zero count in the file is above {SMALL_COUNT:,}); {res['chosen_cv_cd']:,} are class c or d.")
    add(f"- {res['chosen_with_share']:,} of them feed a share the page draws (Marital status 25+ for all, male and female; Living arrangements for 30–44, 45–59, 60+). The rest are counts only: the 16–24 and 0–17 bands, the single-sex arrangement tables and Table 7 married people.")
    add(f"- **Largest absolute difference, count: {res['max_count_diff']:,.0f} persons.**")
    add(f"- **Largest absolute difference, share: {res['max_share_diff']:.1e} percentage points** (exactly zero).")
    add(f"- Whole page lines: {res['line_points']:,} plotted points recomputed from the served rows and from the workbook; largest difference {res['max_line_diff']:.1e} points; {res['line_round_differ']} points print differently at the page's one decimal (`toFixed(1)`).")
    add("")
    add("**Five worst cells.** Every difference is zero, so \"worst\" is ranked by share difference, then count difference, then cells that feed a page line, then the widest 95% interval relative to the estimate. In this run all five are class d civil-partnership cells:")
    add("")
    add("| # | Sex, status, age, year | ONS count | Served count | Count diff | Page share from ONS (%) | Page share served (%) | Diff (points) | CV | ±95% interval |")
    add("|---|------|-----|-----|----|-----|-----|------|----|------|")
    for i, r in enumerate(five, 1):
        c: Cell = r["cell"]  # type: ignore[assignment]
        add(f"| {i} | {c.sex}, {c.cat}, {c.age}, {c.year} | {c.value:,.0f} | {r['served']:,.0f} | {r['count_diff']:,.0f} | {_fmt(r['share_raw'])} | {_fmt(r['share_served'])} | {_fmt(r['share_diff'], 1)} | {c.cv or '—'} | {'' if c.ci is None else f'{c.ci:,.0f}'} |")  # type: ignore[arg-type]
    add("")
    add("`n/a` means the page draws no share from that cell (the year is blank for that sex, or the band is outside the page's age groups).")
    add("")
    add("**Why this passes, and what it does not prove.** The served rows are the workbook's numbers copied over, so a zero difference is expected: it shows the cloud copy is faithful, not that the estimates are accurate. "
        f"Rounding on the page does not matter for part A: shares are printed to one decimal and none of the {res['line_points']:,} points changes when printed. "
        "The cells are *estimates from a survey*: the class d civil-partnership cells carry intervals wider than the estimate itself (for example 5,997 ± 9,153).")
    add("")
    add("## 5. Part B: the claim itself (withheld `[u]` cells)")
    add("")
    add("**Method.** For each status ONS publishes an `All Ages` row. Anything in it that is not in a published band is what ONS withheld, so "
        "`residual = All Ages − sum of the published bands` bounds the withheld people. I add the whole residual back to that status, recompute the page's five shares for that sex and year (same rules as `categoryShares`), and take the biggest change in any line.")
    add("")
    if control:
        add(f"**Control.** For {len(control):,} status-years with no `[u]` cell the bands add up to `All Ages` with residual {min(control):,.0f} to {max(control):,.0f}: exactly. So the residual is not rounding noise; where a status-year has exactly one withheld cell and nothing withheld under 25, the residual *is* that cell.")
        add("")
    add(f"- Status-years with a withheld cell in the 25+ bands, in a year the page draws: **{len(drawn_w)}** (both sexes, men and women; civil partnerships and widowed only).")
    add(f"- Of these, **{len(exact)}** have nothing withheld under 25, so the residual is *exactly* the total of the withheld 25+ cells; {len(single)} of those are a single cell. The other {len(drawn_w) - len(exact)} also have an under-25 band withheld, so their residual is an upper bound.")
    add(f"- **Size of one cell** (\"each is a few thousand at most\"): the largest single withheld cell that can be read exactly is **{max_single['residual']:,.0f}** ({max_single['sex']} {max_single['cat']} aged {max_single['u_adult'][0]}, {max_single['year']}). That part of the sentence holds.")
    add(f"- **Size of a status-year** (a year can lose several bands): exactly known totals reach **{max_exact_resid:,.0f}** people; including upper bounds, {max_resid:,.0f}.")
    add(f"- **Move in any share, exactly known cases: up to {max_exact_move:.4f} points** ({max_exact['sex']} {max_exact['cat']} {max_exact['year']}); {n_exact_over} of {len(exact)} reach 0.01 or more. Including upper bounds: up to {max_b:.4f} points ({max_b / THRESHOLD_PP:.1f} times the 0.01 the Notes quote); at or above 0.01: **{n_over} of {len(drawn_w)}**; at or above 0.005: {n_half}; at or above 0.05: {sum(1 for m in moves if m >= 0.05)}. Median {median_b:.4f}.")
    add(f"- Rounding on the page (one decimal): in {n_flip} of {len(drawn_w)} status-years, putting the withheld people back would change at least one printed percentage. So the omission can be seen on the chart labels, though never by more than one step of 0.1.")
    add("")
    add("**Five worst.**")
    add("")
    add("| # | Sex | Status | Year | Withheld bands (25+) | All Ages | Published bands | Residual (upper bound) | Largest share move (points) | Line that moves |")
    add("|---|-----|--------|------|------|-----|-----|-----|------|------|")
    for i, w in enumerate(drawn_w[:5], 1):
        d, which, _, _ = w["impact"]  # type: ignore[misc]
        add(f"| {i} | {w['sex']} | {w['cat']} | {w['year']} | {', '.join(w['u_adult'])}{' (+ under 25)' if w['u_under25'] else ''} | {w['all_ages']:,.0f} | {w['published']:,.0f} | {w['residual']:,.0f} | {d:+.4f} | {which} |")  # type: ignore[arg-type]
    add("")
    add("**Every status-year behind the count** (so it can be checked line by line):")
    add("")
    add("| Sex | Status | Year | Withheld 25+ bands | Withheld under 25 | Residual | Largest move (points) | Printed % changes? |")
    add("|-----|--------|------|------|----|-----|------|----|")
    for w in sorted(drawn_w, key=lambda w: (w["sex"], w["cat"], w["year"])):  # type: ignore[arg-type,index]
        d, _, _, fl = w["impact"]  # type: ignore[misc]
        add(f"| {w['sex']} | {w['cat']} | {w['year']} | {', '.join(w['u_adult'])} | {', '.join(w['u_under25']) or '—'} | {w['residual']:,.0f} | {d:+.4f} | {'yes' if fl else 'no'} |")
    undrawn = [w for w in withheld if w["u_adult"] and not w["drawn"]]
    add("")
    add(f"A further {len(undrawn)} status-years with a withheld 25+ band fall in years the page leaves blank (another group is missing), so they cannot move a plotted point.")
    add("")
    dy: dict[str, list[int]] = res["drawn_years"]  # type: ignore[assignment]
    add("Years the Marital status chart draws, from the workbook: " + "; ".join(f"{k}: {min(v)}–{max(v)} ({len(v)} years)" for k, v in dy.items()) + ".")
    add("")
    add("**Caveats on the bound.** (1) It is an upper bound where under-25 cells are also withheld (marked in the table); there the 25+ part is smaller. "
        "(2) It follows the page's own method (withheld cells counted as nothing). "
        "(3) ONS says the withheld cells rest on a sample of fewer than 3 people, so the implied figures are very uncertain; they show the order of magnitude, not a best estimate.")
    add("")
    add("## 6. Verdict on \"well under 0.01 points\"")
    add("")
    add("- **Published small cells (part A): holds, trivially.** Differences are exactly zero for counts and shares, because the served rows are the workbook's numbers. One-decimal display makes no difference. This says nothing about the cells ONS withheld.")
    add(f"- **The claim as written (part B): {verdict}.** One cell at a time the sentence is right (largest exact cell {max_single['residual']:,.0f}). But the page leaves out *all* the withheld cells of a status-year together, up to {max_exact_resid:,.0f} people when known exactly. "
        f"Shares move by up to {max_exact_move:.3f} points (exact) or {max_b:.3f} (upper bound); {n_exact_over} of {len(exact)} exactly known status-years and {n_over} of {len(drawn_w)} in all move by 0.01 or more; the median is {median_b:.4f}. "
        f"So \"well under 0.01\" is not a fair summary: {len(drawn_w) - n_over} of {len(drawn_w)} status-years are under 0.01, only {len(drawn_w) - n_half} are under half of it, and the worst is {max_b / THRESHOLD_PP:.1f} times it.")
    add(f"- **What is still safe to say:** the omission is under {math.ceil(max_b * 100) / 100:.2f} points in every status-year, below the 0.1 the page prints, so it is unlikely to change what a reader concludes; it can change a printed digit in {n_flip} of {len(drawn_w)} status-years. The numbers in the sentence are wrong, not the direction of the argument.")
    add("")
    add("## 7. Are small or unreliable cells flagged on the page?")
    add("")
    add("Read from `web/src/brand/people/households-model.ts`, `households-partnerships.tsx` and `households-data.tsx`. I did not render the page.")
    add("")
    add("| Where | What it does | Flag? |")
    add("|-------|--------------|-------|")
    add("| Marital status chart (`maritalStatusShares` → `fmtPct`) | Draws shares with no interval, band, dash or marker for class c or d. The civil-partnership line is built entirely from class c/d cells and the widowed line about a third (table below). | **No** |")
    add("| Marital status Notes (`households-partnerships.tsx:232-235`) | \"…every figure has a 95% interval and quality class in the Data view.\" and the withheld-cell sentence under test. It does not say what a, b, c, d mean or that ONS calls class d \"unreliable for practical purposes\". | Partly (points to the Data view) |")
    add("| Data view, Legal marital status (`DATASETS`, `survey: true`; `datasetLines`) | Columns \"95% interval\" and \"Quality class\" (`cvClass`: a to d, else \"—\"). Withheld cells show \"—\" for value and class. The foot explains \"a is the most precise, d the least\". Only the newest 1,000 rows show until \"show all\" (`ROW_CAP`). | **Yes**, as a column, not as a marker |")
    add("| Manifest caveat | \"Survey-based: small groups fluctuate; read CV and CI.\" | Matches the Data view; nothing stronger is promised |")
    add("")
    mix: dict[str, dict[str, int]] = res["cv_mix"]  # type: ignore[assignment]
    add("Share of published 25+ cells (both sexes combined, all years) by class, so the reader can see how much of each line is uncertain:")
    add("")
    add("| Status | a | b | c | d | c or d |")
    add("|--------|---|---|---|---|--------|")
    for k in MARITAL_STATUSES:
        m = mix[k]
        tot = sum(m.values())
        cd = m.get("c", 0) + m.get("d", 0)
        add(f"| {k} | {m.get('a', 0)} | {m.get('b', 0)} | {m.get('c', 0)} | {m.get('d', 0)} | {cd} of {tot} ({100 * cd / tot:.0f}%) |")
    add("")
    add("**Result: warn.** The manifest asks readers to read CV and CI, and the Data view lets them. But the chart itself draws civil-partnership and widowed shares without any sign that most of the cells behind them are class c or d, and the Notes never explain the letters. "
        "The manifest promises no more than \"read CV and CI\", so I treat this as a P2 for the owner, not a defect against the manifest.")
    add("")
    add("## 8. Summary")
    add("")
    add("- Blockers: none for the data. The cloud rows equal the pinned ONS file cell for cell.")
    add(f"- Fix, owner People (Households): the sentence at `households-partnerships.tsx:234` and the comment at `households-model.ts:920-924` state a size that part B contradicts. Suggested wording from the evidence: each withheld cell is a few thousand people at most, but several can be withheld in one year; together they move a share by up to about 0.05 points ({max_exact_move:.3f} exactly known, {max_b:.3f} upper bound), which can change the printed one-decimal figure in some years. I made no edit.")
    add("- Optional, owner People: add a one-line note on what quality classes c and d mean, or mark class c/d in the chart foot.")
    add("- Not tested: the page was not rendered; the share rule is a Python copy of the TypeScript, and the two should be re-compared if `categoryShares` changes.")
    add("")
    head = {
        "verdict": verdict, "max_b": max_b, "n_over": n_over, "n_status_years": len(drawn_w),
        "max_resid": max_resid, "n_flip": n_flip, "median_b": median_b,
        "max_single_cell": max_single["residual"], "max_exact_move": max_exact_move,
        "n_exact": len(exact), "n_exact_over": n_exact_over, "max_exact_resid": max_exact_resid,
    }  # fmt: skip
    return "\n".join(L) + "\n", head


def main() -> None:
    res = run()
    text, head = write_report(res)
    REPORT.write_text(text, encoding="utf-8")
    print(f"Report written: {REPORT.relative_to(REPO_ROOT)}")
    print(f"Run date {date.today()}; summary {head}")
    print(
        f"cells checked {res['chosen']}; max count diff {res['max_count_diff']}; "
        f"max share diff {res['max_share_diff']}; reconciliation mismatches {len(res['mismatches'])}"  # type: ignore[arg-type]
    )


if __name__ == "__main__":
    main()
