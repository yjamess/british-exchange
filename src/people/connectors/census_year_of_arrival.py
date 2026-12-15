"""Census 2021 TS015 — year of arrival in the UK (England and Wales stocks).

Approach (plain language):
1. Pin the Nomis bulk ``census2021-ts015.zip``.
2. Read country, region and lower-tier LA CSVs (skip MSOA/LSOA/OA/UTLA).
3. Emit stock observations for published arrival bands plus derived
   ``non_uk_born`` (= total − born in the UK) and recent-arrival sums.

These are Census Day stocks of when non-UK-born residents last arrived —
not annual LTIM immigration flows.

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

INDICATOR_ID = "census-year-of-arrival"
UNIT = "persons (usual residents)"
SOURCE_LANDING = "https://www.ons.gov.uk/datasets/TS015"
PINNED_URL = "https://www.nomisweb.co.uk/output/census/2021/census2021-ts015.zip"
PINNED_RAW = "raw/2026-12-01/census2021-ts015.zip"
OFFICIAL_RELEASE_DATE = "2022-12-13"
SOURCE_VERSION = "Census 2021 TS015 (Nomis bulk)"
EXPECTED_CHECKSUM = (
    "316e76f562fdb0098d72609991e4befc90832658ed59a485ca628c16a12381df"
)
PERIOD_START = "2021-03-21"
PERIOD_END = "2021-03-21"
NOTION_URL = "https://app.notion.com/4296547176858192bc92f57a5d1e7cda"

MEMBERS: tuple[tuple[str, str], ...] = (
    ("census2021-ts015-ctry.csv", "country"),
    ("census2021-ts015-rgn.csv", "region"),
    ("census2021-ts015-ltla.csv", "la"),
)

COL_TOTAL = (
    "Year of arrival in the UK: Total: All usual residents; measures: Value"
)
COL_UK = "Year of arrival in the UK: Born in the UK; measures: Value"
COL_PRE51 = "Year of arrival in the UK: Arrived before 1951; measures: Value"
COL_5160 = "Year of arrival in the UK: Arrived 1951 to 1960; measures: Value"
COL_6170 = "Year of arrival in the UK: Arrived 1961 to 1970; measures: Value"
COL_7180 = "Year of arrival in the UK: Arrived 1971 to 1980; measures: Value"
COL_8190 = "Year of arrival in the UK: Arrived 1981 to 1990; measures: Value"
COL_9100 = "Year of arrival in the UK: Arrived 1991 to 2000; measures: Value"
COL_0110 = "Year of arrival in the UK: Arrived 2001 to 2010; measures: Value"
COL_1113 = "Year of arrival in the UK: Arrived 2011 to 2013; measures: Value"
COL_1416 = "Year of arrival in the UK: Arrived 2014 to 2016; measures: Value"
COL_1719 = "Year of arrival in the UK: Arrived 2017 to 2019; measures: Value"
COL_2021 = "Year of arrival in the UK: Arrived 2020 to 2021; measures: Value"

PUBLISHED_KINDS: tuple[tuple[str, str], ...] = (
    ("total", COL_TOTAL),
    ("born_in_uk", COL_UK),
    ("before_1951", COL_PRE51),
    ("1951_1960", COL_5160),
    ("1961_1970", COL_6170),
    ("1971_1980", COL_7180),
    ("1981_1990", COL_8190),
    ("1991_2000", COL_9100),
    ("2001_2010", COL_0110),
    ("2011_2013", COL_1113),
    ("2014_2016", COL_1416),
    ("2017_2019", COL_1719),
    ("2020_2021", COL_2021),
)

RECENT_KEYS = ("2011_2013", "2014_2016", "2017_2019", "2020_2021")
VERY_RECENT_KEYS = ("2017_2019", "2020_2021")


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
        f"series=TS015; kind={kind}; geo_level={geo_level}; "
        "boundary_version=census2021; measure_type=stock; "
        "census_day=2021-03-21"
    )


def _cell(row: dict[str, str], col: str) -> float | None:
    raw = (row.get(col) or "").strip()
    if not raw:
        return None
    return float(raw)


def parse_ts015(zip_path: Path) -> list[Observation]:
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
                uk = values["born_in_uk"]
                if total is not None and uk is not None:
                    values["non_uk_born"] = total - uk
                recent = [values[k] for k in RECENT_KEYS]
                if all(v is not None for v in recent):
                    values["arrived_2011_onwards"] = sum(recent)  # type: ignore[arg-type]
                very = [values[k] for k in VERY_RECENT_KEYS]
                if all(v is not None for v in very):
                    values["arrived_2017_onwards"] = sum(very)  # type: ignore[arg-type]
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
        raise ValueError("No Census TS015 observations parsed")
    observations.sort(
        key=lambda o: (o.geography_code, o.notes, o.period_end)
    )
    return observations


class CensusYearOfArrivalConnector(Connector):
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
            title="Census year of arrival in the UK (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="TS015 Census 2021",
            geography="England and Wales (country, region, LTLA)",
            frequency="census",
            unit=UNIT,
            definition=(
                "Usual residents of England and Wales on Census Day 2021 by "
                "year of arrival in the UK (for those not born in the UK). "
                "Includes derived non_uk_born and recent-arrival sums. Stocks, "
                "not annual LTIM immigration flows."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.census_year_of_arrival",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL or None,
            transformations=(
                "Parse Nomis TS015 country, region and LTLA CSVs. "
                "kind= dims for published bands; non_uk_born = total − "
                "born_in_uk; arrived_2011_onwards and arrived_2017_onwards "
                "are sums of published bands. boundary_version=census2021."
            ),
            caveats=(
                "England and Wales only. Year of arrival is last arrival for "
                "non-UK-born residents — not a flow for the year named. "
                "Born in the UK have no arrival year. Stocks ≠ LTIM. "
                "Version: this file is pinned to ONS version 1 (release date "
                "2022-12-13). Later versions exist; the latest is version 3 "
                "(release date 2023-03-28). Checked on 2 Dec 2026 against the "
                "ONS version 3 CSV (local authority level only): all 331 local "
                "authority totals and all 3,972 local authority cells that map to "
                "a version 1 column are "
                "identical (0 cells differ; England, Wales and England-and-Wales "
                "sums of local authority totals are also identical). ONS lists "
                "no alerts or changes."
            ),
            revision_notes=(
                f"Pinned Nomis bulk zip (ONS TS015 version 1); ONS table "
                f"release date {OFFICIAL_RELEASE_DATE}."
            ),
            related_indicator_ids=[
                "census-country-of-birth",
                "census-passports-held",
                "long-term-international-immigration",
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
        return parse_ts015(self.data_root / PINNED_RAW)


def main() -> None:
    connector = CensusYearOfArrivalConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    by_key = {
        (o.geography_code, o.notes.split("kind=")[1].split(";")[0]): o
        for o in observations
    }
    ew_total = by_key[("K04000001", "total")].value
    ew_uk = by_key[("K04000001", "born_in_uk")].value
    ew_non = by_key[("K04000001", "non_uk_born")].value
    ew_2021 = by_key[("K04000001", "2020_2021")].value
    if None in (ew_total, ew_uk, ew_non, ew_2021):
        raise SystemExit("Missing E&W year-of-arrival totals")
    if abs(ew_total - 59_597_542.0) > 0.5:
        raise SystemExit(f"E&W total {ew_total} ≠ 59597542")
    if abs(ew_non - 10_017_972.0) > 0.5:
        raise SystemExit(f"E&W non-UK born {ew_non} ≠ 10017972")
    if abs(ew_2021 - 679_592.0) > 0.5:
        raise SystemExit(f"E&W arrived 2020–21 {ew_2021} ≠ 679592")
    print(f"observations: {len(observations)}")
    print(f"E&W non-UK born: {ew_non:,.0f}")
    print(f"E&W arrived 2020–21: {ew_2021:,.0f}")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
