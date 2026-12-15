"""ONS Divorces and dissolutions in England and Wales — 2024 and 2025 edition.

Approach (plain language):
1. Pin ``divorcesanddissolutionsworkbookfinal2024and2025.xlsx`` (23 Sep 2026).
2. Table 1: counts by year (1858–2025) and partnership type — all legal
   partnership dissolutions, divorces, civil partnership dissolutions.
3. Table 6: rates per 1,000 married / civil-partnered people (1950–2025) by
   partnership type and sex, with ONS's reliability letter.
4. Table 8: median duration of marriage / civil partnership at dissolution
   (1963–2025), in years.

These are administrative *legal events* (courts granting divorces). They are not
household splits, and the number of divorces in a year divided by that year's
marriages is not a divorce rate — the published rate uses the married
population as its denominator, and we keep that definition.

Legal regimes changed (no-fault divorce from 6 April 2022; 20-week minimum;
processing backlogs 2017–19; Covid court disruption), so year-to-year changes
need the Notes foot beside them.
"""

from __future__ import annotations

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
    notes_line,
    ons_file_url,
    require,
    to_number,
)

INDICATOR_ID = "divorces-and-dissolutions"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "divorce/datasets/divorcesanddissolutionsinenglandandwales"
)
PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/birthsdeathsandmarriages/divorce/datasets/"
        "divorcesanddissolutionsinenglandandwales/2024and2025/"
        "divorcesanddissolutionsworkbookfinal2024and2025.xlsx"
    ),
    raw_path="raw/2026-12-02/divorcesanddissolutionsworkbookfinal2024and2025.xlsx",
    sha256="f526727431c069f6d7959e7b694d9219cb54bfee1b597ac0c0ee3d6ac7b3c889",
    release_date="2026-09-23",
)
SOURCE_VERSION = "Divorces and dissolutions in England and Wales: 2024 and 2025"
EW_CODE = "K04000001"
EW_LABEL = "England and Wales"
NOTION_URL = "https://app.notion.com/p/429654717685811caea7c48cb9ae99f2"

PARTNERSHIP = {
    "all": ("all", "all"),
    "opposite-sex": ("opposite_sex", "all"),
    "same-sex: total": ("same_sex", "all"),
    "same-sex": ("same_sex", "all"),  # Table 6 spells the type without a suffix
    "same-sex: female": ("same_sex", "female"),
    "same-sex: male": ("same_sex", "male"),
    "same-sex: unspecified": ("same_sex", "unspecified"),
}
SEX = {"all": "all", "female": "female", "male": "male"}

# (sheet, header text, [(column index, kind, unit)], has_sex)
COUNT_COLS = ((2, "dissolutions_all"), (3, "divorces"), (4, "cp_dissolutions"))
RATE_COLS = ((3, "rate_all", 4), (5, "rate_divorce", 6), (7, "rate_cp_dissolution", 8))
DURATION_COLS = (
    (2, "median_duration_all"),
    (3, "median_duration_divorce"),
    (4, "median_duration_cp_dissolution"),
)


def _obs(
    *,
    year: int,
    value: float | None,
    flag: str,
    unit: str,
    table: str,
    kind: str,
    partnership: str,
    sex: str,
    reliability: str = "",
) -> Observation | None:
    if flag in NOT_PUBLISHED_FLAGS:
        return None  # not available / not applicable for this group-year
    missing = value is None
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=f"{year}-01-01",
        period_end=f"{year}-12-31",
        geography_code=EW_CODE,
        geography_label=EW_LABEL,
        value=None if missing else value,
        unit=unit,
        observation_status="missing" if missing else "final",
        source_version=SOURCE_VERSION,
        notes=notes_line(
            series=f"DIV-T{table}",
            kind=kind,
            partnership=partnership,
            sex=sex,
            reliability=reliability if not missing else "",
            gap=flag,
            geo_level="country",
            measure_type="administrative",
            source="court_records",
        ),
    )


def _data_rows(ws, first_header: str) -> list[tuple]:
    rows = list(ws.iter_rows(values_only=True))
    idx = next(
        i for i, r in enumerate(rows) if r and isinstance(r[0], str) and r[0].strip() == first_header
    )
    return [r for r in rows[idx + 1 :] if r and isinstance(r[0], int)]


def parse_divorces(path: Path) -> list[Observation]:
    wb = load_workbook(path, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        for row in _data_rows(wb["Table_1"], "Year"):
            key = clean_label(row[1]).lower()
            if key not in PARTNERSHIP:
                continue
            partnership, sex = PARTNERSHIP[key]
            for col, kind in COUNT_COLS:
                value, flag = to_number(row[col])
                o = _obs(
                    year=row[0], value=value, flag=flag, unit="legal events",
                    table="1", kind=kind, partnership=partnership, sex=sex,
                )
                if o:
                    out.append(o)
        for row in _data_rows(wb["Table_6"], "Year"):
            key = clean_label(row[1]).lower()
            sex = SEX.get(clean_label(row[2]).lower())
            if key not in PARTNERSHIP or sex is None:
                continue
            partnership, _ = PARTNERSHIP[key]
            for col, kind, rel_col in RATE_COLS:
                value, flag = to_number(row[col])
                reliability = clean_label(row[rel_col]) if rel_col < len(row) else ""
                if flag == "u":
                    reliability = "u"
                o = _obs(
                    year=row[0], value=value, flag=flag,
                    unit="per 1,000 married or civil-partnered people",
                    table="6", kind=kind, partnership=partnership, sex=sex,
                    reliability=reliability if reliability.startswith(("a", "b", "c", "d", "u")) else "",
                )
                if o:
                    out.append(o)
        for row in _data_rows(wb["Table_8"], "Year"):
            key = clean_label(row[1]).lower()
            if key not in PARTNERSHIP:
                continue
            partnership, sex = PARTNERSHIP[key]
            for col, kind in DURATION_COLS:
                value, flag = to_number(row[col])
                o = _obs(
                    year=row[0], value=value, flag=flag, unit="years",
                    table="8", kind=kind, partnership=partnership, sex=sex,
                )
                if o:
                    out.append(o)
    finally:
        wb.close()
    require(out, INDICATOR_ID)
    out.sort(key=lambda o: (o.notes, o.period_end))
    return out


class DivorcesAndDissolutionsConnector(PinnedConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Divorces and civil partnership dissolutions (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="Divorces and dissolutions in England and Wales: 2024 and 2025",
            geography="England and Wales",
            frequency="annual",
            unit="legal events / per 1,000 married people / years",
            definition=(
                "Number of divorces and civil partnership dissolutions in England and "
                "Wales by year (1858–2025) and partnership type; rates per 1,000 "
                "married or civil-partnered people by sex (1950–2025); median duration "
                "of the marriage or civil partnership at dissolution (1963–2025)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.divorces_and_dissolutions",
            curated_path="curated/observations.csv",
            update_cadence="annual (combined 2024 and 2025 edition; next release TBA)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse Tables 1, 6, 8. partnership=all|opposite_sex|same_sex; "
                "same-sex male/female kept as sex=. [x]/[z] skipped; [u] → missing. "
                "Rates keep ONS reliability letter in notes."
            ),
            caveats=(
                "Legal events, not household or relationship breakdowns (separations "
                "without a court order are not counted). Divorce Dissolution and "
                "Separation Act 2020 (no-fault, in force 6 April 2022; 20-week minimum "
                "wait) distort year-to-year changes, as do a processing backlog of "
                "divorce petitions in 2017–19 (ONS Notes, note 9) and disruption to "
                "family court activity during the coronavirus pandemic 'from 2020 "
                "onwards', which may have affected the timing of divorces granted "
                "in later years (ONS Notes, note 6). Rate denominators are the "
                "married / civil-partnered "
                "population, never that year's marriages. England and Wales only; "
                "Scotland and Northern Ireland publish separately. Civil partnership "
                "dissolution rates (Table 6) are published only for 2007–2019; ONS "
                "does not publish them for 2020 onwards because of quality concerns "
                "about the civil partnered population estimates (ONS Notes, note 26). "
                "Rates (Table 6) published for 2024 and earlier are based on "
                "populations aged 16 years and over; rates published for 2025 "
                "onwards are based on populations aged 18 years and over, after the "
                "minimum age for marriage and civil partnership rose from 16 to 18 "
                "on 27 February 2023 (ONS Notes, note 21). For the 2024 and 2025 "
                "release ONS changed the divorce-rate method and applied it to the "
                "back series: opposite-sex and same-sex divorce rates now use the "
                "population in opposite-sex or same-sex marriages as the "
                "denominator, not the total married population; rates for all "
                "divorces still use the total married population (ONS Notes, note "
                "23). Source "
                "inconsistency, stored as published: in Table 1 for 2021 the 'All' row "
                "gives 114,185 all legal partnership dissolutions but 113,505 divorces "
                "+ 682 civil partnership dissolutions = 114,187 (2 events more). The "
                "'Opposite-sex' row repeats the cause: 111,934 dissolutions = 111,934 "
                "divorces, yet 2 civil partnership dissolutions are listed. The 2 "
                "opposite-sex civil partnership dissolutions are not in the "
                "'all dissolutions' column. Do not derive 2021 'all' as divorces + "
                "civil partnership dissolutions."
            ),
            revision_notes="Pinned 23 Sep 2026 combined 2024 and 2025 edition.",
            related_indicator_ids=[
                "marriages-england-wales",
                "marital-status-living-arrangements",
            ],
            status_note="Tables 2–5 and 7 (order type, grounds, duration bands, nullities) not ingested.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_divorces(self.data_root / PIN.raw_path)


def main() -> None:
    connector = DivorcesAndDissolutionsConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    def pick(kind: str, partnership: str, sex: str, year: int) -> float | None:
        needle = f"kind={kind}; partnership={partnership}; sex={sex};"
        return next(
            (o.value for o in observations if needle in o.notes and o.period_end == f"{year}-12-31"),
            None,
        )

    checks = (
        ("dissolutions_all", "all", "all", 2025, 105_961.0),
        ("divorces", "all", "all", 2025, 105_002.0),
        ("cp_dissolutions", "all", "all", 2025, 959.0),
        ("dissolutions_all", "all", "all", 2024, 105_664.0),
        ("divorces", "all", "all", 1858, 24.0),
    )
    for kind, partnership, sex, year, expected in checks:
        got = pick(kind, partnership, sex, year)
        if got != expected:
            raise SystemExit(f"QA fail {kind} {year}: {got} != {expected}")
    print(f"observations: {len(observations)}")
    print(f"divorce rate 2025 (all, all): {pick('rate_divorce', 'all', 'all', 2025)}")


if __name__ == "__main__":
    main()
