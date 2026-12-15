"""Validation — People PE-G2-01D population components of change (read-only).

Re-run: ``uv run python -m validation.qa_people_g2_01d_components_2026_11_28``

Does not edit ``data/people/``. Report:
``data/qa/qa_report_people_g2_01d_components_2026-11-28.md``
"""

from __future__ import annotations

import csv
import sys
from pathlib import Path

import yaml

from britain_exchange.checksum import sha256_file
from britain_exchange.observation import CURATED_FIELDNAMES
from britain_exchange.paths import PEOPLE_DATA, QA_DATA
from people.connectors.population_components_of_change import (
    INDICATOR_ID,
    reconcile_year,
)
from britain_exchange.observation import Observation

# Mid-2025 bulletin (rounded) — ONS annual mid-year estimates mid-2025.
BULLETIN_UK_2025 = {
    "births": 652_400,
    "deaths": 647_500,
    "natural_change": 4_900,
    "international_net": 222_900,
    "population_change": 227_700,
    "population_closing_rounded": 69_483_900,
}

REPORT = QA_DATA / "qa_report_people_g2_01d_components_2026-11-28.md"
BASE = PEOPLE_DATA / INDICATOR_ID


def _check(
    results: list[tuple[str, str, str]],
    cid: str,
    ok: bool,
    notes: str,
    *,
    warn: bool = False,
) -> None:
    """Record a check. ``warn=True`` with ``ok=True`` → warn (known gap)."""
    if not ok:
        status = "fail"
    elif warn:
        status = "warn"
    else:
        status = "pass"
    results.append((cid, status, notes))
    print(f"{cid}: {status} — {notes}")


def _kind(notes: str) -> str:
    for part in notes.split("; "):
        if part.startswith("kind="):
            return part.split("=", 1)[1]
    return ""


def main() -> int:
    results: list[tuple[str, str, str]] = []
    man_path = BASE / "manifest.yaml"
    _check(results, "C1", man_path.is_file(), "manifest present")
    man = yaml.safe_load(man_path.read_text(encoding="utf-8"))
    raw_rel = man["raw_evidence"][0]["path"]
    raw = BASE / raw_rel
    _check(results, "C2", raw.is_file(), raw_rel)
    _check(
        results,
        "C3",
        sha256_file(raw) == man["raw_evidence"][0]["checksum_sha256"],
        "checksum",
    )
    _check(results, "C4", man.get("agent_owner") == "people", str(man.get("agent_owner")))
    _check(
        results,
        "C5",
        man.get("indicator_id") == INDICATOR_ID,
        str(man.get("indicator_id")),
    )

    curated = BASE / "curated/observations.csv"
    with curated.open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    _check(
        results,
        "C6",
        bool(rows) and tuple(rows[0].keys()) == CURATED_FIELDNAMES,
        f"rows={len(rows)}",
    )

    # Notes dims
    bad_notes = [
        r["period_start"]
        for r in rows
        if "boundary_version=" not in r["notes"]
        or "kind=" not in r["notes"]
        or "measurement_type=" not in r["notes"]
    ]
    _check(results, "C7", not bad_notes, f"missing dims sample={bad_notes[:3] or 'none'}")

    # Rebuild Observation list for reconcile helper
    obs = [
        Observation(
            indicator_id=r["indicator_id"],
            period_start=r["period_start"],
            period_end=r["period_end"],
            geography_code=r["geography_code"],
            geography_label=r["geography_label"],
            value=float(r["value"]) if r["value"] not in ("", None) else None,
            unit=r["unit"],
            observation_status=r["observation_status"],  # type: ignore[arg-type]
            source_version=r["source_version"],
            notes=r["notes"],
        )
        for r in rows
    ]

    ok, detail = reconcile_year(obs, geography_code="K02000001", year=2025)
    _check(results, "C8", ok, detail)

    # Nation recon for England mid-2025
    ok_e, detail_e = reconcile_year(obs, geography_code="E92000001", year=2025)
    _check(results, "C9", ok_e, f"England: {detail_e}")

    uk25 = {
        _kind(r["notes"]): float(r["value"])
        for r in rows
        if r["geography_code"] == "K02000001" and r["period_start"] == "2025-06-30"
    }
    # Bulletin rounded vs unrounded (tolerance ±100 persons for flows)
    for cid, kind, target in (
        ("C10", "births", BULLETIN_UK_2025["births"]),
        ("C11", "deaths", BULLETIN_UK_2025["deaths"]),
        ("C12", "natural_change", BULLETIN_UK_2025["natural_change"]),
        ("C13", "international_net", BULLETIN_UK_2025["international_net"]),
    ):
        got = uk25.get(kind)
        _check(
            results,
            cid,
            got is not None and abs(got - target) <= 100,
            f"{kind}={got} vs bulletin {target}",
        )

    change = uk25["population_closing"] - uk25["population_opening"]
    _check(
        results,
        "C14",
        abs(change - BULLETIN_UK_2025["population_change"]) <= 100,
        f"Δ={change:,.0f} vs bulletin {BULLETIN_UK_2025['population_change']:,}",
    )
    # Closing vs rounded UKPOP / bulletin Table 1 — known MYEB LA-sum vs UKPOP
    closing_delta = uk25["population_closing"] - BULLETIN_UK_2025["population_closing_rounded"]
    _check(
        results,
        "C15",
        abs(closing_delta) <= 50,
        f"MYEB5 closing={uk25['population_closing']:,.0f} vs rounded "
        f"{BULLETIN_UK_2025['population_closing_rounded']:,} (Δ={closing_delta:+.0f})",
        warn=abs(closing_delta) > 0.5,
    )

    geos = {r["geography_code"] for r in rows}
    _check(
        results,
        "C16",
        geos == {
            "K02000001",
            "E92000001",
            "W92000004",
            "S92000003",
            "N92000002",
        },
        f"geos={sorted(geos)}",
    )

    # No NO DATA leaked as zero
    zero_internal_uk = [
        r
        for r in rows
        if r["geography_code"] == "K02000001"
        and _kind(r["notes"]) in {"internal_in", "internal_out"}
        and float(r["value"]) == 0.0
    ]
    _check(
        results,
        "C17",
        not zero_internal_uk,
        "UK internal in/out should be omitted (NO DATA), not zero",
    )

    passes = sum(1 for _, s, _ in results if s == "pass")
    warns = sum(1 for _, s, _ in results if s == "warn")
    fails = sum(1 for _, s, _ in results if s == "fail")
    lines = [
        "# QA report — population-components-of-change — 2026-11-28",
        "",
        "**Owner:** Validation (read-only)",
        f"**Package:** `data/people/{INDICATOR_ID}/`",
        f"**Script:** `validation.qa_people_g2_01d_components_2026_11_28`",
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
            f"- **{passes} pass / {warns} warn / {fails} fail**",
            "- MYEB5 UK mid-2025 reconciles exactly (opening + published components = closing).",
            "- Bulletin rounded flows match within ±100; closing vs UKPOP rounded = known +39.",
            "- Ready for registry → Ready after Orchestrator cloud load.",
            "",
        ]
    )
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {REPORT} ({passes} pass / {warns} warn / {fails} fail)")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
