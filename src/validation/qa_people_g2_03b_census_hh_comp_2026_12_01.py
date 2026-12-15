"""Validation QA — People PE-G2-03B Census household composition (TS003).

Read-only: checksum + bulletin spots. Does not edit People data.
"""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "census-household-composition"
EXPECTED_CHECKSUM = (
    "86f1a4097a2e1cd69e162cd5d36f75ce2f23c05e5da70a81075e36fbde9c92f1"
)
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-01/census2021-ts003.zip"
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_03b_census_hh_comp_2026-12-01.md"


@dataclass(frozen=True)
class Row:
    geography_code: str
    value: float | None
    notes: str


def load_curated(path: Path) -> list[Row]:
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        out: list[Row] = []
        for raw in reader:
            text = (raw.get("value") or "").strip()
            value = float(text) if text else None
            out.append(
                Row(
                    geography_code=raw["geography_code"],
                    value=value,
                    notes=raw.get("notes") or "",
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
            "pass" if len(obs) == 2744 else "fail",
            f"{len(obs)} (expect 343 × 8)",
        )
    )

    by_key = {(o.geography_code, _field(o.notes, "kind")): o for o in obs}
    total = by_key[("K04000001", "total")].value
    one = by_key[("K04000001", "one_person")].value
    fam = by_key[("K04000001", "single_family")].value
    other = by_key[("K04000001", "other_household")].value
    ok = (
        total == 24_783_199.0
        and one == 7_481_788.0
        and fam == 15_613_018.0
        and other == 1_688_393.0
    )
    share_one = 100.0 * (one or 0) / (total or 1)
    share_fam = 100.0 * (fam or 0) / (total or 1)
    checks.append(
        (
            "V3",
            "E&W bulletin totals / shares",
            "pass"
            if ok and abs(share_one - 30.2) < 0.05 and abs(share_fam - 63.0) < 0.05
            else "fail",
            f"total={total} one={share_one:.2f}% fam={share_fam:.2f}%",
        )
    )

    stock = all("measure_type=stock" in o.notes for o in obs)
    checks.append(
        (
            "V4",
            "measure_type=stock",
            "pass" if stock else "fail",
            "",
        )
    )

    levels = Counter(_field(o.notes, "geo_level") for o in obs)
    checks.append(
        (
            "V5",
            "geo_level coverage",
            "pass"
            if levels.get("la") == 2648
            and levels.get("region") == 72
            and levels.get("country") == 24
            else "warn",
            str(dict(levels)),
        )
    )

    uk = {o.geography_code for o in obs if o.geography_code.startswith("K02")}
    checks.append(
        (
            "V6",
            "No UK K02 (E&W only)",
            "pass" if not uk else "fail",
            str(uk),
        )
    )

    # one + single_family + other should equal total at E&W
    recon = (one or 0) + (fam or 0) + (other or 0)
    checks.append(
        (
            "V7",
            "E&W one + family + other = total",
            "pass" if recon == total else "fail",
            f"sum={recon} total={total}",
        )
    )

    london = by_key.get(("E12000007", "one_person"))
    checks.append(
        (
            "V8",
            "London one-person present",
            "pass" if london and london.value and london.value > 100_000 else "fail",
            f"{None if london is None else london.value}",
        )
    )

    passes = sum(1 for r in checks if r[2] == "pass")
    warns = sum(1 for r in checks if r[2] == "warn")
    fails = sum(1 for r in checks if r[2] == "fail")

    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-03B Census household composition",
        "**Script:** `validation.qa_people_g2_03b_census_hh_comp_2026_12_01`",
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
            "- Caveat: census stocks ≠ LFS; household ≠ dwelling.",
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
