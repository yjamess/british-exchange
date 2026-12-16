"""ONS Families and households UK 2025 — families with dependent children.

Approach (plain language):
1. Reuse the pinned ``familiesandhouseholdsuk2025.xlsx`` (copied from the
   ``families-and-households`` folder; same checksum).
2. Table 3: *families* with dependent children, by family type and number of
   dependent children (one / two / three or more).
3. Table 4: the *dependent children themselves*, by the same split.

Two different units, kept apart with ``kind=``:
``families_with_children`` (families) and ``dependent_children`` (children).
Dividing one by the other gives children per family, derived by the UI.
A dependent child is under 16, or 16–18 in full-time education, living with a
parent — it is not the same as "child" in the Census or in birth statistics.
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

INDICATOR_ID = "families-dependent-children"
PIN = Pin(
    url=fh.PINNED_URL,
    raw_path=fh.PINNED_RAW,
    sha256=fh.EXPECTED_CHECKSUM,
    release_date=fh.OFFICIAL_RELEASE_DATE,
    copy_from=PEOPLE_DATA / fh.INDICATOR_ID / fh.PINNED_RAW,
)
SOURCE_VERSION = "Families and households UK 2025 (LFS Q2, Apr 2026) — Tables 3 and 4"
NOTION_URL = "https://app.notion.com/p/42a6547176858189af06ebbe5777fe5e"

TABLES: tuple[tuple[str, str, str, str], ...] = (
    ("3", "families_with_children", "families", "Number of families with dependent"),
    ("4", "dependent_children", "children", "Number of dependent children"),
)

FAMILY_TYPES = {
    "married couple family": "married_couple",
    "civil partner couple family": "civil_partner_couple",
    "opposite-sex cohabiting couple family": "cohabiting_opposite_sex",
    "same-sex cohabiting couple family": "cohabiting_same_sex",
    "lone parent family": "lone_parent",
    "all families": "all",
}
CHILD_COUNTS = {
    "one child": "one",
    "two children": "two",
    "three or more children": "three_plus",
}


def parse_children(path: Path) -> list[Observation]:
    wb = load_workbook(path, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        for sheet, kind, unit, header_prefix in TABLES:
            rows = list(wb[sheet].iter_rows(values_only=True))
            header_idx = next(
                i
                for i, r in enumerate(rows)
                if r and isinstance(r[0], str) and r[0].startswith(header_prefix)
            )
            cols = estimate_triplets(rows[header_idx])
            family = ""
            for row in rows[header_idx + 1 :]:
                if not row or row[0] is None:
                    continue
                raw_label = str(row[0])
                label = clean_label(raw_label).lower()
                if raw_label.startswith((" ", "\xa0")):
                    if label not in CHILD_COUNTS or not family:
                        continue
                    children = CHILD_COUNTS[label]
                else:
                    if label not in FAMILY_TYPES:
                        continue
                    family, children = FAMILY_TYPES[label], "all"
                for year, c in sorted(cols.items()):
                    value, flag = to_number(row[c["est"]])
                    if flag in NOT_PUBLISHED_FLAGS:
                        continue  # e.g. [z]: civil partner families before 2005
                    ci, _ = to_number(row[c["ci"]]) if "ci" in c else (None, "")
                    out.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=f"{year}-01-01",
                            period_end=f"{year}-12-31",
                            geography_code=fh.UK_CODE,
                            geography_label=fh.UK_LABEL,
                            value=None if value is None else value * 1000.0,
                            unit=unit,
                            observation_status="final" if value is not None else "missing",
                            source_version=SOURCE_VERSION,
                            notes=notes_line(
                                series=f"FH-LFS-T{sheet}",
                                kind=kind,
                                family_type=family,
                                children=children,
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


class FamiliesDependentChildrenConnector(PinnedConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Families with dependent children (UK LFS)",
            sector="people-society",
            publisher="Office for National Statistics",
            source_url=fh.SOURCE_LANDING,
            series_id="Families and households UK 2025, Tables 3 and 4",
            geography="United Kingdom (LFS household dataset)",
            frequency="annual",
            unit="families / dependent children",
            definition=(
                "Labour Force Survey estimates of families with dependent children "
                "(Table 3) and of the dependent children in them (Table 4), by family "
                "type (married couple, civil partner couple, cohabiting, lone parent) "
                "and number of dependent children (one, two, three or more), "
                "1996–2025 (Q2 reference)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.families_dependent_children",
            curated_path="curated/observations.csv",
            update_cadence="annual (Families and households bulletin)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Parse Tables 3 and 4: top-level rows are family types, indented "
                "rows are number of dependent children. Thousands scaled ×1000. "
                "kind=families_with_children (unit families) or dependent_children "
                "(unit children) — never summed together. [x]/[z] cells (e.g. civil "
                "partner families before 2005) are skipped; [u] cells are kept as "
                "missing. cv= holds only the CV class a–d."
            ),
            caveats=(
                "Families, not households (a household can hold several families). "
                "Dependent children only — adult children living at home are "
                "'non-dependent' and sit in the young-adults indicator. Survey "
                "estimate with sampling error; same-sex cohabiting and civil partner "
                "rows are often CV class d (unreliable)."
            ),
            revision_notes="Same pinned workbook as families-and-households (SHA-256 identical).",
            related_indicator_ids=[
                "families-and-households",
                "total-fertility-rate-england-wales",
            ],
            status_note="Fertility and births Follow People 01; family structure ≠ birth rates.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_children(self.data_root / PIN.raw_path)


def main() -> None:
    connector = FamiliesDependentChildrenConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    def pick(kind: str, family: str, children: str) -> float | None:
        needle = f"kind={kind}; family_type={family}; children={children};"
        return next(
            (o.value for o in observations if needle in o.notes and o.period_end == "2025-12-31"),
            None,
        )

    checks = (
        ("families_with_children", "all", "all", 8_512_000.0),
        ("dependent_children", "all", "all", 14_783_000.0),
        ("families_with_children", "lone_parent", "all", 1_946_000.0),
    )
    for kind, family, children, expected in checks:
        got = pick(kind, family, children)
        if got != expected:
            raise SystemExit(f"QA fail {kind}/{family}/{children}: {got} != {expected}")
    print(f"observations: {len(observations)}")


if __name__ == "__main__":
    main()
