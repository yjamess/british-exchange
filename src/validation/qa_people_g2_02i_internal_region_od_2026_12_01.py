"""Validation QA — People PE-G2-02I internal migration region OD."""

from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "internal-migration-region-od"
EXPECTED_CHECKSUM = (
    "f3249f85fb995b49d9c8eb2a9fbf37cd251b5f63a103f2d9d8792fa0beafb698"
)
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-01/internalmigration2025tables.xlsx"
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02i_internal_region_od_2026-12-01.md"
EXPECTED_ROWS = 132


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
            "Raw checksum matches T1 pin",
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
            f"{len(obs)}",
        )
    )
    spot = [
        r
        for r in obs
        if _field(r.notes, "destination_code") == "E12000007"
        and _field(r.notes, "origin_code") == "E12000008"
    ]
    checks.append(
        (
            "V3",
            "South East → London",
            "pass" if len(spot) == 1 and spot[0].value == 88491.0 else "fail",
            f"{spot[0].value if spot else None}",
        )
    )
    diag = [
        r
        for r in obs
        if _field(r.notes, "origin_code") == _field(r.notes, "destination_code")
    ]
    checks.append(
        (
            "V4",
            "No diagonal cells",
            "pass" if not diag else "fail",
            f"{len(diag)}",
        )
    )
    kind = all(_field(r.notes, "kind") == "od" for r in obs)
    checks.append(("V5", "kind=od", "pass" if kind else "fail", ""))
    measure = all(_field(r.notes, "measure_type") == "flow" for r in obs)
    checks.append(("V6", "measure_type=flow", "pass" if measure else "fail", ""))
    origins = {_field(r.notes, "origin_code") for r in obs}
    dests = {_field(r.notes, "destination_code") for r in obs}
    checks.append(
        (
            "V7",
            "12 origins and destinations",
            "pass" if len(origins) == 12 and len(dests) == 12 else "fail",
            f"o={len(origins)} d={len(dests)}",
        )
    )
    spot2 = [
        r
        for r in obs
        if _field(r.notes, "destination_code") == "E12000007"
        and _field(r.notes, "origin_code") == "E12000001"
    ]
    checks.append(
        (
            "V8",
            "North East → London",
            "pass" if len(spot2) == 1 and spot2[0].value == 9326.0 else "fail",
            f"{spot2[0].value if spot2 else None}",
        )
    )

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02I internal migration region OD",
        "**Script:** `validation.qa_people_g2_02i_internal_region_od_2026_12_01`",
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
        "- Blockers: none" if failed == 0 else "- Blockers: fix fails",
        "- Ready: recommended" if failed == 0 else "- Ready: not recommended",
        "- Caveat: region matrix only; not LA×LA OD.",
        "",
    ]
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(REPORT)
    print(f"{passed} pass / {warned} warn / {failed} fail")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
