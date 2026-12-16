"""Validation — People PE-G2-01F total fertility rate E&W (read-only).

Re-run: ``uv run python -m validation.qa_people_g2_01f_tfr_2026_11_28``
"""

from __future__ import annotations

import csv
import sys
from pathlib import Path

import yaml

from britain_exchange.checksum import sha256_file
from britain_exchange.observation import CURATED_FIELDNAMES
from britain_exchange.paths import PEOPLE_DATA, QA_DATA

INDICATOR_ID = "total-fertility-rate-england-wales"
BASE = PEOPLE_DATA / INDICATOR_ID
REPORT = QA_DATA / "qa_report_people_g2_01f_tfr_2026-11-28.md"
BULLETIN_TFR_2025 = {
    "England, Wales and elsewhere": 1.39,
    "England and Wales": 1.39,
    "England": 1.39,
    "Wales": 1.33,
}


def _check(results: list[tuple[str, str, str]], cid: str, ok: bool, notes: str) -> None:
    status = "pass" if ok else "fail"
    results.append((cid, status, notes))
    print(f"{cid}: {status} — {notes}")


def _kind(notes: str) -> str:
    for part in notes.split("; "):
        if part.startswith("kind="):
            return part.split("=", 1)[1]
    return ""


def main() -> int:
    results: list[tuple[str, str, str]] = []
    man = yaml.safe_load((BASE / "manifest.yaml").read_text(encoding="utf-8"))
    raw = BASE / man["raw_evidence"][0]["path"]
    _check(results, "T1", raw.is_file(), man["raw_evidence"][0]["path"])
    _check(
        results,
        "T2",
        sha256_file(raw) == man["raw_evidence"][0]["checksum_sha256"],
        "checksum",
    )
    _check(results, "T3", man.get("agent_owner") == "people", str(man.get("agent_owner")))

    with (BASE / "curated/observations.csv").open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    _check(
        results,
        "T4",
        bool(rows) and tuple(rows[0].keys()) == CURATED_FIELDNAMES,
        f"rows={len(rows)}",
    )

    hist = [
        r
        for r in rows
        if r["geography_label"] == "England, Wales and elsewhere" and _kind(r["notes"]) == "tfr"
    ]
    years = sorted(int(r["period_start"][:4]) for r in hist)
    _check(results, "T5", years[:1] == [1938] and years[-1:] == [2025], f"{years[0]}–{years[-1]} n={len(years)}")
    _check(results, "T6", len(years) == len(set(years)), "unique years")

    asfr_2025 = next(r for r in hist if r["period_start"].startswith("2025"))
    _check(
        results,
        "T7",
        abs(float(asfr_2025["value"]) - 1.39) <= 0.02,
        f"ASFR-derived EWE 2025={asfr_2025['value']} vs bulletin 1.39",
    )

    for label, target in BULLETIN_TFR_2025.items():
        pub = [
            r
            for r in rows
            if r["geography_label"] == label
            and _kind(r["notes"]) == "tfr_published"
            and r["period_start"].startswith("2025")
        ]
        ok = len(pub) == 1 and abs(float(pub[0]["value"]) - target) < 0.005
        _check(
            results,
            f"T8-{label[:3]}",
            ok,
            f"{label} published={pub[0]['value'] if pub else None} vs {target}",
        )

    bad = [
        r["period_start"]
        for r in rows
        if "period_fertility=true" not in r["notes"]
        or "completed_family_size=false" not in r["notes"]
        or "kind=" not in r["notes"]
    ]
    _check(results, "T9", not bad, f"missing fertility dims={bad[:3] or 'none'}")

    # Not UK
    uk = [r for r in rows if r["geography_code"] == "K02000001"]
    _check(results, "T10", not uk, "no UK geography rows")

    passes = sum(1 for _, s, _ in results if s == "pass")
    fails = sum(1 for _, s, _ in results if s == "fail")
    lines = [
        "# QA report — total-fertility-rate-england-wales — 2026-11-28",
        "",
        "**Owner:** Validation (read-only)",
        f"**Package:** `data/people/{INDICATOR_ID}/`",
        f"**Script:** `validation.qa_people_g2_01f_tfr_2026_11_28`",
        "",
        "## Checks",
        "",
        "| ID | Result | Notes |",
        "| --- | --- | --- |",
    ]
    for cid, status, notes in results:
        lines.append(f"| {cid} | **{status}** | {notes} |")
    lines.extend(
        [
            "",
            "## Summary",
            "",
            f"- **{passes} pass / 0 warn / {fails} fail**",
            "- Period TFR only; Generations Notes must say not completed family size.",
            "- Long series is England, Wales and elsewhere (ASFR-derived); 2025 country spots from Table_1.",
            "",
        ]
    )
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {REPORT} ({passes} pass / {fails} fail)")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
