"""ONS mid-year components of population change (UK + nations).

Approach (plain language):
1. Reuse / pin the ONS MYEB workbook (mid-2011 to mid-2025).
2. Read MYEB5 — official components for the UK and constituent countries.
3. For each change year Y (to mid-Y), emit typed component rows:
   opening population, births, deaths, natural change, internal flows
   (when published), international flows, other change, closing population.
4. G1 notes dims use kind=<component> so the API can filter them.

Never invent a residual: other_change is published. Skip NO DATA cells.
See https://docs.python.org/3/library/pathlib.html and
docs/handover-people-01-population.md.
"""

from __future__ import annotations

import re
import shutil
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Sequence

import openpyxl

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation, ObservationStatus
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "population-components-of-change"
UNIT = "persons (mid-year component)"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/populationestimatesforukenglandandwalesscotlandandnorthernireland"
)
MYEB_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/populationestimatesforukenglandandwalesscotlandandnorthernireland/"
    "mid2011tomid2025/myebtablesuk20112025.xlsx"
)
OFFICIAL_RELEASE = "2026-10-01"

# UI / Equation scope: UK + four nations (not GB / England & Wales aggregates).
KEEP_CODES = {
    "K02000001": ("United Kingdom", "uk"),
    "E92000001": ("England", "country"),
    "W92000004": ("Wales", "country"),
    "S92000003": ("Scotland", "country"),
    "N92000002": ("Northern Ireland", "country"),
}

# Column stem → kind token in notes (and API category).
COMPONENT_STEMS: tuple[tuple[str, str], ...] = (
    ("births", "births"),
    ("deaths", "deaths"),
    ("natchange", "natural_change"),
    ("internal_in", "internal_in"),
    ("internal_out", "internal_out"),
    ("internal_net", "internal_net"),
    ("international_in", "international_in"),
    ("international_out", "international_out"),
    ("international_net", "international_net"),
    ("other_change", "other_change"),
)

_YEAR_RE = re.compile(r"^(.+)_(\d{4})$")


def _parse_cell(raw: object) -> float | None:
    """Return a numeric value, or None for missing / NO DATA."""
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        return float(raw)
    text = str(raw).strip()
    if not text or text.upper() in {"NO DATA", "N/A", "..", "-", "…"}:
        return None
    return float(text.replace(",", ""))


def parse_myeb5_components(path: Path) -> list[Observation]:
    """Parse MYEB5 into component observations for UK + nations."""
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    try:
        ws = wb["MYEB5"]
        header: list[object] | None = None
        for row in ws.iter_rows(min_row=2, max_row=2, values_only=True):
            header = list(row)
            break
        if not header:
            raise ValueError("MYEB5: missing header")

        # Map (stem, year) → column index
        col_index: dict[tuple[str, int], int] = {}
        for i, cell in enumerate(header):
            match = _YEAR_RE.match(str(cell or ""))
            if match:
                col_index[(match.group(1), int(match.group(2)))] = i

        population_years = sorted(
            year for stem, year in col_index if stem == "population"
        )
        if len(population_years) < 2:
            raise ValueError("MYEB5: need at least two population years")

        change_years = [
            year
            for year in population_years
            if year > population_years[0]
            and ("births", year) in col_index
            and ("deaths", year) in col_index
        ]
        if not change_years:
            raise ValueError("MYEB5: no change years with births/deaths")

        observations: list[Observation] = []
        for row in ws.iter_rows(min_row=3, values_only=True):
            if not row or row[0] is None:
                break
            code = str(row[0]).strip()
            if code not in KEEP_CODES:
                continue
            label, level = KEEP_CODES[code]
            # Prefer published Name when present.
            name_cell = row[1]
            if name_cell:
                label = str(name_cell).strip().title()
                if code == "K02000001":
                    label = "United Kingdom"

            for year in change_years:
                status: ObservationStatus = (
                    "provisional" if year >= 2025 else "final"
                )
                period = f"{year:04d}-06-30"
                version = "ONS MYEB5 mid-2011 to mid-2025"
                base_notes = (
                    f"series=MYEB5; boundary_version=CTRY; geography_level={level}; "
                    f"sex=all; age=all; measurement_type=estimate; "
                    f"usually_resident=true; change_year_to_mid={year}"
                )

                opening = _parse_cell(row[col_index[("population", year - 1)]])
                closing = _parse_cell(row[col_index[("population", year)]])
                if opening is not None:
                    observations.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=period,
                            period_end=period,
                            geography_code=code,
                            geography_label=label,
                            value=opening,
                            unit=UNIT,
                            observation_status=status,
                            source_version=version,
                            notes=f"{base_notes}; kind=population_opening",
                        )
                    )
                if closing is not None:
                    observations.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=period,
                            period_end=period,
                            geography_code=code,
                            geography_label=label,
                            value=closing,
                            unit=UNIT,
                            observation_status=status,
                            source_version=version,
                            notes=f"{base_notes}; kind=population_closing",
                        )
                    )

                for stem, kind in COMPONENT_STEMS:
                    idx = col_index.get((stem, year))
                    if idx is None:
                        continue
                    value = _parse_cell(row[idx])
                    if value is None:
                        continue
                    observations.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=period,
                            period_end=period,
                            geography_code=code,
                            geography_label=label,
                            value=value,
                            unit=UNIT,
                            observation_status=status,
                            source_version=version,
                            notes=f"{base_notes}; kind={kind}",
                        )
                    )

        if not observations:
            raise ValueError("MYEB5 components: no observations")
        observations.sort(
            key=lambda o: (o.geography_code, o.period_start, o.notes)
        )
        return observations
    finally:
        wb.close()


def reconcile_year(
    observations: Sequence[Observation],
    *,
    geography_code: str,
    year: int,
    tolerance: float = 0.5,
) -> tuple[bool, str]:
    """Check opening + natural + int_net + internal_net + other = closing."""
    period = f"{year:04d}-06-30"
    by_kind: dict[str, float] = {}
    for obs in observations:
        if obs.geography_code != geography_code or obs.period_start != period:
            continue
        if obs.value is None:
            continue
        kind = next(
            (
                part.split("=", 1)[1]
                for part in obs.notes.split("; ")
                if part.startswith("kind=")
            ),
            "",
        )
        if kind:
            by_kind[kind] = obs.value
    required = (
        "population_opening",
        "natural_change",
        "international_net",
        "internal_net",
        "other_change",
        "population_closing",
    )
    missing = [k for k in required if k not in by_kind]
    if missing:
        return False, f"missing kinds: {missing}"
    expected = (
        by_kind["population_opening"]
        + by_kind["natural_change"]
        + by_kind["international_net"]
        + by_kind["internal_net"]
        + by_kind["other_change"]
    )
    closing = by_kind["population_closing"]
    delta = expected - closing
    ok = abs(delta) <= tolerance
    return ok, (
        f"opening+components={expected:,.0f} closing={closing:,.0f} "
        f"delta={delta:+.0f}"
    )


class PopulationComponentsOfChangeConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Population components of change",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="MYEB5 components",
            geography="United Kingdom and constituent countries",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Official mid-year components of population change (births, "
                "deaths, natural change, internal and international migration, "
                "other change) plus opening and closing usually resident "
                "population, from ONS MYEB5 for the UK and four nations."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.population_components_of_change",
            curated_path="curated/observations.csv",
            update_cadence="annual (mid-year estimates)",
            raw_evidence=list(evidence),
            notion_registry_url="https://app.notion.com/41c654717685813da486e5d63455ac90",
            transformations=(
                "MYEB5 rows for UK + EN/WA/SC/NI; one observation per published "
                "component stem per change year; skip NO DATA; kind= notes dim."
            ),
            caveats=(
                "Components are for the year to mid-Y (not calendar-year vital "
                "statistics). UK internal in/out are often NO DATA — only net is "
                "emitted. Unrounded MYEB5 UK totals can differ from rounded "
                "UKPOP / bulletin Table 1 by tens of people. other_change is "
                "published (armed forces etc.); do not invent a residual. "
                "Long-term international migration (LTIM) is People 02 — a "
                "related flow series, not this stock bridge. LAD / LA components "
                "are on MYEB3 and out of scope for this pin."
            ),
            revision_notes=f"Pinned MYEB release {OFFICIAL_RELEASE}.",
            related_indicator_ids=[
                "uk-population-estimate",
                "population-by-uk-nation",
                "population-age-structure",
                "long-term-international-net-migration",
            ],
        )

    def fetch_latest(self, *, retrieved_on: date | None = None) -> RawEvidence:
        day = retrieved_on or datetime.now(timezone.utc).date()
        relative = f"raw/{day.isoformat()}/myebtablesuk20112025.xlsx"
        return self.fetch_url(
            MYEB_URL, relative, official_release_date=OFFICIAL_RELEASE
        ).evidence

    def evidence_from_pinned_raw(self, relative: str) -> RawEvidence:
        path = self.data_root / relative
        if not path.is_file():
            raise FileNotFoundError(path)
        return RawEvidence(
            path=relative,
            retrieved_at=datetime.now(timezone.utc).isoformat(),
            checksum_sha256=sha256_file(path),
            content_type=(
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            ),
            official_release_date=OFFICIAL_RELEASE,
            http_status=200,
            source_url=MYEB_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_myeb5_components(self.data_root / evidence[0].path)


def main() -> None:
    connector = PopulationComponentsOfChangeConnector()
    shared = (
        PEOPLE_DATA
        / "subnational-population-estimate"
        / "raw/2026-11-07/myebtablesuk20112025.xlsx"
    )
    pin_rel = "raw/2026-11-28/myebtablesuk20112025.xlsx"
    pin_path = connector.data_root / pin_rel
    if shared.is_file() and not pin_path.is_file():
        pin_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(shared, pin_path)
        evidence = connector.evidence_from_pinned_raw(pin_rel)
    elif pin_path.is_file():
        evidence = connector.evidence_from_pinned_raw(pin_rel)
    else:
        evidence = connector.fetch_latest()
    observations = connector.transform([evidence])
    connector.write_hand_off([evidence], observations)

    ok, detail = reconcile_year(
        observations, geography_code="K02000001", year=2025
    )
    print(f"rows={len(observations)} UK mid-2025 recon {'PASS' if ok else 'FAIL'}: {detail}")
    uk_2025 = [
        o
        for o in observations
        if o.geography_code == "K02000001" and o.period_start == "2025-06-30"
    ]
    for o in sorted(uk_2025, key=lambda x: x.notes):
        kind = next(
            p.split("=", 1)[1] for p in o.notes.split("; ") if p.startswith("kind=")
        )
        print(f"  {kind}: {o.value:,.0f}")


if __name__ == "__main__":
    main()
