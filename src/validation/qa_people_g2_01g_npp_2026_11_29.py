"""Validation — People PE-G2-01G national population projections (read-only).

Re-run: ``uv run python -m validation.qa_people_g2_01g_npp_2026_11_29``
"""

from __future__ import annotations

import csv
import sys

import yaml

from britain_exchange.checksum import sha256_file
from britain_exchange.observation import CURATED_FIELDNAMES
from britain_exchange.paths import PEOPLE_DATA, QA_DATA

INDICATOR_ID = "national-population-projections"
BASE = PEOPLE_DATA / INDICATOR_ID
REPORT = QA_DATA / "qa_report_people_g2_01g_npp_2026-11-29.md"
EXPECTED_KINDS = {
    "principal",
    "high_fertility",
    "low_fertility",
    "high_migration",
    "low_migration",
    "high_population",
    "low_population",
}
# From ONS UK principal summary PERSONS × 1000
SUMMARY_2025 = 69_502_341


def _check(results: list[tuple[str, str, str]], cid: str, ok: bool, notes: str) -> None:
    status = "pass" if ok else "fail"
    results.append((cid, status, notes))
    print(f"{cid}: {status} — {notes}")


def _kind(notes: str) -> str:
    for part in notes.split("; "):
        if part.startswith("kind="):
            return part.split("=", 1)[1]
    return ""


def main() -> int:
    results: list[tuple[str, str, str]] = []
    man = yaml.safe_load((BASE / "manifest.yaml").read_text(encoding="utf-8"))
    raw = BASE / man["raw_evidence"][0]["path"]
    _check(results, "P1", raw.is_file(), man["raw_evidence"][0]["path"])
    _check(
        results,
        "P2",
        sha256_file(raw) == man["raw_evidence"][0]["checksum_sha256"],
        "checksum",
    )
    _check(results, "P3", man.get("agent_owner") == "people", str(man.get("agent_owner")))

    with (BASE / "curated/observations.csv").open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    _check(
        results,
        "P4",
        bool(rows) and tuple(rows[0].keys()) == CURATED_FIELDNAMES,
        f"rows={len(rows)}",
    )
    _check(results, "P5", len(rows) == 707, f"expected 7×101={7*101}, got {len(rows)}")

    kinds = {_kind(r["notes"]) for r in rows}
    _check(results, "P6", kinds == EXPECTED_KINDS, f"kinds={sorted(kinds)}")

    principal = [r for r in rows if _kind(r["notes"]) == "principal"]
    years = sorted(int(r["period_start"][:4]) for r in principal)
    _check(results, "P7", years[0] == 2024 and years[-1] == 2124, f"{years[0]}–{years[-1]}")

    p2025 = next(r for r in principal if r["period_start"] == "2025-06-30")
    _check(
        results,
        "P8",
        abs(float(p2025["value"]) - SUMMARY_2025) < 0.5,
        f"{p2025['value']} vs summary {SUMMARY_2025}",
    )

    bad = [
        r["period_start"]
        for r in rows
        if "measurement_type=projection" not in r["notes"]
        or "not_a_forecast=true" not in r["notes"]
        or "base_year=2024" not in r["notes"]
        or r["geography_code"] != "K02000001"
    ]
    _check(results, "P9", not bad, f"missing projection dims={bad[:3] or 'none'}")

    # High population should exceed principal at a mid horizon; low below
    def val(kind: str, year: int) -> float:
        return float(
            next(
                r["value"]
                for r in rows
                if _kind(r["notes"]) == kind and r["period_start"] == f"{year:04d}-06-30"
            )
        )

    _check(
        results,
        "P10",
        val("high_population", 2050) > val("principal", 2050) > val("low_population", 2050),
        f"hhh={val('high_population',2050):,.0f} ppp={val('principal',2050):,.0f} "
        f"lll={val('low_population',2050):,.0f}",
    )

    passes = sum(1 for _, s, _ in results if s == "pass")
    fails = sum(1 for _, s, _ in results if s == "fail")
    lines = [
        "# QA report — national-population-projections — 2026-11-29",
        "",
        "**Owner:** Validation (read-only)",
        f"**Package:** `data/people/{INDICATOR_ID}/`",
        f"**Script:** `validation.qa_people_g2_01g_npp_2026_11_29`",
        "",
        "## Checks",
        "",
        "| ID | Result | Notes |",
        "| --- | --- | --- |",
    ]
    for cid, status, notes in results:
        lines.append(f"| {cid} | **{status}** | {notes} |")
    lines.extend(
        [
            "",
            "## Summary",
            "",
            f"- **{passes} pass / 0 warn / {fails} fail**",
            "- Conditional scenarios only — UI must not splice onto observed history.",
            "- UK totals only; nation packs are separate ONS Z files.",
            "",
        ]
    )
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {REPORT} ({passes} pass / {fails} fail)")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
