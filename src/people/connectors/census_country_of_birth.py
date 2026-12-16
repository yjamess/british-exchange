"""Census 2021 TS004 — country of birth (England and Wales stocks).

Approach (plain language):
1. Pin the Nomis bulk ``census2021-ts004.zip``.
2. Read country, region and lower-tier LA CSVs (skip MSOA/LSOA/OA).
3. Emit stock observations for published birthplace groups plus a derived
   ``non_uk_born`` (= total − UK-born).

These are census stocks on Census Day 2021 — not LTIM flows and not Home
Office administrative events.

Pattern follows Housing ``dwelling_type`` (Nomis census zip + DictReader):
https://docs.python.org/3/library/csv.html
"""

from __future__ import annotations

import csv
import zipfile
from datetime import datetime, timezone
from io import StringIO
from pathlib import Path
from typing import Sequence

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "census-country-of-birth"
UNIT = "persons (usual residents)"
SOURCE_LANDING = "https://www.ons.gov.uk/datasets/TS004"
PINNED_URL = "https://www.nomisweb.co.uk/output/census/2021/census2021-ts004.zip"
PINNED_RAW = "raw/2026-12-01/census2021-ts004.zip"
OFFICIAL_RELEASE_DATE = "2022-12-13"
SOURCE_VERSION = "Census 2021 TS004 (Nomis bulk)"
EXPECTED_CHECKSUM = (
    "03d7a27b31672a47827779ba5d35aa8727734fd24946fbc2e2d4eeb0e378b50f"
)
PERIOD_START = "2021-03-21"
PERIOD_END = "2021-03-21"
NOTION_URL = "https://app.notion.com/42965471768581998a4fe4da8f540c6b"

# member → allowed geo_level (Wales appears in both ctry and rgn — keep once)
MEMBERS: tuple[tuple[str, str], ...] = (
    ("census2021-ts004-ctry.csv", "country"),
    ("census2021-ts004-rgn.csv", "region"),
    ("census2021-ts004-llta.csv", "la"),
)

COL_TOTAL = "Country of birth: Total; measures: Value"
COL_UK = "Country of birth: Europe: United Kingdom; measures: Value"
COL_EU = "Country of birth: Europe: EU countries; measures: Value"
COL_AFRICA = "Country of birth: Africa; measures: Value"
COL_MEA = "Country of birth: Middle East and Asia; measures: Value"
COL_AMERICAS = "Country of birth: The Americas and the Caribbean; measures: Value"
COL_OCEANIA = (
    "Country of birth: Antarctica and Oceania (including Australasia) "
    "and Other; measures: Value"
)
COL_BOT = "Country of birth: British Overseas ; measures: Value"

PUBLISHED_KINDS: tuple[tuple[str, str], ...] = (
    ("total", COL_TOTAL),
    ("uk_born", COL_UK),
    ("eu_born", COL_EU),
    ("africa", COL_AFRICA),
    ("middle_east_and_asia", COL_MEA),
    ("americas_and_caribbean", COL_AMERICAS),
    ("antarctica_oceania_other", COL_OCEANIA),
    ("british_overseas", COL_BOT),
)


def _geo_level(code: str) -> str | None:
    if code in {"K04000001", "E92000001", "W92000004"}:
        return "country"
    if code.startswith("E12"):
        return "region"
    if code.startswith(("E06", "E07", "E08", "E09", "W06")):
        return "la"
    return None


def _notes(*, kind: str, geo_level: str) -> str:
    return (
        f"series=TS004; kind={kind}; geo_level={geo_level}; "
        "boundary_version=census2021; measure_type=stock; "
        "census_day=2021-03-21"
    )


def _cell(row: dict[str, str], col: str) -> float | None:
    raw = (row.get(col) or "").strip()
    if not raw:
        return None
    return float(raw)


def parse_ts004(zip_path: Path) -> list[Observation]:
    observations: list[Observation] = []
    with zipfile.ZipFile(zip_path) as archive:
        for member, want_level in MEMBERS:
            text = archive.read(member).decode("utf-8-sig")
            reader = csv.DictReader(StringIO(text))
            for row in reader:
                code = (row.get("geography code") or "").strip()
                label = (row.get("geography") or "").strip()
                level = _geo_level(code)
                if not code or level is None or level != want_level:
                    continue
                values: dict[str, float | None] = {}
                for kind, col in PUBLISHED_KINDS:
                    values[kind] = _cell(row, col)
                total = values["total"]
                uk = values["uk_born"]
                if total is not None and uk is not None:
                    values["non_uk_born"] = total - uk
                for kind, value in values.items():
                    if value is None:
                        continue
                    observations.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=PERIOD_START,
                            period_end=PERIOD_END,
                            geography_code=code,
                            geography_label=label,
                            value=value,
                            unit=UNIT,
                            observation_status="final",
                            source_version=SOURCE_VERSION,
                            notes=_notes(kind=kind, geo_level=level),
                        )
                    )
    if not observations:
        raise ValueError("No Census TS004 observations parsed")
    observations.sort(
        key=lambda o: (o.geography_code, o.notes, o.period_end)
    )
    return observations


class CensusCountryOfBirthConnector(Connector):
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
            title="Census country of birth (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="TS004 Census 2021",
            geography="England and Wales (country, region, LTLA)",
            frequency="census",
            unit=UNIT,
            definition=(
                "Usual residents of England and Wales on Census Day 2021 by "
                "country / continent of birth. Includes derived non-UK-born "
                "(total minus UK-born). Stocks, not migration flows."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.census_country_of_birth",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse Nomis TS004 country, region and LTLA CSVs. "
                "kind= dims for published groups; non_uk_born = total − uk_born. "
                "boundary_version=census2021."
            ),
            caveats=(
                "England and Wales only — not a UK stock. Scotland Census 2022 "
                "and NISRA 2021 are separate. Country of birth ≠ nationality ≠ "
                "passport. Foreign-born stock ≠ arrivals that year. Census 2021 "
                "LA boundaries may differ from LAD23 used in internal migration. "
                "Version: this file is pinned to ONS version 1 (release date "
                "2022-12-13). Later versions exist; the latest is version 3 "
                "(release date 2023-02-16). Checked on 2 Dec 2026 against the "
                "ONS version 3 CSV (local authority level only): all 331 local "
                "authority totals and all 3,641 local authority cells that map to "
                "a version 1 column are "
                "identical (0 cells differ; England, Wales and England-and-Wales "
                "sums of local authority totals are also identical). ONS lists "
                "no alerts or changes."
            ),
            revision_notes=(
                f"Pinned Nomis bulk zip (ONS TS004 version 1); ONS table "
                f"release date {OFFICIAL_RELEASE_DATE}."
            ),
            related_indicator_ids=[
                "long-term-international-net-migration",
                "internal-migration-england-wales",
            ],
            status_note=(
                "Bulletin: "
                "https://www.ons.gov.uk/peoplepopulationandcommunity/"
                "populationandmigration/internationalmigration/bulletins/"
                "internationalmigrationenglandandwales/census2021"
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
                    content_type="application/zip",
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
        return parse_ts004(self.data_root / PINNED_RAW)


def main() -> None:
    connector = CensusCountryOfBirthConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    by_key = {
        (o.geography_code, o.notes.split("kind=")[1].split(";")[0]): o
        for o in observations
    }
    ew_non = by_key[("K04000001", "non_uk_born")].value
    ew_total = by_key[("K04000001", "total")].value
    if ew_non is None or ew_total is None:
        raise SystemExit("Missing E&W totals")
    share = 100.0 * ew_non / ew_total
    if abs(ew_non - 10_017_972.0) > 0.5:
        raise SystemExit(f"E&W non-UK born {ew_non} ≠ 10017972")
    if abs(share - 16.8) > 0.05:
        raise SystemExit(f"E&W non-UK share {share:.2f}% ≠ 16.8%")
    print(f"observations: {len(observations)}")
    print(f"E&W non-UK born: {ew_non:,.0f} ({share:.1f}%)")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
