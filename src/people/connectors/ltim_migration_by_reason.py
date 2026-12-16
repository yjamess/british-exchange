"""ONS LTIM Tables 4a / 4b — migration by reason (where published).

Approach (plain language):
1. Reuse the shared YE Jun 2026 provisional workbook.
2. Read sheet ``4a`` (EU+ visa holders) and ``4b`` (non-EU+ nationals).
3. Emit one observation per period, flow, nationality group and reason column.
   British nationals and “all nationalities” are not in these tables — reason is
   only published for these two groups.

Run::

    uv run python -m people.connectors.ltim_migration_by_reason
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

INDICATOR_ID = "ltim-migration-by-reason"
UNIT = "persons"
NOTION_URL = "https://app.notion.com/4296547176858196bc2bc5850ec0bffa"
TABLE_NAME = "LTIM-Table4"

# Reason columns: (col_index, reason token). Headers must start with the given text.
SheetSpec = tuple[str, str, tuple[tuple[int, str, str], ...]]

SHEETS: tuple[SheetSpec, ...] = (
    (
        "4a",
        "eu_plus_visa",
        (
            (2, "all", "All reasons"),
            (3, "work", "All Work Related"),
            (4, "work_main", "Work: Main applicant"),
            (5, "work_dependant", "Work: Dependant"),
            (6, "study", "All Study Related"),
            (7, "study_main", "Study: Main applicant"),
            (8, "study_dependant", "Study: Dependant"),
            (9, "family", "Family"),
            (10, "other", "Other"),
            (11, "asylum", "Asylum"),
        ),
    ),
    (
        "4b",
        "non_eu_plus",
        (
            (2, "all", "All reasons"),
            (3, "work", "All Work Related"),
            (4, "work_main", "Work: Main applicant"),
            (5, "work_dependant", "Work: Dependant"),
            (6, "study", "All Study Related"),
            (7, "study_main", "Study: Main applicant"),
            (8, "study_dependant", "Study: Dependant"),
            (9, "family", "Family"),
            (10, "humanitarian", "All Humanitarian"),
            (11, "humanitarian_bno", "Humanitarian: BNO"),
            (12, "humanitarian_resettlement", "Humanitarian:"),
            (13, "humanitarian_ukraine", "Humanitarian:"),
            (14, "asylum", "Asylum"),
            (15, "other", "Other"),
        ),
    ),
)

# 4a: 21 periods × 3 flows × 10 reasons = 630
# 4b: 29 periods × 3 flows × 14 reasons = 1218
EXPECTED_ROWS = 630 + 1218  # 1848

# YE Jun 26 P immigration spots (locks sheet order).
YE_JUN_26_IMM: dict[tuple[str, str], float] = {
    ("eu_plus_visa", "all"): 37_000.0,
    ("eu_plus_visa", "work"): 16_000.0,
    ("eu_plus_visa", "study"): 14_000.0,
    ("eu_plus_visa", "family"): 3_000.0,
    ("non_eu_plus", "all"): 550_000.0,
    ("non_eu_plus", "work"): 135_000.0,
    ("non_eu_plus", "study"): 257_000.0,
    ("non_eu_plus", "family"): 43_000.0,
    ("non_eu_plus", "asylum"): 73_000.0,
    ("non_eu_plus", "humanitarian"): 28_000.0,
}

TRANSFORMATIONS = (
    "Read sheets 4a (EU+ visa holders) and 4b (non-EU+ nationals). Emit one "
    "observation per period, flow, nationality_group and reason column. Map YE "
    "periods with the shared Table 1 helper. P → provisional; R in notes."
)
CAVEATS = (
    "Reason is published only for EU+ visa holders (4a) and non-EU+ nationals "
    "(4b) — not British nationals and not a single all-nationalities total. "
    "Main/dependant splits are nested under work/study. Humanitarian reasons "
    "appear on 4b only. Official statistics in development; rounded to nearest "
    "thousand. Not Home Office visa grants."
)


def _check_header(row: tuple[object, ...], columns: tuple[tuple[int, str, str], ...]) -> None:
    if not _first_line(row[0]).startswith("Flow"):
        raise ValueError(f"Expected Flow header, got {row[0]!r}")
    if not _first_line(row[1]).startswith("Period"):
        raise ValueError(f"Expected Period header, got {row[1]!r}")
    for col, _reason, prefix in columns:
        got = _first_line(row[col])
        if not got.startswith(prefix):
            raise ValueError(
                f"Column {col} header {got!r} does not start with {prefix!r}"
            )


def _notes(
    *,
    nationality_group: str,
    flow_key: str,
    reason: str,
    period_raw: str,
    flags: str,
) -> str:
    return (
        f"series={TABLE_NAME}; nationality_group={nationality_group}; "
        f"flow={flow_key}; reason={reason}; period={period_raw}; "
        f"revision={_revision_token(flags)}; measure_type=flow"
    )


def parse_sheet(
    path: Path,
    *,
    sheet_name: str,
    nationality_group: str,
    columns: tuple[tuple[int, str, str], ...],
) -> list[Observation]:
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
        _check_header(header, columns)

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
            for col, reason, _prefix in columns:
                context = f"{sheet_name} {flow_label} {period_raw} {reason}"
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
                            reason=reason,
                            period_raw=period_raw,
                            flags=flags_raw,
                        ),
                    )
                )
        return out
    finally:
        wb.close()


def parse_ltim_reason(path: Path) -> list[Observation]:
    observations: list[Observation] = []
    for sheet_name, group, columns in SHEETS:
        observations.extend(
            parse_sheet(
                path,
                sheet_name=sheet_name,
                nationality_group=group,
                columns=columns,
            )
        )
    return observations


def check_observations(observations: list[Observation]) -> None:
    if len(observations) != EXPECTED_ROWS:
        raise ValueError(f"expected {EXPECTED_ROWS} rows, got {len(observations)}")
    for (group, reason), expected in YE_JUN_26_IMM.items():
        hits = [
            o
            for o in observations
            if note_map(o.notes).get("nationality_group") == group
            and note_map(o.notes).get("reason") == reason
            and note_map(o.notes).get("flow") == "immigration"
            and note_map(o.notes).get("period") == "YE Jun 26 P"
        ]
        if len(hits) != 1 or hits[0].value != expected:
            raise ValueError(
                f"YE Jun 26 Imm {group}/{reason}: "
                f"{hits[0].value if hits else None} != {expected}"
            )


class LtimMigrationByReasonConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=INDICATOR_ID,
            title="LTIM migration by reason",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="LTIM Tables 4a / 4b reason",
            geography="United Kingdom (K02000001)",
            frequency="quarterly",
            unit=UNIT,
            definition=(
                "Long-term international immigration, emigration and net "
                "migration by reason for EU+ visa holders (Table 4a) and "
                "non-EU+ nationals (Table 4b). Reason is not published for "
                "British nationals or all nationalities combined."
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
                "ltim-migration-uncertainty",
            ],
            notion_registry_url=NOTION_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_ltim_reason(self.data_root / evidence[0].path)


def main() -> None:
    source = ensure_canonical_pin()
    connector = LtimMigrationByReasonConnector()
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
