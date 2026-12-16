"""Census 2021 disability, England and Wales (TS038 and TS038ASP).

PE-G2-04K, indicator ``census-disability-ew``.

Plain language:
1. Pin two Nomis zips. TS038 is the count. TS038ASP is the age-standardised
   percentage (ESP2013), which is what the ONS bulletin compares across places.
2. Keep the same places as general health (see ``_census_bulk``).
3. Store every published category, including the two totals ONS already added
   up ("disabled" and "not disabled"). Those totals are marked role=parent so
   they are not added to their parts again.

England and Wales used a two-stage Equality Act question in 2021. Scotland's
Census 2022 and the Northern Ireland Census 2021 kept the older single-stage
wording. Those are not in this indicator and must not be joined to it.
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

INDICATOR_ID = "census-disability-ew"
UNIT_COUNT = "persons (usual residents)"
UNIT_ASP = "percent (age-standardised, ESP2013)"
SOURCE_LANDING = "https://www.ons.gov.uk/datasets/TS038/editions/2021/versions/1"
BULLETIN_URL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/"
    "healthandwellbeing/bulletins/disabilityenglandandwales/census2021"
)
PERIOD = "2021-03-21"
NOTION_URL = "https://app.notion.com/p/4376547176858183b883f542273c164a"
OFFICIAL_RELEASE = "2023-01-19"

PIN_COUNTS = Pin(
    url="https://www.nomisweb.co.uk/output/census/2021/census2021-ts038.zip",
    raw_path="raw/2026-12-15/census2021-ts038.zip",
    sha256="74d42a2b4138d3182a17e99eba1140d571ee2a48edf4a0210ab525e1aca8bff6",
    release_date=OFFICIAL_RELEASE,
    content_type="application/zip",
)
PIN_ASP = Pin(
    url="https://www.nomisweb.co.uk/output/census/2021/census2021-ts038asp.zip",
    raw_path="raw/2026-12-15/census2021-ts038asp.zip",
    sha256="e48c98bfff81109018caa32e93b1eec143d7f05956e82d74053a57d48a979e7f",
    release_date=OFFICIAL_RELEASE,
    content_type="application/zip",
)

# Nomis spells "long term" as two words. The later ONS long CSV spells
# "long-term". The numbers are the same; we keep the Nomis header.
COUNT_COLUMNS: tuple[tuple[str, str, str], ...] = (
    ("total", "total", "Disability: Total: All usual residents"),
    ("disabled", "parent", "Disability: Disabled under the Equality Act"),
    (
        "limited_a_lot",
        "category",
        "Disability: Disabled under the Equality Act: Day-to-day activities limited a lot",
    ),
    (
        "limited_a_little",
        "category",
        "Disability: Disabled under the Equality Act: Day-to-day activities limited a little",
    ),
    ("not_disabled", "parent", "Disability: Not disabled under the Equality Act"),
    (
        "condition_not_limited",
        "category",
        "Disability: Not disabled under the Equality Act: Has long term physical or "
        "mental health condition but day-to-day activities are not limited",
    ),
    (
        "no_long_term_condition",
        "category",
        "Disability: Not disabled under the Equality Act: No long term physical or "
        "mental health conditions",
    ),
)
ASP_COLUMNS: tuple[tuple[str, str, str], ...] = (
    (
        "limited_a_lot",
        "category",
        "Disability: Disabled under the Equality Act: Day-to-day activities limited a lot",
    ),
    (
        "limited_a_little",
        "category",
        "Disability: Disabled under the Equality Act: Day-to-day activities limited a little",
    ),
    ("not_disabled", "category", "Disability: Not disabled under the Equality Act"),
)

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
                    notes=notes_line(
                        series=series,
                        kind=kind,
                        role=role,
                        geo_level=level,
                        boundary_version="census2021",
                        measure_type=measure,
                        standard="ESP2013" if measure == "age_standardised_proportion" else "",
                        wording="equality_act_two_stage",
                        census_day=PERIOD,
                    ),
                )
            )
    return out


def _kind_map(rows: list[Observation]) -> dict[tuple[str, str], float]:
    """Map (geography, kind) for the count series only."""
    out: dict[tuple[str, str], float] = {}
    for obs in rows:
        if note_get(obs.notes, "series") != "TS038":
            continue
        if obs.value is None:
            raise ValueError(f"Missing value for {obs.geography_code}")
        key = (obs.geography_code, note_get(obs.notes, "kind"))
        if key in out:
            raise ValueError(f"Duplicate count {key}")
        out[key] = obs.value
    return out


def _assert_published_sums(rows: list[Observation]) -> None:
    """Parents must equal their published parts, inside one place.

    ``disabled`` is limited a lot + limited a little.
    ``not_disabled`` is the two "not disabled" categories.
    ``total`` is disabled + not disabled.
    Do not add a parent to its children.
    """
    index = _kind_map(rows)
    codes = {code for code, _kind in index}
    for code in codes:
        limited = index[(code, "limited_a_lot")] + index[(code, "limited_a_little")]
        not_limited = index[(code, "condition_not_limited")] + index[(code, "no_long_term_condition")]
        if index[(code, "disabled")] != limited:
            raise ValueError(f"{code}: disabled != limited a lot + limited a little")
        if index[(code, "not_disabled")] != not_limited:
            raise ValueError(f"{code}: not_disabled != its two categories")
        if index[(code, "total")] != index[(code, "disabled")] + index[(code, "not_disabled")]:
            raise ValueError(f"{code}: total != disabled + not disabled")


def parse(data_root: Path) -> list[Observation]:
    rows = _observations(
        data_root / PIN_COUNTS.raw_path,
        "census2021-ts038",
        COUNT_COLUMNS,
        unit=UNIT_COUNT,
        series="TS038",
        measure="count",
        source_version="Census 2021 TS038 (Nomis bulk, issued 2023-01-19)",
    )
    rows.extend(
        _observations(
            data_root / PIN_ASP.raw_path,
            "census2021-ts038asp",
            ASP_COLUMNS,
            unit=UNIT_ASP,
            series="TS038ASP",
            measure="age_standardised_proportion",
            source_version="Census 2021 TS038ASP (Nomis bulk, issued 2023-01-19)",
        )
    )
    _assert_published_sums(rows)
    keys = [(obs.geography_code, obs.notes) for obs in rows]
    if len(keys) != len(set(keys)):
        raise ValueError("Duplicate geography + notes")
    if len(rows) != EXPECTED_ROWS:
        raise ValueError(f"{len(rows)} rows, expected {EXPECTED_ROWS}")
    outside = sorted(
        {
            obs.geography_code
            for obs in rows
            if obs.geography_code.startswith(("S", "N")) or obs.geography_code == "K02000001"
        }
    )
    if outside:
        raise ValueError(f"Scotland, Northern Ireland or UK codes present: {outside}")
    rows.sort(key=lambda obs: (obs.geography_code, obs.notes))
    require(rows, INDICATOR_ID)
    return rows


class CensusDisabilityEwConnector(HealthPinConnector):
    pins = (PIN_COUNTS, PIN_ASP)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Census disability (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="TS038 and TS038ASP Census 2021",
            geography=(
                "England and Wales: country (England, Wales, England and Wales), "
                "nine English regions, 331 lower-tier local authorities, 24 English "
                "counties (E10). Census 2021 boundaries."
            ),
            frequency="census",
            unit=f"{UNIT_COUNT}; {UNIT_ASP} — see each row's unit",
            definition=(
                "Usual residents of England and Wales on Census Day 2021 by "
                "disability under the Equality Act 2010. Someone is disabled if a "
                "physical or mental health condition, lasting or expected to last "
                "12 months or more, reduces their ability to carry out day-to-day "
                "activities a little or a lot. This is the two-stage Census 2021 "
                "question. TS038 is the count, including the published 'disabled' "
                "and 'not disabled' totals. TS038ASP is the age-standardised "
                "percentage (2013 European Standard Population) for limited a lot, "
                "limited a little, and not disabled."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.census_disability_ew",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Read Nomis TS038 and TS038ASP country, region, upper-tier and "
                "lower-tier CSVs. Store every published count column and every "
                "published age-standardised percentage. series=TS038 is a count; "
                "series=TS038ASP is an ESP2013 percentage. role=parent marks the "
                "published 'disabled' and 'not disabled' totals (they already "
                "include their categories). wording=equality_act_two_stage on every "
                "row. No disabled percentage is derived by adding the two "
                "age-standardised limitation categories. Wales is kept from the "
                "country file only. Upper-tier rows that repeat a lower-tier code "
                "are not stored again. OA, LSOA and MSOA stay in the raw count zip."
            ),
            caveats=(
                "England and Wales only, Equality Act two-stage wording. Do not "
                "join to Scotland Census 2022 or Northern Ireland Census 2021: "
                "those kept the 2011 single-stage question, so a disabled rate is "
                "not comparable. The 2011 to 2021 change of question also means "
                "the 2011 figures in the bulletin are not a clean time series; "
                "they are not stored here. Census Day was during the coronavirus "
                "pandemic; ONS says that may have affected how people answered. "
                "This is a self-report, not a benefit claim and not a GP register. "
                "Do not add role=parent to its categories. Do not plot a count "
                "against an age-standardised percentage. The bulletin's 17.7% "
                "(England), 21.1% (Wales) and 17.8% (England and Wales) are "
                "age-standardised: they equal limited-a-lot plus limited-a-little "
                "in TS038ASP at those three places. The 9.8 million, 670,000 and "
                "10.4 million beside them are the TS038 counts. A crude percentage "
                "is different (England 9,774,510 / 56,490,048 is 17.3%, not 17.7%). "
                "TS038ASP does not publish a single 'disabled' percentage, so none "
                "is derived. Disclosure control: places do not add up, and the "
                "usual-resident total is not the same number as in TS037 (England "
                "differs by 2 people, Wales by 1). Use each table's own total. "
                "Inside one place, the published parts do add to the published "
                "parents. Nomis metadata says ONS version 1 (issued 2023-01-19). "
                "Checked 2026-12-15 against the latest ONS lower-tier CSV (TS038 "
                "version 3, TS038ASP version 2): all 1,324 leaf counts and all 993 "
                "age-standardised cells match. 'Does not apply' is 0 everywhere in "
                "the ONS file and is not stored. The ONS file hyphenates "
                "'long-term'; Nomis does not; the counts still match."
            ),
            revision_notes=(
                "Pinned Nomis bulk zips whose metadata says ONS version 1, issued "
                f"{OFFICIAL_RELEASE}. Bulletin: {BULLETIN_URL}"
            ),
            related_indicator_ids=["census-general-health-ew"],
            decisions=[
                "Equality Act two-stage, England and Wales only. Scotland and "
                "Northern Ireland are out of this indicator.",
                "Keep country, English regions, lower-tier authorities and English "
                "counties (E10). Do not store a second copy where the upper-tier "
                "code is the same authority as the lower-tier code.",
                "Leave output areas, LSOAs and MSOAs in the raw count zip.",
                "Store the published disabled and not-disabled totals as "
                "role=parent. Do not derive an age-standardised disabled percentage.",
            ],
            status_note=(
                "Usual residents on Census Day, 21 March 2021, England and Wales "
                "only, Equality Act two-stage question. The next census is due in "
                "2031. Built for Validation; not Ready and not loaded to the cloud."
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
                "ons-census2021-ts038",
                "Census 2021 TS038 Disability (Nomis bulk zip, counts)",
                SOURCE_LANDING,
            ),
            SourceInfo(
                PIN_ASP.raw_path,
                "ons-census2021-ts038asp",
                "Census 2021 TS038ASP Disability, age-standardised proportions",
                "https://www.ons.gov.uk/datasets/TS038ASP/editions/2021/versions/1",
            ),
        )
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="Office for National Statistics",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=infos,
        )


def main() -> None:
    connector = CensusDisabilityEwConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)

    index = {
        (obs.geography_code, note_get(obs.notes, "series"), note_get(obs.notes, "kind")): obs.value
        for obs in observations
    }
    # Bulletin 19 Jan 2023. 17.7 / 21.1 / 17.8 are age-standardised
    # (limited a lot + limited a little). The people counts are TS038.
    spots = {
        ("E92000001", "TS038", "total"): 56_490_048.0,
        ("E92000001", "TS038", "disabled"): 9_774_510.0,
        ("E92000001", "TS038", "limited_a_lot"): 4_140_357.0,
        ("E92000001", "TS038", "limited_a_little"): 5_634_153.0,
        ("E92000001", "TS038ASP", "limited_a_lot"): 7.5,
        ("E92000001", "TS038ASP", "limited_a_little"): 10.2,
        ("E92000001", "TS038ASP", "not_disabled"): 82.3,
        ("W92000004", "TS038", "total"): 3_107_494.0,
        ("W92000004", "TS038", "disabled"): 670_266.0,
        ("W92000004", "TS038ASP", "limited_a_lot"): 10.0,
        ("W92000004", "TS038ASP", "limited_a_little"): 11.1,
        ("W92000004", "TS038ASP", "not_disabled"): 78.9,
        ("K04000001", "TS038", "total"): 59_597_542.0,
        ("K04000001", "TS038", "disabled"): 10_444_776.0,
        ("K04000001", "TS038ASP", "limited_a_lot"): 7.6,
        ("K04000001", "TS038ASP", "limited_a_little"): 10.2,
        ("K04000001", "TS038ASP", "not_disabled"): 82.2,
    }
    for key, expected in spots.items():
        got = index[key]
        if got != expected:
            raise SystemExit(f"{key}: {got} != {expected}")
    # Bulletin disabled percentages, at country level only, are the sum of the
    # two published age-standardised categories. Not stored as a new series.
    headlines = {
        "E92000001": 17.7,
        "W92000004": 21.1,
        "K04000001": 17.8,
    }
    for code, expected in headlines.items():
        # One decimal, as the bulletin prints it. 7.6 + 10.2 is not exact in
        # binary, so round before comparing (17.7999... is the published 17.8).
        got = round(
            index[(code, "TS038ASP", "limited_a_lot")]
            + index[(code, "TS038ASP", "limited_a_little")],
            1,
        )
        if got != expected:
            raise SystemExit(f"{code}: age-standardised disabled {got} != {expected}")
    print(f"observations: {len(observations)}")
    for item in evidence:
        print(f"checksum {item.path} {item.checksum_sha256}")


if __name__ == "__main__":
    main()
