"""ONS Young adults living with their parents (UK, LFS) — 1996 to 2025.

Approach (plain language):
1. Pin ``youngadults2025.xlsx`` (released 17 April 2026).
2. Read the three sheets (People, Males, Females). Each has one row per single
   year of age 15–34 plus two published totals (15–34 and 20–34), and five
   columns per year: living with parents, CV, CI, total population, share.
3. Emit two kinds per cell group: ``living_with_parents`` (count) and
   ``population`` (all people of that age and sex). The published share column
   is rounded to a whole percent, so shares are *derived* from the two counts
   (e.g. 3,783k / 13,193k = 28.7%) rather than copied.

Survey estimates (LFS Q2) with sampling uncertainty. Someone with a partner or
child is counted as having formed their own family, so "not living with
parents" is not the same as "living independently" or "living alone".

See https://docs.python.org/3/library/re.html for the column-header pattern.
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
    notes_line,
    ons_file_url,
    require,
    to_number,
)

INDICATOR_ID = "young-adults-living-with-parents"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/"
    "birthsdeathsandmarriages/families/datasets/youngadultslivingwiththeirparents"
)
PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/birthsdeathsandmarriages/families/"
        "datasets/youngadultslivingwiththeirparents/current/youngadults2025.xlsx"
    ),
    raw_path="raw/2026-12-02/youngadults2025.xlsx",
    sha256="e40e8c61d93fc68a96efdcc660e8d923ba5c4ff5e855b09f1cb11513d58dff1c",
    release_date="2026-04-17",
)
SOURCE_VERSION = "Young adults living with their parents, UK 2025 (LFS Q2)"
UK_CODE = "K02000001"
UK_LABEL = "United Kingdom"
NOTION_URL = "https://app.notion.com/p/429654717685813eaf9ef322daf50be3"

SHEETS: tuple[tuple[str, str], ...] = (
    ("People", "all"),
    ("Males", "male"),
    ("Females", "female"),
)

_LWP_RE = re.compile(r"^(\d{4}) Living with parents estimate")
_CV_RE = re.compile(r"^(\d{4}) CV$")
_CI_RE = re.compile(r"^(\d{4}) CI\+/-$")
_POP_RE = re.compile(r"^(\d{4}) Total population estimate$")
_TOTAL_RE = re.compile(r"^Total (\d+) to (\d+)$")


def _year_columns(header: tuple[object, ...]) -> dict[int, dict[str, int]]:
    out: dict[int, dict[str, int]] = {}
    for idx, cell in enumerate(header):
        if not isinstance(cell, str):
            continue
        text = cell.strip()
        for key, pattern in (
            ("lwp", _LWP_RE),
            ("cv", _CV_RE),
            ("ci", _CI_RE),
            ("pop", _POP_RE),
        ):
            match = pattern.match(text)
            if match:
                out.setdefault(int(match.group(1)), {})[key] = idx
    return out


def _age_code(label: str) -> tuple[str, str] | None:
    """Return ``(age_code, age_kind)`` or None for a non-data row."""
    total = _TOTAL_RE.match(label)
    if total:
        return f"{total.group(1)}-{total.group(2)}", "total"
    if label.isdigit():
        return label, "single_year"
    return None


def parse_young_adults(path: Path) -> list[Observation]:
    wb = load_workbook(path, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        for sheet, sex in SHEETS:
            rows = list(wb[sheet].iter_rows(values_only=True))
            header_idx = next(
                i
                for i, r in enumerate(rows)
                if r and isinstance(r[0], str) and r[0].startswith("Age (years)")
            )
            years = _year_columns(tuple(rows[header_idx]))
            for row in rows[header_idx + 1 :]:
                if not row or row[0] is None:
                    continue
                coded = _age_code(clean_label(row[0]))
                if coded is None:
                    continue
                age, age_kind = coded
                for year, cols in sorted(years.items()):
                    count, flag = to_number(row[cols["lwp"]])
                    population, pop_flag = to_number(row[cols["pop"]])
                    cv = cv_class(row[cols["cv"]]) if "cv" in cols else ""
                    ci, _ = to_number(row[cols["ci"]]) if "ci" in cols else (None, "")
                    for kind, value, why in (
                        ("living_with_parents", count, flag),
                        ("population", population, pop_flag),
                    ):
                        if why in NOT_PUBLISHED_FLAGS:
                            continue  # [x]/[z]/blank: no such cell in the source
                        if value is None:
                            # Other symbols (e.g. [u] unreliable) mean the cell
                            # exists but has no usable number: keep as missing.
                            out.append(_obs(year, sex, age, age_kind, kind, None, why, "", None))
                            continue
                        out.append(
                            _obs(
                                year,
                                sex,
                                age,
                                age_kind,
                                kind,
                                value * 1000.0,
                                "",
                                cv if kind == "living_with_parents" else "",
                                ci * 1000.0 if ci is not None and kind == "living_with_parents" else None,
                            )
                        )
    finally:
        wb.close()
    require(out, INDICATOR_ID)
    out.sort(key=lambda o: (o.notes, o.period_end))
    return out


def _obs(
    year: int,
    sex: str,
    age: str,
    age_kind: str,
    kind: str,
    value: float | None,
    gap: str,
    cv: str,
    ci: float | None,
) -> Observation:
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=f"{year}-01-01",
        period_end=f"{year}-12-31",
        geography_code=UK_CODE,
        geography_label=UK_LABEL,
        value=value,
        unit="persons",
        observation_status="final" if value is not None else "missing",
        source_version=SOURCE_VERSION,
        notes=notes_line(
            series="YA-LFS",
            kind=kind,
            sex=sex,
            age=age,
            age_kind=age_kind,
            cv=cv,
            ci95=None if ci is None else f"{ci:.0f}",
            gap=gap,
            geo_level="country",
            measure_type="survey",
            source="LFS_Q2",
        ),
    )


class YoungAdultsLivingWithParentsConnector(PinnedConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Young adults living with their parents (UK LFS)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=SOURCE_LANDING,
            series_id="Young adults living with their parents UK 2025",
            geography="United Kingdom (LFS household dataset)",
            frequency="annual",
            unit="persons",
            definition=(
                "Labour Force Survey estimates of people aged 15–34 living with "
                "their parents, by single year of age and sex, 1996–2025 (Q2 "
                "reference), with the matching population. A person with a partner "
                "or child counts as having formed their own family and is not "
                "counted as living with parents; term-time students in halls "
                "count as not living with parents."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.young_adults_living_with_parents",
            curated_path="curated/observations.csv",
            update_cadence="annual (Families and households release)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse People / Males / Females sheets. Counts published in "
                "thousands are scaled ×1000. kind=living_with_parents and "
                "kind=population; shares are derived from the two counts, not "
                "from the rounded published % column. CV class and 95% CI "
                "half-width are kept in notes."
            ),
            caveats=(
                "Survey estimate with sampling error: read CV class and CI, "
                "especially for single ages and males/females split. 'Parent' may "
                "include grandparents and step-parents. Not living with parents "
                "≠ living alone ≠ living independently. LFS weighting changed in "
                "2020–22 (Covid reweighting)."
            ),
            revision_notes="Pinned 2025 edition released 2026-04-17; next release to be announced.",
            related_indicator_ids=["families-and-households", "living-alone-by-age-sex"],
            status_note="Same release family as the Families and households bulletin 2025.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_young_adults(self.data_root / PIN.raw_path)


def _pick(obs: Sequence[Observation], *, kind: str, sex: str, age: str, year: int) -> float | None:
    needle = f"kind={kind}; sex={sex}; age={age};"
    for o in obs:
        if needle in o.notes and o.period_end == f"{year}-12-31":
            return o.value
    return None


def main() -> None:
    connector = YoungAdultsLivingWithParentsConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    for year, expected_share in ((2015, 25.4), (2025, 28.7)):
        lwp = _pick(observations, kind="living_with_parents", sex="all", age="20-34", year=year)
        pop = _pick(observations, kind="population", sex="all", age="20-34", year=year)
        if lwp is None or not pop:
            raise SystemExit(f"Missing 20-34 totals for {year}")
        share = 100.0 * lwp / pop
        if abs(share - expected_share) > 0.05:
            raise SystemExit(f"QA fail 20-34 share {year}: {share:.2f} vs {expected_share}")
        print(f"20–34 living with parents {year}: {lwp:,.0f} / {pop:,.0f} = {share:.1f}%")
    print(f"observations: {len(observations)}")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
