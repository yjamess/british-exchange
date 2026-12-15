"""Validation QA — People PE-G2-02H internal migration age/sex."""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "internal-migration-age-sex"
EXPECTED_CHECKSUM = (
    "f3249f85fb995b49d9c8eb2a9fbf37cd251b5f63a103f2d9d8792fa0beafb698"
)
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-01/internalmigration2025tables.xlsx"
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02h_internal_age_sex_2026-12-01.md"
EXPECTED_ROWS = 56088


@dataclass(frozen=True)
class Row:
    geography_code: str
    value: float | None
    notes: str


def load_curated(path: Path) -> list[Row]:
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        return [
            Row(
                geography_code=raw["geography_code"],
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
    levels = Counter(_field(r.notes, "geo_level") for r in obs)
    checks.append(
        (
            "V3",
            "geo_level LA + region",
            "pass" if levels.get("la") == 54378 and levels.get("region") == 1710 else "fail",
            str(dict(levels)),
        )
    )
    spot = [
        r
        for r in obs
        if r.geography_code == "E12000007"
        and _field(r.notes, "age") == "20_24"
        and _field(r.notes, "sex") == "all"
        and _field(r.notes, "kind") == "net"
    ]
    checks.append(
        (
            "V4",
            "London 20–24 all net",
            "pass" if len(spot) == 1 and spot[0].value == 30356.0 else "fail",
            f"{spot[0].value if spot else None}",
        )
    )
    spot2 = [
        r
        for r in obs
        if r.geography_code == "E12000007"
        and _field(r.notes, "age") == "0_4"
        and _field(r.notes, "sex") == "all"
        and _field(r.notes, "kind") == "net"
    ]
    checks.append(
        (
            "V5",
            "London 0–4 all net",
            "pass" if len(spot2) == 1 and spot2[0].value == -16854.0 else "fail",
            f"{spot2[0].value if spot2 else None}",
        )
    )
    sexes = Counter(_field(r.notes, "sex") for r in obs)
    checks.append(
        (
            "V6",
            "sex thirds",
            "pass" if sexes == Counter({"all": 18696, "male": 18696, "female": 18696}) else "fail",
            str(dict(sexes)),
        )
    )
    lad = all("boundary_version=LAD23" in r.notes for r in obs)
    checks.append(("V7", "boundary_version=LAD23", "pass" if lad else "fail", ""))
    measure = all(_field(r.notes, "measure_type") == "flow" for r in obs)
    checks.append(("V8", "measure_type=flow", "pass" if measure else "fail", ""))

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02H internal migration age/sex",
        "**Script:** `validation.qa_people_g2_02h_internal_age_sex_2026_12_01`",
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
        "- Caveat: E&W LAD23; not LA×LA OD pack.",
        "",
    ]
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(REPORT)
    print(f"{passed} pass / {warned} warn / {failed} fail")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
