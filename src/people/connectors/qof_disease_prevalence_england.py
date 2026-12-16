"""NHS England QOF recorded disease prevalence (England), multi-year.

PE-G2-04L, indicator ``qof-disease-prevalence-england``.

Plain language:
1. Pin each year's regional/national prevalence workbook (plus the 2025-26 v2
   file that also reprints 2024-25).
2. From every clinical sheet that publishes a disease register, store the
   published register count and prevalence (%) for England and the NHS
   regions, for every reporting year printed in that workbook.
3. When the same year appears in two books, keep the later publication's
   figures (NHS often revises the prior year when it reprints it).
4. Do not store achievement scores or PCAs — those measure care performance,
   not population health.

Recorded prevalence on GP registers is not true prevalence and not Census or
survey disability. Never sum conditions into "people with a condition".
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector, cell
from ._pinned import Pin, clean_label, notes_line, require, to_number
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "qof-disease-prevalence-england"
SOURCE_LANDING = (
    "https://digital.nhs.uk/data-and-information/publications/statistical/"
    "quality-and-outcomes-framework-achievement-prevalence-and-exceptions-data"
)
NOTION_URL = "https://app.notion.com/p/43765471768581ba9d8cd9e954bbb619"
SERIES_ID = "QOF prevalence, achievement and PCA (regional and national)"

# National / regional workbooks, oldest first. The 2025-26 v2 pin is canonical
# for 2024-25 and 2025-26; earlier pins fill 2018-19 … 2023-24.
PINS: tuple[Pin, ...] = (
    Pin(
        url="https://files.digital.nhs.uk/32/72D4B7/qof-1920-prev-ach-pca-reg-nat.xlsx",
        raw_path="raw/2026-12-15/qof-1920-prev-ach-pca-reg-nat.xlsx",
        sha256="7c552c9b6e31378aa5c33dcb7e728b0ba00b589bfd0924a8fa21c4d0ebc75e99",
        release_date="2020-08-20",
    ),
    Pin(
        url="https://files.digital.nhs.uk/E7/790861/qof-2021-prev-ach-pca-reg-nat-v2.xlsx",
        raw_path="raw/2026-12-15/qof-2021-prev-ach-pca-reg-nat-v2.xlsx",
        sha256="63eab91396ad0043e9a92c484b1dc337317c5d6ee0e87020d78274bffe4be2a5",
        release_date="2021-09-30",
    ),
    Pin(
        url="https://files.digital.nhs.uk/DB/F796B8/qof-2122-nat-reg-ach-prev-pca.xlsx",
        raw_path="raw/2026-12-15/qof-2122-nat-reg-ach-prev-pca.xlsx",
        sha256="c60ef222c161d45580a2e84691ab9d5f394c7f90bd6599673995655e53ab4c1f",
        release_date="2022-09-22",
    ),
    Pin(
        url="https://files.digital.nhs.uk/15/54AB27/qof-2223-nat-reg-ach-prev-pca.xlsx",
        raw_path="raw/2026-12-15/qof-2223-nat-reg-ach-prev-pca.xlsx",
        sha256="f0b7ad837d21eb056af1854972ac0b15e94168a54be739dd7cbfe43b18c60b33",
        release_date="2023-09-07",
    ),
    Pin(
        url="https://files.digital.nhs.uk/36/E555DE/qof-2324-nat-reg-ach-prev-pca-v1.1.xlsx",
        raw_path="raw/2026-12-15/qof-2324-nat-reg-ach-prev-pca-v1.1.xlsx",
        sha256="84a0e8ba982683a6b10d6e0e84e08a65a8c524eb8f3aa9c764a48edc385227cd",
        release_date="2024-08-29",
    ),
    Pin(
        url="https://files.digital.nhs.uk/53/9DC070/qof-2425-nat-reg-ach-prev-pca.xlsx",
        raw_path="raw/2026-12-15/qof-2425-nat-reg-ach-prev-pca.xlsx",
        sha256="a32a2b8ce5c1493c164cd06167044f89fbb459cbce01ff02bfc9aa32557b1446",
        release_date="2025-08-28",
    ),
    Pin(
        url="https://files.digital.nhs.uk/B4/19DC2E/qof-2526-nat-reg-prev-ach-pca-v2.xlsx",
        raw_path="raw/2026-12-15/qof-2526-nat-reg-prev-ach-pca-v2.xlsx",
        sha256="50985e939ff66f967dc4823a3c6181cbff81eee5849bb40bc9d36b5c4c5ac64b",
        release_date="2026-08-27",
    ),
)

PIN_LABELS: dict[str, tuple[str, str]] = {
    PINS[0].raw_path: ("nhs-qof-1920-reg-nat", "QOF 2019-20 regional and national prevalence"),
    PINS[1].raw_path: ("nhs-qof-2021-reg-nat-v2", "QOF 2020-21 regional and national prevalence (v2)"),
    PINS[2].raw_path: ("nhs-qof-2122-nat-reg", "QOF 2021-22 regional and national prevalence"),
    PINS[3].raw_path: ("nhs-qof-2223-nat-reg", "QOF 2022-23 regional and national prevalence"),
    PINS[4].raw_path: ("nhs-qof-2324-nat-reg-v1.1", "QOF 2023-24 regional and national prevalence (v1.1)"),
    PINS[5].raw_path: ("nhs-qof-2425-nat-reg", "QOF 2024-25 regional and national prevalence"),
    PINS[6].raw_path: ("nhs-qof-2526-nat-reg-v2", "QOF 2025-26 regional and national prevalence (v2)"),
}

UNIT_COUNT = "patients on QOF register"
UNIT_PCT = "percent (QOF recorded prevalence)"

# Sheets that publish a disease register prevalence block.
REGISTER_SHEETS: dict[str, str] = {
    "AF": "Atrial fibrillation",
    "CHD": "Coronary heart disease",
    "HF": "Heart failure",
    "HYP": "Hypertension",
    "PAD": "Peripheral arterial disease",
    "STIA": "Stroke and transient ischaemic attack",
    "AST": "Asthma",
    "COPD": "Chronic obstructive pulmonary disease",
    "OB": "Obesity",
    "CAN": "Cancer",
    "CKD": "Chronic kidney disease",
    "DM": "Diabetes mellitus",
    "NDH": "Non-diabetic hyperglycaemia",
    "PC": "Palliative care",
    "DEM": "Dementia",
    "DEP": "Depression",
    "EP": "Epilepsy",
    "LD": "Learning disability",
    "MH": "Mental health (severe)",
    "OST": "Osteoporosis",
    "RA": "Rheumatoid arthritis",
}

PERIODS = {
    "2018-19": ("2018-04-01", "2019-03-31"),
    "2019-20": ("2019-04-01", "2020-03-31"),
    "2020-21": ("2020-04-01", "2021-03-31"),
    "2021-22": ("2021-04-01", "2022-03-31"),
    "2022-23": ("2022-04-01", "2023-03-31"),
    "2023-24": ("2023-04-01", "2024-03-31"),
    "2024-25": ("2024-04-01", "2025-03-31"),
    "2025-26": ("2025-04-01", "2026-03-31"),
}

AGE_DENOMINATOR = {
    "AST": "6+",
    "CKD": "18+",
    "DEP": "18+",
    "DM": "17+",
    "EP": "18+",
    "NDH": "18+",
    "OB": "18+",
    "OST": "50+",
    "RA": "16+",
}


def _header_cells(row: Sequence[object]) -> list[str]:
    return [clean_label(c) for c in row]


def _register_pairs(header: list[str]) -> list[tuple[int, int, str]]:
    """Return (register_col, prevalence_col, register_label) pairs left to right.

    Heart failure names the columns ``Heart Failure Register`` / ``… Prevalence (%)``
    (and a second LVSD pair). Other sheets use plain ``Register``.
    """
    pairs: list[tuple[int, int, str]] = []
    i = 0
    while i < len(header) - 1:
        left, right = header[i], header[i + 1]
        if left.endswith("Register") and "Prevalence" in right:
            pairs.append((i, i + 1, left))
            i += 2
            continue
        i += 1
    return pairs


def _list_size_col(header: list[str], register_col: int) -> int | None:
    for j in range(register_col - 1, max(-1, register_col - 4), -1):
        if header[j].startswith("List size"):
            return j
    return None


def _year_row(rows: list[Sequence[object]], header_i: int) -> list[str]:
    """The row above the headers that carries reporting-year labels (scan up to 5)."""
    best: list[str] = []
    best_hits = -1
    for back in range(1, 6):
        idx = header_i - back
        if idx < 0:
            break
        labels = _header_cells(list(rows[idx]))
        hits = sum(1 for x in labels if x in PERIODS)
        if hits > best_hits:
            best, best_hits = labels, hits
    return best


def _year_for_pair(
    year_row: list[str],
    reg_col: int,
    already: list[str],
) -> str:
    """Reporting year above this register block; fall back left-to-right order."""
    for j in range(reg_col, max(-1, reg_col - 20), -1):
        if j < len(year_row) and year_row[j] in PERIODS:
            return year_row[j]
    # Fall back: first unused period in chronological order among printed years.
    printed = [y for y in year_row if y in PERIODS]
    for y in printed:
        if y not in already:
            return y
    if not already:
        return next(iter(PERIODS))
    # Last resort: next period after the previous label.
    keys = list(PERIODS)
    try:
        return keys[keys.index(already[-1]) + 1]
    except (ValueError, IndexError):
        return already[-1]


def parse_sheet(
    name: str,
    rows: list[Sequence[object]],
    *,
    source_version: str,
) -> list[Observation]:
    condition = REGISTER_SHEETS[name]
    header_i = next(
        (
            i
            for i, row in enumerate(rows)
            if row and clean_label(cell(row, 0)) == "Region ODS code"
        ),
        None,
    )
    if header_i is None:
        return []
    header = _header_cells(list(rows[header_i]))
    pairs = _register_pairs(header)
    if not pairs:
        return []
    year_row = _year_row(rows, header_i)
    year_labels: list[str] = []
    for reg_col, _, _ in pairs:
        year_labels.append(_year_for_pair(year_row, reg_col, year_labels))

    out: list[Observation] = []
    for row in rows[header_i + 1 :]:
        code = str(cell(row, 1) or "").strip()
        label = clean_label(cell(row, 2))
        if not code.startswith("E") or not label:
            continue
        if label.upper().startswith("SOURCE") or "copyright" in label.lower():
            break
        geo_level = "country" if code == "E92000001" else "nhs_region"
        for (reg_col, prev_col, reg_name), year in zip(pairs, year_labels, strict=True):
            if year not in PERIODS:
                continue
            start, end = PERIODS[year]
            register, r_flag = to_number(cell(row, reg_col))
            prevalence, p_flag = to_number(cell(row, prev_col))
            list_col = _list_size_col(header, reg_col)
            list_size, _ = to_number(cell(row, list_col) if list_col is not None else None)
            list_label = header[list_col] if list_col is not None else "List size"
            # Heart failure publishes a main register and an LVSD sub-register.
            if "LVSD" in reg_name:
                group_code, condition_label = "HF_LVSD", "Heart failure (LVSD)"
            else:
                group_code, condition_label = name, condition
            common = dict(
                series="qof recorded prevalence",
                group_code=group_code,
                condition=condition_label,
                register_column=reg_name,
                reporting_year=year,
                age_denominator=AGE_DENOMINATOR.get(name, "all ages"),
                list_size_label=list_label,
                geo_level=geo_level,
                basis="QOF disease register",
            )
            if not r_flag and register is not None:
                out.append(
                    Observation(
                        indicator_id=INDICATOR_ID,
                        period_start=start,
                        period_end=end,
                        geography_code=code,
                        geography_label="England" if code == "E92000001" else label,
                        value=register,
                        unit=UNIT_COUNT,
                        observation_status="final",
                        source_version=source_version,
                        notes=notes_line(measure="register", list_size=list_size, **common),
                    )
                )
            if not p_flag and prevalence is not None:
                out.append(
                    Observation(
                        indicator_id=INDICATOR_ID,
                        period_start=start,
                        period_end=end,
                        geography_code=code,
                        geography_label="England" if code == "E92000001" else label,
                        value=prevalence,
                        unit=UNIT_PCT,
                        observation_status="final",
                        source_version=source_version,
                        notes=notes_line(measure="prevalence", list_size=list_size, **common),
                    )
                )
    return out


def _obs_key(o: Observation) -> tuple[str, str, str, str, str]:
    """Identity for a QOF cell when the same year is reprinted in a later book."""
    parts = {
        p.strip().split("=", 1)[0]: p.strip().split("=", 1)[1]
        for p in o.notes.split(";")
        if "=" in p
    }
    return (
        o.period_end,
        o.geography_code,
        o.unit,
        parts.get("group_code", ""),
        parts.get("measure", ""),
    )


def parse(workbook: Path, *, source_version: str) -> list[Observation]:
    wb = load_workbook(workbook, read_only=True, data_only=True)
    try:
        out: list[Observation] = []
        for name in REGISTER_SHEETS:
            if name not in wb.sheetnames:
                continue
            rows = list(wb[name].iter_rows(values_only=True))
            out.extend(parse_sheet(name, rows, source_version=source_version))
    finally:
        wb.close()
    return out


def merge_years(by_pin: list[tuple[str, list[Observation]]]) -> list[Observation]:
    """Keep one cell per key; later pins win on overlap."""
    chosen: dict[tuple[str, str, str, str, str], Observation] = {}
    for _label, rows in by_pin:
        for o in rows:
            chosen[_obs_key(o)] = o
    out = list(chosen.values())
    require(out, INDICATOR_ID)
    # Key facts from the 2025-26 v2 workbook (England, latest year).
    hyp = next(
        o
        for o in out
        if o.geography_code == "E92000001"
        and o.period_end.startswith("2026")
        and o.unit == UNIT_PCT
        and "group_code=HYP" in o.notes
    )
    if round(hyp.value or 0, 1) != 15.8:
        raise ValueError(f"England hypertension 2025-26 {hyp.value} != 15.8 (1 dp)")
    dep = next(
        o
        for o in out
        if o.geography_code == "E92000001"
        and o.period_end.startswith("2026")
        and o.unit == UNIT_PCT
        and "group_code=DEP" in o.notes
    )
    if round(dep.value or 0, 1) != 14.9:
        raise ValueError(f"England depression 2025-26 {dep.value} != 14.9 (1 dp)")
    out.sort(key=lambda o: (o.period_start, o.notes, o.geography_code, o.unit))
    return out


class QofDiseasePrevalenceEnglandConnector(HealthPinConnector):
    pins = PINS

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="GP-recorded disease prevalence (England)",
            sector="people-society",
            publisher="NHS England",
            source_url=SOURCE_LANDING,
            series_id=SERIES_ID,
            geography="England and seven NHS commissioning regions",
            frequency="annual",
            unit=f"{UNIT_COUNT}; {UNIT_PCT}",
            definition=(
                "Recorded disease prevalence from Quality and Outcomes Framework "
                "clinical registers in participating English GP practices. "
                "Prevalence is register size divided by the published list-size "
                "denominator (all ages or an age band where the register is "
                "age-specific). Diagnosed/recorded prevalence only."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.qof_disease_prevalence_england",
            curated_path="curated/observations.csv",
            update_cadence="annual",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Read each clinical sheet that publishes Register + Prevalence "
                "columns across the pinned regional/national workbooks for "
                "2018-19 to 2025-26. Store register counts and prevalence "
                "percentages for England and NHS regions. When a year is "
                "reprinted in a later book, keep the later figure. Achievement "
                "scores and PCA columns are not stored. Practice and ICB files "
                "are not pinned."
            ),
            caveats=(
                "England only. QOF registers are not epidemiological prevalence "
                "and are not care-quality scores. Never sum conditions across "
                "registers (people have comorbidities). Age-specific "
                "denominators apply for asthma (6+), CKD/depression/obesity/"
                "epilepsy/NDH (18+), diabetes (17+), osteoporosis (50+), "
                "rheumatoid arthritis (16+). NHS region ONS codes can change "
                "between years; England (E92000001) is the stable series for "
                "the condition-by-year grid. Use the 2025-26 v2 workbook after "
                "the 1 Oct 2026 CHOL003 PCA correction for the newest two years."
            ),
            revision_notes=(
                f"Pinned seven national/regional workbooks from {SOURCE_LANDING} "
                "(2019-20 … 2025-26 publications). Overlapping prior-year columns "
                "resolved in favour of the later release."
            ),
            related_indicator_ids=[],
            decisions=[
                "National + NHS region prevalence only; practice deferred.",
                "Store registers and prevalence; never achievement scores.",
                "Multi-year pin 2018-19 to 2025-26; later book wins on overlap.",
            ],
            status_note="Extended history; re-validate and reload before treating as Ready in cloud.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        by_pin: list[tuple[str, list[Observation]]] = []
        for pin in self.pins:
            label = PIN_LABELS[pin.raw_path][1]
            version = f"NHS England {label}"
            by_pin.append((label, parse(self.data_root / pin.raw_path, source_version=version)))
        return merge_years(by_pin)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        infos = []
        for pin in self.pins:
            code, title = PIN_LABELS[pin.raw_path]
            infos.append(SourceInfo(pin.raw_path, code, title, SOURCE_LANDING))
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="NHS England",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=tuple(infos),
        )


def main() -> None:
    connector = QofDiseasePrevalenceEnglandConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    years = sorted(
        {
            next(
                (
                    p.strip().split("=", 1)[1]
                    for p in o.notes.split(";")
                    if p.strip().startswith("reporting_year=")
                ),
                "",
            )
            for o in observations
        }
    )
    print(f"observations: {len(observations)}")
    print(f"reporting years: {', '.join(y for y in years if y)}")
    for item in evidence:
        print(f"checksum {item.path} {item.checksum_sha256}")


if __name__ == "__main__":
    main()
