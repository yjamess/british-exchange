"""Validation QA — People PE-G2-02F LTIM migration by reason.

Read-only: checksum + YE Jun 26 immigration spots. Does not edit People data.
"""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "ltim-migration-by-reason"
EXPECTED_CHECKSUM = (
    "589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc"
)
RAW = (
    PEOPLE_DATA
    / INDICATOR
    / "raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx"
)
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02f_ltim_reason_2026-12-01.md"
EXPECTED_ROWS = 1848

YE_JUN_26_IMM: dict[tuple[str, str], float] = {
    ("eu_plus_visa", "all"): 37_000.0,
    ("eu_plus_visa", "work"): 16_000.0,
    ("eu_plus_visa", "study"): 14_000.0,
    ("non_eu_plus", "all"): 550_000.0,
    ("non_eu_plus", "work"): 135_000.0,
    ("non_eu_plus", "study"): 257_000.0,
    ("non_eu_plus", "asylum"): 73_000.0,
}


@dataclass(frozen=True)
class Row:
    value: float | None
    notes: str


def load_curated(path: Path) -> list[Row]:
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        return [
            Row(
                value=float(raw["value"]) if (raw.get("value") or "").strip() else None,
                notes=raw.get("notes") or "",
            )
            for raw in reader
        ]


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
            "Raw checksum matches Table 1 pin",
            "pass" if digest == EXPECTED_CHECKSUM else "fail",
            f"{digest[:16]}…",
        )
    )
    obs = load_curated(CURATED)
    checks.append(
        (
            "V2",
            "Row count",
            "pass" if len(obs) == EXPECTED_ROWS else "fail",
            f"{len(obs)} (expect {EXPECTED_ROWS})",
        )
    )
    groups = Counter(_field(r.notes, "nationality_group") for r in obs)
    checks.append(
        (
            "V3",
            "nationality_group coverage",
            "pass"
            if groups.get("eu_plus_visa") == 630 and groups.get("non_eu_plus") == 1218
            else "fail",
            str(dict(groups)),
        )
    )
    spot_ok = True
    notes: list[str] = []
    for (group, reason), expected in YE_JUN_26_IMM.items():
        hits = [
            r
            for r in obs
            if _field(r.notes, "nationality_group") == group
            and _field(r.notes, "reason") == reason
            and _field(r.notes, "flow") == "immigration"
            and _field(r.notes, "period") == "YE Jun 26 P"
        ]
        if len(hits) != 1 or hits[0].value != expected:
            spot_ok = False
            notes.append(f"{group}/{reason}={hits[0].value if hits else None}")
    checks.append(
        (
            "V4",
            "YE Jun 26 immigration spots",
            "pass" if spot_ok else "fail",
            "; ".join(notes) if notes else "EU+ and non-EU+ match",
        )
    )
    measure = all(_field(r.notes, "measure_type") == "flow" for r in obs)
    checks.append(
        ("V5", "measure_type=flow", "pass" if measure else "fail", "")
    )
    # Non-EU study + work should be less than all reasons immigration.
    non_eu_all = YE_JUN_26_IMM[("non_eu_plus", "all")]
    non_eu_parts = (
        YE_JUN_26_IMM[("non_eu_plus", "work")]
        + YE_JUN_26_IMM[("non_eu_plus", "study")]
    )
    checks.append(
        (
            "V6",
            "Non-EU work+study < all reasons",
            "pass" if non_eu_parts < non_eu_all else "fail",
            f"{non_eu_parts} < {non_eu_all}",
        )
    )
    no_british = all(_field(r.notes, "nationality_group") != "british" for r in obs)
    checks.append(
        (
            "V7",
            "No British reason rows (as published)",
            "pass" if no_british else "fail",
            "",
        )
    )
    flows = Counter(_field(r.notes, "flow") for r in obs)
    checks.append(
        (
            "V8",
            "flow coverage",
            "pass" if set(flows) == {"immigration", "emigration", "net"} else "fail",
            str(dict(flows)),
        )
    )

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02F LTIM migration by reason",
        "**Script:** `validation.qa_people_g2_02f_ltim_reason_2026_12_01`",
        "",
        "## Scope",
        f"- People file: `{INDICATOR}`",
        f"- Raw: `{RAW.relative_to(REPO_ROOT)}`",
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
        "- Caveat: reason only for EU+ visa / non-EU+; not British; not HO grants.",
        "",
    ]
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(REPORT)
    print(f"{passed} pass / {warned} warn / {failed} fail")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
