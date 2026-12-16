"""Validation QA — People PE-G2-03A Families and households LFS 2025.

Read-only: checksum + bulletin spots. Does not edit People data.
"""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "families-and-households"
EXPECTED_CHECKSUM = (
    "a89eaa3d7f519bfa949c7cfa12f531b8c7a86c704adcb70e81f49567ae724a91"
)
RAW = (
    PEOPLE_DATA
    / INDICATOR
    / "raw/2026-12-01/familiesandhouseholdsuk2025.xlsx"
)
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = (
    REPO_ROOT / "data/qa/qa_report_people_g2_03a_families_households_2026-12-01.md"
)


@dataclass(frozen=True)
class Row:
    value: float | None
    notes: str
    period_end: str


def load_curated(path: Path) -> list[Row]:
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        out: list[Row] = []
        for raw in reader:
            text = (raw.get("value") or "").strip()
            value = float(text) if text else None
            out.append(
                Row(
                    value=value,
                    notes=raw.get("notes") or "",
                    period_end=raw["period_end"],
                )
            )
        return out


def _field(notes: str, key: str) -> str:
    prefix = f"{key}="
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith(prefix):
            return chunk.split("=", 1)[1]
    return ""


def main() -> None:
    checks: list[tuple[str, str, str, str]] = []

    digest = sha256_file(RAW)
    checks.append(
        (
            "V1",
            "Raw checksum",
            "pass" if digest == EXPECTED_CHECKSUM else "fail",
            f"{digest[:16]}…",
        )
    )

    obs = load_curated(CURATED)
    checks.append(
        (
            "V2",
            "Row count",
            "pass" if len(obs) == 680 else "fail",
            f"{len(obs)} (expect 680)",
        )
    )

    by_key = {(_field(o.notes, "kind"), o.period_end): o for o in obs}
    spots = [
        ("all_households", "2025-12-31", 29_003_000.0),
        ("one_person", "2025-12-31", 8_570_000.0),
        ("one_family", "2025-12-31", 19_376_000.0),
        ("average_household_size", "2025-12-31", 2.36),
        ("all_families", "2025-12-31", 19_880_000.0),
    ]
    spot_ok = True
    for kind, end, expected in spots:
        got = by_key.get((kind, end))
        if got is None or got.value != expected:
            spot_ok = False
            checks.append(
                (
                    "V3",
                    f"Spot {kind}",
                    "fail",
                    f"got {None if got is None else got.value}",
                )
            )
    if spot_ok:
        checks.append(("V3", "2025 bulletin spots", "pass", "5/5 match"))

    hh = by_key[("all_households", "2025-12-31")].value or 0
    one = by_key[("one_person", "2025-12-31")].value or 0
    share = 100.0 * one / hh if hh else 0.0
    checks.append(
        (
            "V4",
            "One-person share ≈ 29.5%",
            "pass" if abs(share - 29.5) < 0.05 else "fail",
            f"{share:.2f}%",
        )
    )

    survey = all("measure_type=survey" in o.notes for o in obs)
    checks.append(
        (
            "V5",
            "measure_type=survey",
            "pass" if survey else "fail",
            "",
        )
    )

    kinds = Counter(_field(o.notes, "kind") for o in obs)
    checks.append(
        (
            "V6",
            "kind coverage",
            "pass" if len(kinds) >= 20 else "fail",
            f"{len(kinds)} kinds",
        )
    )

    # Size-table all households should match type-table all households.
    a = by_key[("all_households", "2025-12-31")].value
    b = by_key[("all_households_size_table", "2025-12-31")].value
    checks.append(
        (
            "V7",
            "Table 5 vs 7 all households 2025",
            "pass" if a == b == 29_003_000.0 else "fail",
            f"t7={a} t5={b}",
        )
    )

    years = {o.period_end[:4] for o in obs if _field(o.notes, "kind") == "all_households"}
    checks.append(
        (
            "V8",
            "Household series 1996–2025",
            "pass" if years == {str(y) for y in range(1996, 2026)} else "warn",
            f"{min(years)}–{max(years)} ({len(years)} years)",
        )
    )

    passes = sum(1 for r in checks if r[2] == "pass")
    warns = sum(1 for r in checks if r[2] == "warn")
    fails = sum(1 for r in checks if r[2] == "fail")

    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-03A Families and households LFS 2025",
        "**Script:** `validation.qa_people_g2_03a_families_households_2026_12_01`",
        "",
        "## Scope",
        f"- People file: `{INDICATOR}`",
        f"- Raw: `{RAW.relative_to(REPO_ROOT)}`",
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
            + ("recommended" if fails == 0 else "not until fails cleared"),
            "- Caveat: LFS survey ≠ Census stock; household ≠ dwelling.",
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
