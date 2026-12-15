"""Census 2021 TS017 — household size (England and Wales stocks).

Approach (plain language):
1. Pin the Nomis bulk ``census2021-ts017.zip`` (released with Census 2021).
2. Read country, region and lower-tier local authority CSVs (skip MSOA/LSOA/OA).
3. Emit the published size bands: 1, 2, 3, 4, 5, 6, 7 and "8 or more" people,
   plus the total number of households (same total as TS003).

Household size here is *people usually resident in one household*. It is not
dwelling size, rooms or bedrooms (Housing & Land owns overcrowding and
occupancy). The top band is open-ended ("8 or more"), so a mean household size
is not derived from this table — the LFS series in ``families-and-households``
publishes the UK mean directly. Census Day stocks, not survey estimates.
"""

from __future__ import annotations

import csv
import zipfile
from io import StringIO
from pathlib import Path
from typing import Sequence

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._pinned import Pin, PinnedConnector, notes_line, require
from .census_household_composition import _geo_level

INDICATOR_ID = "census-household-size"
SOURCE_LANDING = "https://www.ons.gov.uk/datasets/TS017"
PIN = Pin(
    url="https://www.nomisweb.co.uk/output/census/2021/census2021-ts017.zip",
    raw_path="raw/2026-12-02/census2021-ts017.zip",
    sha256="1896c2585265ac22991d71065dd1b4382b6605726466681f59042b0d288c033b",
    release_date="2022-12-13",  # ONS dataset page + zip metadata: "Issued" / original release
    content_type="application/zip",
)
SOURCE_VERSION = "Census 2021 TS017 (Nomis bulk)"
PERIOD = "2021-03-21"
NOTION_URL = "https://app.notion.com/p/42a65471768581c8a704ee5a8401dd04"

MEMBERS: tuple[tuple[str, str], ...] = (
    ("census2021-ts017-ctry.csv", "country"),
    ("census2021-ts017-rgn.csv", "region"),
    ("census2021-ts017-ltla.csv", "la"),
)
PUBLISHED_KINDS: tuple[tuple[str, str], ...] = (
    ("total", "Household size: Total: All household spaces; measures: Value"),
    ("size_1", "Household size: 1 person in household; measures: Value"),
    ("size_2", "Household size: 2 people in household; measures: Value"),
    ("size_3", "Household size: 3 people in household; measures: Value"),
    ("size_4", "Household size: 4 people in household; measures: Value"),
    ("size_5", "Household size: 5 people in household; measures: Value"),
    ("size_6", "Household size: 6 people in household; measures: Value"),
    ("size_7", "Household size: 7 people in household; measures: Value"),
    ("size_8_plus", "Household size: 8 or more people in household; measures: Value"),
)


def parse_ts017(zip_path: Path) -> list[Observation]:
    out: list[Observation] = []
    with zipfile.ZipFile(zip_path) as archive:
        for member, want_level in MEMBERS:
            text = archive.read(member).decode("utf-8-sig")
            for row in csv.DictReader(StringIO(text)):
                code = (row.get("geography code") or "").strip()
                label = (row.get("geography") or "").strip()
                level = _geo_level(code)
                if not code or level != want_level:
                    continue
                for kind, column in PUBLISHED_KINDS:
                    raw = (row.get(column) or "").strip()
                    if not raw:
                        continue
                    out.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=PERIOD,
                            period_end=PERIOD,
                            geography_code=code,
                            geography_label=label,
                            value=float(raw),
                            unit="households",
                            observation_status="final",
                            source_version=SOURCE_VERSION,
                            notes=notes_line(
                                series="TS017",
                                kind=kind,
                                geo_level=level,
                                boundary_version="census2021",
                                measure_type="stock",
                                census_day=PERIOD,
                                unit="households",
                            ),
                        )
                    )
    require(out, INDICATOR_ID)
    return out


class CensusHouseholdSizeConnector(PinnedConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Census household size (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="TS017 Census 2021",
            geography="England and Wales (country, region, LTLA)",
            frequency="census",
            unit="households",
            definition=(
                "Households on Census Day 2021 by number of usual residents (1 to 8 or "
                "more). Stocks of households — not LFS survey estimates, not dwelling "
                "size or bedrooms."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.census_household_size",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse Nomis TS017 country, region and LTLA CSVs. kind=total|size_1…"
                "size_8_plus; boundary_version=census2021; measure_type=stock."
            ),
            caveats=(
                "England and Wales only (Scotland 2022 and Northern Ireland 2021 need "
                "separate source validation). Open top band (8+) means no exact mean. "
                "Household size ≠ overcrowding/occupancy (Housing). Census 2021 LA "
                "boundaries differ from later vintages. Totals do not add up across "
                "geographies (disclosure control): the 309 English local authorities "
                "sum to 24 more than England, the 22 Welsh ones to 4 fewer than "
                "Wales, and England plus Wales to 5 more than England and Wales. Use "
                "each geography's own total; do not sum or subtract across "
                "geographies or tables. One-person household counts differ from "
                "TS003 at 49 of 343 geography codes (by up to 3). "
                "Version: this file is pinned to ONS version 1 (release date "
                "2022-12-13). Later versions exist; the latest is version 3 "
                "(release date 2023-03-28). Checked on 2 Dec 2026 against the "
                "ONS version 3 CSV (local authority level only): all 331 local "
                "authority totals and all 2,979 local authority cells that map to "
                "a version 1 column are "
                "identical (0 cells differ; England, Wales and England-and-Wales "
                "sums of local authority totals are also identical). ONS lists "
                "no alerts or changes."
            ),
            revision_notes=(
                "Pinned Nomis bulk zip (dataset version 1, released by ONS 13 Dec "
                "2022; the Nomis files are dated 3 Nov 2022)."
            ),
            related_indicator_ids=["census-household-composition", "families-and-households"],
            status_note=(
                "TS017 and TS003 agree at England and Wales level (24,783,199 "
                "households) but not everywhere: 254 of 343 geography codes differ by "
                "up to 7 households (ONS disclosure control), e.g. England 23,436,090 "
                "in TS017 vs 23,436,086 in TS003. Never subtract one table from the "
                "other; use each table's own total."
            ),
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_ts017(self.data_root / PIN.raw_path)


def main() -> None:
    connector = CensusHouseholdSizeConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    by = {(o.geography_code, o.notes.split("kind=")[1].split(";")[0]): o.value for o in observations}
    total, one = by[("K04000001", "total")], by[("K04000001", "size_1")]
    bands = sum(v for (g, k), v in by.items() if g == "K04000001" and k.startswith("size_"))
    if total != 24_783_199.0 or one != 7_481_788.0 or bands != total:
        raise SystemExit(f"E&W spots fail: total={total} one={one} bands={bands}")
    print(f"observations: {len(observations)}")


if __name__ == "__main__":
    main()
