"""Census 2021 TS005 — passports held (England and Wales stocks).

Approach (plain language):
1. Pin the Nomis bulk ``census2021-ts005.zip``.
2. Read country, region and lower-tier LA CSVs (skip MSOA/LSOA/OA/UTLA).
3. Emit stock observations for published passport groups plus derived
   ``non_uk`` (= total − UK passport − no passport).

Census Day stocks — not LTIM flows. Passport ≠ nationality ≠ birthplace.
Priority order when someone holds more than one passport: UK, then Irish,
then other (ONS).

Pattern mirrors ``census_country_of_birth`` (Nomis zip + DictReader):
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

INDICATOR_ID = "census-passports-held"
UNIT = "persons (usual residents)"
SOURCE_LANDING = "https://www.ons.gov.uk/datasets/TS005"
PINNED_URL = "https://www.nomisweb.co.uk/output/census/2021/census2021-ts005.zip"
PINNED_RAW = "raw/2026-12-01/census2021-ts005.zip"
OFFICIAL_RELEASE_DATE = "2022-12-13"
SOURCE_VERSION = "Census 2021 TS005 (Nomis bulk)"
EXPECTED_CHECKSUM = (
    "7e268e09d277ee8f661ddfd97c87d06a437b85378bd8b359ea6551f989b406be"
)
PERIOD_START = "2021-03-21"
PERIOD_END = "2021-03-21"
NOTION_URL = "https://app.notion.com/429654717685813e9f52c3b7793147b1"

MEMBERS: tuple[tuple[str, str], ...] = (
    ("census2021-ts005-ctry.csv", "country"),
    ("census2021-ts005-rgn.csv", "region"),
    ("census2021-ts005-ltla.csv", "la"),
)

COL_TOTAL = "Passports held: Total; measures: Value"
COL_UK = "Passports held: Europe: United Kingdom; measures: Value"
COL_IE = "Passports held: Europe: Ireland; measures: Value"
COL_EU = (
    "Passports held: Europe: Other Europe: EU Member countries; measures: Value"
)
COL_REST_EU = (
    "Passports held: Europe: Other Europe: Rest of Europe; measures: Value"
)
COL_AFRICA = "Passports held: Africa; measures: Value"
COL_MEA = "Passports held: Middle East and Asia; measures: Value"
COL_AMERICAS = "Passports held: The Americas and the Caribbean; measures: Value"
COL_OCEANIA = (
    "Passports held: Antarctica and Oceania, including Australasia; "
    "measures: Value"
)
COL_BOT = "Passports held: British Overseas Territories; measures: Value"
COL_NONE = "Passports held: No passport held; measures: Value"
COL_POLAND = (
    "Passports held: Europe: Other Europe: EU Member countries: Poland; "
    "measures: Value"
)

PUBLISHED_KINDS: tuple[tuple[str, str], ...] = (
    ("total", COL_TOTAL),
    ("uk", COL_UK),
    ("ireland", COL_IE),
    ("eu", COL_EU),
    ("rest_of_europe", COL_REST_EU),
    ("africa", COL_AFRICA),
    ("middle_east_and_asia", COL_MEA),
    ("americas_and_caribbean", COL_AMERICAS),
    ("antarctica_oceania", COL_OCEANIA),
    ("british_overseas", COL_BOT),
    ("no_passport", COL_NONE),
    ("poland", COL_POLAND),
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
        f"series=TS005; kind={kind}; geo_level={geo_level}; "
        "boundary_version=census2021; measure_type=stock; "
        "census_day=2021-03-21"
    )


def _cell(row: dict[str, str], col: str) -> float | None:
    raw = (row.get(col) or "").strip()
    if not raw:
        return None
    return float(raw)


def parse_ts005(zip_path: Path) -> list[Observation]:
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
                uk = values["uk"]
                none = values["no_passport"]
                if total is not None and uk is not None and none is not None:
                    # Bulletin: non-UK passport holders among those with a passport
                    values["non_uk"] = total - uk - none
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
        raise ValueError("No Census TS005 observations parsed")
    observations.sort(
        key=lambda o: (o.geography_code, o.notes, o.period_end)
    )
    return observations


class CensusPassportsHeldConnector(Connector):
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
            title="Census passports held (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="TS005 Census 2021",
            geography="England and Wales (country, region, LTLA)",
            frequency="census",
            unit=UNIT,
            definition=(
                "Usual residents of England and Wales on Census Day 2021 by "
                "passports held (priority: UK, Irish, other). Includes derived "
                "non_uk (= total − UK − no passport). Stocks, not LTIM flows."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.census_passports_held",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL or None,
            transformations=(
                "Parse Nomis TS005 country, region and LTLA CSVs. "
                "kind= dims for published groups; non_uk = total − uk − "
                "no_passport. boundary_version=census2021."
            ),
            caveats=(
                "England and Wales only. Passport ≠ nationality ≠ country of "
                "birth. Multiple passports counted once by ONS priority. "
                "Cell-key perturbation can leave totals a few persons off "
                "TS004. Foreign passport stock ≠ arrivals that year. "
                "Version: this file is pinned to ONS version 1 (release date "
                "2022-12-13). Later versions exist; the latest is version 3 "
                "(release date 2023-03-28). Checked on 2 Dec 2026 against the "
                "ONS version 3 CSV (local authority level only): all 331 local "
                "authority totals and all 8,606 local authority cells that map to "
                "a version 1 column are "
                "identical (0 cells differ; England, Wales and England-and-Wales "
                "sums of local authority totals are also identical). ONS lists "
                "no alerts or changes."
            ),
            revision_notes=(
                f"Pinned Nomis bulk zip (ONS TS005 version 1); ONS table "
                f"release date {OFFICIAL_RELEASE_DATE}."
            ),
            related_indicator_ids=[
                "census-country-of-birth",
                "census-year-of-arrival",
                "long-term-international-net-migration",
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
        return parse_ts005(self.data_root / PINNED_RAW)


def main() -> None:
    connector = CensusPassportsHeldConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    by_key = {
        (o.geography_code, o.notes.split("kind=")[1].split(";")[0]): o
        for o in observations
    }
    ew_non = by_key[("K04000001", "non_uk")].value
    ew_total = by_key[("K04000001", "total")].value
    ew_uk = by_key[("K04000001", "uk")].value
    ew_none = by_key[("K04000001", "no_passport")].value
    ew_pl = by_key[("K04000001", "poland")].value
    if None in (ew_non, ew_total, ew_uk, ew_none, ew_pl):
        raise SystemExit("Missing E&W passport totals")
    share = 100.0 * ew_non / ew_total
    none_share = 100.0 * ew_none / ew_total
    # Bulletin: 5.9m non-UK (9.9%); 8.0m no passport (13.5%); Polish 760k
    if abs(ew_non - 5_889_413.0) > 0.5:
        raise SystemExit(f"E&W non-UK passport {ew_non} ≠ 5889413")
    if abs(share - 9.9) > 0.05:
        raise SystemExit(f"E&W non-UK passport share {share:.2f}% ≠ 9.9%")
    if abs(none_share - 13.5) > 0.05:
        raise SystemExit(f"E&W no-passport share {none_share:.2f}% ≠ 13.5%")
    if abs(ew_pl - 760_146.0) > 0.5:
        raise SystemExit(f"E&W Poland passport {ew_pl} ≠ 760146")
    print(f"observations: {len(observations)}")
    print(f"E&W non-UK passport: {ew_non:,.0f} ({share:.1f}%)")
    print(f"E&W no passport: {ew_none:,.0f} ({none_share:.1f}%)")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
