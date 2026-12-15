"""Validation QA — People PE-G2-02O LTIM top nationalities (Tables 3a–3f).

Read-only. Independent of the connector: it re-reads the workbook itself and
matches columns by *header text* (the connector uses column positions), then
compares every curated row to the cell it should have come from.
Does not edit People data.

Run::

    uv run python -m validation.qa_people_g2_02o_ltim_nationality_2026_12_01
"""

from __future__ import annotations

import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "ltim-migration-by-nationality"
EXPECTED_CHECKSUM = (
    "589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc"
)
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx"
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
WORLD = REPO_ROOT / "web/src/brand/map/world-countries-display.json"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02o_ltim_nationality_2026-12-01.md"
EXPECTED_ROWS = 900

# sheet → (group, flow); header text → reason token.
SHEETS = {
    "3a": ("eu_plus_visa", "immigration"),
    "3b": ("eu_plus_visa", "emigration"),
    "3c": ("eu_settled", "immigration"),
    "3d": ("eu_settled", "emigration"),
    "3e": ("non_eu_plus", "immigration"),
    "3f": ("non_eu_plus", "emigration"),
}
HEADER_TO_REASON = {
    "All reasons": "all",
    "Estimate": "all",
    "Work - related": "work",
    "Study - related": "study",
    "Other": "other",
}
# Group totals, YE Jun 26 P immigration (Tables 4a/4b); EU settled has none here.
GROUP_TOTAL_IMM = {"eu_plus_visa": 37_000.0, "non_eu_plus": 550_000.0}


def field(notes: str, key: str) -> str:
    prefix = f"{key}="
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith(prefix):
            return chunk.split("=", 1)[1]
    return ""


def first_line(value: object) -> str:
    return "" if value is None else str(value).split("\n", 1)[0].strip()


def read_workbook_cells() -> dict[tuple[str, str, str, str], float]:
    """(group, flow, nationality, period, reason) → published value, from the xlsx."""
    cells: dict[tuple[str, str, str, str, str], float] = {}
    wb = load_workbook(RAW, read_only=True, data_only=True)
    try:
        for sheet, (group, flow) in SHEETS.items():
            rows = list(wb[sheet].iter_rows(values_only=True))
            head_i = next(i for i, r in enumerate(rows) if first_line(r[0]) == "Nationality")
            reason_cols = {
                j: HEADER_TO_REASON[first_line(h)]
                for j, h in enumerate(rows[head_i])
                if first_line(h) in HEADER_TO_REASON
            }
            for r in rows[head_i + 1 :]:
                name = first_line(r[0])
                if not name:
                    break
                period = first_line(r[2])
                for j, reason in reason_cols.items():
                    cells[(group, flow, name, period, reason)] = float(r[j])
    finally:
        wb.close()
    return cells  # type: ignore[return-value]


def main() -> None:
    checks: list[tuple[str, str, str, str]] = []

    def add(cid: str, name: str, ok: bool, note: str = "", warn: bool = False) -> None:
        result = "pass" if ok else ("warn" if warn else "fail")
        checks.append((cid, name, result, note))

    add("V1", "Raw checksum matches the Table 1 pin", sha256_file(RAW) == EXPECTED_CHECKSUM,
        f"{sha256_file(RAW)[:16]}…")

    with CURATED.open(encoding="utf-8", newline="") as handle:
        obs = list(csv.DictReader(handle))
    add("V2", "Row count", len(obs) == EXPECTED_ROWS, f"{len(obs)} (expect {EXPECTED_ROWS})")

    combos = Counter(
        (field(r["notes"], "nationality_group"), field(r["notes"], "flow"), field(r["notes"], "reason"))
        for r in obs
    )
    expected_combos = {
        (g, f, reason)
        for (g, f) in SHEETS.values()
        for reason in (["all"] if g == "eu_settled" else ["all", "work", "study", "other"])
    }
    add("V3", "Group × flow × reason coverage, 50 rows each",
        set(combos) == expected_combos and all(v == 50 for v in combos.values()),
        f"{len(combos)} combinations")

    cells = read_workbook_cells()
    mismatches: list[str] = []
    seen: set[tuple[str, str, str, str, str]] = set()
    for r in obs:
        n = r["notes"]
        key = (field(n, "nationality_group"), field(n, "flow"), field(n, "nationality"),
               field(n, "period"), field(n, "reason"))
        seen.add(key)
        if key not in cells or float(r["value"]) != cells[key]:
            mismatches.append(f"{key}: {r['value']} vs {cells.get(key)}")
    unmatched_cells = set(cells) - seen
    add("V4", "Every curated value equals its workbook cell (and no cell is missing)",
        not mismatches and not unmatched_cells,
        f"{len(obs)} rows compared; {len(mismatches)} differ; {len(unmatched_cells)} cells unused"
        + (f"; first: {mismatches[0]}" if mismatches else ""))

    # Ranking: per table, rank is 1..10, unique, and non-increasing by latest all-reasons.
    by_table: dict[tuple[str, str], dict[str, int]] = defaultdict(dict)
    latest: dict[tuple[str, str], dict[str, float]] = defaultdict(dict)
    for r in obs:
        n = r["notes"]
        k = (field(n, "nationality_group"), field(n, "flow"))
        by_table[k][field(n, "nationality")] = int(field(n, "rank_ye_jun_2026"))
        if field(n, "reason") == "all" and field(n, "period") == "YE Jun 26 P":
            latest[k][field(n, "nationality")] = float(r["value"])
    rank_ok = True
    for k, ranks in by_table.items():
        if sorted(ranks.values()) != list(range(1, 11)):
            rank_ok = False
        ordered = [latest[k][name] for name, _ in sorted(ranks.items(), key=lambda kv: kv[1])]
        if ordered != sorted(ordered, reverse=True):
            rank_ok = False
    add("V5", "Rank 1–10 is unique and non-increasing by YE Jun 2026 value", rank_ok,
        f"{len(by_table)} tables")

    # The ten stay the same ten across all five periods.
    periods_per = defaultdict(set)
    for r in obs:
        n = r["notes"]
        periods_per[(field(n, "nationality_group"), field(n, "flow"), field(n, "nationality"))].add(
            field(n, "period")
        )
    add("V6", "Each nationality has all five periods (not re-ranked per year)",
        all(len(p) == 5 for p in periods_per.values()) and len(periods_per) == 60,
        f"{len(periods_per)} nationality–table pairs")

    # Informational: lists differ by flow (documented).
    differ = []
    for g in ("eu_plus_visa", "eu_settled", "non_eu_plus"):
        a = set(by_table[(g, "immigration")])
        b = set(by_table[(g, "emigration")])
        if a != b:
            differ.append(f"{g}: only imm {sorted(a - b)}, only emi {sorted(b - a)}")
    add("V7", "Immigration and emigration lists differ (as published)", not differ,
        "; ".join(differ) or "identical", warn=True)

    # Ten together cannot exceed the group total.
    over = []
    for g, total in GROUP_TOTAL_IMM.items():
        ten = sum(latest[(g, "immigration")].values())
        if ten > total:
            over.append(f"{g}: {ten} > {total}")
    add("V8", "Top ten immigration ≤ group total (YE Jun 26 P)", not over,
        "; ".join(over) or "EU+ visa and non-EU+ ok; EU settled has no matching total here")

    # Reasons add up to all reasons within rounding (three figures, each ±500).
    parts: dict[tuple[str, ...], dict[str, float]] = defaultdict(dict)
    for r in obs:
        n = r["notes"]
        if field(n, "nationality_group") == "eu_settled":
            continue
        k = (field(n, "nationality_group"), field(n, "flow"), field(n, "nationality"), field(n, "period"))
        parts[k][field(n, "reason")] = float(r["value"])
    off = [k for k, p in parts.items() if abs(p["work"] + p["study"] + p["other"] - p["all"]) > 2000]
    add("V9", "Work + study + other ≈ all reasons (within rounding, ±2,000)", not off,
        f"{len(parts)} rows checked; {len(off)} beyond tolerance")

    add("V10", "No net rows and no British group (not published)",
        all(field(r["notes"], "flow") in {"immigration", "emigration"} for r in obs)
        and all(field(r["notes"], "nationality_group") != "british" for r in obs))

    shapes = {s["id"] for s in json.loads(WORLD.read_text(encoding="utf-8"))["shapes"]}
    bad_iso = sorted({field(r["notes"], "iso3") for r in obs} - shapes)
    add("V11", "Every iso3 exists on the world map", not bad_iso, f"missing: {bad_iso}" if bad_iso else "all present")

    prov = {field(r["notes"], "period") for r in obs if r["observation_status"] == "provisional"}
    add("V12", "Only YE Jun 26 P is provisional", prov == {"YE Jun 26 P"}, str(sorted(prov)))

    names = {field(r["notes"], "nationality") for r in obs}
    add("V13", "No stray whitespace in nationality names", all(n == n.strip() for n in names),
        f"{len(names)} distinct names")

    add("V14", "Units are persons; measure_type=flow",
        all(r["unit"] == "persons" and field(r["notes"], "measure_type") == "flow" for r in obs))

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02O LTIM top nationalities (Tables 3a–3f)",
        "**Script:** `validation.qa_people_g2_02o_ltim_nationality_2026_12_01`",
        "",
        "## Scope",
        f"- People file: `{INDICATOR}`",
        f"- Raw: `{RAW.relative_to(REPO_ROOT)}`",
        "- Method: independent re-read of the workbook by header text; every curated row compared to its cell",
        "",
        "## Checks",
        "| ID | Check | Result | Notes |",
        "|----|-------|--------|-------|",
    ]
    for cid, name, result, note in checks:
        lines.append(f"| {cid} | {name} | {result} | {note} |")
    lines += [
        "",
        "## Summary",
        f"- **{passed} pass / {warned} warn / {failed} fail**",
        "- Blockers: none" if failed == 0 else "- Blockers: fix fails before Ready",
        "- Ready: recommended" if failed == 0 else "- Ready: not recommended",
        "- Warn V7 is a property of the publication, not a defect: each table picks its own ten, "
        "so Nepalese is in the immigration list only and Canadian in the emigration list only. "
        "The UI must treat rank per table and show 'Not published' for the other flow.",
        "- Caveats: rounded to nearest thousand; net by nationality not published; the three groups "
        "are separate and must not be merged; EU settled status has a total only.",
        "",
    ]
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(REPORT)
    print(f"{passed} pass / {warned} warn / {failed} fail")
    for cid, name, result, note in checks:
        if result != "pass":
            print(f"  {cid} {result}: {name} — {note}")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
