"""Census 2021 TS003 — household composition (England and Wales stocks).

Approach (plain language):
1. Pin the Nomis bulk ``census2021-ts003.zip``.
2. Read country, region and lower-tier LA CSVs (skip MSOA/LSOA/OA).
3. Emit stock observations for headline composition groups (one person,
   single family, other) plus a few useful sub-kinds.

Census Day stocks — not LFS survey estimates and not dwelling tenure
(Housing). Unit is households.

Pattern: https://docs.python.org/3/library/csv.html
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

INDICATOR_ID = "census-household-composition"
UNIT = "households"
SOURCE_LANDING = "https://www.ons.gov.uk/datasets/TS003"
PINNED_URL = "https://www.nomisweb.co.uk/output/census/2021/census2021-ts003.zip"
PINNED_RAW = "raw/2026-12-01/census2021-ts003.zip"
OFFICIAL_RELEASE_DATE = "2022-12-13"
SOURCE_VERSION = "Census 2021 TS003 (Nomis bulk)"
EXPECTED_CHECKSUM = (
    "86f1a4097a2e1cd69e162cd5d36f75ce2f23c05e5da70a81075e36fbde9c92f1"
)
PERIOD_START = "2021-03-21"
PERIOD_END = "2021-03-21"
NOTION_URL = "https://app.notion.com/p/42965471768581479729f1b975cd847c"

# member → allowed geo_level (Wales appears in both ctry and rgn — keep once)
MEMBERS: tuple[tuple[str, str], ...] = (
    ("census2021-ts003-ctry.csv", "country"),
    ("census2021-ts003-rgn.csv", "region"),
    ("census2021-ts003-ltla.csv", "la"),
)

PUBLISHED_KINDS: tuple[tuple[str, str], ...] = (
    ("total", "Household composition: Total; measures: Value"),
    (
        "one_person",
        "Household composition: One person household; measures: Value",
    ),
    (
        "one_person_66_plus",
        "Household composition: One person household: Aged 66 years and over; "
        "measures: Value",
    ),
    (
        "single_family",
        "Household composition: Single family household; measures: Value",
    ),
    (
        "married_or_civil_couple",
        "Household composition: Single family household: Married or civil "
        "partnership couple; measures: Value",
    ),
    (
        "cohabiting_couple",
        "Household composition: Single family household: Cohabiting couple "
        "family; measures: Value",
    ),
    (
        "lone_parent",
        "Household composition: Single family household: Lone parent family; "
        "measures: Value",
    ),
    (
        "other_household",
        "Household composition: Other household types; measures: Value",
    ),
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
        f"series=TS003; kind={kind}; geo_level={geo_level}; "
        "boundary_version=census2021; measure_type=stock; "
        "census_day=2021-03-21; unit=households"
    )


def _cell(row: dict[str, str], col: str) -> float | None:
    raw = (row.get(col) or "").strip()
    if not raw:
        return None
    return float(raw)


def parse_ts003(zip_path: Path) -> list[Observation]:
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
                for kind, col in PUBLISHED_KINDS:
                    value = _cell(row, col)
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
        raise ValueError("No Census TS003 observations parsed")
    observations.sort(key=lambda o: (o.geography_code, o.notes))
    return observations


class CensusHouseholdCompositionConnector(Connector):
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
            title="Census household composition (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="TS003 Census 2021",
            geography="England and Wales (country, region, LTLA)",
            frequency="census",
            unit=UNIT,
            definition=(
                "Households on Census Day 2021 by composition: one-person, "
                "single-family (married/civil, cohabiting, lone parent) and "
                "other household types. Stocks of households — not LFS survey "
                "estimates and not dwelling tenure."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.census_household_composition",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse Nomis TS003 country, region and LTLA CSVs. kind= dims; "
                "boundary_version=census2021; measure_type=stock."
            ),
            caveats=(
                "England and Wales only. Household ≠ dwelling ≠ family count "
                "from LFS. Census 2021 LA boundaries may differ from LAD23. "
                "Do not splice with Families and households LFS without labelling. "
                "Version: this file is pinned to ONS version 1 (release date "
                "2022-12-13). Later versions exist; the latest is version 4 "
                "(release date 2023-11-16). Checked on 2 Dec 2026 against the "
                "ONS version 4 CSV (local authority level only): all 331 local "
                "authority totals and all 4,634 local authority cells that map "
                "to a version 1 column are identical (0 cells differ; England, "
                "Wales and England-and-Wales sums of local authority totals are "
                "also identical). ONS lists no alerts or changes. The only "
                "difference is the label of the category 'Other family "
                "composition', which version 4 files under 'Other household "
                "types: Other related household' instead of 'Single family "
                "household'; its values are identical."
            ),
            revision_notes=(
                f"Pinned Nomis bulk zip (ONS TS003 version 1); ONS table "
                f"release date {OFFICIAL_RELEASE_DATE}."
            ),
            related_indicator_ids=[
                "families-and-households",
                "census-country-of-birth",
            ],
            status_note=(
                "Bulletin: https://www.ons.gov.uk/peoplepopulationandcommunity/"
                "householdcharacteristics/homeinternetandsocialmediausage/"
                "bulletins/householdandresidentcharacteristicsenglandandwales/"
                "census2021"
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
        return parse_ts003(self.data_root / PINNED_RAW)


def main() -> None:
    connector = CensusHouseholdCompositionConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    by_key = {
        (o.geography_code, o.notes.split("kind=")[1].split(";")[0]): o
        for o in observations
    }
    total = by_key[("K04000001", "total")].value
    one = by_key[("K04000001", "one_person")].value
    fam = by_key[("K04000001", "single_family")].value
    if total != 24_783_199.0 or one != 7_481_788.0 or fam != 15_613_018.0:
        raise SystemExit(f"E&W spots fail: total={total} one={one} fam={fam}")
    share_one = 100.0 * (one or 0) / (total or 1)
    share_fam = 100.0 * (fam or 0) / (total or 1)
    if abs(share_one - 30.2) > 0.05 or abs(share_fam - 63.0) > 0.05:
        raise SystemExit(f"shares fail: one={share_one:.2f} fam={share_fam:.2f}")
    print(f"observations: {len(observations)}")
    print(f"E&W households: {total:,.0f}; one-person {share_one:.1f}%; single-family {share_fam:.1f}%")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
