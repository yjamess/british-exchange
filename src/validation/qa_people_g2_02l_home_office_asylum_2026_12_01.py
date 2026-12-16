"""Validation QA — People PE-G2-02L Home Office asylum decisions deepen.

Read-only: checksum + Asy_00a YE Sep 2026 spots. Does not edit People data.
"""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "home-office-immigration-system"
ASYLUM_RAW = (
    PEOPLE_DATA
    / INDICATOR
    / "raw/2026-12-01/asylum-summary-sep-2026-tables.ods"
)
EXPECTED_ASYLUM = (
    "7dc6655d5f546c221f4f7910a84ffecc3a3dc4f9e3447adfcbe48e24450172f6"
)
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = (
    REPO_ROOT / "data/qa/qa_report_people_g2_02l_home_office_asylum_2026-12-01.md"
)


@dataclass(frozen=True)
class Row:
    value: float | None
    notes: str
    period_end: str
    unit: str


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
                    period_end=raw.get("period_end") or "",
                    unit=raw.get("unit") or "",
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

    digest = sha256_file(ASYLUM_RAW)
    checks.append(
        (
            "V1",
            "Asylum ODS checksum",
            "pass" if digest == EXPECTED_ASYLUM else "fail",
            f"{digest[:16]}…",
        )
    )

    obs = load_curated(CURATED)
    kinds = Counter(_field(o.notes, "kind") for o in obs)
    need = {
        "asylum_claims",
        "asylum_initial_decisions",
        "asylum_grants",
        "asylum_refusals",
        "asylum_awaiting",
        "asylum_grant_rate",
    }
    checks.append(
        (
            "V2",
            "Asylum kind coverage",
            "pass" if need <= set(kinds) else "fail",
            str({k: kinds[k] for k in sorted(need)}),
        )
    )

    by = {
        (_field(o.notes, "kind"), o.period_end, _field(o.notes, "period_type")): o
        for o in obs
    }
    spots = [
        ("asylum_claims", 73589.0),
        ("asylum_initial_decisions", 95927.0),
        ("asylum_grants", 34891.0),
        ("asylum_refusals", 61036.0),
        ("asylum_awaiting", 40887.0),
    ]
    ok = True
    notes: list[str] = []
    for kind, expected in spots:
        row = by.get((kind, "2026-09-30", "year_ending"))
        got = None if row is None else row.value
        notes.append(f"{kind}={got}")
        if got != expected:
            ok = False
    rate = by.get(("asylum_grant_rate", "2026-09-30", "year_ending"))
    rate_ok = (
        rate is not None
        and rate.value is not None
        and abs(rate.value - 0.378007721606198) < 1e-9
        and "proportion" in rate.unit
    )
    notes.append(f"grant_rate={None if rate is None else rate.value}")
    checks.append(
        (
            "V3",
            "YE Sep 2026 asylum spots",
            "pass" if ok and rate_ok else "fail",
            "; ".join(notes),
        )
    )

    grants = by[("asylum_grants", "2026-09-30", "year_ending")].value or 0
    refusals = by[("asylum_refusals", "2026-09-30", "year_ending")].value or 0
    decisions = by[("asylum_initial_decisions", "2026-09-30", "year_ending")].value or 0
    checks.append(
        (
            "V4",
            "grants + refusals = initial decisions",
            "pass" if grants + refusals == decisions else "fail",
            f"{grants}+{refusals}={grants + refusals} vs {decisions}",
        )
    )

    admin = all("measure_type=administrative" in o.notes for o in obs)
    checks.append(
        (
            "V5",
            "measure_type=administrative",
            "pass" if admin else "fail",
            "",
        )
    )

    passes = sum(1 for r in checks if r[2] == "pass")
    warns = sum(1 for r in checks if r[2] == "warn")
    fails = sum(1 for r in checks if r[2] == "fail")

    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02L Home Office asylum decisions",
        "**Script:** `validation.qa_people_g2_02l_home_office_asylum_2026_12_01`",
        "",
        "## Scope",
        f"- People file: `{INDICATOR}` (Asy_00a deepen)",
        f"- Raw: `{ASYLUM_RAW.relative_to(REPO_ROOT)}`",
        "",
        "## Checks",
        "| ID | Check | Result | Notes |",
        "|----|-------|--------|-------|",
    ]
    for cid, check, result, note in checks:
        lines.append(f"| {cid} | {check} | {result} | {note} |")
    lines.extend(
        [
            "",
            "## Summary",
            f"- **{passes} pass / {warns} warn / {fails} fail**",
            f"- Blockers: {'none' if fails == 0 else 'see fails'}",
            "- Ready: "
            + ("recommended" if fails == 0 else "not until fails cleared"),
            "- Caveat: claims ≠ grants; grants exclude appeal outcomes; ≠ LTIM.",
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
