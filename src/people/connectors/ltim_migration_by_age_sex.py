"""ONS LTIM Tables 7a–7d — migration by age and sex.

Approach (plain language):
1. Reuse the shared YE Jun 2026 provisional workbook.
2. Read sheets ``7a`` (British), ``7b`` (EU+ visa), ``7c`` (EU settled),
   ``7d`` (non-EU+). Header cells are ``Sex | Age band``.
3. Emit one observation per period, flow, nationality group, sex and age.

Run::

    uv run python -m people.connectors.ltim_migration_by_age_sex
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA
from people.connectors.ltim_table1 import (
    EXPECTED_CHECKSUM,
    PERIOD_RE,
    REVISION_NOTES,
    SHEET_LABEL_TO_KEY,
    SOURCE_LANDING,
    SOURCE_VERSION,
    STATUS_NOTE,
    UK_CODE,
    UK_LABEL,
    _first_line,
    _observation_status,
    _require_number,
    _revision_token,
    _year_ending_bounds,
    canonical_workbook_path,
    ensure_canonical_pin,
    install_pin,
    make_evidence,
    note_map,
)

INDICATOR_ID = "ltim-migration-by-age-sex"
UNIT = "persons"
NOTION_URL = "https://app.notion.com/4296547176858114a204fda8800e5ea9"
TABLE_NAME = "LTIM-Table7"

# Sheet → nationality_group notes token.
SHEETS: tuple[tuple[str, str], ...] = (
    ("7a", "british"),
    ("7b", "eu_plus_visa"),
    ("7c", "eu_settled"),
    ("7d", "non_eu_plus"),
)

SEX_MAP = {"All": "all", "Male": "male", "Female": "female"}
AGE_MAP = {
    "All Ages": "all",
    "Under 16": "under_16",
    "16 - 24": "16_24",
    "25 - 34": "25_34",
    "35 - 44": "35_44",
    "45 - 54": "45_54",
    "55 - 64": "55_64",
    "65+": "65_plus",
}

# 3 sexes × 8 ages, columns 2..25 (0-based).
N_VALUE_COLS = 24
# 4 sheets × 24 rows × 24 cells
EXPECTED_ROWS = 4 * 24 * 24  # 2304

# YE Jun 26 P — All sex × All ages (locks sheet → group mapping).
YE_JUN_26_ALL_AGES: dict[tuple[str, str], float] = {
    ("british", "immigration"): 109_000.0,
    ("british", "emigration"): 245_000.0,
    ("british", "net"): -137_000.0,
    ("eu_plus_visa", "immigration"): 37_000.0,
    ("eu_plus_visa", "emigration"): 16_000.0,
    ("eu_plus_visa", "net"): 21_000.0,
    ("eu_settled", "immigration"): 35_000.0,
    ("eu_settled", "emigration"): 103_000.0,
    ("eu_settled", "net"): -68_000.0,
    ("non_eu_plus", "immigration"): 550_000.0,
    ("non_eu_plus", "emigration"): 292_000.0,
    ("non_eu_plus", "net"): 258_000.0,
}

TRANSFORMATIONS = (
    "Read sheets 7a–7d. Parse header cells as Sex | Age. Emit one observation "
    "per period, flow, nationality_group, sex and age. YE periods use the "
    "shared Table 1 helper. P → provisional; R in notes."
)
CAVEATS = (
    "Age and sex are published separately for British, EU+ visa holders, "
    "EU settled-status nationals and non-EU+ nationals — not as a single "
    "all-nationalities table. Coverage starts YE Dec 2022 (shorter than "
    "Table 1). Official statistics in development; rounded to nearest thousand."
)


def _parse_header_cell(raw: object) -> tuple[str, str]:
    text = str(raw or "").replace("\n", " | ").strip()
    parts = [p.strip() for p in text.split("|")]
    if len(parts) != 2:
        raise ValueError(f"Expected Sex | Age header, got {raw!r}")
    sex_label, age_label = parts
    sex = SEX_MAP.get(sex_label)
    age = AGE_MAP.get(age_label)
    if sex is None or age is None:
        raise ValueError(f"Unknown sex/age header: {raw!r}")
    return sex, age


def _notes(
    *,
    nationality_group: str,
    flow_key: str,
    sex: str,
    age: str,
    period_raw: str,
    flags: str,
) -> str:
    return (
        f"series={TABLE_NAME}; nationality_group={nationality_group}; "
        f"flow={flow_key}; sex={sex}; age={age}; period={period_raw}; "
        f"revision={_revision_token(flags)}; measure_type=flow"
    )


def parse_sheet(path: Path, *, sheet_name: str, nationality_group: str) -> list[Observation]:
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        if sheet_name not in wb.sheetnames:
            raise ValueError(f"Missing sheet {sheet_name!r}")
        ws = wb[sheet_name]
        rows = ws.iter_rows(values_only=True)
        header = None
        for row in rows:
            if row and _first_line(row[0]).startswith("Flow"):
                header = row
                break
        if header is None:
            raise ValueError(f"{sheet_name}: header not found")
        if not _first_line(header[1]).startswith("Period"):
            raise ValueError(f"{sheet_name}: Period column missing")

        columns: list[tuple[int, str, str]] = []
        for col in range(2, 2 + N_VALUE_COLS):
            sex, age = _parse_header_cell(header[col])
            columns.append((col, sex, age))
        if len(columns) != N_VALUE_COLS:
            raise ValueError(f"{sheet_name}: expected {N_VALUE_COLS} value columns")
        # Lock first column as all / all.
        if columns[0][1] != "all" or columns[0][2] != "all":
            raise ValueError(f"{sheet_name}: first value column must be All | All Ages")

        out: list[Observation] = []
        for row in rows:
            flow_label = _first_line(row[0]) if row else ""
            if not flow_label:
                break
            flow_key = SHEET_LABEL_TO_KEY.get(flow_label)
            if flow_key is None:
                raise ValueError(f"{sheet_name}: unknown flow {flow_label!r}")
            period_raw = _first_line(row[1])
            match = PERIOD_RE.match(period_raw)
            if match is None:
                raise ValueError(f"{sheet_name}: bad period {period_raw!r}")
            month, yy_s, flags_raw = match.group(1), match.group(2), match.group(3) or ""
            month_key = month[0].upper() + month[1:].lower()
            start, end = _year_ending_bounds(month_key, int(yy_s))
            status = _observation_status(flags_raw)
            for col, sex, age in columns:
                context = f"{sheet_name} {flow_label} {period_raw} {sex}/{age}"
                out.append(
                    Observation(
                        indicator_id=INDICATOR_ID,
                        period_start=start,
                        period_end=end,
                        geography_code=UK_CODE,
                        geography_label=UK_LABEL,
                        value=_require_number(row[col], context=context),
                        unit=UNIT,
                        observation_status=status,
                        source_version=SOURCE_VERSION,
                        notes=_notes(
                            nationality_group=nationality_group,
                            flow_key=flow_key,
                            sex=sex,
                            age=age,
                            period_raw=period_raw,
                            flags=flags_raw,
                        ),
                    )
                )
        return out
    finally:
        wb.close()


def parse_ltim_age_sex(path: Path) -> list[Observation]:
    observations: list[Observation] = []
    for sheet_name, group in SHEETS:
        observations.extend(
            parse_sheet(path, sheet_name=sheet_name, nationality_group=group)
        )
    return observations


def check_observations(observations: list[Observation]) -> None:
    if len(observations) != EXPECTED_ROWS:
        raise ValueError(f"expected {EXPECTED_ROWS} rows, got {len(observations)}")
    for (group, flow), expected in YE_JUN_26_ALL_AGES.items():
        hits = [
            o
            for o in observations
            if note_map(o.notes).get("nationality_group") == group
            and note_map(o.notes).get("flow") == flow
            and note_map(o.notes).get("sex") == "all"
            and note_map(o.notes).get("age") == "all"
            and note_map(o.notes).get("period") == "YE Jun 26 P"
        ]
        if len(hits) != 1 or hits[0].value != expected:
            raise ValueError(
                f"YE Jun 26 {group}/{flow} all/all: "
                f"{hits[0].value if hits else None} != {expected}"
            )


class LtimMigrationByAgeSexConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=INDICATOR_ID,
            title="LTIM migration by age and sex",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="LTIM Tables 7a–7d age and sex",
            geography="United Kingdom (K02000001)",
            frequency="quarterly",
            unit=UNIT,
            definition=(
                "Long-term international immigration, emigration and net "
                "migration by age band and sex for British nationals (7a), "
                "EU+ visa holders (7b), EU settled-status nationals (7c) and "
                "non-EU+ nationals (7d)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module=__name__,
            curated_path="curated/observations.csv",
            update_cadence="twice yearly (May / November provisional)",
            raw_evidence=list(evidence),
            transformations=TRANSFORMATIONS,
            caveats=CAVEATS,
            revision_notes=REVISION_NOTES,
            status_note=STATUS_NOTE,
            related_indicator_ids=[
                "long-term-international-immigration",
                "long-term-international-emigration",
                "long-term-international-net-migration",
                "ltim-migration-by-reason",
            ],
            notion_registry_url=NOTION_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_ltim_age_sex(self.data_root / evidence[0].path)


def main() -> None:
    source = ensure_canonical_pin()
    connector = LtimMigrationByAgeSexConnector()
    installed = install_pin(connector.data_root, source)

    retrieved_at = "2026-12-01T17:15:03.774201+00:00"
    net_manifest = PEOPLE_DATA / "long-term-international-net-migration" / "manifest.yaml"
    if net_manifest.is_file():
        import yaml

        payload = yaml.safe_load(net_manifest.read_text(encoding="utf-8")) or {}
        raw_list = payload.get("raw_evidence") or []
        if raw_list and raw_list[0].get("retrieved_at"):
            retrieved_at = str(raw_list[0]["retrieved_at"])

    evidence = [make_evidence(retrieved_at)]
    observations = connector.transform(evidence)
    check_observations(observations)
    connector.write_hand_off(evidence, observations)
    print(f"{INDICATOR_ID}: wrote {len(observations)} observations")
    print(f"pin: {installed}")
    print(f"canonical: {canonical_workbook_path()}")
    print(f"sha256: {EXPECTED_CHECKSUM}")


if __name__ == "__main__":
    main()
