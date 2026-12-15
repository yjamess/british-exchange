"""Validation QA — People PE-G2-02C Home Office immigration system.

Read-only: checksums + sample vs Vis_01 / Asy_00a / Se_01. Does not edit People data.
"""

from __future__ import annotations

import csv
import zipfile
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from xml.etree import ElementTree as ET

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "home-office-immigration-system"
RAW_DIR = PEOPLE_DATA / INDICATOR / "raw/2026-12-01"
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02c_home_office_2026-12-01.md"

EXPECTED = {
    "visas-summary-sep-2026-tables.ods": (
        "fec9385c96f14e2bf91c66877bc8df4b12a722cbc3ca296a76c86c3e5562f83a"
    ),
    "asylum-summary-sep-2026-tables.ods": (
        "7dc6655d5f546c221f4f7910a84ffecc3a3dc4f9e3447adfcbe48e24450172f6"
    ),
    "settlement-summary-sep-2026-tables.ods": (
        "e86bfb33f1744aefac9a090d3631fc69d82991ff55999296140d000c755d88e6"
    ),
}

# YE September 2026 headlines from the published summaries.
SPOTS = [
    ("work_visa_grants", "2026-09-30", 229637.0),
    ("study_visa_grants", "2026-09-30", 338019.0),
    ("family_visa_grants", "2026-09-30", 55687.0),
    ("asylum_claims", "2026-09-30", 73589.0),
    ("settlement_grants", "2026-09-30", 240921.0),
]

NS = {
    "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
    "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
    "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
}


@dataclass(frozen=True)
class Row:
    value: float | None
    notes: str
    period_end: str
    geography_code: str
    observation_status: str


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
                    period_end=raw["period_end"],
                    geography_code=raw["geography_code"],
                    observation_status=raw.get("observation_status") or "",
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


def _ods_cell(path: Path, sheet: str, row_label: str, col_label: str) -> float:
    with zipfile.ZipFile(path) as zf:
        root = ET.fromstring(zf.read("content.xml"))
    table = next(
        t
        for t in root.findall(".//table:table", NS)
        if t.attrib.get(f"{{{NS['table']}}}name") == sheet
    )
    rows: list[list[str]] = []
    for tr in table.findall("table:table-row", NS):
        cells: list[str] = []
        for cell in tr.findall("table:table-cell", NS):
            repeat = int(cell.attrib.get(f"{{{NS['table']}}}number-columns-repeated", "1"))
            text_bits = [n.text or "" for n in cell.findall(".//text:p", NS)]
            val = cell.attrib.get(f"{{{NS['office']}}}value")
            if val is None:
                val = " ".join(text_bits).strip()
            else:
                val = str(val)
            if repeat > 40 and not val:
                continue
            for _ in range(min(repeat, 40)):
                cells.append(val)
        while cells and not cells[-1]:
            cells.pop()
        if any(c.strip() for c in cells):
            rows.append(cells)
    header = next(
        r
        for r in rows
        if r and r[0] in {"Visa type", "Year"}
        or (r and r[0].startswith("Date / As at the end"))
    )
    values = next(r for r in rows if r and r[0] == row_label)
    idx = header.index(col_label)
    return float(values[idx].replace(",", ""))


def main() -> None:
    checks: list[tuple[str, str, str, str]] = []

    digest_ok = True
    for name, expected in EXPECTED.items():
        digest = sha256_file(RAW_DIR / name)
        if digest != expected:
            digest_ok = False
            checks.append(("V1", f"Checksum {name}", "fail", digest[:16]))
    if digest_ok:
        checks.append(("V1", "Raw checksums (3 ODS)", "pass", "all match"))

    obs = load_curated(CURATED)
    checks.append(
        (
            "V2",
            "Row count",
            "pass" if len(obs) == 76 else "fail",
            f"{len(obs)} (expect 76)",
        )
    )

    by_key = {(_field(o.notes, "kind"), o.period_end): o for o in obs}
    spot_ok = True
    for kind, end, expected in SPOTS:
        got = by_key.get((kind, end))
        if got is None or got.value != expected:
            spot_ok = False
            checks.append(
                (
                    "V3",
                    f"Spot {kind} @{end}",
                    "fail",
                    f"got {None if got is None else got.value}",
                )
            )
    if spot_ok:
        checks.append(("V3", "YE Sep 2026 headlines", "pass", "5/5 match"))

    geos = {o.geography_code for o in obs}
    checks.append(
        (
            "V4",
            "UK geography only",
            "pass" if geos == {"K02000001"} else "fail",
            str(geos),
        )
    )

    kinds = Counter(_field(o.notes, "kind") for o in obs)
    expect_kinds = {
        "work_visa_grants",
        "study_visa_grants",
        "family_visa_grants",
        "asylum_claims",
        "settlement_grants",
    }
    checks.append(
        (
            "V5",
            "kind= coverage",
            "pass" if set(kinds) == expect_kinds else "fail",
            str(dict(kinds)),
        )
    )

    admin = all("measure_type=administrative" in o.notes for o in obs)
    checks.append(
        (
            "V6",
            "measure_type=administrative",
            "pass" if admin else "fail",
            "",
        )
    )

    period_types = Counter(_field(o.notes, "period_type") for o in obs)
    checks.append(
        (
            "V7",
            "period_type mix",
            "pass"
            if period_types.get("calendar") == 66
            and period_types.get("year_ending") == 10
            else "fail",
            str(dict(period_types)),
        )
    )

    # Independent re-read of Vis_01 Work visas YE Sep 2026.
    vis = _ods_cell(
        RAW_DIR / "visas-summary-sep-2026-tables.ods",
        "Vis_01",
        "Work visas",
        "Year ending September 2026",
    )
    curated_work = by_key[("work_visa_grants", "2026-09-30")].value
    checks.append(
        (
            "V8",
            "Independent Vis_01 Work YE Sep 2026",
            "pass" if vis == curated_work == 229637.0 else "fail",
            f"sheet={vis} curated={curated_work}",
        )
    )

    statuses = Counter(o.observation_status for o in obs)
    ye_prov = sum(
        1
        for o in obs
        if _field(o.notes, "period_type") == "year_ending"
        and o.observation_status == "provisional"
    )
    checks.append(
        (
            "V9",
            "YE periods marked provisional",
            "pass" if ye_prov == 10 else "warn",
            f"ye_provisional={ye_prov}; statuses={dict(statuses)}",
        )
    )

    passes = sum(1 for r in checks if r[2] == "pass")
    warns = sum(1 for r in checks if r[2] == "warn")
    fails = sum(1 for r in checks if r[2] == "fail")

    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02C Home Office immigration system",
        "**Script:** `validation.qa_people_g2_02c_home_office_2026_12_01`",
        "",
        "## Scope",
        f"- People file: `{INDICATOR}`",
        f"- Raw: `{RAW_DIR.relative_to(REPO_ROOT)}`",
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
            "- Caveat: administrative events ≠ ONS LTIM migration estimates.",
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
