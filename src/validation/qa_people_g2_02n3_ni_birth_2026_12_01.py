"""Validation QA — People PE-G2-02N Stage 3 NI Census country of birth.

Read-only. Does not edit People data.
"""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "ni-census-country-of-birth"
EXPECTED = (
    "5da7d30e1f8ca8c3580e49fb285ee28b6531bf4515701541b06d2098d4d30945"
)
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-01/census-2021-ms-a16.xlsx"
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02n3_ni_birth_2026-12-01.md"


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
            "pass" if digest == EXPECTED else "fail",
            f"{digest[:16]}…",
        )
    )

    obs = load_curated(CURATED)
    # 1 country + 11 LGD × 15 kinds (13 published + uk_born + non_uk_born) = 180
    expect_n = 180
    checks.append(
        (
            "V2",
            "Row count",
            "pass" if len(obs) == expect_n else "fail",
            f"{len(obs)} (expect {expect_n})",
        )
    )

    by = {(o.geography_code, _field(o.notes, "kind")): o for o in obs}
    total = by[("N92000002", "total")].value
    uk = by[("N92000002", "uk_born")].value
    non = by[("N92000002", "non_uk_born")].value
    ni = by[("N92000002", "ni_born")].value
    ok = total == 1_903_173.0 and non == 164_640.0 and ni == 1_646_276.0
    checks.append(
        (
            "V3",
            "NI totals",
            "pass" if ok else "fail",
            f"total={total} uk={uk} non_uk={non} ni={ni}",
        )
    )

    derived = all(
        (by[(code, "non_uk_born")].value or 0)
        == (by[(code, "total")].value or 0) - (by[(code, "uk_born")].value or 0)
        for code in {o.geography_code for o in obs}
    )
    checks.append(
        (
            "V4",
            "non_uk_born = total − uk_born",
            "pass" if derived else "fail",
            "",
        )
    )

    nation = all("nation=northern_ireland" in o.notes for o in obs)
    checks.append(
        (
            "V5",
            "nation=northern_ireland",
            "pass" if nation else "fail",
            "",
        )
    )

    levels = Counter(_field(o.notes, "geo_level") for o in obs)
    checks.append(
        (
            "V6",
            "geo_level coverage",
            "pass" if levels.get("country") == 15 and levels.get("la") == 165 else "warn",
            str(dict(levels)),
        )
    )

    passes = sum(1 for r in checks if r[2] == "pass")
    warns = sum(1 for r in checks if r[2] == "warn")
    fails = sum(1 for r in checks if r[2] == "fail")
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02N Stage 3 NI country of birth",
        "**Script:** `validation.qa_people_g2_02n3_ni_birth_2026_12_01`",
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
            "- Ready: "
            + ("recommended" if fails == 0 else "not until fails cleared"),
            "- Caveat: NI only; census day 2021; ≠ E&W / Scotland stocks.",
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
