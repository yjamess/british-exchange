"""Validation QA — People PE-G2-02J Census passports held (TS005).

Read-only: checksum + bulletin spots. Does not edit People data.
"""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "census-passports-held"
EXPECTED_CHECKSUM = (
    "7e268e09d277ee8f661ddfd97c87d06a437b85378bd8b359ea6551f989b406be"
)
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-01/census2021-ts005.zip"
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02j_census_passports_2026-12-01.md"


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
    # 3 countries + 9 regions + 331 LTLA × 13 kinds = 4,459
    expect_n = 4459
    checks.append(
        (
            "V2",
            "Row count",
            "pass" if len(obs) == expect_n else "fail",
            f"{len(obs)} (expect {expect_n} = 343 places × 13 kinds)",
        )
    )

    by_key = {(o.geography_code, _field(o.notes, "kind")): o for o in obs}
    ew_total = by_key[("K04000001", "total")].value
    ew_uk = by_key[("K04000001", "uk")].value
    ew_none = by_key[("K04000001", "no_passport")].value
    ew_non = by_key[("K04000001", "non_uk")].value
    ew_pl = by_key[("K04000001", "poland")].value
    ok = (
        ew_total == 59_597_538.0
        and ew_uk == 45_688_445.0
        and ew_none == 8_019_680.0
        and ew_non == 5_889_413.0
        and ew_pl == 760_146.0
    )
    share = 100.0 * (ew_non or 0) / ew_total if ew_total else 0.0
    none_share = 100.0 * (ew_none or 0) / ew_total if ew_total else 0.0
    checks.append(
        (
            "V3",
            "E&W bulletin totals",
            "pass" if ok and abs(share - 9.9) < 0.05 and abs(none_share - 13.5) < 0.05 else "fail",
            (
                f"total={ew_total} uk={ew_uk} none={ew_none} non_uk={ew_non} "
                f"poland={ew_pl} share={share:.2f}% none_share={none_share:.2f}%"
            ),
        )
    )

    derived_ok = all(
        (by_key[(code, "non_uk")].value or 0)
        == (by_key[(code, "total")].value or 0)
        - (by_key[(code, "uk")].value or 0)
        - (by_key[(code, "no_passport")].value or 0)
        for code in {o.geography_code for o in obs}
    )
    checks.append(
        (
            "V4",
            "non_uk = total − uk − no_passport",
            "pass" if derived_ok else "fail",
            "",
        )
    )

    stock = all("measure_type=stock" in o.notes for o in obs)
    checks.append(("V5", "measure_type=stock", "pass" if stock else "fail", ""))

    boundary = all("boundary_version=census2021" in o.notes for o in obs)
    checks.append(
        (
            "V6",
            "boundary_version=census2021",
            "pass" if boundary else "fail",
            "",
        )
    )

    levels = Counter(_field(o.notes, "geo_level") for o in obs)
    checks.append(
        (
            "V7",
            "geo_level coverage",
            "pass"
            if levels.get("la") == 4303
            and levels.get("region") == 117
            and levels.get("country") == 39
            else "warn",
            str(dict(levels)),
        )
    )

    uk_codes = {o.geography_code for o in obs if o.geography_code.startswith("K02")}
    checks.append(
        (
            "V8",
            "No UK K02 (E&W stock only)",
            "pass" if not uk_codes else "fail",
            str(uk_codes),
        )
    )

    london = by_key.get(("E12000007", "non_uk"))
    checks.append(
        (
            "V9",
            "London non-UK passport present",
            "pass" if london and london.value and london.value > 500_000 else "fail",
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
        "**Package:** People PE-G2-02J Census passports held",
        "**Script:** `validation.qa_people_g2_02j_census_passports_2026_12_01`",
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
            "- Caveat: stocks ≠ LTIM; passport ≠ nationality; E&W only.",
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
