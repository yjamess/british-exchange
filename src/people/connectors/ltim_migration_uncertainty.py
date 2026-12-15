"""ONS LTIM Table 2 — revision-based uncertainty intervals.

Approach (plain language):
1. Reuse the same November 2026 provisional workbook already pinned for Table 1.
2. Read sheet ``2`` only. Each row is a flow (Immigration, Emigration, or Net
   migration), a year-ending period, and for each nationality group a central
   estimate plus lower and upper bounds.
3. Emit one observation per (period, flow, nationality, bound). Central values
   should match Table 1 for the overlapping YE Jun 2022+ window; the band is
   what this indicator adds.

Run::

    uv run python -m people.connectors.ltim_migration_uncertainty

Practices used here:
- pathlib for paths: https://docs.python.org/3/library/pathlib.html
- type hints: https://docs.python.org/3/library/typing.html
- Reuse Table 1 period parsing so YE bounds stay identical across LTIM pins.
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

INDICATOR_ID = "ltim-migration-uncertainty"
UNIT = "persons"
SHEET_NAME = "2"
TABLE_NAME = "LTIM-Table2"
NOTION_URL = "https://app.notion.com/4296547176858149a440db7981fe5811"

# 17 YE periods (Jun 22 … Jun 26) × 3 flows × 4 nationality groups × 3 bounds.
EXPECTED_ROWS = 17 * 3 * 4 * 3  # 612

# Column triples: (central, lower, upper) → nationality notes token.
NATIONALITY_BOUNDS: tuple[tuple[int, int, int, str], ...] = (
    (2, 3, 4, "all"),
    (5, 6, 7, "british"),
    (8, 9, 10, "eu_plus"),
    (11, 12, 13, "non_eu_plus"),
)

HEADER_PREFIXES = (
    "Flow",
    "Period",
    "All Nationalities",
    "All Lower bound",
    "All Upper bound",
    "British",
    "British Lower bound",
    "British Upper bound",
    "EU+",
    "EU+ Lower bound",
    "EU+ Upper bound",
    "Non-EU+",
    "Non-EU+ Lower bound",
    "Non-EU+ Upper bound",
)

# YE Jun 26 P All nationalities — locks sheet order and interval width.
YE_JUN_26_ALL: dict[tuple[str, str], float] = {
    ("immigration", "central"): 738_000.0,
    ("immigration", "lower"): 696_000.0,
    ("immigration", "upper"): 788_000.0,
    ("emigration", "central"): 661_000.0,
    ("emigration", "lower"): 622_000.0,
    ("emigration", "upper"): 702_000.0,
    ("net", "central"): 77_000.0,
    ("net", "lower"): 31_000.0,
    ("net", "upper"): 128_000.0,
}

TRANSFORMATIONS = (
    "Read sheet 2 (Table 2) only. Emit three observations per period, flow and "
    "nationality (central / lower / upper). Map YE Mon YY to ISO year-ending "
    "bounds with the same helper as Table 1. P → provisional; R stays in notes."
)
CAVEATS = (
    "Official statistics in development. Table 2 intervals use ONS's "
    "revision-based approach (workbook note 3) and cover YE Jun 2022 onward "
    "only — shorter than Table 1. Bounds are not classical sampling confidence "
    "intervals. Rounded to the nearest thousand. Not visa grants, asylum, "
    "census stocks, or internal migration."
)


def _check_header(row: tuple[object, ...]) -> None:
    texts = tuple(_first_line(cell) for cell in row[: len(HEADER_PREFIXES)])
    if len(texts) != len(HEADER_PREFIXES):
        raise ValueError(f"Table 2 header is short: {texts!r}")
    for got, want in zip(texts, HEADER_PREFIXES, strict=True):
        if not got.startswith(want):
            raise ValueError(
                f"Table 2 header {got!r} does not start with {want!r}. "
                "Column order may have changed."
            )


def _notes(
    *,
    nationality: str,
    flow_key: str,
    bound: str,
    period_raw: str,
    flags: str,
) -> str:
    return (
        f"series={TABLE_NAME}; nationality={nationality}; flow={flow_key}; "
        f"bound={bound}; period={period_raw}; revision={_revision_token(flags)}; "
        "measure_type=flow_interval"
    )


def parse_ltim_table2(path: Path) -> list[Observation]:
    """Parse sheet 2 into bound observations."""
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        if SHEET_NAME not in wb.sheetnames:
            raise ValueError(f"Workbook missing sheet {SHEET_NAME!r}")
        ws = wb[SHEET_NAME]
        rows = ws.iter_rows(values_only=True)
        header = None
        for row in rows:
            if row and _first_line(row[0]).startswith("Flow"):
                header = row
                break
        if header is None:
            raise ValueError("Table 2 header row not found")
        _check_header(header)

        observations: list[Observation] = []
        for row in rows:
            flow_label = _first_line(row[0]) if row else ""
            if not flow_label:
                break
            flow_key = SHEET_LABEL_TO_KEY.get(flow_label)
            if flow_key is None:
                raise ValueError(f"Unknown Table 2 flow label: {flow_label!r}")
            period_raw = _first_line(row[1])
            match = PERIOD_RE.match(period_raw)
            if match is None:
                raise ValueError(f"Bad Table 2 period: {period_raw!r}")
            month, yy_s, flags_raw = match.group(1), match.group(2), match.group(3) or ""
            month_key = month[0].upper() + month[1:].lower()
            start, end = _year_ending_bounds(month_key, int(yy_s))
            status = _observation_status(flags_raw)
            for c_i, lo_i, hi_i, nationality in NATIONALITY_BOUNDS:
                context = f"{flow_label} {period_raw} {nationality}"
                triples = (
                    ("central", row[c_i]),
                    ("lower", row[lo_i]),
                    ("upper", row[hi_i]),
                )
                for bound, raw in triples:
                    observations.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=start,
                            period_end=end,
                            geography_code=UK_CODE,
                            geography_label=UK_LABEL,
                            value=_require_number(raw, context=f"{context} {bound}"),
                            unit=UNIT,
                            observation_status=status,
                            source_version=SOURCE_VERSION,
                            notes=_notes(
                                nationality=nationality,
                                flow_key=flow_key,
                                bound=bound,
                                period_raw=period_raw,
                                flags=flags_raw,
                            ),
                        )
                    )
        return observations
    finally:
        wb.close()


def check_observations(observations: list[Observation]) -> None:
    if len(observations) != EXPECTED_ROWS:
        raise ValueError(f"expected {EXPECTED_ROWS} rows, got {len(observations)}")
    for obs in observations:
        notes = note_map(obs.notes)
        if obs.indicator_id != INDICATOR_ID:
            raise ValueError(f"indicator_id drifted: {obs.indicator_id}")
        if obs.geography_code != UK_CODE:
            raise ValueError(f"geography drifted: {obs.geography_code}")
        if notes.get("series") != TABLE_NAME:
            raise ValueError(f"series note drifted: {obs.notes}")
        if notes.get("bound") not in {"central", "lower", "upper"}:
            raise ValueError(f"bound note drifted: {obs.notes}")
        if obs.value is None:
            raise ValueError(f"missing value: {obs.notes}")

    for (flow, bound), expected in YE_JUN_26_ALL.items():
        hits = [
            o
            for o in observations
            if note_map(o.notes).get("flow") == flow
            and note_map(o.notes).get("nationality") == "all"
            and note_map(o.notes).get("bound") == bound
            and note_map(o.notes).get("period") == "YE Jun 26 P"
        ]
        if len(hits) != 1:
            raise ValueError(f"YE Jun 26 {flow}/{bound}: found {len(hits)}")
        if hits[0].value != expected:
            raise ValueError(
                f"YE Jun 26 {flow}/{bound}: {hits[0].value} != {expected}"
            )
        if hits[0].observation_status != "provisional":
            raise ValueError("YE Jun 26 must be provisional")


class LtimMigrationUncertaintyConnector(Connector):
    """Table 2 uncertainty intervals from the shared LTIM workbook."""

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=INDICATOR_ID,
            title="LTIM migration uncertainty intervals",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="LTIM Table 2 uncertainty",
            geography="United Kingdom (K02000001)",
            frequency="quarterly",
            unit=UNIT,
            definition=(
                "Revision-based lower and upper bounds around ONS long-term "
                "international immigration, emigration and net migration "
                "estimates (Table 2), for rolling year-ending periods from "
                "YE June 2022. Official statistics in development."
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
            ],
            notion_registry_url=NOTION_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_ltim_table2(self.data_root / evidence[0].path)


def main() -> None:
    source = ensure_canonical_pin()
    connector = LtimMigrationUncertaintyConnector()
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
