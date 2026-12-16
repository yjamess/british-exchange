"""Validation QA — People PE-G2-02K Census year of arrival (TS015).

Read-only: checksum + bulletin spots. Does not edit People data.
"""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "census-year-of-arrival"
EXPECTED_CHECKSUM = (
    "316e76f562fdb0098d72609991e4befc90832658ed59a485ca628c16a12381df"
)
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-01/census2021-ts015.zip"
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02k_census_yoa_2026-12-01.md"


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
    # 343 places × 16 kinds (13 published + non_uk_born + 2 derived sums)
    expect_n = 5488
    checks.append(
        (
            "V2",
            "Row count",
            "pass" if len(obs) == expect_n else "fail",
            f"{len(obs)} (expect {expect_n} = 343 places × 16 kinds)",
        )
    )

    by_key = {(o.geography_code, _field(o.notes, "kind")): o for o in obs}
    ew_total = by_key[("K04000001", "total")].value
    ew_uk = by_key[("K04000001", "born_in_uk")].value
    ew_non = by_key[("K04000001", "non_uk_born")].value
    ew_2021 = by_key[("K04000001", "2020_2021")].value
    ew_1719 = by_key[("K04000001", "2017_2019")].value
    ew_recent = by_key[("K04000001", "arrived_2017_onwards")].value
    ok = (
        ew_total == 59_597_542.0
        and ew_uk == 49_579_570.0
        and ew_non == 10_017_972.0
        and ew_2021 == 679_592.0
        and ew_1719 == 1_434_823.0
        and ew_recent == (679_592.0 + 1_434_823.0)
    )
    checks.append(
        (
            "V3",
            "E&W bulletin / table totals",
            "pass" if ok else "fail",
            (
                f"total={ew_total} uk={ew_uk} non_uk={ew_non} "
                f"2020_21={ew_2021} recent={ew_recent}"
            ),
        )
    )

    derived_ok = all(
        (by_key[(code, "non_uk_born")].value or 0)
        == (by_key[(code, "total")].value or 0)
        - (by_key[(code, "born_in_uk")].value or 0)
        for code in {o.geography_code for o in obs}
    )
    checks.append(
        (
            "V4",
            "non_uk_born = total − born_in_uk",
            "pass" if derived_ok else "fail",
            "",
        )
    )

    sum_ok = all(
        (by_key[(code, "arrived_2017_onwards")].value or 0)
        == (by_key[(code, "2017_2019")].value or 0)
        + (by_key[(code, "2020_2021")].value or 0)
        for code in {o.geography_code for o in obs}
    )
    checks.append(
        (
            "V5",
            "arrived_2017_onwards = 2017_2019 + 2020_2021",
            "pass" if sum_ok else "fail",
            "",
        )
    )

    stock = all("measure_type=stock" in o.notes for o in obs)
    checks.append(("V6", "measure_type=stock", "pass" if stock else "fail", ""))

    boundary = all("boundary_version=census2021" in o.notes for o in obs)
    checks.append(
        (
            "V7",
            "boundary_version=census2021",
            "pass" if boundary else "fail",
            "",
        )
    )

    levels = Counter(_field(o.notes, "geo_level") for o in obs)
    checks.append(
        (
            "V8",
            "geo_level coverage",
            "pass"
            if levels.get("la") == 5296
            and levels.get("region") == 144
            and levels.get("country") == 48
            else "warn",
            str(dict(levels)),
        )
    )

    uk_codes = {o.geography_code for o in obs if o.geography_code.startswith("K02")}
    checks.append(
        (
            "V9",
            "No UK K02 (E&W stock only)",
            "pass" if not uk_codes else "fail",
            str(uk_codes),
        )
    )

    passes = sum(1 for r in checks if r[2] == "pass")
    warns = sum(1 for r in checks if r[2] == "warn")
    fails = sum(1 for r in checks if r[2] == "fail")

    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02K Census year of arrival",
        "**Script:** `validation.qa_people_g2_02k_census_yoa_2026_12_01`",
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
            "- Caveat: stocks ≠ LTIM; arrival year ≠ flow for that year; E&W only.",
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
