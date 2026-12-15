"""ONS Families and households UK (LFS Q2) — 2025 release.

Approach (plain language):
1. Pin ``familiesandhouseholdsuk2025.xlsx`` (17 April 2026).
2. Read Table 7 (household type), Table 5 (size + average), Table 1
   (family type) UK estimate columns for 1996–2025.
3. Convert thousand-scaled counts to absolute households/families;
   keep average household size as published.

These are LFS survey estimates with sampling uncertainty — not Census
stocks and not dwelling counts (Housing owns tenure/stock).

See https://docs.python.org/3/library/pathlib.html and
docs/handover-people-03-households.md.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "families-and-households"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/"
    "birthsdeathsandmarriages/families/datasets/"
    "familiesandhouseholdsfamiliesandhouseholds/current"
)
PINNED_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
    "birthsdeathsandmarriages/families/datasets/"
    "familiesandhouseholdsfamiliesandhouseholds/current/"
    "familiesandhouseholdsuk2025.xlsx"
)
PINNED_RAW = "raw/2026-12-01/familiesandhouseholdsuk2025.xlsx"
OFFICIAL_RELEASE_DATE = "2026-04-17"
SOURCE_VERSION = "Families and households UK 2025 (LFS Q2, Apr 2026)"
EXPECTED_CHECKSUM = (
    "a89eaa3d7f519bfa949c7cfa12f531b8c7a86c704adcb70e81f49567ae724a91"
)
UK_CODE = "K02000001"
UK_LABEL = "United Kingdom"
NOTION_URL = "https://app.notion.com/p/42965471768581e58196d2e26daed20f"

_EST_RE = re.compile(r"^(\d{4}) Estimate$")

# sheet → (row label exact match → kind, unit_scale)
# unit_scale 1000 = published thousands → absolute; 1 = keep as published
TABLE_SPECS: dict[str, tuple[tuple[str, str, float, str], ...]] = {
    "7": (
        ("All households", "all_households", 1000.0, "households"),
        ("One person households", "one_person", 1000.0, "households"),
        ("Two or more unrelated adults [note 10]", "unrelated_adults", 1000.0, "households"),
        (
            "One family households [note 4] [note 11]",
            "one_family",
            1000.0,
            "households",
        ),
        ("Multi-family households [note 4] [note 11]", "multi_family", 1000.0, "households"),
        ("Couple", "couple_household", 1000.0, "households"),
        ("Lone parent [note 8]", "lone_parent_household", 1000.0, "households"),
    ),
    "5": (
        ("All households", "all_households_size_table", 1000.0, "households"),
        ("One person", "size_one", 1000.0, "households"),
        ("Two people", "size_two", 1000.0, "households"),
        ("Three people", "size_three", 1000.0, "households"),
        ("Four people", "size_four", 1000.0, "households"),
        ("Five people", "size_five", 1000.0, "households"),
        ("Six or more people", "size_six_plus", 1000.0, "households"),
        (
            "Average household size (number of people)",
            "average_household_size",
            1.0,
            "people per household",
        ),
    ),
    "1": (
        ("All families", "all_families", 1000.0, "families"),
        ("Married couple family [note 2]", "married_couple", 1000.0, "families"),
        ("Civil partner couple family [note 1]", "civil_partner_couple", 1000.0, "families"),
        ("Opposite-sex cohabiting couple family", "cohabiting_opposite_sex", 1000.0, "families"),
        ("Same-sex cohabiting couple family ", "cohabiting_same_sex", 1000.0, "families"),
        ("Lone parent family [note 8]", "lone_parent_family", 1000.0, "families"),
        ("Lone mother family [note 8]", "lone_mother_family", 1000.0, "families"),
        ("Lone father family [note 8]", "lone_father_family", 1000.0, "families"),
    ),
}


def _year_columns(header: tuple[object, ...]) -> list[tuple[int, int]]:
    out: list[tuple[int, int]] = []
    for idx, cell in enumerate(header):
        if not isinstance(cell, str):
            continue
        match = _EST_RE.match(cell.strip())
        if match:
            out.append((idx, int(match.group(1))))
    return out


def _notes(*, kind: str, unit: str, sheet: str) -> str:
    return (
        f"series=FH-LFS; kind={kind}; unit={unit}; table={sheet}; "
        "geo_level=country; measure_type=survey; source=LFS_Q2"
    )


def parse_families_and_households(path: Path) -> list[Observation]:
    wb = load_workbook(path, read_only=True, data_only=True)
    observations: list[Observation] = []
    try:
        for sheet, rows_spec in TABLE_SPECS.items():
            ws = wb[sheet]
            rows = list(ws.iter_rows(values_only=True))
            header_idx = next(
                i for i, r in enumerate(rows) if r and isinstance(r[0], str) and "Number of" in r[0]
            )
            header = rows[header_idx]
            year_cols = _year_columns(tuple(header))
            by_label = {
                str(r[0]).strip(): r
                for r in rows[header_idx + 1 :]
                if r and r[0] is not None
            }
            for label, kind, scale, unit in rows_spec:
                row = by_label.get(label.strip())
                if row is None:
                    raise KeyError(f"Missing row {label!r} on sheet {sheet}")
                for col_idx, year in year_cols:
                    raw = row[col_idx] if col_idx < len(row) else None
                    if raw is None or raw == "":
                        continue
                    if isinstance(raw, str):
                        text = raw.strip()
                        # ONS symbols: [z] not applicable, [c] confidential, etc.
                        if not text or text.startswith("["):
                            continue
                        try:
                            number = float(text.replace(",", ""))
                        except ValueError:
                            continue
                    else:
                        number = float(raw)
                    value = number * scale
                    observations.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=f"{year}-01-01",
                            period_end=f"{year}-12-31",
                            geography_code=UK_CODE,
                            geography_label=UK_LABEL,
                            value=value,
                            unit=unit,
                            observation_status="final",
                            source_version=SOURCE_VERSION,
                            notes=_notes(kind=kind, unit=unit, sheet=sheet),
                        )
                    )
    finally:
        wb.close()
    if not observations:
        raise ValueError("No families-and-households observations parsed")
    observations.sort(key=lambda o: (o.notes, o.period_end))
    return observations


class FamiliesAndHouseholdsConnector(Connector):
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
            title="Families and households (UK LFS)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="Families and households UK 2025",
            geography="United Kingdom (LFS household dataset)",
            frequency="annual",
            unit="households / families / people per household",
            definition=(
                "Labour Force Survey estimates of UK households by type and "
                "size, and families by family type, for calendar years "
                "1996–2025 (Q2 reference). Survey estimates with sampling "
                "uncertainty — not census stocks or dwelling counts."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.families_and_households",
            curated_path="curated/observations.csv",
            update_cadence="annual (Families and households bulletin)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse Tables 1, 5 and 7 estimate columns. Counts published "
                "in thousands are scaled ×1000. kind= dims; measure_type=survey."
            ),
            caveats=(
                "LFS sample uncertainty (CV/CI in source workbook). Household ≠ "
                "family ≠ dwelling. Northern Ireland country tables are not in "
                "the sister regional files for recent years — UK total still "
                "includes NI households in this workbook. Do not splice with "
                "Census 2021 stocks without labelling."
            ),
            revision_notes=(
                f"Pinned 2025 edition released {OFFICIAL_RELEASE_DATE}."
            ),
            related_indicator_ids=[
                "total-fertility-rate-england-wales",
                "concealed-households",
            ],
            status_note=(
                "Ready. Validation passed 2026-12-01 (8 pass / 0 warn / 0 fail); "
                "loaded to Postgres as release 361 (680 observations). "
                "Bulletin: https://www.ons.gov.uk/peoplepopulationandcommunity/"
                "birthsdeathsandmarriages/families/bulletins/"
                "familiesandhouseholds/2025"
            ),
        )

    def ensure_pins(self) -> list[RawEvidence]:
        path = self.data_root / PINNED_RAW
        if path.is_file():
            digest = sha256_file(path)
            if digest != EXPECTED_CHECKSUM:
                raise RuntimeError(
                    f"Checksum mismatch for {path}: expected "
                    f"{EXPECTED_CHECKSUM}, got {digest}"
                )
            return [
                RawEvidence(
                    path=PINNED_RAW,
                    retrieved_at=datetime.now(timezone.utc).isoformat(),
                    checksum_sha256=digest,
                    content_type=(
                        "application/vnd.openxmlformats-officedocument."
                        "spreadsheetml.sheet"
                    ),
                    official_release_date=OFFICIAL_RELEASE_DATE,
                    source_url=PINNED_URL,
                )
            ]
        result = self.fetch_url(
            PINNED_URL,
            PINNED_RAW,
            official_release_date=OFFICIAL_RELEASE_DATE,
        )
        digest = sha256_file(result.path)
        if digest != EXPECTED_CHECKSUM:
            raise RuntimeError(
                f"Downloaded checksum {digest} != expected {EXPECTED_CHECKSUM}"
            )
        return [result.evidence]

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_families_and_households(self.data_root / PINNED_RAW)


def main() -> None:
    connector = FamiliesAndHouseholdsConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    def pick(kind: str, year: int) -> float | None:
        end = f"{year}-12-31"
        for o in observations:
            if f"kind={kind};" in o.notes and o.period_end == end:
                return o.value
        return None

    checks = [
        ("all_households", 2025, 29_003_000.0),
        ("one_person", 2025, 8_570_000.0),
        ("one_family", 2025, 19_376_000.0),
        ("average_household_size", 2025, 2.36),
        ("all_families", 2025, 19_880_000.0),
    ]
    for kind, year, expected in checks:
        got = pick(kind, year)
        if got != expected:
            raise SystemExit(f"QA fail {kind} {year}: got {got}, expected {expected}")
    share = 100.0 * (pick("one_person", 2025) or 0) / (pick("all_households", 2025) or 1)
    print(f"observations: {len(observations)}")
    print(f"UK households 2025: {pick('all_households', 2025):,.0f}")
    print(f"one-person share: {share:.1f}%")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
