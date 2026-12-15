"""ONS LTIM Table 1 — immigration, emigration, and net from one workbook.

Approach (plain language):
1. Pin the November 2026 provisional workbook (year ending June 2026) once.
2. Read sheet ``1`` only. Each row is a flow (Immigration, Emigration, or
   Net migration), a year-ending period, and four nationality columns.
3. Write three indicator hand-offs from that same file. Net is the number
   ONS publishes. We do not subtract rounded immigration from rounded
   emigration — ONS nets the unrounded estimates, then rounds (note 2).

Run all three together:

    uv run python -m people.connectors.ltim_table1

Practices used here:
- pathlib for paths: https://docs.python.org/3/library/pathlib.html
- type hints: https://docs.python.org/3/library/typing.html
- dataclass for one flow's metadata: https://docs.python.org/3/library/dataclasses.html
- Fail loudly on a bad header, period, or checksum. Do not invent a number.
"""

from __future__ import annotations

import calendar
import re
import shutil
from dataclasses import dataclass
from datetime import date, datetime, timezone
from pathlib import Path
from typing import ClassVar, Sequence

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation, ObservationStatus
from britain_exchange.paths import PEOPLE_DATA

PIN_DATE = "2026-12-01"
RAW_FILENAME = "nov2026publicationspreadsheetfinal.xlsx"
PINNED_RAW = f"raw/{PIN_DATE}/{RAW_FILENAME}"
CANONICAL_INDICATOR_ID = "long-term-international-net-migration"

SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "internationalmigration/datasets/"
    "longterminternationalimmigrationemigrationandnetmigrationflowsprovisional"
)
PINNED_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
    "populationandmigration/internationalmigration/datasets/"
    "longterminternationalimmigrationemigrationandnetmigrationflowsprovisional/"
    "yearendingjune2026/nov2026publicationspreadsheetfinal.xlsx"
)
OFFICIAL_RELEASE_DATE = "2026-11-26"
SOURCE_VERSION = "LTIM provisional YE Jun 2026 (Nov 2026)"
# SHA-256 of the file downloaded on 2026-12-01. A different file must not
# be published under this pin — update the constant only after a deliberate re-pin.
EXPECTED_CHECKSUM = (
    "589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc"
)
XLSX_CONTENT_TYPE = (
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
)

UK_CODE = "K02000001"
UK_LABEL = "United Kingdom"
SHEET_NAME = "1"
TABLE_NAME = "LTIM-Table1"

# Year-ending June 2026, All nationalities, as published (already rounded).
YE_JUN_26_PERIOD = "YE Jun 26 P"
YE_JUN_26_ALL: dict[str, float] = {
    "immigration": 738_000.0,
    "emigration": 661_000.0,
    "net": 77_000.0,
}
# Same period, other nationality columns. Locks the column order.
YE_JUN_26_GROUPS: dict[str, dict[str, float]] = {
    "immigration": {
        "british": 109_000.0,
        "eu_plus": 79_000.0,
        "non_eu_plus": 550_000.0,
    },
    "emigration": {
        "british": 245_000.0,
        "eu_plus": 124_000.0,
        "non_eu_plus": 292_000.0,
    },
    "net": {
        "british": -137_000.0,
        "eu_plus": -45_000.0,
        "non_eu_plus": 258_000.0,
    },
}
# YE Jun 2012 through YE Jun 2026 is 57 year-ending quarters, times 4 columns.
EXPECTED_ROWS = 57 * 4

PERIOD_RE = re.compile(
    r"^YE\s+(Jun|Sep|Dec|Mar)\s+(\d{2})(?:\s+([PR]+(?:\s+[PR]+)?))?$",
    re.IGNORECASE,
)
MONTH = {"Jun": 6, "Sep": 9, "Dec": 12, "Mar": 3}

# Column index in Table 1, then the notes token.
NATIONALITY_COLUMNS: tuple[tuple[int, str], ...] = (
    (2, "all"),
    (3, "british"),
    (4, "eu_plus"),
    (5, "non_eu_plus"),
)
NATIONALITY_ORDER = {token: index for index, (_, token) in enumerate(NATIONALITY_COLUMNS)}

HEADER_PREFIXES = (
    "Flow",
    "Period",
    "All Nationalities",
    "British",
    "EU+",
    "Non-EU+",
)

RELATED_INDICATOR_IDS = (
    "long-term-international-immigration",
    "long-term-international-emigration",
    "long-term-international-net-migration",
    "population-components-of-change",
)

TRANSFORMATIONS = (
    "Read sheet 1 (Table 1) only. Emit one observation per period and "
    "nationality column (All Nationalities, British, EU+, Non-EU+). "
    "Map YE Mon YY to ISO year-ending bounds. If the period is marked P, "
    "observation_status is provisional; otherwise final. R is stored in "
    "notes as revision= and does not create a second row."
)
CAVEATS = (
    "Official statistics in development. Estimates are rounded to the nearest "
    "thousand, so rounded immigration minus rounded emigration can differ from "
    "published rounded net by about 1,000 (ONS nets unrounded values; workbook "
    "note 2). British, EU+ and Non-EU+ are rounded separately and may not sum "
    "to All Nationalities. Comparisons across the June 2021 method change, and "
    "British estimates before June 2021, need care (workbook notes 16 and 17). "
    "This pin is Table 1 only: not visa grants, asylum decisions, census stocks, "
    "or internal migration. Table 2 uncertainty intervals are not included."
)
REVISION_NOTES = (
    "Pinned to nov2026publicationspreadsheetfinal.xlsx "
    "(LTIM provisional, year ending June 2026), released 2026-11-26. "
    "Replaces the May 2026 year-ending December 2025 pin. "
    "Next ONS release is scheduled for 2027-05-27."
)
STATUS_NOTE = (
    "Provisional year-ending estimates published 26 November 2026. "
    "The next release is 27 May 2027."
)


@dataclass(frozen=True, slots=True)
class FlowSpec:
    """Metadata for one Table 1 flow / indicator."""

    key: str
    sheet_label: str
    indicator_id: str
    title: str
    unit: str
    series_id: str
    definition: str
    notion_registry_url: str = ""


FLOW_SPECS: dict[str, FlowSpec] = {
    "immigration": FlowSpec(
        key="immigration",
        sheet_label="Immigration",
        indicator_id="long-term-international-immigration",
        title="Long-term international immigration",
        unit="persons (immigration YE)",
        series_id="LTIM Table 1 Immigration",
        definition=(
            "Long-term international immigration to the United Kingdom for "
            "rolling year-ending periods. ONS admin-based LTIM estimates "
            "(official statistics in development). A long-term migrant changes "
            "their country of usual residence for at least 12 months."
        ),
        notion_registry_url="https://app.notion.com/42965471768581c4bbbada150f2b1dd3",
    ),
    "emigration": FlowSpec(
        key="emigration",
        sheet_label="Emigration",
        indicator_id="long-term-international-emigration",
        title="Long-term international emigration",
        unit="persons (emigration YE)",
        series_id="LTIM Table 1 Emigration",
        definition=(
            "Long-term international emigration from the United Kingdom for "
            "rolling year-ending periods. ONS admin-based LTIM estimates "
            "(official statistics in development). A long-term migrant changes "
            "their country of usual residence for at least 12 months."
        ),
        notion_registry_url="https://app.notion.com/4296547176858199a07dd4b3ea99ef15",
    ),
    "net": FlowSpec(
        key="net",
        sheet_label="Net migration",
        indicator_id="long-term-international-net-migration",
        title="Long-term international net migration",
        unit="persons (net migration, YE)",
        series_id="LTIM Table 1 Net migration",
        definition=(
            "Long-term international net migration for the United Kingdom "
            "(immigration minus emigration) for rolling year-ending periods. "
            "ONS calculates net on unrounded estimates, then rounds. "
            "Admin-based LTIM (official statistics in development)."
        ),
        notion_registry_url="https://app.notion.com/40d654717685810cacfaf24d3cf55862",
    ),
}

SHEET_LABEL_TO_KEY = {spec.sheet_label: spec.key for spec in FLOW_SPECS.values()}


def canonical_workbook_path() -> Path:
    """Absolute path of the one downloaded workbook."""
    return PEOPLE_DATA / CANONICAL_INDICATOR_ID / PINNED_RAW


def _require_checksum(path: Path) -> str:
    """Return the file hash, or raise if it is not the pinned workbook."""
    digest = sha256_file(path)
    if digest != EXPECTED_CHECKSUM:
        raise RuntimeError(
            f"Checksum mismatch for {path}. "
            f"expected {EXPECTED_CHECKSUM}, got {digest}. "
            "Refusing to publish a different workbook."
        )
    return digest


def _year_ending_bounds(month_name: str, yy: int) -> tuple[str, str]:
    """Map a year-ending month to inclusive ISO dates.

    Year ending June 2026 is 2025-07-01 through 2026-06-30: the 12 months
    that finish in that month. Year ending December is the calendar year.
    ``yy`` is the two-digit year on the sheet (12 → 2012). This is the same
    rule the May 2026 connector used.

    ``calendar.monthrange`` gives the last day of the end month:
    https://docs.python.org/3/library/calendar.html#calendar.monthrange
    """
    end_month = MONTH[month_name]
    end_year = 2000 + yy
    end_day = calendar.monthrange(end_year, end_month)[1]
    end = date(end_year, end_month, end_day)
    if end_month == 12:
        start = date(end_year, 1, 1)
    else:
        start = date(end_year - 1, end_month + 1, 1)
    return start.isoformat(), end.isoformat()


def _check_known_bounds() -> None:
    """Lock a few year-ending examples so a later edit cannot drift quietly."""
    expect = {
        ("Jun", 12): ("2011-07-01", "2012-06-30"),
        ("Sep", 12): ("2011-10-01", "2012-09-30"),
        ("Dec", 12): ("2012-01-01", "2012-12-31"),
        ("Mar", 13): ("2012-04-01", "2013-03-31"),
        ("Jun", 26): ("2025-07-01", "2026-06-30"),
    }
    for (month, yy), bounds in expect.items():
        got = _year_ending_bounds(month, yy)
        if got != bounds:
            raise ValueError(f"Year-ending bounds for {month} {yy}: {got} != {bounds}")


def _first_line(value: object) -> str:
    if value is None:
        return ""
    return str(value).split("\n", 1)[0].strip()


def _require_number(raw: object, *, context: str) -> float:
    """Table 1 cells are rounded counts, including negatives and zero."""
    # bool is a subclass of int; reject it so True cannot become 1.0.
    if isinstance(raw, bool) or not isinstance(raw, (int, float)):
        raise ValueError(f"Expected a number for {context}, got {raw!r}")
    return float(raw)


def _revision_token(flags: str) -> str:
    """Turn sheet flags into a stable notes token: none, P, R, or P+R."""
    upper = flags.upper()
    ordered = [letter for letter in ("P", "R") if letter in upper]
    return "+".join(ordered) if ordered else "none"


def _observation_status(flags: str) -> ObservationStatus:
    """P means provisional. R alone stays final and is recorded in notes."""
    if "P" in flags.upper():
        return "provisional"
    return "final"


def _notes(*, nationality: str, flow_key: str, period_raw: str, flags: str) -> str:
    return (
        f"series={TABLE_NAME}; nationality={nationality}; flow={flow_key}; "
        f"period={period_raw}; revision={_revision_token(flags)}"
    )


def note_map(notes: str) -> dict[str, str]:
    """Split ``key=value; key2=value2`` notes. First value wins."""
    out: dict[str, str] = {}
    for part in notes.split(";"):
        chunk = part.strip()
        if not chunk or "=" not in chunk:
            continue
        key, value = chunk.split("=", 1)
        key = key.strip()
        if key and key not in out:
            out[key] = value.strip()
    return out


def _check_header(row: tuple[object, ...]) -> None:
    texts = tuple(_first_line(cell) for cell in row[: len(HEADER_PREFIXES)])
    if len(texts) != len(HEADER_PREFIXES):
        raise ValueError(f"Table 1 header is short: {texts!r}")
    for got, want in zip(texts, HEADER_PREFIXES, strict=True):
        if not got.startswith(want):
            raise ValueError(
                f"Table 1 header {got!r} does not start with {want!r}. "
                "Column order may have changed."
            )


def parse_ltim_table1(workbook: Path, flow_key: str) -> list[Observation]:
    """Parse one Table 1 flow into observations.

    All Nationalities is required. British, EU+, and Non-EU+ are included
    when the cell is a number — in this workbook every cell is a number.
    """
    spec = FLOW_SPECS.get(flow_key)
    if spec is None:
        known = ", ".join(sorted(FLOW_SPECS))
        raise ValueError(f"Unknown flow_key {flow_key!r}. Expected one of: {known}")
    if not workbook.is_file():
        raise FileNotFoundError(workbook)

    wb = load_workbook(workbook, data_only=True, read_only=False)
    try:
        if SHEET_NAME not in wb.sheetnames:
            raise ValueError(
                f"Workbook {workbook.name} has no sheet {SHEET_NAME!r}. "
                f"Sheets: {wb.sheetnames}"
            )
        ws = wb[SHEET_NAME]
        seen_header = False
        pending: list[tuple[str, int, Observation]] = []
        seen_keys: set[tuple[str, str]] = set()

        for row in ws.iter_rows(min_col=1, max_col=6, values_only=True):
            values = tuple(row)
            label = _first_line(values[0])
            if not seen_header:
                if label == "Flow" or label.startswith("Flow"):
                    _check_header(values)
                    seen_header = True
                continue
            if not label:
                continue
            row_flow = SHEET_LABEL_TO_KEY.get(label)
            if row_flow is None:
                raise ValueError(f"Unrecognised Table 1 flow label: {values[0]!r}")
            if row_flow != flow_key:
                continue

            period_raw = _first_line(values[1])
            match = PERIOD_RE.match(period_raw)
            if not match:
                raise ValueError(f"Unrecognised LTIM period: {period_raw!r}")
            month = match.group(1).title()
            yy = int(match.group(2))
            flags = match.group(3) or ""
            period_start, period_end = _year_ending_bounds(month, yy)
            status = _observation_status(flags)

            for column, nationality in NATIONALITY_COLUMNS:
                context = f"{spec.sheet_label} {period_raw} {nationality}"
                value = _require_number(values[column], context=context)
                key = (period_raw, nationality)
                if key in seen_keys:
                    raise ValueError(f"Duplicate Table 1 row: {context}")
                seen_keys.add(key)
                pending.append(
                    (
                        period_end,
                        NATIONALITY_ORDER[nationality],
                        Observation(
                            indicator_id=spec.indicator_id,
                            period_start=period_start,
                            period_end=period_end,
                            geography_code=UK_CODE,
                            geography_label=UK_LABEL,
                            value=value,
                            unit=spec.unit,
                            observation_status=status,
                            source_version=SOURCE_VERSION,
                            notes=_notes(
                                nationality=nationality,
                                flow_key=flow_key,
                                period_raw=period_raw,
                                flags=flags,
                            ),
                        ),
                    )
                )

        if not seen_header:
            raise ValueError("Table 1 header row was not found on sheet 1")
        if not pending:
            raise ValueError(f"No {spec.sheet_label} rows found on sheet 1")
        pending.sort(key=lambda item: (item[0], item[1]))
        return [item[2] for item in pending]
    finally:
        wb.close()


class LtimTable1Connector(Connector):
    """Shared hand-off for one Table 1 flow. Subclasses set ``flow_key``."""

    flow_key: ClassVar[str]

    def __init__(self, data_root: Path | None = None) -> None:
        key = getattr(type(self), "flow_key", "")
        spec = FLOW_SPECS.get(key)
        if spec is None:
            raise TypeError(
                f"{type(self).__name__} must set flow_key to one of "
                f"{', '.join(sorted(FLOW_SPECS))}"
            )
        self.spec = spec
        super().__init__(data_root or (PEOPLE_DATA / spec.indicator_id))

    @property
    def indicator_id(self) -> str:
        return self.spec.indicator_id

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        related = [
            indicator_id
            for indicator_id in RELATED_INDICATOR_IDS
            if indicator_id != self.spec.indicator_id
        ]
        return Manifest(
            indicator_id=self.spec.indicator_id,
            title=self.spec.title,
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id=self.spec.series_id,
            geography="United Kingdom (K02000001)",
            frequency="quarterly",
            unit=self.spec.unit,
            definition=self.spec.definition,
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module=type(self).__module__,
            curated_path="curated/observations.csv",
            update_cadence="twice yearly (May / November provisional)",
            raw_evidence=list(evidence),
            transformations=TRANSFORMATIONS,
            caveats=CAVEATS,
            revision_notes=REVISION_NOTES,
            status_note=STATUS_NOTE,
            related_indicator_ids=related,
            notion_registry_url=self.spec.notion_registry_url,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_ltim_table1(self.data_root / evidence[0].path, self.spec.key)


class _NetPinFetch(LtimTable1Connector):
    """Download helper. The published net connector is the thin subclass."""

    flow_key = "net"


def ensure_canonical_pin() -> Path:
    """Return the shared workbook, downloading it only if the pin is missing."""
    path = canonical_workbook_path()
    if path.is_file():
        _require_checksum(path)
        return path

    fetcher = _NetPinFetch()
    result = fetcher.fetch_url(
        PINNED_URL,
        PINNED_RAW,
        official_release_date=OFFICIAL_RELEASE_DATE,
    )
    try:
        _require_checksum(result.path)
    except RuntimeError:
        # A failed download should not become the next run's "pinned" file.
        result.path.unlink(missing_ok=True)
        raise
    return result.path


def install_pin(data_root: Path, source: Path) -> Path:
    """Copy the canonical workbook into one indicator folder, if needed.

    ``shutil.copy2`` keeps the copy identical, including timestamps:
    https://docs.python.org/3/library/shutil.html#shutil.copy2
    """
    dest = data_root / PINNED_RAW
    if dest.resolve() != source.resolve():
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, dest)
    _require_checksum(dest)
    return dest


def _connector_classes() -> list[type[LtimTable1Connector]]:
    """Import thin connectors lazily so this module does not import them at load."""
    from people.connectors.long_term_emigration import LongTermEmigrationConnector
    from people.connectors.long_term_immigration import LongTermImmigrationConnector
    from people.connectors.long_term_net_migration import LongTermNetMigrationConnector

    return [
        LongTermImmigrationConnector,
        LongTermEmigrationConnector,
        LongTermNetMigrationConnector,
    ]


def _headline(observations: list[Observation], nationality: str, period: str) -> Observation:
    matches = [
        obs
        for obs in observations
        if note_map(obs.notes).get("nationality") == nationality
        and note_map(obs.notes).get("period") == period
    ]
    if len(matches) != 1:
        raise ValueError(
            f"Expected one {nationality} row for {period}, found {len(matches)}"
        )
    return matches[0]


def check_flow(observations: list[Observation], spec: FlowSpec) -> None:
    """Fail before writing if this flow does not match the YE Jun 26 pin."""
    if len(observations) != EXPECTED_ROWS:
        raise ValueError(
            f"{spec.indicator_id}: expected {EXPECTED_ROWS} rows, got {len(observations)}"
        )
    all_rows = [
        obs for obs in observations if note_map(obs.notes).get("nationality") == "all"
    ]
    if len(all_rows) != EXPECTED_ROWS // len(NATIONALITY_COLUMNS):
        raise ValueError(
            f"{spec.indicator_id}: expected 57 All Nationalities rows, got {len(all_rows)}"
        )
    for obs in observations:
        notes = note_map(obs.notes)
        if obs.indicator_id != spec.indicator_id:
            raise ValueError(f"indicator_id drifted: {obs.indicator_id}")
        if obs.geography_code != UK_CODE or obs.geography_label != UK_LABEL:
            raise ValueError(f"geography drifted: {obs.geography_code} {obs.geography_label}")
        if obs.unit != spec.unit:
            raise ValueError(f"unit drifted: {obs.unit}")
        if obs.source_version != SOURCE_VERSION:
            raise ValueError(f"source_version drifted: {obs.source_version}")
        if notes.get("flow") != spec.key:
            raise ValueError(f"flow note drifted: {notes.get('flow')}")
        if obs.value is None:
            raise ValueError(f"missing value: {obs.notes}")

    headline = _headline(observations, "all", YE_JUN_26_PERIOD)
    expected = YE_JUN_26_ALL[spec.key]
    if headline.value != expected:
        raise ValueError(
            f"{spec.indicator_id} YE Jun 26 All nationalities: "
            f"{headline.value} != {expected}"
        )
    if headline.observation_status != "provisional":
        raise ValueError("YE Jun 26 must be provisional")
    if headline.period_start != "2025-07-01" or headline.period_end != "2026-06-30":
        raise ValueError(
            f"YE Jun 26 bounds {headline.period_start} .. {headline.period_end}"
        )
    if note_map(headline.notes).get("revision") != "P":
        raise ValueError(f"YE Jun 26 revision note: {headline.notes}")

    for nationality, expected_value in YE_JUN_26_GROUPS[spec.key].items():
        group = _headline(observations, nationality, YE_JUN_26_PERIOD)
        if group.value != expected_value:
            raise ValueError(
                f"{spec.indicator_id} {nationality} YE Jun 26: "
                f"{group.value} != {expected_value}"
            )

    examples = {
        "YE Jun 12": ("final", "none", "2011-07-01", "2012-06-30"),
        "YE Dec 12": ("final", "none", "2012-01-01", "2012-12-31"),
        "YE Mar 13": ("final", "none", "2012-04-01", "2013-03-31"),
        "YE Jun 25 P R": ("provisional", "P+R", "2024-07-01", "2025-06-30"),
    }
    for period, (status, revision, start, end) in examples.items():
        row = _headline(observations, "all", period)
        if row.observation_status != status or note_map(row.notes).get("revision") != revision:
            raise ValueError(
                f"{period}: status {row.observation_status}, notes {row.notes}"
            )
        if row.period_start != start or row.period_end != end:
            raise ValueError(f"{period} bounds {row.period_start} .. {row.period_end}")


def all_nationality_rounding_gaps(
    by_flow: dict[str, list[Observation]],
) -> list[tuple[str, float, float, float, float]]:
    """Periods where rounded immigration − emigration ≠ published rounded net.

    A difference of about 1,000 is expected. Year ending June 2026 happens to match.
    """
    indexed: dict[str, dict[str, float]] = {}
    for flow_key, observations in by_flow.items():
        for obs in observations:
            notes = note_map(obs.notes)
            if notes.get("nationality") != "all":
                continue
            if obs.value is None:
                raise ValueError(f"missing All nationalities value: {obs.notes}")
            indexed.setdefault(flow_key, {})[notes["period"]] = obs.value

    periods = set(indexed["immigration"])
    if periods != set(indexed["emigration"]) or periods != set(indexed["net"]):
        raise ValueError("All-nationalities periods differ across the three flows")

    gaps: list[tuple[str, float, float, float, float]] = []
    for period in sorted(periods):
        immigration = indexed["immigration"][period]
        emigration = indexed["emigration"][period]
        net = indexed["net"][period]
        diff = immigration - emigration - net
        if diff != 0:
            gaps.append((period, immigration, emigration, net, diff))
    return gaps


def make_evidence(retrieved_at: str) -> RawEvidence:
    """One evidence record. The relative path is the same in every indicator folder."""
    return RawEvidence(
        path=PINNED_RAW,
        retrieved_at=retrieved_at,
        checksum_sha256=EXPECTED_CHECKSUM,
        content_type=XLSX_CONTENT_TYPE,
        official_release_date=OFFICIAL_RELEASE_DATE,
        http_status=200,
        source_url=PINNED_URL,
    )


def publish_all() -> dict[str, list[Observation]]:
    """Copy the shared pin into three indicator folders and write their hand-offs."""
    _check_known_bounds()
    source = ensure_canonical_pin()
    retrieved_at = datetime.now(timezone.utc).isoformat()
    evidence = make_evidence(retrieved_at)
    by_flow: dict[str, list[Observation]] = {}

    print(f"pin: {source}")
    print(f"sha256: {EXPECTED_CHECKSUM}")

    for connector_cls in _connector_classes():
        connector = connector_cls()
        installed = install_pin(connector.data_root, source)
        observations = connector.transform([evidence])
        check_flow(observations, connector.spec)
        connector.write_hand_off([evidence], observations)
        by_flow[connector.spec.key] = observations
        headline = _headline(observations, "all", YE_JUN_26_PERIOD)
        print(
            f"{connector.spec.indicator_id}: rows={len(observations)} "
            f"YE Jun 26 all={headline.value:.0f} status={headline.observation_status} "
            f"raw={installed}"
        )

    gaps = all_nationality_rounding_gaps(by_flow)
    jun_26_gap = [
        gap for gap in gaps if gap[0] == YE_JUN_26_PERIOD
    ]
    if jun_26_gap:
        raise ValueError(f"YE Jun 26 rounded net should match, got {jun_26_gap}")
    print(f"all-nationality rounded net gaps (expected ~1000): {len(gaps)}")
    return by_flow


def main() -> None:
    publish_all()


if __name__ == "__main__":
    main()
