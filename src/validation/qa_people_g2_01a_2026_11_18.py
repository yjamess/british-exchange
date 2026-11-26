"""Validation — People PE-G2-01A population packages (read-only).

Re-run: ``uv run python -m validation.qa_people_g2_01a_2026_11_18``

Does not edit ``data/people/``. Report:
``data/qa/qa_report_validation_people_g2_01a_2026-11-18.md``
"""

from __future__ import annotations

import csv
import json
import sys
from collections import Counter
from pathlib import Path

import openpyxl
import yaml

from britain_exchange.checksum import sha256_file
from britain_exchange.observation import CURATED_FIELDNAMES
from britain_exchange.paths import PEOPLE_DATA, QA_DATA, REGIONS_DATA

BULLETIN_MID2025 = {
    "K02000001": 69_483_900,
    "E92000001": 58_834_800,
    "W92000004": 3_175_200,
    "S92000003": 5_545_500,
    "N92000002": 1_928_400,
}
REQUIRED_NOTE_KEYS = ("boundary_version=", "sex=", "age=", "measurement_type=")
REPORT = QA_DATA / "qa_report_validation_people_g2_01a_2026-11-18.md"


def _check(results: list[tuple[str, str, str]], cid: str, ok: bool, notes: str) -> None:
    status = "pass" if ok else "fail"
    results.append((cid, status, notes))
    print(f"{cid}: {status} — {notes}")


def main() -> int:
    results: list[tuple[str, str, str]] = []

    # UK
    uk_base = PEOPLE_DATA / "uk-population-estimate"
    uk_man = yaml.safe_load((uk_base / "manifest.yaml").read_text(encoding="utf-8"))
    uk_raw = uk_base / uk_man["raw_evidence"][0]["path"]
    _check(results, "U1", uk_raw.is_file(), uk_man["raw_evidence"][0]["path"])
    _check(
        results,
        "U2",
        sha256_file(uk_raw) == uk_man["raw_evidence"][0]["checksum_sha256"],
        "checksum",
    )
    _check(results, "U3", uk_man.get("agent_owner") == "people", str(uk_man.get("agent_owner")))
    payload = json.loads(uk_raw.read_text(encoding="utf-8"))
    years = {
        int(r["year"]): float(str(r["value"]).replace(",", ""))
        for r in payload["years"]
    }
    with (uk_base / "curated/observations.csv").open(encoding="utf-8", newline="") as handle:
        uk_rows = list(csv.DictReader(handle))
    _check(
        results,
        "U5",
        bool(uk_rows) and tuple(uk_rows[0].keys()) == CURATED_FIELDNAMES,
        f"rows={len(uk_rows)}",
    )
    mism = [
        int(r["period_start"][:4])
        for r in uk_rows
        if abs(float(r["value"]) - years[int(r["period_start"][:4])]) > 0.01
    ]
    _check(results, "U6", not mism, f"mismatches={mism[:5] or 'none'}")
    uk25 = next(r for r in uk_rows if r["period_start"] == "2025-06-30")
    _check(
        results,
        "U7",
        abs(float(uk25["value"]) - BULLETIN_MID2025["K02000001"]) < 0.5,
        uk25["value"],
    )
    _check(results, "U8", uk25["observation_status"] == "provisional", uk25["observation_status"])
    _check(
        results,
        "U9",
        all(k in uk25["notes"] for k in REQUIRED_NOTE_KEYS),
        uk25["notes"][:80],
    )

    # Nations
    n_base = PEOPLE_DATA / "population-by-uk-nation"
    n_man = yaml.safe_load((n_base / "manifest.yaml").read_text(encoding="utf-8"))
    n_raw = n_base / n_man["raw_evidence"][0]["path"]
    _check(results, "N1", n_raw.is_file(), n_man["raw_evidence"][0]["path"])
    _check(
        results,
        "N2",
        sha256_file(n_raw) == n_man["raw_evidence"][0]["checksum_sha256"],
        "checksum",
    )
    _check(results, "N3", n_man.get("agent_owner") == "people", str(n_man.get("agent_owner")))
    _check(
        results,
        "N4",
        str(n_man.get("connector_module", "")).startswith("people."),
        str(n_man.get("connector_module")),
    )
    with n_raw.open(encoding="utf-8", newline="") as handle:
        raw_rows = list(csv.reader(handle))
    cdid = next(r for r in raw_rows if r and r[0] == "CDID")
    series_ids = cdid[1:]
    series_map = {
        "ENPOP": "E92000001",
        "WAPOP": "W92000004",
        "SCPOP": "S92000003",
        "NIPOP": "N92000002",
        "UKPOP": "K02000001",
    }
    raw_2025: dict[str, float] = {}
    for row in raw_rows:
        if not row or not str(row[0]).isdigit() or int(row[0]) != 2025:
            continue
        for idx, sid in enumerate(series_ids):
            if sid in series_map and idx + 1 < len(row) and row[idx + 1]:
                raw_2025[series_map[sid]] = float(str(row[idx + 1]).replace(",", ""))
    with (n_base / "curated/observations.csv").open(encoding="utf-8", newline="") as handle:
        n_rows = list(csv.DictReader(handle))
    _check(results, "N5", len(n_rows) == 275, f"rows={len(n_rows)}")
    cur_2025 = {
        r["geography_code"]: float(r["value"])
        for r in n_rows
        if r["period_start"] == "2025-06-30"
    }
    bad = [
        code
        for code, expected in BULLETIN_MID2025.items()
        if abs(cur_2025.get(code, -1) - expected) > 0.5
        or abs(raw_2025.get(code, -1) - expected) > 0.5
    ]
    _check(results, "N6", not bad, f"bad={bad or 'none'}")
    _check(
        results,
        "N7",
        abs(float(uk25["value"]) - cur_2025["K02000001"]) < 0.01,
        "UKPOP packs equal",
    )
    missing_notes = sum(
        1 for r in n_rows if not all(k in r["notes"] for k in REQUIRED_NOTE_KEYS)
    )
    _check(results, "N8", missing_notes == 0, f"missing={missing_notes}")
    reg = REGIONS_DATA / "population-by-uk-nation"
    reg_man = yaml.safe_load((reg / "manifest.yaml").read_text(encoding="utf-8"))
    _check(
        results,
        "N9",
        reg_man.get("agent_owner") == "people"
        and not (reg / "curated/observations.csv").is_file(),
        "regions pointer only",
    )
    _check(results, "N10", (reg / "README.md").is_file(), "transfer README")

    # Subnational
    s_base = PEOPLE_DATA / "subnational-population-estimate"
    s_man = yaml.safe_load((s_base / "manifest.yaml").read_text(encoding="utf-8"))
    _check(results, "S1", s_man.get("agent_owner") == "people", str(s_man.get("agent_owner")))
    ev_ok = True
    for ev in s_man["raw_evidence"]:
        path = s_base / ev["path"]
        if not path.is_file() or sha256_file(path) != ev["checksum_sha256"]:
            ev_ok = False
    _check(results, "S2", ev_ok, "MYE2+MYEB checksums")
    with (s_base / "curated/observations.csv").open(encoding="utf-8", newline="") as handle:
        s_rows = list(csv.DictReader(handle))
    _check(results, "S3", len(s_rows) == 5458, f"rows={len(s_rows)}")
    mye2 = s_base / "raw/2026-11-07/mye24tablesuk.xlsx"
    wb = openpyxl.load_workbook(mye2, data_only=True, read_only=True)
    ws = wb["MYE2 - Persons"]
    uk_mye2 = london = None
    for row in ws.iter_rows(min_row=1, values_only=True):
        if not row or row[0] is None:
            continue
        code = str(row[0]).strip()
        if code == "K02000001":
            uk_mye2 = float(row[3])
        elif code == "E12000007":
            london = float(row[3])
    wb.close()
    cur_uk_2024 = next(
        (
            float(r["value"])
            for r in s_rows
            if r["geography_code"] == "K02000001" and r["period_start"] == "2024-06-30"
        ),
        None,
    )
    _check(
        results,
        "S4",
        uk_mye2 is not None and cur_uk_2024 is not None and abs(uk_mye2 - cur_uk_2024) < 0.5,
        f"raw={uk_mye2} curated={cur_uk_2024}",
    )
    _check(results, "S5", london is not None and abs(london - 9_089_736) < 1, f"London={london}")
    bv2024: Counter[str] = Counter()
    missing = 0
    for row in s_rows:
        if not all(k in row["notes"] for k in REQUIRED_NOTE_KEYS):
            missing += 1
        if row["period_start"] == "2024-06-30":
            tag = next(
                (
                    part.split("=", 1)[1]
                    for part in row["notes"].split("; ")
                    if part.startswith("boundary_version=")
                ),
                "?",
            )
            bv2024[tag] += 1
    _check(results, "S6", missing == 0, f"missing note keys={missing}")
    _check(
        results,
        "S7",
        bv2024.get("LAD23", 0) == 0 and bv2024.get("LAD24", 0) > 0,
        dict(bv2024),
    )
    pack = json.loads((s_base / "curated/population.json").read_text(encoding="utf-8"))
    codes = {p["code"] for p in pack["places"]}
    _check(results, "S8", "E08000016" in codes and "E08000019" in codes, "predecessors present")
    _check(
        results,
        "S9",
        "E08000038" not in codes and "E08000039" not in codes,
        "LAD25 absent",
    )
    caveat = str(s_man.get("caveats") or "")
    _check(
        results,
        "S10",
        "unavailable" in caveat.casefold() and "E08000038" in caveat,
        "manifest honesty",
    )

    summary = Counter(status for _, status, _ in results)
    print("SUMMARY", dict(summary))
    print("Report:", REPORT)
    print("Report already filed by Validation agent; re-run confirms numbers.")
    return 0 if summary.get("fail", 0) == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
