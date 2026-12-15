"""ONS LTIM Tables 3a–3f — top ten nationalities by flow and reason.

Approach (plain language):
1. Reuse the shared YE Jun 2026 provisional workbook (no new download).
2. Read sheets 3a–3f. Each is one flow for one nationality group:

   ====  ============  ===========  ====================================
   3a/b  EU+ visa      imm / emi    all reasons, work, study, other
   3c/d  EU settled    imm / emi    one total only (no reasons published)
   3e/f  non-EU+       imm / emi    all reasons, work, study, other
   ====  ============  ===========  ====================================

3. Emit one observation per nationality, period, flow and reason.

Things this connector keeps honest (each also in the manifest caveats):
- The ten are chosen **per table** by their YE Jun 2026 value. Immigration and
  emigration lists can differ (Nepalese is only in 3e; Canadian only in 3f).
  Earlier years show those same ten; nobody is re-ranked per year.
- The three groups are separate tables and are never merged.
- ONS does not publish net by nationality, so none is derived.
- Values are rounded to the nearest thousand by ONS.

Run::

    uv run python -m people.connectors.ltim_migration_by_nationality
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA
from people.connectors.ltim_migration_by_reason import YE_JUN_26_IMM
from people.connectors.ltim_table1 import (
    EXPECTED_CHECKSUM,
    PERIOD_RE,
    REVISION_NOTES,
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
from people.connectors.nationality_names import country_for

INDICATOR_ID = "ltim-migration-by-nationality"
UNIT = "persons"
NOTION_URL = "https://app.notion.com/429654717685810f94ffc8140383d292"
TABLE_NAME = "LTIM-Table3"

FIRST_YEAR = 2022
LAST_YEAR = 2026
PERIODS_PER_NATIONALITY = LAST_YEAR - FIRST_YEAR + 1  # YE Jun 22 … YE Jun 26 = 5
TOP_N = 10


@dataclass(frozen=True)
class SheetSpec:
    """What one worksheet contains. ``columns`` are (column index, reason, header prefix)."""

    sheet: str
    group: str
    flow: str  # "immigration" | "emigration"
    flow_label: str  # as written in the sheet's Flow column
    columns: tuple[tuple[int, str, str], ...]


_REASONS: tuple[tuple[int, str, str], ...] = (
    (3, "all", "All reasons"),
    (4, "work", "Work - related"),
    (5, "study", "Study - related"),
    (6, "other", "Other"),
)
_TOTAL_ONLY: tuple[tuple[int, str, str], ...] = ((3, "all", "Estimate"),)

SHEETS: tuple[SheetSpec, ...] = (
    SheetSpec("3a", "eu_plus_visa", "immigration", "Immigration", _REASONS),
    SheetSpec("3b", "eu_plus_visa", "emigration", "Emigration", _REASONS),
    SheetSpec("3c", "eu_settled", "immigration", "Immigration", _TOTAL_ONLY),
    SheetSpec("3d", "eu_settled", "emigration", "Emigration", _TOTAL_ONLY),
    SheetSpec("3e", "non_eu_plus", "immigration", "Immigration", _REASONS),
    SheetSpec("3f", "non_eu_plus", "emigration", "Emigration", _REASONS),
)

# 4 tables × 4 reasons + 2 tables × 1 total, each 10 nationalities × 5 periods.
EXPECTED_ROWS = (4 * 4 + 2 * 1) * TOP_N * PERIODS_PER_NATIONALITY  # 900

# YE Jun 26 P, all reasons, as published (locks sheet order and values).
YE_JUN_26_SPOTS: dict[tuple[str, str, str], float] = {
    ("non_eu_plus", "immigration", "Indian"): 123_000.0,
    ("non_eu_plus", "emigration", "Indian"): 85_000.0,
    ("non_eu_plus", "immigration", "Chinese"): 51_000.0,
    ("eu_plus_visa", "immigration", "French"): 6_000.0,
    ("eu_settled", "immigration", "Romanian"): 12_000.0,
    ("eu_settled", "emigration", "Romanian"): 24_000.0,
}

TRANSFORMATIONS = (
    "Read sheets 3a–3f. Emit one observation per nationality, year-ending "
    "period, flow and reason column. Nationality names are stripped of stray "
    "spaces and mapped to a country name and ISO3 (name match only). "
    "rank_ye_jun_2026 is the nationality's position in that table's published "
    "order, checked to be non-increasing by its YE Jun 2026 all-reasons value. "
    "P → provisional; R recorded in notes."
)
CAVEATS = (
    "The ten nationalities are chosen per table by their YE Jun 2026 value; "
    "earlier years show those ten, not the top ten of those years. "
    "Immigration and emigration lists can differ, and EU settled status "
    "differs most. EU+ visa holders (3a/3b), EU settled status (3c/3d) and "
    "non-EU+ nationals (3e/3f) are published separately and must not be "
    "merged into one list. EU settled status has a total only (no reasons). "
    "No net by nationality is published; none is derived. Emigration reason "
    "is the original reason for immigration. Rounded to the nearest thousand, "
    "so small groups read as 0 or 1,000. Official statistics in development."
)


def _check_header(row: tuple[object, ...], spec: SheetSpec) -> None:
    if _first_line(row[0]) != "Nationality":
        raise ValueError(f"{spec.sheet}: expected Nationality header, got {row[0]!r}")
    if _first_line(row[1]) != "Flow":
        raise ValueError(f"{spec.sheet}: expected Flow header, got {row[1]!r}")
    if not _first_line(row[2]).startswith("Period"):
        raise ValueError(f"{spec.sheet}: expected Period header, got {row[2]!r}")
    for col, _reason, prefix in spec.columns:
        got = _first_line(row[col])
        if not got.startswith(prefix):
            raise ValueError(
                f"{spec.sheet}: column {col} header {got!r} does not start with {prefix!r}"
            )


def _notes(
    *,
    spec: SheetSpec,
    nationality: str,
    country: str,
    iso3: str,
    reason: str,
    rank: int,
    period_raw: str,
    flags: str,
) -> str:
    return (
        f"series={TABLE_NAME}; source_table={spec.sheet}; nationality={nationality}; "
        f"country={country}; iso3={iso3}; nationality_group={spec.group}; "
        f"flow={spec.flow}; reason={reason}; rank_ye_jun_2026={rank}; "
        f"period={period_raw}; revision={_revision_token(flags)}; "
        "period_type=year_ending; measure_type=flow"
    )


def parse_sheet(path: Path, spec: SheetSpec) -> list[Observation]:
    """Parse one worksheet. Raises ValueError on anything unexpected."""
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        if spec.sheet not in wb.sheetnames:
            raise ValueError(f"Missing sheet {spec.sheet!r}")
        rows = wb[spec.sheet].iter_rows(values_only=True)

        header = None
        for row in rows:
            if row and _first_line(row[0]) == "Nationality":
                header = row
                break
        if header is None:
            raise ValueError(f"{spec.sheet}: header not found")
        _check_header(header, spec)

        # Group rows by nationality, keeping the published order.
        order: list[str] = []
        periods_seen: dict[str, list[str]] = {}
        out: list[Observation] = []
        pending: list[tuple[str, str, str, str, tuple[object, ...]]] = []
        for row in rows:
            name = _first_line(row[0]) if row else ""
            if not name:
                break  # first blank row ends the table
            flow_label = _first_line(row[1])
            if flow_label != spec.flow_label:
                raise ValueError(
                    f"{spec.sheet}: expected flow {spec.flow_label!r}, got {flow_label!r}"
                )
            period_raw = _first_line(row[2])
            match = PERIOD_RE.match(period_raw)
            if match is None:
                raise ValueError(f"{spec.sheet}: bad period {period_raw!r}")
            if name not in periods_seen:
                order.append(name)
                periods_seen[name] = []
            periods_seen[name].append(period_raw)
            pending.append((name, period_raw, match.group(1), match.group(2), row))
        if len(order) != TOP_N:
            raise ValueError(f"{spec.sheet}: expected {TOP_N} nationalities, got {len(order)}")
        for name, periods in periods_seen.items():
            if len(periods) != PERIODS_PER_NATIONALITY:
                raise ValueError(f"{spec.sheet}: {name} has {len(periods)} periods")

        rank_of = {name: i + 1 for i, name in enumerate(order)}
        _check_ranking(spec, order, pending)

        for name, period_raw, month, yy_s, row in pending:
            match = PERIOD_RE.match(period_raw)
            assert match is not None  # checked above
            flags_raw = match.group(3) or ""
            month_key = month[0].upper() + month[1:].lower()
            start, end = _year_ending_bounds(month_key, int(yy_s))
            status = _observation_status(flags_raw)
            country = country_for(name)
            for col, reason, _prefix in spec.columns:
                context = f"{spec.sheet} {name} {period_raw} {reason}"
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
                            spec=spec,
                            nationality=name,
                            country=country.name,
                            iso3=country.iso3,
                            reason=reason,
                            rank=rank_of[name],
                            period_raw=period_raw,
                            flags=flags_raw,
                        ),
                    )
                )
        return out
    finally:
        wb.close()


def _check_ranking(
    spec: SheetSpec,
    order: list[str],
    pending: list[tuple[str, str, str, str, tuple[object, ...]]],
) -> None:
    """The published order must be non-increasing by YE Jun 2026 all-reasons value.

    This is what makes ``rank_ye_jun_2026`` honest: it is the table's own order,
    confirmed against the numbers rather than assumed.
    """
    latest: dict[str, float] = {}
    for name, period_raw, _month, _yy, row in pending:
        if period_raw.startswith(f"YE Jun {LAST_YEAR % 100}"):
            latest[name] = _require_number(row[3], context=f"{spec.sheet} {name} latest")
    values = [latest[name] for name in order]
    if values != sorted(values, reverse=True):
        raise ValueError(
            f"{spec.sheet}: published order is not descending by YE Jun {LAST_YEAR} "
            f"value: {list(zip(order, values))}"
        )


def parse_ltim_nationality(path: Path) -> list[Observation]:
    observations: list[Observation] = []
    for spec in SHEETS:
        observations.extend(parse_sheet(path, spec))
    return observations


def check_observations(observations: list[Observation]) -> None:
    """Fail loudly if the parse does not match what the publisher printed."""
    if len(observations) != EXPECTED_ROWS:
        raise ValueError(f"expected {EXPECTED_ROWS} rows, got {len(observations)}")

    keys = [o.notes for o in observations]
    if len(set(keys)) != len(keys):
        raise ValueError("duplicate observation identity (notes) found")

    for (group, flow, nationality), expected in YE_JUN_26_SPOTS.items():
        hits = [
            o
            for o in observations
            if (n := note_map(o.notes)).get("nationality_group") == group
            and n.get("flow") == flow
            and n.get("nationality") == nationality
            and n.get("reason") == "all"
            and n.get("period") == "YE Jun 26 P"
        ]
        if len(hits) != 1 or hits[0].value != expected:
            raise ValueError(
                f"YE Jun 26 {group}/{flow}/{nationality}: "
                f"{hits[0].value if hits else None} != {expected}"
            )

    # Ten nationalities together cannot exceed their group's published total
    # (Tables 4a/4b, YE Jun 26 P immigration). EU settled has no total here.
    for group in ("eu_plus_visa", "non_eu_plus"):
        total = YE_JUN_26_IMM[(group, "all")]
        ten = sum(
            o.value or 0.0
            for o in observations
            if (n := note_map(o.notes)).get("nationality_group") == group
            and n.get("flow") == "immigration"
            and n.get("reason") == "all"
            and n.get("period") == "YE Jun 26 P"
        )
        if ten > total:
            raise ValueError(f"{group}: top ten sum {ten} exceeds group total {total}")


class LtimMigrationByNationalityConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=INDICATOR_ID,
            title="LTIM migration by nationality (top ten)",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="LTIM Tables 3a–3f top ten nationalities",
            geography="United Kingdom (K02000001)",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Long-term international immigration and emigration for the ten "
                "highest-contributing nationalities, separately for EU+ visa "
                "holders (3a/3b), EU settled status (3c/3d) and non-EU+ "
                "nationals (3e/3f), year ending June 2022 to 2026, by reason "
                "where published."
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
                "ltim-migration-uncertainty",
            ],
            notion_registry_url=NOTION_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_ltim_nationality(self.data_root / evidence[0].path)


def main() -> None:
    source = ensure_canonical_pin()
    connector = LtimMigrationByNationalityConnector()
    installed = install_pin(connector.data_root, source)

    # Reuse the retrieval timestamp of the shared pin so every LTIM indicator
    # points at the same download.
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
