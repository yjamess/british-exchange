"""Validation QA — People PE-G2-02N Stage 1 LA×LA OD Storage pack.

Read-only: pin checksum + pack spots. Does not edit People data.
"""

from __future__ import annotations

import json
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

PACKAGE = "internal-migration-la-od"
EXPECTED_PIN = (
    "f3249f85fb995b49d9c8eb2a9fbf37cd251b5f63a103f2d9d8792fa0beafb698"
)
RAW = PEOPLE_DATA / PACKAGE / "raw/2026-12-01/internalmigration2025tables.xlsx"
CURATED = PEOPLE_DATA / PACKAGE / "curated/la_od.json"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02n1_la_od_2026-12-01.md"


def main() -> None:
    checks: list[tuple[str, str, str, str]] = []

    digest = sha256_file(RAW)
    checks.append(
        (
            "V1",
            "Shared pin checksum",
            "pass" if digest == EXPECTED_PIN else "fail",
            f"{digest[:16]}…",
        )
    )

    pack = json.loads(CURATED.read_text(encoding="utf-8"))
    checks.append(
        (
            "V2",
            "Flow / destination counts",
            "pass"
            if pack.get("n_flows") == 102_080 and pack.get("n_destinations") == 320
            else "fail",
            f"flows={pack.get('n_flows')} dest={pack.get('n_destinations')}",
        )
    )

    checks.append(
        (
            "V3",
            "pack_id + LAD23",
            "pass"
            if pack.get("pack_id") == "people.internal-migration-la-od"
            and pack.get("boundary_version") == "LAD23"
            else "fail",
            f"{pack.get('pack_id')} / {pack.get('boundary_version')}",
        )
    )

    flows = pack.get("by_destination", {}).get("E08000025") or []
    got = next((float(v) for o, v in flows if o == "E08000003"), None)
    checks.append(
        (
            "V4",
            "Manchester → Birmingham spot",
            "pass" if got == 934.0 else "fail",
            f"{got}",
        )
    )

    places = pack.get("places") or {}
    checks.append(
        (
            "V5",
            "Scotland + NI as country rows",
            "pass"
            if "S92000003" in places and "N92000002" in places
            else "fail",
            f"S={places.get('S92000003')} N={places.get('N92000002')}",
        )
    )

    # No self-flows (diagonal blanks)
    self_flows = sum(
        1
        for dest, pairs in pack.get("by_destination", {}).items()
        for origin, _ in pairs
        if origin == dest
    )
    checks.append(
        (
            "V6",
            "No diagonal self-flows",
            "pass" if self_flows == 0 else "fail",
            f"{self_flows}",
        )
    )

    passes = sum(1 for r in checks if r[2] == "pass")
    warns = sum(1 for r in checks if r[2] == "warn")
    fails = sum(1 for r in checks if r[2] == "fail")

    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02N Stage 1 LA×LA OD pack",
        "**Script:** `validation.qa_people_g2_02n1_la_od_2026_12_01`",
        "",
        "## Scope",
        f"- Pack: `people.internal-migration-la-od`",
        f"- Curated: `{CURATED.relative_to(REPO_ROOT)}`",
        "",
        "## Checks",
        "| ID | Check | Result | Notes |",
        "|----|-------|--------|-------|",
    ]
    for cid, check, result, notes in checks:
        lines.append(f"| {cid} | {check} | {result} | {notes} |")
    lines.extend(
        [
            "",
            "## Summary",
            f"- **{passes} pass / {warns} warn / {fails} fail**",
            f"- Blockers: {'none' if fails == 0 else 'see fails'}",
            "- Ready: "
            + ("recommended (Storage pack)" if fails == 0 else "not until fails cleared"),
            "- Caveat: all-age T2 only; not detailed age×sex LA×LA; ≠ LTIM.",
            "",
        ]
    )
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(f"{passes} pass / {warns} warn / {fails} fail → {REPORT}")
    if fails:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
