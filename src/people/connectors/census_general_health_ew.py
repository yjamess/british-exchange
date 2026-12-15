"""Census 2021 general health, England and Wales (TS037 and TS037ASP).

PE-G2-04J, indicator ``census-general-health-ew``.

Plain language:
1. Pin two Nomis zips. TS037 is the count of usual residents in each health
   category. TS037ASP is the age-standardised percentage (ESP2013), which is
   what the ONS bulletin uses when it compares places.
2. Keep country, English regions, lower-tier local authorities and English
   counties. The rule lives in ``_census_bulk`` and is shared with disability.
3. Write one observation per place per published category. Counts and
   percentages stay in different series. Nothing is derived.

Self-reported health on Census Day. Not a diagnosis, not healthy life
expectancy, and not a death rate. England and Wales only.
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._census_bulk import kept_rows
from ._health_common import HealthPinConnector
from ._pinned import Pin, note_get, notes_line, require
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "census-general-health-ew"
UNIT_COUNT = "persons (usual residents)"
UNIT_ASP = "percent (age-standardised, ESP2013)"
SOURCE_LANDING = "https://www.ons.gov.uk/datasets/TS037/editions/2021/versions/1"
BULLETIN_URL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/"
    "healthandwellbeing/bulletins/generalhealthenglandandwales/census2021"
)
PERIOD = "2021-03-21"
NOTION_URL = "https://app.notion.com/p/43765471768581f98a21f0899f421504"
OFFICIAL_RELEASE = "2023-01-19"

PIN_COUNTS = Pin(
    url="https://www.nomisweb.co.uk/output/census/2021/census2021-ts037.zip",
    raw_path="raw/2026-12-15/census2021-ts037.zip",
    sha256="d379050211a02021e6b6d9a398600de363a6b82e3ded537bdfb3c0216555d959",
    release_date=OFFICIAL_RELEASE,
    content_type="application/zip",
)
PIN_ASP = Pin(
    url="https://www.nomisweb.co.uk/output/census/2021/census2021-ts037asp.zip",
    raw_path="raw/2026-12-15/census2021-ts037asp.zip",
    sha256="194dd1c38ea8eefda292f1264d177c2091b7ec3c6de732b8e4d78c6500caf7f1",
    release_date=OFFICIAL_RELEASE,
    content_type="application/zip",
)

# kind, role, column header as printed in the Nomis CSV.
# The age-standardised file capitalises "Health"; the count file does not.
COUNT_COLUMNS: tuple[tuple[str, str, str], ...] = (
    ("total", "total", "General health: Total: All usual residents"),
    ("very_good", "category", "General health: Very good health"),
    ("good", "category", "General health: Good health"),
    ("fair", "category", "General health: Fair health"),
    ("bad", "category", "General health: Bad health"),
    ("very_bad", "category", "General health: Very bad health"),
)
ASP_COLUMNS: tuple[tuple[str, str, str], ...] = (
    ("very_good", "category", "General Health: Very good health"),
    ("good", "category", "General Health: Good health"),
    ("fair", "category", "General Health: Fair health"),
    ("bad", "category", "General Health: Bad health"),
    ("very_bad", "category", "General Health: Very bad health"),
)
COUNT_CATEGORIES = ("very_good", "good", "fair", "bad", "very_bad")

# 3 countries + 9 regions + 24 counties + 331 lower-tier authorities.
_PLACES = 367
EXPECTED_ROWS = _PLACES * (len(COUNT_COLUMNS) + len(ASP_COLUMNS))


def _cell(row: dict[str, str], column: str, code: str) -> float:
    if column not in row:
        raise KeyError(f"{code}: missing column {column!r}")
    raw = (row.get(column) or "").strip()
    if raw == "":
        raise ValueError(f"{code}: blank cell in {column!r}")
    return float(raw)


def _observations(
    zip_path: Path,
    stem: str,
    columns: tuple[tuple[str, str, str], ...],
    *,
    unit: str,
    series: str,
    measure: str,
    source_version: str,
) -> list[Observation]:
    out: list[Observation] = []
    for level, row in kept_rows(zip_path, stem):
        code = row["geography code"].strip()
        label = row["geography"].strip()
        if not label:
            raise ValueError(f"{stem}: {code} has no name")
        for kind, role, column in columns:
            notes = notes_line(
                series=series,
                kind=kind,
                role=role,
                geo_level=level,
                boundary_version="census2021",
                measure_type=measure,
                standard="ESP2013" if measure == "age_standardised_proportion" else "",
                census_day=PERIOD,
            )
            out.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=PERIOD,
                    period_end=PERIOD,
                    geography_code=code,
                    geography_label=label,
                    value=_cell(row, column, code),
                    unit=unit,
                    observation_status="final",
                    source_version=source_version,
                    notes=notes,
                )
            )
    return out


def _assert_categories_sum(rows: list[Observation]) -> None:
    """The five health categories must add up to the published total, per place."""
    totals: dict[str, float] = {}
    parts: dict[str, float] = {}
    for obs in rows:
        if note_get(obs.notes, "series") != "TS037":
            continue
        if obs.value is None:
            raise ValueError(f"Missing value for {obs.geography_code}")
        kind = note_get(obs.notes, "kind")
        if kind == "total":
            totals[obs.geography_code] = obs.value
        elif kind in COUNT_CATEGORIES:
            parts[obs.geography_code] = parts.get(obs.geography_code, 0.0) + obs.value
    if set(totals) != set(parts):
        raise ValueError("Total and category places do not match")
    for code, total in totals.items():
        if total != parts[code]:
            raise ValueError(f"{code}: categories {parts[code]} != total {total}")


def parse(data_root: Path) -> list[Observation]:
    rows = _observations(
        data_root / PIN_COUNTS.raw_path,
        "census2021-ts037",
        COUNT_COLUMNS,
        unit=UNIT_COUNT,
        series="TS037",
        measure="count",
        source_version="Census 2021 TS037 (Nomis bulk, issued 2023-01-19)",
    )
    rows.extend(
        _observations(
            data_root / PIN_ASP.raw_path,
            "census2021-ts037asp",
            ASP_COLUMNS,
            unit=UNIT_ASP,
            series="TS037ASP",
            measure="age_standardised_proportion",
            source_version="Census 2021 TS037ASP (Nomis bulk, issued 2023-01-19)",
        )
    )
    _assert_categories_sum(rows)
    keys = [(obs.geography_code, obs.notes) for obs in rows]
    if len(keys) != len(set(keys)):
        raise ValueError("Duplicate geography + notes")
    if len(rows) != EXPECTED_ROWS:
        raise ValueError(f"{len(rows)} rows, expected {EXPECTED_ROWS}")
    rows.sort(key=lambda obs: (obs.geography_code, obs.notes))
    require(rows, INDICATOR_ID)
    return rows


class CensusGeneralHealthEwConnector(HealthPinConnector):
    pins = (PIN_COUNTS, PIN_ASP)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Census general health (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="TS037 and TS037ASP Census 2021",
            geography=(
                "England and Wales: country (England, Wales, England and Wales), "
                "nine English regions, 331 lower-tier local authorities, 24 English "
                "counties (E10). Census 2021 boundaries."
            ),
            frequency="census",
            unit=f"{UNIT_COUNT}; {UNIT_ASP} — see each row's unit",
            definition=(
                "Usual residents of England and Wales on Census Day 2021 by "
                "self-reported general health: very good, good, fair, bad, very bad. "
                "TS037 is the count. TS037ASP is the age-standardised percentage "
                "(2013 European Standard Population), which is the figure the ONS "
                "bulletin uses to compare places and to compare with 2011."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.census_general_health_ew",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Read Nomis TS037 and TS037ASP country, region, upper-tier and "
                "lower-tier CSVs. Store every published count column (total and five "
                "categories) and every published age-standardised percentage. "
                "series=TS037 is a count; series=TS037ASP is an ESP2013 percentage. "
                "geo_level=country|region|utla|la. No crude percentage is calculated. "
                "Wales is kept from the country file only. Upper-tier rows that "
                "repeat a lower-tier code are not stored again. OA, LSOA and MSOA "
                "stay in the raw count zip."
            ),
            caveats=(
                "England and Wales only. Not the UK. Scotland and Northern Ireland "
                "are different censuses and are not in these files. This is a "
                "self-report on one day (21 March 2021), during the coronavirus "
                "pandemic; ONS says that may have affected how people rated their "
                "health. It is not a clinical measure, not healthy life expectancy, "
                "and not a death rate. Do not plot a count against an "
                "age-standardised percentage. The bulletin's percentages are the "
                "age-standardised ones; the millions beside them are the counts. "
                "A crude percentage (count divided by total) is a different number: "
                "England very good health is 48.5% crude and 47.5% age-standardised. "
                "Disclosure control means places do not add up: the nine English "
                "regions sum to 1 more usual resident than England, and England plus "
                "Wales is 1 fewer than England and Wales. Use each place's own "
                "total. The five categories do add to the total inside one place. "
                "Age-standardised percentages are rounded to one decimal and need "
                "not sum to 100. Nomis metadata says ONS version 1 (issued "
                "2023-01-19). Checked 2026-12-15 against the latest ONS lower-tier "
                "CSV (TS037 version 3, TS037ASP version 2): all 1,655 category "
                "cells in each file match. The ONS long file also has 'Does not "
                "apply', which is 0 in every lower-tier authority and is not a "
                "Nomis column, so it is not stored."
            ),
            revision_notes=(
                "Pinned Nomis bulk zips whose metadata says ONS version 1, issued "
                f"{OFFICIAL_RELEASE}. Bulletin: {BULLETIN_URL}"
            ),
            related_indicator_ids=["census-disability-ew"],
            decisions=[
                "Keep country, English regions, lower-tier authorities and English "
                "counties (E10). Do not store a second copy where the upper-tier "
                "code is the same authority as the lower-tier code.",
                "Leave output areas, LSOAs and MSOAs in the raw count zip.",
                "Do not derive a crude percentage. Place comparison uses TS037ASP.",
            ],
            status_note=(
                "Usual residents on Census Day, 21 March 2021, England and Wales "
                "only. The next census is due in 2031. Built for Validation; not "
                "Ready and not loaded to the cloud."
            ),
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if len(evidence) != 2:
            raise ValueError("transform() needs both the count zip and the ASP zip")
        return parse(self.data_root)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        infos = (
            SourceInfo(
                PIN_COUNTS.raw_path,
                "ons-census2021-ts037",
                "Census 2021 TS037 General health (Nomis bulk zip, counts)",
                SOURCE_LANDING,
            ),
            SourceInfo(
                PIN_ASP.raw_path,
                "ons-census2021-ts037asp",
                "Census 2021 TS037ASP General health, age-standardised proportions",
                "https://www.ons.gov.uk/datasets/TS037ASP/editions/2021/versions/1",
            ),
        )
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="Office for National Statistics",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=infos,
        )


def _value(rows: dict[tuple[str, str, str], float], code: str, series: str, kind: str) -> float:
    return rows[(code, series, kind)]


def main() -> None:
    connector = CensusGeneralHealthEwConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)

    index = {
        (obs.geography_code, note_get(obs.notes, "series"), note_get(obs.notes, "kind")): obs.value
        for obs in observations
    }
    # Bulletin 19 Jan 2023. Percentages are age-standardised. Counts are the
    # numbers ONS prints beside them, checked here to the person.
    spots = {
        ("K04000001", "TS037", "total"): 59_597_542.0,
        ("K04000001", "TS037", "very_good"): 28_827_308.0,
        ("K04000001", "TS037", "good"): 20_046_220.0,
        ("K04000001", "TS037", "fair"): 7_597_001.0,
        ("K04000001", "TS037", "bad"): 2_412_358.0,
        ("K04000001", "TS037", "very_bad"): 714_655.0,
        ("K04000001", "TS037ASP", "very_good"): 47.5,
        ("K04000001", "TS037ASP", "good"): 34.1,
        ("K04000001", "TS037ASP", "fair"): 13.1,
        ("K04000001", "TS037ASP", "bad"): 4.2,
        ("K04000001", "TS037ASP", "very_bad"): 1.2,
        ("E92000001", "TS037", "very_good"): 27_390_829.0,
        ("E92000001", "TS037", "very_bad"): 662_881.0,
        ("E92000001", "TS037ASP", "very_good"): 47.5,
        ("E92000001", "TS037ASP", "good"): 34.2,
        ("E92000001", "TS037ASP", "fair"): 13.0,
        ("E92000001", "TS037ASP", "bad"): 4.1,
        ("E92000001", "TS037ASP", "very_bad"): 1.2,
        ("W92000004", "TS037", "very_good"): 1_436_479.0,
        ("W92000004", "TS037", "bad"): 164_102.0,
        ("W92000004", "TS037", "very_bad"): 51_774.0,
        ("W92000004", "TS037ASP", "very_good"): 46.6,
        ("W92000004", "TS037ASP", "good"): 32.5,
        ("W92000004", "TS037ASP", "fair"): 14.1,
        ("W92000004", "TS037ASP", "bad"): 5.1,
        ("W92000004", "TS037ASP", "very_bad"): 1.6,
    }
    for key, expected in spots.items():
        got = _value(index, *key)
        if got != expected:
            raise SystemExit(f"{key}: {got} != {expected}")
    print(f"observations: {len(observations)}")
    for item in evidence:
        print(f"checksum {item.path} {item.checksum_sha256}")


if __name__ == "__main__":
    main()
