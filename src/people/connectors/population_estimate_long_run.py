"""ONS historical mid-year population totals (1838/1851–2025).

Approach (plain language):
1. Pin the ONS workbook *UK population estimates 1838 to 2025*.
2. Read Persons totals from the nation / UK / GB / E&W summary tables only
   (not age×sex detail in this pin).
3. Keep published gaps (e.g. UK 1851→1861→1871) — never invent annuals.
4. Mark measurement_type=estimate (mid-year). These are not census-day counts.
5. Data-only hand-off — no People UI (Claude owns design).

Do not imply local-authority coverage back to the national earliest year.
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

INDICATOR_ID = "population-estimate-long-run"
UNIT = "persons (mid-year estimate)"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/"
    "populationestimatesforukenglandandwalesscotlandandnorthernireland/"
    "ukpopulationestimates1838to2025"
)
FILE_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
    "populationandmigration/populationestimates/datasets/"
    "populationestimatesforukenglandandwalesscotlandandnorthernireland/"
    "ukpopulationestimates1838to2025/ukpopulationestimates18382025.xlsx"
)
OFFICIAL_RELEASE = "2026-10-01"
PINNED_REL = "raw/2026-12-01/ukpopulationestimates18382025.xlsx"

# Sheet → (geography_code, geography_label, geography_level)
# Persons column is index 1 on these summary tables.
SUMMARY_TABLES: dict[str, tuple[str, str, str]] = {
    "Table 1": ("K02000001", "United Kingdom", "uk"),
    "Table 4": ("K03000001", "Great Britain", "great_britain"),
    "Table 7": ("K04000001", "England and Wales", "england_and_wales"),
    "Table 10": ("E92000001", "England", "nation"),
    "Table 12": ("W92000004", "Wales", "nation"),
    "Table 14": ("S92000003", "Scotland", "nation"),
    "Table 17": ("N92000002", "Northern Ireland", "nation"),
}


def _year_from_label(label: object) -> int | None:
    if label is None:
        return None
    match = re.search(r"(18|19|20)\d{2}", str(label))
    return int(match.group(0)) if match else None


def parse_summary_table(
    path: Path,
    sheet: str,
    *,
    geography_code: str,
    geography_label: str,
    geography_level: str,
) -> list[Observation]:
    """Read Year + Persons columns from one historical summary sheet."""
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        ws = wb[sheet]
        observations: list[Observation] = []
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or row[0] is None:
                continue
            if str(row[0]).strip().lower() == "year":
                continue
            year = _year_from_label(row[0])
            if year is None:
                continue
            raw = row[1]
            if raw in (None, "", "missing data", "No data"):
                continue
            try:
                persons = float(raw)
            except (TypeError, ValueError):
                continue
            if persons <= 0:
                continue
            # Table 5/8-style thousands are not used here; summary tables are persons.
            if persons < 1_000_000 and geography_level == "uk" and year >= 1851:
                # Guard against accidental thousands scaling.
                raise ValueError(f"{sheet} mid-{year}: implausible UK total {persons}")
            # Same rule as uk-population-estimate / population-by-uk-nation: the
            # latest mid-year in this edition is provisional until ONS revises it.
            status = "provisional" if year >= 2025 else "final"
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=f"{year:04d}-06-30",
                    period_end=f"{year:04d}-06-30",
                    geography_code=geography_code,
                    geography_label=geography_label,
                    value=persons,
                    unit=UNIT,
                    observation_status=status,
                    source_version=f"ONS historical MYE {sheet} (1838–2025 edition)",
                    notes=(
                        f"series=historical-MYE; table={sheet.replace(' ', '_')}; "
                        f"boundary_version=CTRY; geography_level={geography_level}; "
                        f"sex=all; age=all; measurement_type=estimate; "
                        "census_day=false; usually_resident=true; "
                        "not_local_authority=true"
                    ),
                )
            )
        if not observations:
            raise ValueError(f"{sheet}: no population rows")
        observations.sort(key=lambda o: o.period_start)
        return observations
    finally:
        wb.close()


def parse_long_run(path: Path) -> list[Observation]:
    """Parse all configured summary tables from the pinned workbook."""
    out: list[Observation] = []
    for sheet, (code, label, level) in SUMMARY_TABLES.items():
        out.extend(
            parse_summary_table(
                path,
                sheet,
                geography_code=code,
                geography_label=label,
                geography_level=level,
            )
        )
    out.sort(key=lambda o: (o.geography_code, o.period_start))
    return out


class PopulationEstimateLongRunConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Population estimate long run",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="MYE historical 1838–2025",
            geography="UK, GB, England & Wales, four nations (GSS)",
            frequency="annual (with early UK decade gaps)",
            unit=UNIT,
            definition=(
                "Long-run mid-year usually resident population totals from the ONS "
                "UK population estimates 1838 to 2025 workbook: UK (from mid-1851), "
                "Great Britain, England and Wales (from mid-1838), and the four "
                "nations on their published start years. Mid-year estimates, not "
                "census-day counts."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.population_estimate_long_run",
            curated_path="curated/observations.csv",
            update_cadence="annual (with mid-year estimates release)",
            raw_evidence=list(evidence),
            transformations=(
                "Read Persons totals from Tables 1, 4, 7, 10, 12, 14, 17 only. "
                "Preserve published year gaps; no interpolation."
            ),
            caveats=(
                "UK Table 1 starts mid-1851 with decade steps to mid-1871, then "
                "annual. England and Wales Table 7 starts mid-1838. Do not treat "
                "as census-day population. Do not imply LA/age coverage for early "
                "years. Mid-2025 (and later until revised) is provisional, matching "
                "uk-population-estimate. Latest UK total may differ from rounded "
                "UKPOP by a few tens (same MYE unrounded series as other People "
                "pins). Separate from uk-population-estimate (UKPOP timeseries)."
            ),
            revision_notes=f"Pinned 1838–2025 edition released {OFFICIAL_RELEASE}.",
            related_indicator_ids=[
                "uk-population-estimate",
                "population-by-uk-nation",
            ],
            notion_registry_url="https://app.notion.com/p/4296547176858161aef3f93f60aa8f94",
        )

    def evidence_from_pinned_raw(self) -> list[RawEvidence]:
        path = self.data_root / PINNED_REL
        if not path.is_file():
            raise FileNotFoundError(path)
        return [
            RawEvidence(
                path=PINNED_REL,
                retrieved_at=datetime.now(timezone.utc).isoformat(),
                checksum_sha256=sha256_file(path),
                content_type=(
                    "application/vnd.openxmlformats-officedocument."
                    "spreadsheetml.sheet"
                ),
                official_release_date=OFFICIAL_RELEASE,
                http_status=200,
                source_url=FILE_URL,
            )
        ]

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_long_run(self.data_root / evidence[0].path)


def main() -> None:
    connector = PopulationEstimateLongRunConnector()
    evidence = connector.evidence_from_pinned_raw()
    observations = connector.transform(evidence)
    manifest_path, curated_path = connector.write_hand_off(evidence, observations)
    print(f"indicator_id: {connector.indicator_id}")
    for ev in evidence:
        print(f"raw: {ev.path} sha256={ev.checksum_sha256}")
    print(f"observations: {len(observations)}")
    print(f"manifest: {manifest_path}")
    print(f"curated: {curated_path}")

    def spot(code: str, year: int) -> float | None:
        for o in observations:
            if o.geography_code == code and o.period_start.startswith(str(year)):
                return o.value
        return None

    for code, label, year in (
        ("K02000001", "UK", 1851),
        ("K02000001", "UK", 2025),
        ("K04000001", "E&W", 1838),
        ("K04000001", "E&W", 2025),
        ("E92000001", "England", 1971),
        ("S92000003", "Scotland", 1872),
        ("N92000002", "NI", 1912),
    ):
        v = spot(code, year)
        print(f"  {label} mid-{year}: {v:,.0f}" if v else f"  missing {label} {year}")


if __name__ == "__main__":
    main()
