"""Home Office immigration system headlines (YE September 2026 summaries).

Approach (plain language):
1. Pin three small summary ODS workbooks (visas, asylum, settlement).
2. Parse Vis_01 / Asy_00a / Se_01 headline rows into one indicator with
   ``kind=`` dims (work / study / family visa grants, asylum claims,
   asylum initial decisions / grants / refusals / awaiting, settlement
   grants).
3. Keep calendar-year and year-ending September columns as
   ``period_type=calendar|year_ending``. Skip change / % change columns.

These are administrative events — not ONS LTIM migration estimates.

ODS files are zip+XML; parse with the standard library
(https://docs.python.org/3/library/zipfile.html,
https://docs.python.org/3/library/xml.etree.elementtree.html).
"""

from __future__ import annotations

import re
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence
from xml.etree import ElementTree as ET

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation, ObservationStatus
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "home-office-immigration-system"
UNIT = "persons (administrative events)"
SOURCE_LANDING = (
    "https://www.gov.uk/government/statistical-data-sets/"
    "immigration-system-statistics-data-tables"
)
RELEASE_LANDING = (
    "https://www.gov.uk/government/statistics/"
    "immigration-system-statistics-year-ending-september-2026"
)
OFFICIAL_RELEASE_DATE = "2026-11-26"
SOURCE_VERSION = "Immigration system statistics YE Sep 2026 (Nov 2026)"
UK_CODE = "K02000001"
UK_LABEL = "United Kingdom"
NOTION_URL = "https://app.notion.com/42965471768581d2a651d2a789e6f455"
RAW_DIR = "raw/2026-12-01"

NS = {
    "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
    "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
    "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
}

# relative filename → (download URL, locked SHA-256)
PINNED: dict[str, tuple[str, str]] = {
    "visas-summary-sep-2026-tables.ods": (
        "https://assets.publishing.service.gov.uk/media/"
        "6afd7fb1df17de35d3a44e69/visas-summary-sep-2026-tables.ods",
        "fec9385c96f14e2bf91c66877bc8df4b12a722cbc3ca296a76c86c3e5562f83a",
    ),
    "asylum-summary-sep-2026-tables.ods": (
        "https://assets.publishing.service.gov.uk/media/"
        "6afd7ccf2ee8ec8187b5700c/asylum-summary-sep-2026-tables.ods",
        "7dc6655d5f546c221f4f7910a84ffecc3a3dc4f9e3447adfcbe48e24450172f6",
    ),
    "settlement-summary-sep-2026-tables.ods": (
        "https://assets.publishing.service.gov.uk/media/"
        "6b06ff961467fac8f01bd6fc/settlement-summary-sep-2026-tables.ods",
        "e86bfb33f1744aefac9a090d3631fc69d82991ff55999296140d000c755d88e6",
    ),
}


def _ods_rows(path: Path, sheet: str) -> list[list[str]]:
    with zipfile.ZipFile(path) as zf:
        root = ET.fromstring(zf.read("content.xml"))
    table = next(
        (
            t
            for t in root.findall(".//table:table", NS)
            if t.attrib.get(f"{{{NS['table']}}}name") == sheet
        ),
        None,
    )
    if table is None:
        raise ValueError(f"Sheet {sheet!r} not found in {path.name}")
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
    return rows


def _parse_number(raw: str) -> float | None:
    text = raw.strip()
    if not text or text in {"z", ":", "..", "-"}:
        return None
    if text.endswith("%"):
        return None
    return float(text.replace(",", ""))


_YE_SEP_RE = re.compile(r"^Year ending September (\d{4})$", re.I)
_CAL_RE = re.compile(r"^(\d{4})$")


def _period_bounds(label: str) -> tuple[str, str, str, ObservationStatus] | None:
    ye = _YE_SEP_RE.match(label)
    if ye:
        y = int(ye.group(1))
        return f"{y - 1}-10-01", f"{y}-09-30", "year_ending", "provisional"
    cal = _CAL_RE.match(label)
    if cal:
        y = int(cal.group(1))
        # Settlement notes: Q1 2026 onwards provisional. Calendar years ≤2025 final.
        status: ObservationStatus = "provisional" if y >= 2026 else "final"
        return f"{y}-01-01", f"{y}-12-31", "calendar", status
    return None


def _emit_row_series(
    *,
    header: list[str],
    values: list[str],
    kind: str,
    event: str,
    unit: str = UNIT,
) -> list[Observation]:
    out: list[Observation] = []
    for label, raw in zip(header[1:], values[1:], strict=False):
        if label.lower().startswith("change") or "percentage" in label.lower():
            continue
        bounds = _period_bounds(label)
        if bounds is None:
            continue
        start, end, period_type, status = bounds
        value = _parse_number(raw)
        out.append(
            Observation(
                indicator_id=INDICATOR_ID,
                period_start=start,
                period_end=end,
                geography_code=UK_CODE,
                geography_label=UK_LABEL,
                value=value,
                unit=unit,
                observation_status=status,
                source_version=SOURCE_VERSION,
                notes=(
                    f"series=HO-ISS; kind={kind}; event={event}; "
                    f"period_type={period_type}; measure_type=administrative; "
                    f"period_label={label}"
                ),
            )
        )
    return out


def parse_home_office_summaries(raw_dir: Path) -> list[Observation]:
    visas = _ods_rows(raw_dir / "visas-summary-sep-2026-tables.ods", "Vis_01")
    asylum = _ods_rows(raw_dir / "asylum-summary-sep-2026-tables.ods", "Asy_00a")
    settlement = _ods_rows(
        raw_dir / "settlement-summary-sep-2026-tables.ods", "Se_01"
    )

    visa_header = next(r for r in visas if r and r[0] == "Visa type")
    by_visa = {r[0]: r for r in visas if r}
    asy_header = next(
        r for r in asylum if r and r[0].startswith("Date / As at the end")
    )
    by_asy = {r[0]: r for r in asylum if r}
    se_header = next(r for r in settlement if r and r[0] == "Year")
    by_se = {r[0]: r for r in settlement if r}

    observations: list[Observation] = []
    observations.extend(
        _emit_row_series(
            header=visa_header,
            values=by_visa["Work visas"],
            kind="work_visa_grants",
            event="grant",
        )
    )
    observations.extend(
        _emit_row_series(
            header=visa_header,
            values=by_visa["Study visas"],
            kind="study_visa_grants",
            event="grant",
        )
    )
    observations.extend(
        _emit_row_series(
            header=visa_header,
            values=by_visa["Family visas"],
            kind="family_visa_grants",
            event="grant",
        )
    )
    asy_rows: tuple[tuple[str, str, str, str], ...] = (
        ("People claiming asylum", "asylum_claims", "claim", UNIT),
        (
            "People receiving initial decisions",
            "asylum_initial_decisions",
            "decision",
            UNIT,
        ),
        (
            "Grants of protection or other leave",
            "asylum_grants",
            "grant",
            UNIT,
        ),
        ("Refusals", "asylum_refusals", "refusal", UNIT),
        (
            "People awaiting an initial decision",
            "asylum_awaiting",
            "awaiting",
            UNIT,
        ),
        (
            "Grant rate at initial decision",
            "asylum_grant_rate",
            "rate",
            "proportion (0–1, initial decision grant rate)",
        ),
    )
    for row_name, kind, event, unit in asy_rows:
        observations.extend(
            _emit_row_series(
                header=asy_header,
                values=by_asy[row_name],
                kind=kind,
                event=event,
                unit=unit,
            )
        )
    observations.extend(
        _emit_row_series(
            header=se_header,
            values=by_se["Total Grants of settlement"],
            kind="settlement_grants",
            event="grant",
        )
    )
    if not observations:
        raise ValueError("No Home Office observations parsed")
    observations.sort(key=lambda o: (o.notes, o.period_end))
    return observations


class HomeOfficeImmigrationSystemConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(
            data_root or (PEOPLE_DATA / INDICATOR_ID),
            timeout_s=120.0,
        )

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Home Office immigration system headlines",
            sector="people-society",
            publisher="Home Office",
            source_url=SOURCE_LANDING,
            series_id="ISS Vis_01 / Asy_00a / Se_01 (YE Sep 2026)",
            geography="United Kingdom (administrative)",
            frequency="annual (+ YE September)",
            unit=UNIT,
            definition=(
                "Home Office administrative headlines: entry-clearance visa grants "
                "(work, study, family); asylum claims, initial decisions, grants "
                "of protection or other leave, refusals, people awaiting a "
                "decision, and grant rate; and grants of settlement. Calendar "
                "years and year-ending September periods as published. Not "
                "long-term international migration estimates."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.home_office_immigration_system",
            curated_path="curated/observations.csv",
            update_cadence="quarterly (Immigration system statistics)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse Vis_01 work/study/family grant rows; Asy_00a claims, "
                "initial decisions, grants, refusals, awaiting, grant rate; "
                "Se_01 total settlement grants. "
                "kind= + period_type=calendar|year_ending in notes."
            ),
            caveats=(
                "Administrative events ≠ ONS LTIM. Visa grants are not arrivals; "
                "asylum claims are not grants of protection; initial-decision "
                "grants exclude later appeal grants; grant rate is main "
                "applicants only (excludes withdrawals). Settlement is "
                "indefinite leave, not an immigration flow. Calendar and "
                "year-ending columns must not be mixed without labelling."
            ),
            revision_notes=(
                f"Pinned YE September 2026 summaries released "
                f"{OFFICIAL_RELEASE_DATE}."
            ),
            related_indicator_ids=[
                "long-term-international-immigration",
                "long-term-international-net-migration",
            ],
            status_note=f"Release page: {RELEASE_LANDING}",
        )

    def ensure_pins(self) -> list[RawEvidence]:
        evidence: list[RawEvidence] = []
        for name, (url, expected) in PINNED.items():
            rel = f"{RAW_DIR}/{name}"
            path = self.data_root / rel
            if path.is_file():
                digest = sha256_file(path)
            else:
                result = self.fetch_url(
                    url, rel, official_release_date=OFFICIAL_RELEASE_DATE
                )
                digest = result.evidence.checksum_sha256
            if digest != expected:
                raise RuntimeError(
                    f"Checksum mismatch for {name}: expected {expected}, got {digest}"
                )
            evidence.append(
                RawEvidence(
                    path=rel,
                    retrieved_at=datetime.now(timezone.utc).isoformat(),
                    checksum_sha256=digest,
                    content_type=(
                        "application/vnd.oasis.opendocument.spreadsheet"
                    ),
                    official_release_date=OFFICIAL_RELEASE_DATE,
                    source_url=url,
                )
            )
        return evidence

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_home_office_summaries(self.data_root / RAW_DIR)


def main() -> None:
    connector = HomeOfficeImmigrationSystemConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    def pick(kind: str, end: str) -> float | None:
        for o in observations:
            if f"kind={kind}" in o.notes and o.period_end == end:
                return o.value
        return None

    checks = [
        ("work_visa_grants", "2026-09-30", 229637.0),
        ("study_visa_grants", "2026-09-30", 338019.0),
        ("family_visa_grants", "2026-09-30", 55687.0),
        ("asylum_claims", "2026-09-30", 73589.0),
        ("asylum_initial_decisions", "2026-09-30", 95927.0),
        ("asylum_grants", "2026-09-30", 34891.0),
        ("asylum_refusals", "2026-09-30", 61036.0),
        ("asylum_awaiting", "2026-09-30", 40887.0),
        ("asylum_grant_rate", "2026-09-30", 0.378007721606198),
        ("settlement_grants", "2026-09-30", 240921.0),
    ]
    for kind, end, expected in checks:
        got = pick(kind, end)
        if got != expected:
            raise SystemExit(f"QA fail {kind} {end}: got {got}, expected {expected}")
    print(f"observations: {len(observations)}")
    for kind, end, _ in checks:
        print(f"  {kind} @{end} = {pick(kind, end)}")
    for ev in evidence:
        print(f"checksum {Path(ev.path).name} {ev.checksum_sha256}")


if __name__ == "__main__":
    main()
