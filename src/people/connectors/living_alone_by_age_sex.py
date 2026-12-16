"""ONS Families and households UK 2025 — people living alone by age and sex.

Approach (plain language):
1. Reuse the workbook already pinned for ``families-and-households`` (same
   checksum, copied into this indicator's own ``raw/`` folder so each
   indicator folder is self-contained — no second download).
2. Read Table 6 "People living alone by age and sex", 1996–2025: three blocks
   (People, Male, Female), each with age bands 16–24 … 75 and over.
3. Emit one observation per block × age band × year. Counts are published in
   thousands (scaled ×1000); CV class and 95% CI are kept in notes.

The unit is *persons aged 16 or over*, not households. One-person households
(Table 7 in ``families-and-households``) is the household-level view of the same
phenomenon; the two are never added together.
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from . import families_and_households as fh
from ._pinned import (
    NOT_PUBLISHED_FLAGS,
    Pin,
    PinnedConnector,
    clean_label,
    cv_class,
    estimate_triplets,
    notes_line,
    require,
    to_number,
)

INDICATOR_ID = "living-alone-by-age-sex"
PIN = Pin(
    url=fh.PINNED_URL,
    raw_path=fh.PINNED_RAW,
    sha256=fh.EXPECTED_CHECKSUM,
    release_date=fh.OFFICIAL_RELEASE_DATE,
    copy_from=PEOPLE_DATA / fh.INDICATOR_ID / fh.PINNED_RAW,
)
SOURCE_VERSION = "Families and households UK 2025 (LFS Q2, Apr 2026) — Table 6"
NOTION_URL = "https://app.notion.com/p/42a65471768581adad56d2b366e831a9"

_SEX = {"people": "all", "male": "male", "female": "female"}


def _age_code(label: str) -> str:
    text = label.lower().replace("–", "-")
    if text.startswith("65 and over"):
        return "65+"
    if text.startswith("75 and over"):
        return "75+"
    return text


def parse_living_alone(path: Path) -> list[Observation]:
    wb = load_workbook(path, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        rows = list(wb["6"].iter_rows(values_only=True))
        header_idx = next(
            i
            for i, r in enumerate(rows)
            if r and isinstance(r[0], str) and r[0].startswith("Number of people aged 16")
        )
        cols = estimate_triplets(rows[header_idx])
        sex = ""
        for row in rows[header_idx + 1 :]:
            if not row or row[0] is None:
                continue
            raw_label = str(row[0])
            label = clean_label(raw_label)
            indented = raw_label.startswith((" ", "\xa0"))
            if not indented:
                key = label.lower()
                if key not in _SEX:
                    continue  # footnote text
                sex, age = _SEX[key], "16+"
            else:
                age = _age_code(label)
            if not sex:
                continue
            for year, c in sorted(cols.items()):
                value, flag = to_number(row[c["est"]])
                if flag in NOT_PUBLISHED_FLAGS:
                    continue  # [x]/[z]/blank: no such cell in the source
                ci, _ = to_number(row[c["ci"]]) if "ci" in c else (None, "")
                out.append(
                    Observation(
                        indicator_id=INDICATOR_ID,
                        period_start=f"{year}-01-01",
                        period_end=f"{year}-12-31",
                        geography_code=fh.UK_CODE,
                        geography_label=fh.UK_LABEL,
                        value=None if value is None else value * 1000.0,
                        unit="persons aged 16 or over",
                        observation_status="final" if value is not None else "missing",
                        source_version=SOURCE_VERSION,
                        notes=notes_line(
                            series="FH-LFS-T6",
                            kind="living_alone",
                            sex=sex,
                            age=age,
                            cv=cv_class(row[c["cv"]]) if "cv" in c else "",
                            ci95=None if ci is None else f"{ci * 1000:.0f}",
                            gap=flag,
                            geo_level="country",
                            measure_type="survey",
                            source="LFS_Q2",
                        ),
                    )
                )
    finally:
        wb.close()
    require(out, INDICATOR_ID)
    out.sort(key=lambda o: (o.notes, o.period_end))
    return out


class LivingAloneConnector(PinnedConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="People living alone by age and sex (UK LFS)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=fh.SOURCE_LANDING,
            series_id="Families and households UK 2025, Table 6",
            geography="United Kingdom (LFS household dataset)",
            frequency="annual",
            unit="persons aged 16 or over",
            definition=(
                "Labour Force Survey estimates of the number of people aged 16 or "
                "over who live alone, by sex and age band (16–24, 25–44, 45–64, "
                "65–74, 75 and over; 65 and over is the sum of the last two), "
                "1996–2025 (Q2 reference)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.living_alone_by_age_sex",
            curated_path="curated/observations.csv",
            update_cadence="annual (Families and households bulletin)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse Table 6 People / Male / Female blocks. Counts in thousands "
                "scaled ×1000. age=65+ and 75+ are published totals that overlap "
                "65-74 / 75+ bands: use 16-24, 25-44, 45-64, 65-74, 75+ for a "
                "non-overlapping split."
            ),
            caveats=(
                "Persons, not households: do not add to one-person households. "
                "Survey estimate with sampling error (see CV class and 95% CI in "
                "notes). Living alone ≠ living without a partner ≠ lonely."
            ),
            revision_notes="Same pinned workbook as families-and-households (SHA-256 identical).",
            related_indicator_ids=["families-and-households", "census-household-composition"],
            status_note="Bulletin: Families and households in the UK: 2025.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_living_alone(self.data_root / PIN.raw_path)


def main() -> None:
    connector = LivingAloneConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    total = next(
        o
        for o in observations
        if "sex=all; age=16+;" in o.notes and o.period_end == "2025-12-31"
    )
    if total.value != 8_570_000.0:
        raise SystemExit(f"QA fail living alone 2025: {total.value}")
    print(f"observations: {len(observations)}")
    print(f"UK living alone 2025: {total.value:,.0f}")


if __name__ == "__main__":
    main()
