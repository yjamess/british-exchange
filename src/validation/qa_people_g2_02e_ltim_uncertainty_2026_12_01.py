"""Validation QA — People PE-G2-02E LTIM Table 2 uncertainty.

Read-only: checksum + YE Jun 26 interval spots. Does not edit People data.
"""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "ltim-migration-uncertainty"
EXPECTED_CHECKSUM = (
    "589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc"
)
RAW = (
    PEOPLE_DATA
    / INDICATOR
    / "raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx"
)
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02e_ltim_uncertainty_2026-12-01.md"
EXPECTED_ROWS = 612

YE_JUN_26: dict[tuple[str, str], float] = {
    ("immigration", "central"): 738_000.0,
    ("immigration", "lower"): 696_000.0,
    ("immigration", "upper"): 788_000.0,
    ("emigration", "central"): 661_000.0,
    ("emigration", "lower"): 622_000.0,
    ("emigration", "upper"): 702_000.0,
    ("net", "central"): 77_000.0,
    ("net", "lower"): 31_000.0,
    ("net", "upper"): 128_000.0,
}


@dataclass(frozen=True)
class Row:
    value: float | None
    notes: str
    status: str
    geography_code: str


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
                    status=raw.get("observation_status") or "",
                    geography_code=raw["geography_code"],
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

    uk_only = all(r.geography_code == "K02000001" for r in obs)
    checks.append(
        ("V3", "UK geography only", "pass" if uk_only else "fail", "")
    )

    spot_ok = True
    spot_notes: list[str] = []
    for (flow, bound), expected in YE_JUN_26.items():
        hits = [
            r
            for r in obs
            if _field(r.notes, "flow") == flow
            and _field(r.notes, "bound") == bound
            and _field(r.notes, "nationality") == "all"
            and _field(r.notes, "period") == "YE Jun 26 P"
        ]
        if len(hits) != 1 or hits[0].value != expected:
            spot_ok = False
            spot_notes.append(f"{flow}/{bound}={hits[0].value if hits else None}")
        elif hits[0].status != "provisional":
            spot_ok = False
            spot_notes.append(f"{flow}/{bound} status={hits[0].status}")
    checks.append(
        (
            "V4",
            "YE Jun 26 All nationalities intervals",
            "pass" if spot_ok else "fail",
            "; ".join(spot_notes) if spot_notes else "imm/emi/net lo–hi match",
        )
    )

    bounds = Counter(_field(r.notes, "bound") for r in obs)
    checks.append(
        (
            "V5",
            "bound= coverage",
            "pass" if bounds == Counter({"central": 204, "lower": 204, "upper": 204}) else "fail",
            str(dict(bounds)),
        )
    )

    flows = Counter(_field(r.notes, "flow") for r in obs)
    checks.append(
        (
            "V6",
            "flow= coverage",
            "pass"
            if flows
            == Counter({"immigration": 204, "emigration": 204, "net": 204})
            else "fail",
            str(dict(flows)),
        )
    )

    measure = all(_field(r.notes, "measure_type") == "flow_interval" for r in obs)
    checks.append(
        (
            "V7",
            "measure_type=flow_interval",
            "pass" if measure else "fail",
            "",
        )
    )

    # Central net YE Jun 26 must sit inside lower/upper.
    net_c = YE_JUN_26[("net", "central")]
    net_lo = YE_JUN_26[("net", "lower")]
    net_hi = YE_JUN_26[("net", "upper")]
    nested = net_lo <= net_c <= net_hi
    checks.append(
        (
            "V8",
            "Net central inside interval",
            "pass" if nested else "fail",
            f"{net_lo} ≤ {net_c} ≤ {net_hi}",
        )
    )

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02E LTIM Table 2 uncertainty",
        "**Script:** `validation.qa_people_g2_02e_ltim_uncertainty_2026_12_01`",
        "",
        "## Scope",
        f"- People file: `{INDICATOR}`",
        f"- Raw: `{RAW.relative_to(REPO_ROOT)}`",
        "",
        "## Checks",
        "| ID | Check | Result | Notes |",
        "|----|-------|--------|-------|",
    ]
    for cid, name, result, notes in checks:
        lines.append(f"| {cid} | {name} | {result} | {notes} |")
    lines += [
        "",
        "## Summary",
        f"- **{passed} pass / {warned} warn / {failed} fail**",
        "- Blockers: none" if failed == 0 else "- Blockers: fix fails before Ready",
        "- Ready: recommended" if failed == 0 else "- Ready: not recommended",
        "- Caveat: revision-based intervals from YE Jun 2022 only; not sampling CIs.",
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
