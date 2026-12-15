"""ONS Population estimates by marital status and living arrangements (E&W).

Approach (plain language):
1. Pin ``maritalstatuslivingarrangements2002to2025englandandwales.xlsx``
   (released 31 July 2026).
2. Tables 1–3 give *legal marital status* by age group (all / male / female);
   Tables 4–6 give *living arrangements* (living in a couple or not, and the
   legal history behind it); Table 7 splits married people into opposite-sex and
   same-sex marriages (2015 onwards).
3. One observation per table row × age group × year. Estimate, CV class and
   95% CI half-width are kept (CI in notes).

Two different questions that the source keeps apart and so do we:
- legal marital status = what the law records;
- living arrangement = who someone lives with, whatever the law says.
So "never married" is not "single", and "not living in a couple" is not
"living alone" (a person can live with parents, friends or children).

Age groups changed in 2025 (minimum marriage age rose to 18, so under-18s are
now reported as 0–17 instead of 0–15). Groups are stored exactly as published;
only groups that exist in every year (for living arrangements: 30–34 up to 70
and over) form unbroken series.

Symbols: ``[x]``/``[z]`` (not available / not applicable — usually a group that
does not exist that year) are not emitted; ``[w]`` (none estimated) is a real 0;
``[u]`` (unreliable) is emitted as a missing observation.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._pinned import (
    NOT_PUBLISHED_FLAGS,
    Pin,
    PinnedConnector,
    clean_label,
    cv_class,
    estimate_triplets,
    notes_line,
    ons_file_url,
    require,
    to_number,
)

INDICATOR_ID = "marital-status-living-arrangements"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/populationestimatesbymaritalstatusandlivingarrangements"
)
PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/populationandmigration/populationestimates/"
        "datasets/populationestimatesbymaritalstatusandlivingarrangements/current/"
        "maritalstatuslivingarrangements2002to2025englandandwales.xlsx"
    ),
    raw_path="raw/2026-12-02/maritalstatuslivingarrangements2002to2025englandandwales.xlsx",
    sha256="d7b21bf5c4bcac4fc1274edb7cfe9d8ee28a44717bcb5f1229558dbae911ef1e",
    release_date="2026-07-31",
)
SOURCE_VERSION = "Population estimates by marital status and living arrangements, E&W 2002–2025"
EW_CODE = "K04000001"
EW_LABEL = "England and Wales"
NOTION_URL = "https://app.notion.com/p/42a6547176858123ae02e7ec9d33a1d3"

MARITAL = {
    "never married or civil partnered": "never_married",
    "married": "married",
    "civil partnered": "civil_partnered",
    "divorced": "divorced",
    "widowed": "widowed",
}
ARRANGEMENT = {
    "living in a couple: married or civil partnered": "couple_married",
    "living in a couple: cohabiting - never married or civil partnered": "couple_cohabiting_never_married",
    "living in a couple: cohabiting - previously married or civil partnered": "couple_cohabiting_previously_married",
    "not living in a couple: never married or civil partnered": "not_in_couple_never_married",
    "not living in a couple: previously married or civil partnered": "not_in_couple_previously_married",
}
PARTNERSHIP = {"married - opposite sex": "opposite_sex", "married - same sex": "same_sex"}
SEX_BY_TABLE = {"1": "all", "2": "male", "3": "female", "4": "all", "5": "male", "6": "female"}
SEX_WORD = {"all": "all", "males": "male", "females": "female"}

_AGE_RANGE = re.compile(r"^(\d+) to (\d+)$")
_AGE_OVER = re.compile(r"^(\d+) and over$")


def age_code(label: str) -> str:
    text = clean_label(label)
    if text.lower() == "all ages":
        return "all"
    match = _AGE_RANGE.match(text)
    if match:
        return f"{match.group(1)}-{match.group(2)}"
    match = _AGE_OVER.match(text)
    if match:
        return f"{match.group(1)}+"
    return text.lower().replace(" ", "_")


def _emit(
    out: list[Observation],
    *,
    year: int,
    value: float | None,
    flag: str,
    ci: float | None,
    cv: str,
    **dims: str,
) -> None:
    if flag in NOT_PUBLISHED_FLAGS:
        return  # group not defined / not published that year
    missing = value is None
    if flag == "w":
        value, missing = 0.0, False
    out.append(
        Observation(
            indicator_id=INDICATOR_ID,
            period_start=f"{year}-01-01",
            period_end=f"{year}-12-31",
            geography_code=EW_CODE,
            geography_label=EW_LABEL,
            value=None if missing else value,
            unit="persons",
            observation_status="missing" if missing else "final",
            source_version=SOURCE_VERSION,
            notes=notes_line(
                series="MSLA",
                **dims,
                cv=cv if not missing else "",
                ci95=None if ci is None else f"{ci:.0f}",
                gap=flag,
                geo_level="country",
                measure_type="survey",
                source="LFS_Q2+MYE",
            ),
        )
    )


def parse_marital_living(path: Path) -> list[Observation]:
    wb = load_workbook(path, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        for table in "1234567":
            rows = list(wb[table].iter_rows(values_only=True))
            header_idx = next(
                i for i, r in enumerate(rows) if r and r[2] and "Estimate" in str(r[2])
            )
            cols = estimate_triplets(rows[header_idx])
            kind_map, kind = (
                (MARITAL, "marital_status")
                if table in "123"
                else (ARRANGEMENT, "living_arrangement")
                if table in "456"
                else (PARTNERSHIP, "married_partnership")
            )
            dim_name = {
                "marital_status": "status",
                "living_arrangement": "arrangement",
                "married_partnership": "partnership",
            }[kind]
            for row in rows[header_idx + 1 :]:
                if not row or row[0] is None or row[1] is None:
                    continue
                label = clean_label(row[0]).lower()
                if label not in kind_map:
                    continue
                if table == "7":
                    sex, age = SEX_WORD.get(clean_label(row[1]).lower(), ""), "all"
                    if not sex:
                        continue
                else:
                    sex, age = SEX_BY_TABLE[table], age_code(str(row[1]))
                for year, c in sorted(cols.items()):
                    value, flag = to_number(row[c["est"]])
                    ci, _ = to_number(row[c["ci"]]) if "ci" in c else (None, "")
                    _emit(
                        out,
                        year=year,
                        value=value,
                        flag=flag,
                        ci=ci,
                        cv=cv_class(row[c["cv"]]) if "cv" in c else "",
                        kind=kind,
                        **{dim_name: kind_map[label]},
                        sex=sex,
                        age=age,
                    )
    finally:
        wb.close()
    require(out, INDICATOR_ID)
    out.sort(key=lambda o: (o.notes, o.period_end))
    return out


class MaritalStatusLivingArrangementsConnector(PinnedConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Marital status and living arrangements (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="Marital status and living arrangements, E&W 2002 to 2025",
            geography="England and Wales",
            frequency="annual",
            unit="persons",
            definition=(
                "Annual estimates of the population of England and Wales by legal "
                "marital status and by living arrangement (in a couple or not, and "
                "whether previously married), by age group and sex, 2002–2025. "
                "Produced by applying Labour Force Survey (Q2) proportions to "
                "mid-year population estimates."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.marital_status_living_arrangements",
            curated_path="curated/observations.csv",
            update_cadence="annual (published July; next release to be announced)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse Tables 1–7. kind=marital_status|living_arrangement|"
                "married_partnership; sex all/male/female; age as published "
                "(All Ages → all). [x]/[z] skipped, [w] → 0, [u] → missing. "
                "Estimates 2022–2024 were revised in the 2026 release."
            ),
            caveats=(
                "Age groups differ between marital-status and living-arrangement "
                "tables and changed in 2025 (0–15 → 0–17; 16–19/20–24 → 18–24; "
                "16–29 → 18–29): only unbroken groups give a trend. 'Not living in a "
                "couple' ≠ living alone. Legal marital status ≠ cohabitation. "
                "Survey-based: small groups fluctuate; read CV and CI. E&W only. "
                "Married and civil-partnered include separated. No like-for-like 18+ "
                "base exists for 2015: the 2015 age groups are 16–19, 20–24 … (only "
                "under-16 is separate), so the bulletin's 2015 comparisons (52.3% "
                "married or civil partnered, 32.6% never married) cannot be "
                "reproduced from the table; use 16+ or 20+ and say which. The 2025 "
                "18+ shares are reproducible: living in a couple — 49.065% married or "
                "civil partnered, 10.832% cohabiting never married, 2.206% "
                "cohabiting previously married; legal status — 51.111% married or "
                "civil partnered, 34.918% never married."
            ),
            revision_notes="Pinned release 31 July 2026; previous edition 15 Oct 2025.",
            related_indicator_ids=[
                "families-and-households",
                "divorces-and-dissolutions",
                "marriages-england-wales",
                "living-alone-by-age-sex",
            ],
            status_note="Bulletin: Population estimates by marital status and living arrangements: 2025.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_marital_living(self.data_root / PIN.raw_path)


def _val(obs: Sequence[Observation], needle: str, year: int) -> float | None:
    return next(
        (o.value for o in obs if needle in o.notes and o.period_end == f"{year}-12-31"),
        None,
    )


def main() -> None:
    connector = MaritalStatusLivingArrangementsConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    # Bulletin spots (people aged 18+, 2025): 49.1% with a legal partner,
    # 10.8% cohabiting never-married, 2.2% cohabiting after divorce/widowhood.
    allp = _val(observations, "kind=living_arrangement; arrangement=couple_married; sex=all; age=all;", 2025)
    under18 = _val(
        observations,
        "kind=living_arrangement; arrangement=not_in_couple_never_married; sex=all; age=0-17;",
        2025,
    )
    totals = sum(
        _val(observations, f"kind=living_arrangement; arrangement={a}; sex=all; age=all;", 2025) or 0
        for a in ARRANGEMENT.values()
    )
    adults = totals - (under18 or 0)
    for arrangement, expected in (
        ("couple_married", 49.1),
        ("couple_cohabiting_never_married", 10.8),
        ("couple_cohabiting_previously_married", 2.2),
    ):
        n = _val(observations, f"kind=living_arrangement; arrangement={arrangement}; sex=all; age=all;", 2025)
        share = 100.0 * (n or 0) / adults
        if abs(share - expected) > 0.06:
            raise SystemExit(f"QA fail {arrangement}: {share:.2f}% vs {expected}%")
        print(f"{arrangement}: {share:.1f}% of 18+ (bulletin {expected}%)")
    print(f"married_or_civil_total={allp:,.0f}")
    print(f"observations: {len(observations)}")


if __name__ == "__main__":
    main()
