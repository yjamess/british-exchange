"""Validation QA — People PE-G2-02G LTIM migration by age and sex.

Read-only: checksum + YE Jun 26 All Ages spots. Does not edit People data.
"""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "ltim-migration-by-age-sex"
EXPECTED_CHECKSUM = (
    "589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc"
)
RAW = (
    PEOPLE_DATA
    / INDICATOR
    / "raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx"
)
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02g_ltim_age_sex_2026-12-01.md"
EXPECTED_ROWS = 2304

YE_JUN_26: dict[tuple[str, str], float] = {
    ("british", "immigration"): 109_000.0,
    ("british", "emigration"): 245_000.0,
    ("british", "net"): -137_000.0,
    ("eu_plus_visa", "immigration"): 37_000.0,
    ("non_eu_plus", "immigration"): 550_000.0,
    ("non_eu_plus", "net"): 258_000.0,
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
            "Four nationality groups × 576",
            "pass" if all(groups.get(g) == 576 for g in (
                "british", "eu_plus_visa", "eu_settled", "non_eu_plus"
            )) else "fail",
            str(dict(groups)),
        )
    )
    spot_ok = True
    notes: list[str] = []
    for (group, flow), expected in YE_JUN_26.items():
        hits = [
            r
            for r in obs
            if _field(r.notes, "nationality_group") == group
            and _field(r.notes, "flow") == flow
            and _field(r.notes, "sex") == "all"
            and _field(r.notes, "age") == "all"
            and _field(r.notes, "period") == "YE Jun 26 P"
        ]
        if len(hits) != 1 or hits[0].value != expected:
            spot_ok = False
            notes.append(f"{group}/{flow}={hits[0].value if hits else None}")
    checks.append(
        (
            "V4",
            "YE Jun 26 All Ages spots",
            "pass" if spot_ok else "fail",
            "; ".join(notes) if notes else "match",
        )
    )
    sexes = Counter(_field(r.notes, "sex") for r in obs)
    checks.append(
        (
            "V5",
            "sex coverage",
            "pass" if sexes == Counter({"all": 768, "male": 768, "female": 768}) else "fail",
            str(dict(sexes)),
        )
    )
    ages = Counter(_field(r.notes, "age") for r in obs)
    checks.append(
        (
            "V6",
            "Eight age bands",
            "pass" if len(ages) == 8 and all(v == 288 for v in ages.values()) else "fail",
            str(sorted(ages)),
        )
    )
    # British immigration All Ages should equal sum of age bands for all sex.
    band_sum = sum(
        r.value or 0
        for r in obs
        if _field(r.notes, "nationality_group") == "british"
        and _field(r.notes, "flow") == "immigration"
        and _field(r.notes, "sex") == "all"
        and _field(r.notes, "age") != "all"
        and _field(r.notes, "period") == "YE Jun 26 P"
    )
    total = YE_JUN_26[("british", "immigration")]
    # Rounding can leave a small gap; allow ±2000.
    ok_sum = abs(band_sum - total) <= 2000
    checks.append(
        (
            "V7",
            "British imm age bands ≈ All Ages (±2k)",
            "pass" if ok_sum else "fail",
            f"bands={band_sum} all={total}",
        )
    )
    measure = all(_field(r.notes, "measure_type") == "flow" for r in obs)
    checks.append(("V8", "measure_type=flow", "pass" if measure else "fail", ""))

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02G LTIM migration by age and sex",
        "**Script:** `validation.qa_people_g2_02g_ltim_age_sex_2026_12_01`",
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
        "- Caveat: YE Dec 2022+; four nationality groups, not one all-nationalities table.",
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
