"""Validation QA — People 03: Census households (Scotland 2022 + Northern Ireland 2021).

Indicators
    A. scotland-census-households  (NRS output-area zip, tables UV406 + UV113)
    B. ni-census-households        (NISRA workbooks MS-E02 + MS-A26)

Run from the repo root (takes about 1-2 minutes; it reads a 470 MB CSV)::

    cd src && uv run python -m validation.qa_people_scotland_ni_census_households_2026_12_02

Plain-language idea
-------------------
1. Read the *raw* files (zip / Excel) with my own small parsers.
2. Read People's *curated* CSVs.
3. Compare every cell (100 % of them, which includes any "random sample"),
   recompute every derived number, and re-hash every raw file.
4. Write one Markdown report. A check is ``pass``, ``warn`` or ``fail``.

Independence rule: this file does NOT import ``people.connectors``. Even the
column-heading -> ``kind`` lookup is written again here, from the headings
printed in the raw files.

Read-only: nothing under ``data/people`` is changed. The only file written is
the report in ``data/qa``.

Python notes for a beginner
- ``zipfile`` reads a .zip without unpacking it
  (https://docs.python.org/3/library/zipfile.html).
- ``csv.reader`` is faster than ``DictReader`` for millions of rows
  (https://docs.python.org/3/library/csv.html).
- ``random.Random(seed)`` gives a *repeatable* random sample, so a re-run picks
  the same rows (https://docs.python.org/3/library/random.html).
- ``subprocess.run([...])`` with a list (no shell) is the safe way to call git
  (https://docs.python.org/3/library/subprocess.html).
"""

from __future__ import annotations

import csv
import gzip
import io
import random
import re
import subprocess
import zipfile
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path

import yaml
from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

DATE = "2026-12-02"
SEED = 20261202
SAMPLE_N = 300  # the brief asks for >= 200

SCOT = "scotland-census-households"
NI = "ni-census-households"
REPORT = REPO_ROOT / f"data/qa/qa_report_people_scotland_ni_census_households_{DATE}.md"

# Figures typed in from the brief (the checksums I am asked to confirm).
BRIEF_SHA = {
    "Census-2022-Output-Area-v1.zip": "6e1673bafa2d31a4342a767bb96872639697232706c0fa4cde5250da71afc58f",
    "census-2021-ms-e02.xlsx": "5fefe7dff51e1a2701ba6e08ef3ecfc84d0e4c8c3e7f84cb2f68d258a706981b",
    "census-2021-ms-a26.xlsx": "b62fd9042e0e834c58be7500f0c7ef6bae7bab28fcb34c1e164705f9ff46c8a2",
}

# Web evidence read on 2026-12-02 (web search / fetch tool). Static text because the
# script must also run offline. Each tuple: (what it says, URL).
WEB_EVIDENCE_ZERO: list[tuple[str, str]] = [
    (
        "NRS Statistical disclosure control page (4 Feb 2025): 'Small counts (zero, one, and two) "
        "will be included in publicly released tables for 2022'. It says nothing about a dash symbol.",
        "https://www.scotlandscensus.gov.uk/about/2022-census/statistical-methodology/statistical-disclosure-control/",
    ),
    (
        "NRS PMP017 Cell Key Perturbation paper (Oct 2020): NRS recommends cell-key perturbation "
        "but NOT perturbation of zeros, i.e. a true zero stays zero. No symbol key.",
        "https://www.scotlandscensus.gov.uk/media/d1yn5gu3/pmp017-cell-key-perturbation-emap-5940.pdf",
    ),
    (
        "NRS output-area download page (26 Mar 2025) and the UKDS dataset page for UV406: neither "
        "contains a symbol key; the page only says 'data has been perturbed'.",
        "https://www.scotlandscensus.gov.uk/documents/2022-output-area-data/",
    ),
    (
        "Third party (not NRS): Hereabouts says 'NRS ... publishes `-` for zero'. Other third parties "
        "(UK Facts) say the dash 'has no verified definition in the archive or its disclosure notes'. "
        "The two secondary sources disagree, and neither is the publisher.",
        "https://hereabouts.org.uk/sources/nrs-census/",
    ),
    (
        "NRS's own *survey* reports (not the census) do define '(-) denotes a value of zero' "
        "(Sexual Orientation Topic Report). Different product, so only a hint.",
        "https://www.scotlandscensus.gov.uk/media/nlugzlqn/sexual_orientation_topic_report.pdf",
    ),
]

WEB_EVIDENCE_RELEASE_SCOT: list[tuple[str, str]] = [
    (
        "NRS outputs schedule: 21 May 2024 = 'Number of households at all geographies down to output "
        "area (unrounded)' and 'Households estimates by household size ... down to output area' "
        "(that is UV406). 1 Aug 2024 = Demography and migration topic (household composition, UV113). "
        "22 Aug 2024 = Housing.",
        "https://www.scotlandscensus.gov.uk/about/2022-census/census-outputs-schedule/",
    ),
    (
        "UKDS CKAN page for UV406: 'Created May 21, 2024'; 'Last Updated June 18, 2026'; granularity "
        "'Country level down to output areas' (so a published Scotland row exists there).",
        "https://statistics.ukdataservice.ac.uk/dataset/scotland-census-2022-uv406-household-size",
    ),
    (
        "NRS Demography and migration report, 'Published: 01 August 2024': 2,509,300 households "
        "(rounded); 930,000 single-person; 856,000 two-person.",
        "https://www.scotlandscensus.gov.uk/2022-reports/scotland-s-census-2022-demography-and-migration/",
    ),
    (
        "NRS QA report: 'The number of households remains unchanged at 2,509,269. The figure published "
        "in September 2023 was 2,509,300, which was rounded to the nearest 100.'",
        "https://www.scotlandscensus.gov.uk/2022-reports/scotlands-census-2022-quality-assurance-reports/"
        "quality-assurance-report-unrounded-population-estimates-and-ethnic-group-national-identity-language-and-religion-topic-data/",
    ),
    (
        "NRS output-area download page is dated '26 Mar 2025' (page last updated, not data release). "
        "The zip's download URL contains 'Topic2H_20241120_1747' and its newest member is dated "
        "20 Nov 2024: the zip is a later compilation of many topic tables.",
        "https://www.scotlandscensus.gov.uk/documents/2022-output-area-data/",
    ),
]

WEB_EVIDENCE_NI: list[tuple[str, str]] = [
    (
        "NISRA MS-E02 page: 'Date published: 22 September 2022'; 'This page was last updated on 30 "
        "November 2023'; tables on households / household size 'updated to include data for Data "
        "Zones, Super Data Zones, and District Electoral Areas'.",
        "https://www.nisra.gov.uk/publications/census-2021-main-statistics-housing-and-accommodation-tables",
    ),
    (
        "NISRA household-relationships page (MS-A26): 'Date published: 16 March 2023'; last updated "
        "30 November 2023.",
        "https://www.nisra.gov.uk/publications/census-2021-main-statistics-demography-tables-household-relationships",
    ),
    (
        "NISRA quality notes: DC003 (household composition algorithm, added 7 Sep 2023) and DC002 "
        "(household deprivation and households with children, added 7 Sep 2023, lists "
        "'MS-A26 Household composition - households' among revised tables; MS-A26 revised 4:30 pm 7 Sep 2023).",
        "https://www.nisra.gov.uk/statistics/census-2021-results/quality-notes-issues-and-corrections",
    ),
]


# --------------------------------------------------------------------------------------
# Tiny reporting helpers
# --------------------------------------------------------------------------------------
@dataclass
class Checks:
    """Collects checks for one indicator."""

    prefix: str
    rows: list[tuple[str, str, str, str]] = field(default_factory=list)

    def add(self, cid: str, check: str, result: str, notes: str) -> None:
        assert result in {"pass", "warn", "fail"}, result
        self.rows.append((f"{self.prefix}-{cid}", check, result, notes.replace("|", "/").replace("\n", " ")))

    def ok(self, cid: str, check: str, good: bool, notes: str, *, otherwise: str = "fail") -> bool:
        self.add(cid, check, "pass" if good else otherwise, notes)
        return good

    def counts(self) -> tuple[int, int, int]:
        tally = Counter(r[2] for r in self.rows)
        return tally["pass"], tally["warn"], tally["fail"]


def git_status(path: Path) -> tuple[bool, bool]:
    """(is_ignored, is_tracked) for one path, using git itself (no shell)."""
    rel = str(path.relative_to(REPO_ROOT))
    ignored = subprocess.run(["git", "check-ignore", "-q", rel], cwd=REPO_ROOT).returncode == 0
    listed = subprocess.run(["git", "ls-files", rel], cwd=REPO_ROOT, capture_output=True, text=True).stdout.strip()
    return ignored, bool(listed)


def load_manifest(indicator: str) -> dict:
    return yaml.safe_load((PEOPLE_DATA / indicator / "manifest.yaml").read_text(encoding="utf-8"))


def load_register(indicator: str) -> dict[str, dict[str, str]]:
    """source_register.csv keyed by file name."""
    out: dict[str, dict[str, str]] = {}
    with (PEOPLE_DATA / indicator / "source_register.csv").open(encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            out[Path(row["raw_path"]).name] = row
    return out


def parse_notes(text: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for part in text.split(";"):
        chunk = part.strip()
        if chunk and "=" in chunk:
            key, value = chunk.split("=", 1)
            out[key] = value
    return out


def fmt(n: float) -> str:
    return f"{n:,.0f}"


# --------------------------------------------------------------------------------------
# A. Scotland
# --------------------------------------------------------------------------------------
SCOT_MEMBERS = (
    ("UV406", "UV406 - Household size.csv"),
    ("UV113", "UV113 - Household composition - Households.csv"),
)

_SIZE_WORDS = {
    "All occupied household spaces": "total",
    "One person": "size_1",
    "Two people": "size_2",
    "Three people": "size_3",
    "Four people": "size_4",
    "Five people": "size_5",
    "Six people": "size_6",
    "Seven people": "size_7",
    "Eight or more people": "size_8_plus",
}
_CHILD_SUFFIX = {
    "Total": "",
    "No children": "_no_children",
    "One dependent child": "_one_dep",
    "Two or more dependent children": "_two_plus_dep",
    "All children non-dependent": "_non_dep",
}
_FAMILY_GROUP = {
    "Married or civil partnership couple": "married_couple",
    "Cohabiting couple": "cohabiting_couple",
    "Lone parent family": "lone_parent",
}
_OTHER_SUFFIX = {
    "Total": "other_household",
    "One dependent child": "other_one_dep",
    "Two or more dependent children": "other_two_plus_dep",
    "All full-time students": "other_all_students",
    "All aged 66 and over": "other_all_66_plus",
    "Other": "other_other",
}


def scot_kind(series: str, heading: str) -> str:
    """My own heading -> kind rules (written from the headings in the raw CSVs)."""
    if series == "UV406":
        return _SIZE_WORDS[heading]
    if heading == "All households":
        return "total"
    parts = heading.split(": ")
    if parts[0] == "One person household":
        return {"Total": "one_person", "Aged 66 and over": "one_person_66_plus", "Aged under 66": "one_person_under_66"}[parts[1]]
    if parts[0] == "One family household":
        if len(parts) == 2:
            return {"Total": "one_family", "All aged 66 and over": "one_family_all_66_plus"}[parts[1]]
        return _FAMILY_GROUP[parts[1]] + _CHILD_SUFFIX[parts[2]]
    if parts[0] == "Other household types":
        return _OTHER_SUFFIX[parts[1]]
    raise KeyError(heading)


@dataclass
class ScotRaw:
    """What the raw zip says, parsed by me."""

    kinds: dict[str, list[str]] = field(default_factory=dict)  # series -> kinds in column order
    cells: dict[tuple[str, str, str], tuple[float, bool]] = field(default_factory=dict)  # (series, kind, oa) -> (value, was_dash)
    codes: dict[str, list[str]] = field(default_factory=dict)
    tokens: dict[str, Counter] = field(default_factory=dict)
    footers: dict[str, list[str]] = field(default_factory=dict)
    headings: dict[str, list[str]] = field(default_factory=dict)
    raw_rows: dict[str, list[list[str]]] = field(default_factory=dict)


def read_scotland_raw(zip_path: Path) -> ScotRaw:
    raw = ScotRaw()
    with zipfile.ZipFile(zip_path) as archive:
        for series, member in SCOT_MEMBERS:
            text = archive.read(member).decode("utf-8-sig")
            rows = list(csv.reader(io.StringIO(text)))
            header_idx = next(i for i, r in enumerate(rows) if r and r[0] == "" and len(r) > 1)
            heads = rows[header_idx][1:]
            kinds = [scot_kind(series, h) for h in heads]
            data = [r for r in rows[header_idx + 1 :] if r and r[0].startswith("S00")]
            tail = [" ".join(r) for r in rows[header_idx + 1 :] if r and not r[0].startswith("S00")]
            raw.kinds[series] = kinds
            raw.headings[series] = heads
            raw.footers[series] = tail
            raw.raw_rows[series] = data
            raw.codes[series] = [r[0] for r in data]
            tokens: Counter = Counter()
            for r in data:
                assert len(r) == len(kinds) + 1, (series, r[0])
                for kind, cell in zip(kinds, r[1:]):
                    cell = cell.strip()
                    if cell == "-":
                        raw.cells[(series, kind, r[0])] = (0.0, True)
                        tokens["-"] += 1
                    elif cell.isdigit():
                        raw.cells[(series, kind, r[0])] = (float(cell), False)
                        tokens["<digits>"] += 1
                        if cell == "0":
                            tokens["literal 0"] += 1
                    else:
                        tokens[cell] += 1
            raw.tokens[series] = tokens
    return raw


def scan_zip_for_symbol_docs(zip_path: Path) -> tuple[int, list[str]]:
    """Look in EVERY csv inside the zip for a line that explains '-' (or 'zero', 'suppress')."""
    hits: list[str] = []
    n_members = 0
    pat = re.compile(r"\b(dash|zero|suppress\w*|symbol|not available|\.\.)\b", re.I)
    with zipfile.ZipFile(zip_path) as archive:
        for info in archive.infolist():
            if not info.filename.lower().endswith(".csv"):
                continue
            n_members += 1
            text = archive.read(info).decode("utf-8-sig", errors="replace")
            for row in csv.reader(io.StringIO(text)):
                if row and not row[0].startswith("S00") and not (row[0] == "" and len(row) > 1):
                    line = " ".join(row)
                    if pat.search(line) and len(hits) < 20:
                        hits.append(f"{info.filename}: {line[:160]}")
    return n_members, hits


def run_scotland() -> tuple[Checks, dict]:
    c = Checks("A")
    ev: dict = {}
    base = PEOPLE_DATA / SCOT
    manifest = load_manifest(SCOT)
    register = load_register(SCOT)
    zip_path = base / "raw/2026-12-02/Census-2022-Output-Area-v1.zip"
    curated = base / "curated/observations.csv"

    # ---- A-1 checksums -------------------------------------------------------------
    digest = sha256_file(zip_path)
    m_sha = manifest["raw_evidence"][0]["checksum_sha256"]
    r_sha = register[zip_path.name]["sha256"]
    brief = BRIEF_SHA[zip_path.name]
    c.ok(
        "1",
        "Raw zip SHA-256 recomputed = manifest = source register = value in the brief",
        digest == m_sha == r_sha == brief,
        f"recomputed {digest}; manifest {m_sha[:12]}…; register {r_sha[:12]}…; brief {brief[:12]}…; "
        f"size {zip_path.stat().st_size:,} bytes (manifest text says 73,578,316)",
    )
    c.ok(
        "1b",
        "Zip size matches manifest revision_notes (73,578,316 bytes)",
        zip_path.stat().st_size == 73_578_316,
        f"{zip_path.stat().st_size:,}",
    )

    # ---- read raw ------------------------------------------------------------------
    raw = read_scotland_raw(zip_path)
    n_oa = {s: len(set(v)) for s, v in raw.codes.items()}
    dupes = {s: len(v) - len(set(v)) for s, v in raw.codes.items()}
    n_kinds = sum(len(k) for k in raw.kinds.values())
    expected_rows = 46_363 * n_kinds + n_kinds
    ev["n_kinds"] = n_kinds

    c.ok(
        "2",
        "Raw: 46,363 unique output areas in both tables, same codes, no duplicates",
        n_oa == {"UV406": 46_363, "UV113": 46_363}
        and set(raw.codes["UV406"]) == set(raw.codes["UV113"])
        and not any(dupes.values()),
        f"unique OAs {n_oa}; duplicates {dupes}; same code set {set(raw.codes['UV406']) == set(raw.codes['UV113'])}",
    )
    c.ok(
        "3",
        "Raw: 35 kinds (9 size + 26 composition); expected curated rows = 46,363 × 35 + 35 = 1,622,740",
        n_kinds == 35 and expected_rows == 1_622_740,
        f"kinds {[len(k) for k in raw.kinds.values()]}; expected {expected_rows:,}",
    )

    # ---- tokens: suppression? ----------------------------------------------------------
    odd = {s: {t: n for t, n in tok.items() if t not in {"-", "<digits>", "literal 0"}} for s, tok in raw.tokens.items()}
    c.ok(
        "4",
        "Raw cells hold only whole numbers or '-' (no '*', '..', 'x', blanks or other suppression marks)",
        not any(odd.values()),
        f"token counts {({s: dict(t) for s, t in raw.tokens.items()})}; unexpected tokens {odd}",
    )
    c.ok(
        "4b",
        "The literal number 0 never appears: '-' is the ONLY way NRS prints a zero",
        all(t.get("literal 0", 0) == 0 for t in raw.tokens.values()),
        f"literal '0' cells: {({s: t.get('literal 0', 0) for s, t in raw.tokens.items()})}; "
        f"'-' cells: {({s: t.get('-', 0) for s, t in raw.tokens.items()})}",
    )

    # ---- full reconciliation, streaming the 470 MB curated file -------------------------
    expected = dict(raw.cells)  # (series, kind, oa) -> (value, dash)
    rng = random.Random(SEED)
    oa_keys = sorted(expected)
    sample_keys = set(rng.sample(oa_keys, SAMPLE_N))
    sample_bad: set = set()
    bad_value = bad_status = bad_unit = bad_label = bad_period = bad_ver = bad_notes = bad_dash = 0
    extra: list[str] = []
    n_oa_rows = n_country = n_missing = n_rows = 0
    country_rows: dict[tuple[str, str], tuple[float, str]] = {}
    notes_cache: dict[str, dict[str, str]] = {}
    status_counts: Counter = Counter()
    unit_counts: Counter = Counter()
    ind_ids: Counter = Counter()
    with curated.open(encoding="utf-8", newline="") as handle:
        reader = csv.reader(handle)
        header = next(reader)
        assert header == [
            "indicator_id", "period_start", "period_end", "geography_code", "geography_label",
            "value", "unit", "observation_status", "source_version", "notes",
        ], header
        for row in reader:
            n_rows += 1
            ind, ps, pe, code, label, value, unit, status, version, notes = row
            ind_ids[ind] += 1
            status_counts[status] += 1
            unit_counts[unit] += 1
            n = notes_cache.get(notes)
            if n is None:
                n = notes_cache[notes] = parse_notes(notes)
            if status == "missing" or value == "":
                n_missing += 1
            key = (n.get("series", ""), n.get("kind", ""), code)
            if n.get("geo_level") == "country":
                n_country += 1
                country_rows[(n["series"], n["kind"])] = (float(value), notes)
                if code != "S92000003" or label != "Scotland":
                    extra.append(f"country row code/label {code}/{label}")
                continue
            n_oa_rows += 1
            exp = expected.pop(key, None)
            if exp is None:
                extra.append(f"unexpected/duplicate curated row {key}")
                continue
            exp_val, exp_dash = exp
            bad = False
            if value == "" or float(value) != exp_val:
                bad_value += 1
                bad = True
            if status != "final":
                bad_status += 1
                bad = True
            if unit != "households":
                bad_unit += 1
                bad = True
            if label != code:
                bad_label += 1
                bad = True
            if ps != "2022-03-20" or pe != "2022-03-20":
                bad_period += 1
                bad = True
            if version != "Scotland's Census 2022 UV406 / UV113 (NRS output area v1)":
                bad_ver += 1
                bad = True
            if (
                n.get("geo_level") != "oa"
                or n.get("boundary_version") != "oa2022"
                or n.get("measure_type") != "stock"
                or n.get("census_day") != "2022-03-20"
                or n.get("nation") != "scotland"
            ):
                bad_notes += 1
                bad = True
            has_dash_note = n.get("zero_symbol", "") == "dash"
            if has_dash_note != exp_dash:
                bad_dash += 1
                bad = True
            if bad and key in sample_keys:
                sample_bad.add(key)
    not_in_curated = len(expected)
    ev["curated_rows"] = n_rows
    ev["status_counts"] = dict(status_counts)
    ev["unit_counts"] = dict(unit_counts)

    c.ok(
        "5",
        "Curated row count = 1,622,740 and indicator_id is constant",
        n_rows == 1_622_740 and set(ind_ids) == {SCOT},
        f"{n_rows:,} rows; oa rows {n_oa_rows:,}; country rows {n_country}; ids {dict(ind_ids)}",
    )
    c.ok(
        "6",
        "EVERY output-area cell (1,622,705) reconciles to the raw cell: value, kind, series, code, status, unit, label, period, version, notes keys",
        not_in_curated == 0
        and not extra
        and not any([bad_value, bad_status, bad_unit, bad_label, bad_period, bad_ver, bad_notes]),
        f"raw cells with no curated row {not_in_curated}; stray/duplicate curated rows {len(extra)}; "
        f"value≠raw {bad_value}; status {bad_status}; unit {bad_unit}; label {bad_label}; period {bad_period}; "
        f"source_version {bad_ver}; notes keys {bad_notes}",
    )
    c.ok(
        "6b",
        f"Seeded random sample of {SAMPLE_N} output-area rows (seed {SEED}; brief asks ≥200) all match",
        not sample_bad,
        f"{SAMPLE_N} sampled, {len(sample_bad)} mismatches (the sample is a subset of the full 100 % check above)",
    )
    c.ok(
        "7",
        "zero_symbol=dash is on exactly the cells that are '-' in the raw file (and on no other cell)",
        bad_dash == 0,
        f"{bad_dash} mismatches; dash cells in raw {sum(t.get('-', 0) for t in raw.tokens.values()):,}",
    )
    c.ok(
        "8",
        "No value-less / 'missing' rows; every row status=final; unit=households",
        n_missing == 0 and set(status_counts) == {"final"} and set(unit_counts) == {"households"},
        f"missing {n_missing}; statuses {dict(status_counts)}; units {dict(unit_counts)}",
    )

    # ---- derived Scotland rows --------------------------------------------------------
    sums: dict[tuple[str, str], float] = defaultdict(float)
    for (series, kind, _), (val, _) in raw.cells.items():
        sums[(series, kind)] += val
    wrong = [(k, sums[k], country_rows.get(k, (None,))[0]) for k in sums if country_rows.get(k, (None,))[0] != sums[k]]
    derived_note_ok = all(
        parse_notes(nt).get("derived") == "sum_of_output_areas" and parse_notes(nt).get("geo_level") == "country"
        for _, nt in country_rows.values()
    )
    c.ok(
        "9",
        "All 35 derived Scotland rows (S92000003) = exact sum of the 46,363 output-area cells, flagged derived=sum_of_output_areas",
        len(country_rows) == 35 and not wrong and derived_note_ok,
        f"{len(country_rows)} derived rows; mismatches {len(wrong)}; flagged derived {derived_note_ok}; "
        f"UV406 total {fmt(sums[('UV406','total')])}; UV113 total {fmt(sums[('UV113','total')])}",
    )
    ev["sums"] = {f"{s}/{k}": v for (s, k), v in sums.items()}

    # ---- cross-table + perturbation behaviour --------------------------------------------
    t406 = {r[0]: r for r in raw.raw_rows["UV406"]}
    t113 = {r[0]: r for r in raw.raw_rows["UV113"]}
    total_diff = sum(1 for oa in t406 if t406[oa][1] != t113[oa][1])
    ev["total_diff_oas"] = total_diff
    c.ok(
        "10",
        "UV406 'All occupied household spaces' = UV113 'All households' for every output area (same base)",
        total_diff == 0,
        f"{total_diff} of 46,363 output areas differ",
        otherwise="warn",
    )

    def resid(series: str, kinds_bands: list[str]) -> tuple[Counter, int, int, float]:
        """total - sum(bands) per OA, using dash = 0."""
        r_counter: Counter = Counter()
        lo = hi = 0
        tot = 0.0
        for oa in raw.codes[series]:
            t = raw.cells[(series, "total", oa)][0]
            s = sum(raw.cells[(series, k, oa)][0] for k in kinds_bands)
            d = int(t - s)
            r_counter[d] += 1
            lo, hi = min(lo, d), max(hi, d)
            tot += t - s
        return r_counter, lo, hi, tot

    size_bands = ["size_1", "size_2", "size_3", "size_4", "size_5", "size_6", "size_7", "size_8_plus"]
    r406, lo406, hi406, net406 = resid("UV406", size_bands)
    exact406 = r406[0]
    ev["uv406_resid"] = (lo406, hi406, net406, exact406)
    comp_parts = [  # the 22 leaf groups of UV113 that should add up to All households
        "one_person_66_plus", "one_person_under_66", "one_family_all_66_plus",
        "married_couple_no_children", "married_couple_one_dep", "married_couple_two_plus_dep", "married_couple_non_dep",
        "cohabiting_couple_no_children", "cohabiting_couple_one_dep", "cohabiting_couple_two_plus_dep", "cohabiting_couple_non_dep",
        "lone_parent_one_dep", "lone_parent_two_plus_dep", "lone_parent_non_dep",
        "other_one_dep", "other_two_plus_dep", "other_all_students", "other_all_66_plus", "other_other",
    ]
    r113, lo113, hi113, net113 = resid("UV113", comp_parts)
    ev["uv113_resid"] = (lo113, hi113, net113, r113[0])
    c.ok(
        "11",
        "Perturbation caveat is true: size bands do not always add to the total, off by several households (UV406 residual range)",
        lo406 <= -3 and hi406 >= 3 and exact406 < 46_363,
        f"UV406 total − Σ bands: min {lo406}, max {hi406}, exact in {exact406:,} of 46,363 OAs, net {net406:+,.0f} households across Scotland. "
        f"UV113 total − Σ 19 leaf groups: min {lo113}, max {hi113}, exact in {r113[0]:,} OAs (leaf list is mine; the one-family 'all aged 66+' group counted once), net {net113:+,.0f}",
    )

    # ---- zero handling -----------------------------------------------------------------
    dash_band_cells = sum(
        1 for oa in raw.codes["UV406"] for k in size_bands if raw.cells[("UV406", k, oa)][1]
    )
    by_dash: dict[int, list[int]] = defaultdict(list)
    for oa in raw.codes["UV406"]:
        d = sum(1 for k in size_bands if raw.cells[("UV406", k, oa)][1])
        t = raw.cells[("UV406", "total", oa)][0]
        s = sum(raw.cells[("UV406", k, oa)][0] for k in size_bands)
        by_dash[d].append(int(t - s))
    table = "; ".join(
        f"{d} dashes: n={len(v):,}, mean residual {sum(v)/len(v):+.2f}" for d, v in sorted(by_dash.items())
    )
    mean_hidden_per_dash = net406 / dash_band_cells if dash_band_cells else float("nan")
    ev["by_dash"] = {d: (len(v), sum(v) / len(v)) for d, v in sorted(by_dash.items())}
    ev["dash_cells"] = {s: t.get("-", 0) for s, t in raw.tokens.items()}
    ev["dash_band_cells"] = dash_band_cells
    ev["mean_hidden_per_dash"] = mean_hidden_per_dash
    c.ok(
        "Z1",
        "ZERO RULE — NRS (or the zip metadata) states in words that '-' means a true zero",
        False,
        "NOT FOUND in the zip (footers of all 71 CSVs searched, see section Zero handling) nor in any NRS page I could read. "
        "NRS says small counts incl. zero are published and zeros are not perturbed, but never defines the dash. "
        "Third-party statements conflict. Project rule 'missing is not zero' therefore cannot be closed from documentation.",
    )
    c.ok(
        "Z2",
        "ZERO RULE — evidence from the data: dashes behave as zeros, not as hidden/suppressed counts",
        abs(mean_hidden_per_dash) < 0.1,
        f"{dash_band_cells:,} dashes in UV406 size bands. If each hid ≥1 household, Σ(total − bands) would be ≥ +{dash_band_cells:,}; "
        f"observed net {net406:+,.0f} = {mean_hidden_per_dash:+.4f} per dash. Residual by dash count: {table}. "
        f"Also: literal 0 never printed, so '-' is the only zero code; no '*' or '..' anywhere.",
    )
    c.ok(
        "Z3",
        "Connector handles unreadable cells as missing (none occur) and dashes as 0.0 with zero_symbol=dash",
        n_missing == 0 and bad_dash == 0,
        f"missing rows {n_missing}; dash→0 rows {sum(t.get('-', 0) for t in raw.tokens.values()):,}, all tagged",
    )

    # ---- NRS headline comparison ------------------------------------------------------------
    scot_total = sums[("UV406", "total")]
    nrs_unrounded = 2_509_269.0
    nrs_rounded = 2_509_300.0
    size1 = sums[("UV406", "size_1")]
    size2 = sums[("UV406", "size_2")]
    ev["scot_total"] = scot_total
    c.ok(
        "12",
        "Derived Scotland households vs NRS published (unrounded 2,509,269; rounded 2,509,300) within 0.05 %",
        abs(scot_total - nrs_unrounded) / nrs_unrounded < 0.0005,
        f"derived {fmt(scot_total)}; vs unrounded {scot_total - nrs_unrounded:+,.0f} ({(scot_total - nrs_unrounded) / nrs_unrounded:+.3%}); "
        f"vs rounded {scot_total - nrs_rounded:+,.0f}. One-person {fmt(size1)} vs 930,000 rounded ({size1 - 930_000:+,.0f}); "
        f"two-person {fmt(size2)} vs 856,000 rounded ({size2 - 856_000:+,.0f}).",
    )
    caveat = manifest["caveats"]
    c.ok(
        "12b",
        "Manifest caveat quotes the NRS unrounded household count (2,509,269)",
        "2,509,269" in caveat,
        "caveat compares the derived total only with the ROUNDED 2,509,300; NRS's QA report gives the unrounded 2,509,269 "
        "(derived is 727 lower, −0.029 %). Suggest People add it. Documentation point, no value impact.",
        otherwise="warn",
    )

    # ---- release dates --------------------------------------------------------------------
    with zipfile.ZipFile(zip_path) as archive:
        stamps = {i.filename: "%04d-%02d-%02d" % i.date_time[:3] for i in archive.infolist()}
    m406 = stamps[SCOT_MEMBERS[0][1]]
    m113 = stamps[SCOT_MEMBERS[1][1]]
    newest = max(stamps.values())
    manifest_date = manifest["raw_evidence"][0]["official_release_date"]
    reg_date = register[zip_path.name]["official_release_date"]
    rev = manifest["revision_notes"]
    ev.update(m406=m406, m113=m113, newest=newest, manifest_date=manifest_date)
    c.ok(
        "13",
        "Zip member dates equal what revision_notes says (UV406 16 May 2024; UV113 30 Jul 2024)",
        m406 == "2024-05-16" and m113 == "2024-07-30" and "16 May 2024" in rev and "30 Jul 2024" in rev,
        f"zip member UV406 {m406}, UV113 {m113}; newest member in the zip {newest}",
    )
    c.ok(
        "14",
        "Manifest and register release dates agree with each other (2024-08-01)",
        manifest_date == reg_date == "2024-08-01",
        f"manifest {manifest_date}; register {reg_date}",
    )
    c.add(
        "15",
        "official_release_date = 2024-08-01 describes only UV113; UV406 was first published 2024-05-21 (NRS schedule, UKDS 'Created May 21, 2024')",
        "warn",
        "One date is stored for a zip holding two tables with different release dates; 2024-08-01 is the LATER one, not 'first publication'. "
        "revision_notes does give both correctly (UV406 21 May 2024; UV113 1 Aug 2024) and both agree with the NRS schedule, so nothing is wrong, "
        "but a consumer reading only official_release_date would date UV406 about 10 weeks late. The zip itself is a 20 Nov 2024 compilation "
        "(newest member 2024-11-20; URL token Topic2H_20241120_1747).",
    )

    # ---- caveat checks vs source --------------------------------------------------------------
    h406 = raw.headings["UV406"]
    h113 = raw.headings["UV113"]
    mean_hh = scot_total / 46_363
    min_hh = min(raw.cells[("UV406", "total", oa)][0] for oa in raw.codes["UV406"])
    max_hh = max(raw.cells[("UV406", "total", oa)][0] for oa in raw.codes["UV406"])
    c.ok(
        "16",
        "Caveat: top band is 'Eight or more people' (UV406); lone parents are ONE group (UV113); other households split out all full-time students",
        h406[-1] == "Eight or more people"
        and sum(1 for h in h113 if h.startswith("One family household: Lone parent family")) == 4
        and not any("female" in h.lower() or "(male)" in h.lower() for h in h113)
        and any(h == "Other household types: All full-time students" for h in h113),
        f"UV406 last heading {h406[-1]!r}; UV113 lone-parent headings {sum(1 for h in h113 if 'Lone parent' in h)} (Total + 3 child groups), none by sex",
    )
    c.ok(
        "17",
        "Caveat: 'output areas hold about 50 households each' and 'single cells are noisy'",
        40 <= mean_hh <= 70 and min_hh >= 20,
        f"mean {mean_hh:.1f}, min {fmt(min_hh)}, max {fmt(max_hh)} households per OA; "
        f"{sum(1 for oa in raw.codes['UV406'] if raw.cells[('UV406','size_8_plus',oa)][1]):,} OAs print '-' for 8+ people",
    )
    zip_footers = " ".join(raw.footers["UV406"] + raw.footers["UV113"]).lower()
    c.ok(
        "18",
        "Caveat: 'Cell-key perturbation … cells need not add to totals' is stated in the zip's own footer",
        "cells might not sum" in zip_footers and "statistical disclosure control" in zip_footers,
        "UV406 footer: 'Data has been perturbed'; both tables: 'Cells might not sum to sub totals and totals due to these Statistical Disclosure Controls.' "
        "(UV113 footer does not repeat the 'Data has been perturbed' line, only the SDC statement.)",
    )
    c.ok(
        "19",
        "Caveat: 'not comparable across nations' — Scotland Census Day 20 Mar 2022 vs E&W / NI 21 Mar 2021, different producers",
        "20 March 2022" in caveat and "21 March 2021" in caveat and "Do not add the nations" in caveat,
        "text present; NRS schedule and QA text confirm census day 20 March 2022. (E&W TS017/TS003 not re-opened here: outside these two files.)",
    )
    c.ok(
        "20",
        "Caveat: 'dashes as zero' is documented in the manifest (transformations + zero_symbol note)",
        "A dash in the source becomes 0 with zero_symbol=dash" in manifest["transformations"],
        "documented — but see Z1: the manifest asserts NRS prints a dash for zero without citing any NRS wording.",
        otherwise="warn",
    )
    c.ok(
        "21",
        "Manifest says no council-area / Scotland published rows were downloadable (UKDS 403)",
        "403" in manifest["revision_notes"],
        "UKDS dataset page for UV406 is reachable from my search tool and lists 'All of Scotland' and 'Local authority (CA2019)' CSV resources "
        "(page: Last Updated 18 Jun 2026). People could try a browser download; the 403 may be sandbox/agent specific. Not a data error.",
        otherwise="warn",
    )

    # ---- git / storage ---------------------------------------------------------------------------
    ignored, tracked = git_status(curated)
    raw_ign, raw_trk = git_status(zip_path)
    size_mb = curated.stat().st_size / 1e6
    c.ok(
        "22",
        "470 MB curated CSV and raw zip are git-ignored and not tracked",
        ignored and not tracked and raw_ign and not raw_trk,
        f"curated: ignored={ignored}, tracked={tracked} ({curated.stat().st_size:,} bytes = {size_mb:,.0f} MB; rule data/people/**/curated/**); "
        f"raw zip: ignored={raw_ign}, tracked={raw_trk} (rule data/**/raw/**)",
    )

    # Size options (computed, not loaded anywhere).
    wide = io.StringIO()
    writer = csv.writer(wide)
    writer.writerow(["oa"] + [f"UV406:{k}" for k in raw.kinds["UV406"]] + [f"UV113:{k}" for k in raw.kinds["UV113"]])
    for oa in raw.codes["UV406"]:
        writer.writerow(
            [oa]
            + [int(raw.cells[("UV406", k, oa)][0]) for k in raw.kinds["UV406"]]
            + [int(raw.cells[("UV113", k, oa)][0]) for k in raw.kinds["UV113"]]
        )
    wide_bytes = wide.getvalue().encode()
    wide_gz = len(gzip.compress(wide_bytes, 6))
    ev["wide_bytes"] = len(wide_bytes)
    ev["wide_gz"] = wide_gz
    ev["bytes_per_row"] = curated.stat().st_size / n_rows
    ev["curated_bytes"] = curated.stat().st_size
    c.add(
        "23",
        "Storage: long format is 1.62 M rows; a compact one-row-per-output-area file is small",
        "warn",
        f"long CSV {size_mb:,.0f} MB ≈ {ev['bytes_per_row']:.0f} bytes/row as text. Wide CSV (46,363 rows × 35 numbers) {len(wide_bytes)/1e6:.1f} MB, "
        f"{wide_gz/1e6:.1f} MB gzipped. Loading all 1.62 M long rows into Postgres would be a very large table for one indicator "
        "(order of 0.3–0.5 GB with indexes; estimate, not measured). Decision for Orchestrator, see Storage section.",
    )
    return c, ev


# --------------------------------------------------------------------------------------
# B. Northern Ireland
# --------------------------------------------------------------------------------------
NI_SHEETS = {"NI": "country", "LGD": "lgd", "DEA": "dea", "Ward": "ward", "Settlement": "settlement", "SDZ": "sdz", "DZ": "dz"}
HOUSEHOLDS, RESIDENTS, AVERAGE = "households", "persons (usual residents)", "persons per household"


def ni_clean(label: object) -> str:
    text = re.sub(r"\s+", " ", str(label or "")).strip()
    text = re.sub(r"\s*\[note[^\]]*\]", "", text)
    return text


def ni_kind(series: str, heading: str) -> tuple[str, str]:
    """My own heading -> (kind, unit) rules."""
    if heading == "All households":
        return "total", HOUSEHOLDS
    if series == "MS-E02":
        m = re.fullmatch(r"Households: (\d) (?:people|person)", heading)
        if m:
            return f"size_{m.group(1)}", HOUSEHOLDS
        if heading == "Households: 6 or more people":
            return "size_6_plus", HOUSEHOLDS
        if heading == "All usual residents: Resident in a household":
            return "residents_in_households", RESIDENTS
        if heading == "Average household size":
            return "average_size", AVERAGE
        raise KeyError(heading)
    # MS-A26
    if heading == "One person household: Aged 66 and over":
        return "one_person_66_plus", HOUSEHOLDS
    if heading == "One person household: Other":
        return "one_person_under_66", HOUSEHOLDS
    suffix = {
        "No children": "no_children",
        "One dependent child": "one_dep",
        "Two or more dependent children": "two_plus_dep",
        "All children non-dependent": "non_dep",
    }
    parts = heading.split(": ")
    if parts[0] == "Single family household":
        if parts[1] == "All aged 66 and over":
            return "one_family_all_66_plus", HOUSEHOLDS
        if parts[1] == "Other family composition":
            return "one_family_other", HOUSEHOLDS
        group = parts[1]
        if group.startswith("Married"):
            return f"married_couple_{suffix[parts[2]]}", HOUSEHOLDS
        if group.startswith("Cohabiting"):
            return f"cohabiting_couple_{suffix[parts[2]]}", HOUSEHOLDS
        if group.startswith("Lone parent family (female)"):
            return f"lone_parent_female_{suffix[parts[2]]}", HOUSEHOLDS
        if group.startswith("Lone parent family (male)"):
            return f"lone_parent_male_{suffix[parts[2]]}", HOUSEHOLDS
    if parts[0] == "Other household types":
        return {
            "One dependent child": "other_one_dep",
            "Two or more dependent children": "other_two_plus_dep",
            "All in full-time education": "other_all_students",
            "All aged 66 and over": "other_all_66_plus",
            "Other family composition": "other_other",
        }[parts[1]], HOUSEHOLDS
    raise KeyError(heading)


@dataclass
class NiRaw:
    # (series, level) -> code -> {kind: (value or None, unit)}
    data: dict[tuple[str, str], dict[str, dict[str, tuple[float | None, str]]]] = field(default_factory=dict)
    labels: dict[tuple[str, str], dict[str, str]] = field(default_factory=dict)
    dup_codes: Counter = field(default_factory=Counter)
    odd_tokens: Counter = field(default_factory=Counter)
    zero_cells: int = 0
    cover: dict[str, dict[str, str]] = field(default_factory=dict)
    notes_text: dict[str, str] = field(default_factory=dict)
    sheetnames: dict[str, list[str]] = field(default_factory=dict)


def read_ni_workbook(path: Path, series: str, raw: NiRaw) -> None:
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        raw.sheetnames[series] = list(wb.sheetnames)
        cover: dict[str, str] = {}
        for row in wb["Cover_sheet"].iter_rows(values_only=True):
            if row and row[0] and len(row) > 1 and row[1] is not None:
                key = str(row[0]).strip()
                cover[key if key not in cover else key + " (2)"] = str(row[1])
        raw.cover[series] = cover
        raw.notes_text[series] = " ".join(
            str(c) for r in wb["Notes"].iter_rows(values_only=True) for c in r if isinstance(c, str)
        )
        for sheet, level in NI_SHEETS.items():
            if sheet not in wb.sheetnames:
                continue
            store: dict[str, dict[str, tuple[float | None, str]]] = {}
            labels: dict[str, str] = {}
            in_counts = False
            cols: dict[int, tuple[str, str]] = {}
            for row in wb[sheet].iter_rows(values_only=True):
                first = ni_clean(row[0]) if row and row[0] is not None else ""
                if first.startswith(f"{series}a:"):
                    in_counts = True
                    continue
                if first.startswith(f"{series}b:"):
                    break
                if not in_counts or not first:
                    continue
                if first == "Geography":
                    cols = {i: ni_kind(series, ni_clean(h)) for i, h in enumerate(row) if i >= 2 and ni_clean(h)}
                    continue
                code = str(row[1]).strip()
                if code in store:
                    raw.dup_codes[(series, level)] += 1
                cells: dict[str, tuple[float | None, str]] = {}
                for i, (kind, unit) in cols.items():
                    cell = row[i] if i < len(row) else None
                    try:
                        val: float | None = float(str(cell).replace(",", ""))
                        if val == 0:
                            raw.zero_cells += 1
                    except ValueError:
                        val = None
                        raw.odd_tokens[str(cell)] += 1
                    if cell is None:
                        val = None
                        raw.odd_tokens["None"] += 1
                    cells[kind] = (val, unit)
                store[code] = cells
                labels[code] = first
            raw.data[(series, level)] = store
            raw.labels[(series, level)] = labels
    finally:
        wb.close()


def run_ni() -> tuple[Checks, dict]:
    c = Checks("B")
    ev: dict = {}
    base = PEOPLE_DATA / NI
    manifest = load_manifest(NI)
    register = load_register(NI)
    files = {"MS-E02": base / "raw/2026-12-02/census-2021-ms-e02.xlsx", "MS-A26": base / "raw/2026-12-02/census-2021-ms-a26.xlsx"}
    m_by_name = {Path(e["path"]).name: e for e in manifest["raw_evidence"]}

    # ---- checksums ----------------------------------------------------------------------
    for series, path in files.items():
        digest = sha256_file(path)
        m_sha = m_by_name[path.name]["checksum_sha256"]
        r_sha = register[path.name]["sha256"]
        brief = BRIEF_SHA[path.name]
        c.ok(
            "1" + ("a" if series == "MS-E02" else "b"),
            f"{series} SHA-256 recomputed = manifest = source register = brief",
            digest == m_sha == r_sha == brief,
            f"recomputed {digest}; manifest {m_sha[:12]}…; register {r_sha[:12]}…; brief {brief[:12]}…; {path.stat().st_size:,} bytes",
        )

    raw = NiRaw()
    for series, path in files.items():
        read_ni_workbook(path, series, raw)

    # ---- geography counts ---------------------------------------------------------------------
    counts = {lvl: len(v) for (s, lvl), v in raw.data.items() if s == "MS-E02"}
    a26_levels = sorted(lvl for (s, lvl) in raw.data if s == "MS-A26")
    expected_counts = {"country": 1, "lgd": 11, "dea": 80, "ward": 462, "settlement": 223, "sdz": 850, "dz": 3780}
    ev["geo_counts"] = counts
    c.ok(
        "2",
        "Geography counts match the manifest (1 NI, 11 LGD, 80 DEA, 462 wards, 223 settlements, 850 SDZ, 3,780 DZ); MS-A26 has only NI/LGD/Ward/Settlement; no duplicate codes",
        counts == expected_counts
        and a26_levels == sorted(["country", "lgd", "ward", "settlement"])
        and not raw.dup_codes
        and all(len(raw.data[("MS-A26", lvl)]) == expected_counts[lvl] for lvl in a26_levels),
        f"MS-E02 {counts}; MS-A26 levels {a26_levels}; duplicate codes {dict(raw.dup_codes) or 'none'}",
    )

    # ---- tokens ----------------------------------------------------------------------------------
    c.ok(
        "3",
        "Every count cell in the raw workbooks is a number (no suppression symbols, blanks or text)",
        not raw.odd_tokens,
        f"non-numeric cells {dict(raw.odd_tokens) or 'none'}; true zero cells printed as numbers: {raw.zero_cells:,} "
        "(NISRA prints 0 as a number, so there is no dash ambiguity as in Scotland)",
    )

    # ---- curated read + reconciliation -----------------------------------------------------------------
    curated_rows: list[tuple[str, str, str, str, str, str, str, str]] = []
    with (base / "curated/observations.csv").open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for r in reader:
            curated_rows.append(
                (r["geography_code"], r["geography_label"], r["value"], r["unit"], r["observation_status"], r["notes"], r["period_start"] + "|" + r["period_end"], r["source_version"])
            )
    expected_rows = sum(len(cells) for store in raw.data.values() for cells in store.values())
    ev["expected_rows"] = expected_rows
    ev["curated_rows"] = len(curated_rows)

    exp: dict[tuple[str, str, str, str], tuple[float | None, str, str]] = {}
    for (series, level), store in raw.data.items():
        for code, cells in store.items():
            for kind, (val, unit) in cells.items():
                exp[(series, kind, level, code)] = (val, unit, raw.labels[(series, level)][code])
    rng = random.Random(SEED)
    sample_keys = set(rng.sample(sorted(exp), SAMPLE_N))
    sample_bad: set = set()
    seen: Counter = Counter()
    bad = Counter()
    stray = 0
    for code, label, value, unit, status, notes, period, version in curated_rows:
        n = parse_notes(notes)
        key = (n.get("series", ""), n.get("kind", ""), n.get("geo_level", ""), code)
        seen[key] += 1
        e = exp.get(key)
        if e is None:
            stray += 1
            continue
        val, e_unit, e_label = e
        problems = []
        if (value == "") != (val is None) or (value != "" and abs(float(value) - val) > 1e-9):
            problems.append("value")
        if unit != e_unit:
            problems.append("unit")
        if label != e_label:
            problems.append("label")
        if status != ("final" if val is not None else "missing"):
            problems.append("status")
        if period != "2021-03-21|2021-03-21":
            problems.append("period")
        if version != "NI Census 2021 MS-E02 / MS-A26 (NISRA)":
            problems.append("version")
        if (
            n.get("boundary_version") != "census2021"
            or n.get("census_day") != "2021-03-21"
            or n.get("nation") != "northern_ireland"
            or n.get("measure_type") != ("average" if key[1] == "average_size" else "stock")
        ):
            problems.append("notes")
        for p in problems:
            bad[p] += 1
        if problems and key in sample_keys:
            sample_bad.add(key)
    missing_from_curated = sum(1 for k in exp if seen[k] == 0)
    duplicates = sum(1 for n in seen.values() if n > 1)
    c.ok(
        "4",
        f"Row count: curated {len(curated_rows):,} = raw count cells {expected_rows:,} (brief: 65,391)",
        len(curated_rows) == expected_rows == 65_391,
        f"{len(curated_rows):,} curated; {expected_rows:,} raw cells in table a on all sheets",
    )
    c.ok(
        "5",
        "EVERY curated row reconciles to its raw cell (value, kind, series, level, code, label, unit, status, period, version, notes keys)",
        not bad and not stray and not missing_from_curated and not duplicates,
        f"mismatches {dict(bad) or 'none'}; stray curated rows {stray}; raw cells missing from curated {missing_from_curated}; duplicate keys {duplicates}",
    )
    c.ok(
        "5b",
        f"Seeded random sample of {SAMPLE_N} rows (seed {SEED}; brief asks ≥200) all match",
        not sample_bad,
        f"{SAMPLE_N} sampled; {len(sample_bad)} mismatches (subset of the full 100 % check)",
    )
    statuses = Counter(r[4] for r in curated_rows)
    units = Counter(r[3] for r in curated_rows)
    c.ok(
        "6",
        "No missing rows; units are households / persons (usual residents) / persons per household by kind",
        set(statuses) == {"final"},
        f"statuses {dict(statuses)}; units {dict(units)}. One indicator_id carries three units — any loader/API must key on notes kind, never sum 'value' across kinds.",
    )

    # ---- derived relationships --------------------------------------------------------------------------------
    def val(series: str, level: str, code: str, kind: str) -> float:
        v = raw.data[(series, level)][code][kind][0]
        assert v is not None
        return v

    ni_code = "N92000002"
    e_total = val("MS-E02", "country", ni_code, "total")
    a_total = val("MS-A26", "country", ni_code, "total")
    lgd_e = sum(val("MS-E02", "lgd", k, "total") for k in raw.data[("MS-E02", "lgd")])
    lgd_a = sum(val("MS-A26", "lgd", k, "total") for k in raw.data[("MS-A26", "lgd")])
    ev.update(e_total=e_total, a_total=a_total, lgd_e=lgd_e, lgd_a=lgd_a)
    c.ok(
        "7",
        "District totals vs Northern Ireland total (each table, own total)",
        len(raw.data[("MS-E02", "lgd")]) == 11 and abs(lgd_e - e_total) <= 25 and abs(lgd_a - a_total) <= 25,
        f"MS-E02: NI {fmt(e_total)}, Σ 11 LGD {fmt(lgd_e)} ({lgd_e - e_total:+,.0f}). MS-A26: NI {fmt(a_total)}, Σ 11 LGD {fmt(lgd_a)} ({lgd_a - a_total:+,.0f}). "
        "Within the connector's ±25 tolerance; the actual difference is shown in brackets. The two tables' own NI totals differ from each other (B-11).",
        otherwise="warn",
    )
    band_kinds = ["size_1", "size_2", "size_3", "size_4", "size_5", "size_6_plus"]
    band_mismatch: dict[str, int] = {}
    band_max: dict[str, float] = {}
    for (series, level), store in raw.data.items():
        if series != "MS-E02":
            continue
        diffs = [sum(val(series, level, code, k) for k in band_kinds) - val(series, level, code, "total") for code in store]
        band_mismatch[level] = sum(1 for d in diffs if d != 0)
        band_max[level] = max(abs(d) for d in diffs)
    c.ok(
        "8",
        "MS-E02 size bands (1–5, 6+) add to the table's own total — NI, LGD and every other level",
        not any(band_mismatch.values()),
        f"rows where Σ bands ≠ total, by level: {band_mismatch}; largest gap {band_max}",
    )
    leaves = [
        "one_person_66_plus", "one_person_under_66", "one_family_all_66_plus",
        "married_couple_no_children", "married_couple_one_dep", "married_couple_two_plus_dep", "married_couple_non_dep",
        "cohabiting_couple_no_children", "cohabiting_couple_one_dep", "cohabiting_couple_two_plus_dep", "cohabiting_couple_non_dep",
        "lone_parent_female_one_dep", "lone_parent_female_two_plus_dep", "lone_parent_female_non_dep",
        "lone_parent_male_one_dep", "lone_parent_male_two_plus_dep", "lone_parent_male_non_dep",
        "one_family_other", "other_one_dep", "other_two_plus_dep", "other_all_students", "other_all_66_plus", "other_other",
    ]
    comp_mismatch: dict[str, int] = {}
    comp_max: dict[str, float] = {}
    for (series, level), store in raw.data.items():
        if series != "MS-A26":
            continue
        diffs = [sum(val(series, level, code, k) for k in leaves) - val(series, level, code, "total") for code in store]
        comp_mismatch[level] = sum(1 for d in diffs if d != 0)
        comp_max[level] = max(abs(d) for d in diffs)
    ni_comp_diff = sum(val("MS-A26", "country", ni_code, k) for k in leaves) - a_total
    c.ok(
        "9",
        "MS-A26 composition groups (23 leaf groups) add to the table's own total",
        not any(comp_mismatch.values()),
        f"rows where Σ groups ≠ total, by level: {comp_mismatch}; largest gap {comp_max}; NI-level gap {ni_comp_diff:+,.0f}",
        otherwise="warn",
    )
    one_mismatch: dict[str, tuple[int, float]] = {}
    for level in ("country", "lgd", "ward", "settlement"):
        diffs = []
        for code in raw.data[("MS-E02", level)]:
            a_one = val("MS-A26", level, code, "one_person_66_plus") + val("MS-A26", level, code, "one_person_under_66")
            diffs.append(a_one - val("MS-E02", level, code, "size_1"))
        one_mismatch[level] = (sum(1 for d in diffs if d != 0), max(abs(d) for d in diffs))
    ni_one_a = val("MS-A26", "country", ni_code, "one_person_66_plus") + val("MS-A26", "country", ni_code, "one_person_under_66")
    ni_one_e = val("MS-E02", "country", ni_code, "size_1")
    c.ok(
        "10",
        "One-person households agree between MS-E02 (size 1) and MS-A26 (66+ plus other) at Northern Ireland level",
        ni_one_a == ni_one_e,
        f"NI: MS-A26 {fmt(ni_one_a)} (91,674 + 142,975) vs MS-E02 {fmt(ni_one_e)}. Other levels (count of rows differing, largest gap): "
        f"{one_mismatch} (disclosure control; consistent with the connector's ±5 tolerance)",
    )
    c.ok(
        "11",
        "Table totals differ: MS-E02 768,804 vs MS-A26 768,808 (NI)",
        (e_total, a_total) == (768_804.0, 768_808.0),
        f"MS-E02 {fmt(e_total)}; MS-A26 {fmt(a_total)}; difference {a_total - e_total:+,.0f}",
    )
    avg_bad = 0
    avg_max = 0.0
    for (series, level), store in raw.data.items():
        if series != "MS-E02":
            continue
        for code in store:
            d = abs(val(series, level, code, "average_size") - val(series, level, code, "residents_in_households") / val(series, level, code, "total"))
            avg_max = max(avg_max, d)
            if d > 1e-6:
                avg_bad += 1
    c.ok(
        "12",
        "Published average household size = residents ÷ households on every row (NISRA note 1)",
        avg_bad == 0,
        f"{avg_bad} rows off by more than 1e-6; largest gap {avg_max:.2e}; rows checked {sum(len(s) for (se, _), s in raw.data.items() if se == 'MS-E02'):,}",
    )

    # geographies overlap / not additive
    sums_e = {lvl: sum(val("MS-E02", lvl, k, "total") for k in raw.data[("MS-E02", lvl)]) for lvl in expected_counts}
    ev["level_sums_e"] = sums_e
    residual_code = "N11999999"  # the settlement sheet's catch-all row
    real_settlements = [k for k in raw.data[("MS-E02", "settlement")] if k != residual_code]
    settle_min_res = min(val("MS-E02", "settlement", k, "residents_in_households") for k in real_settlements)
    settle_min_hh = min(val("MS-E02", "settlement", k, "total") for k in real_settlements)
    elsewhere_hh = val("MS-E02", "settlement", residual_code, "total") if residual_code in raw.data[("MS-E02", "settlement")] else 0.0
    elsewhere_label = raw.labels[("MS-E02", "settlement")].get(residual_code, "")
    ev.update(elsewhere_hh=elsewhere_hh, elsewhere_label=elsewhere_label, n_real_settlements=len(real_settlements))
    c.ok(
        "13",
        "Every geography level on its own adds to about the NI total (within 0.01 %), so adding levels together would count NI about 7 times",
        all(abs(sums_e[lvl] - e_total) <= 0.0001 * e_total for lvl in sums_e),
        f"MS-E02 Σ totals by level: {({k: fmt(v) for k, v in sums_e.items()})} vs NI {fmt(e_total)} "
        f"(largest gap {max(abs(v - e_total) for v in sums_e.values()):,.0f}). "
        f"Σ across all levels would be {fmt(sum(sums_e.values()))} ≈ {sum(sums_e.values())/e_total:.1f} × NI.",
    )
    c.add(
        "13b",
        "Settlement sheet has a catch-all row 'ELSEWHERE IN NI' (N11999999) that is not a settlement; manifest says '223 settlements'",
        "warn" if elsewhere_hh else "pass",
        f"{len(real_settlements)} real settlements + 1 residual row '{elsewhere_label}' = {len(raw.data[('MS-E02', 'settlement')])} rows. The residual holds {fmt(elsewhere_hh)} households "
        f"({elsewhere_hh / e_total:.1%} of NI): everything outside a settlement of ≥500 usual residents. "
        "It is stored as geo_level=settlement. Manifest geography ('223 settlements') and caveat (settlements only for 500+ people) do not mention it. "
        "UI/API must not rank or map it as a place. No effect on values.",
    )
    notes_e = raw.notes_text["MS-E02"].lower()
    notes_a = raw.notes_text["MS-A26"].lower()
    ward_dea_nested = None  # not testable from these files (no lookup supplied)
    c.ok(
        "14",
        "Settlement caveat: only settlements with ≥500 usual residents; approximated from Data Zones and grid squares; within 5 % except 3 named",
        "at least 500 usual residents" in notes_e
        and "grid square approximation" in notes_e
        and "crawfordsburn" in notes_e
        and "at least 500 usual residents" in notes_a,
        f"text found in workbook Notes sheets. Smallest real settlement (excluding the 'Elsewhere' row): {fmt(settle_min_hh)} households, {fmt(settle_min_res)} residents in households "
        "(usual residents incl. communal establishments are ≥500). "
        "Manifest says 'NISRA notes 2 to 4': that is MS-E02 numbering; in MS-A26 the same notes are 4 to 6 (wording point only).",
        otherwise="warn",
    )
    c.add(
        "15",
        "Caveat: ward / DEA / settlement overlap 'not nested' — structure checked only by sums",
        "pass",
        "Sums per level reconcile to NI within 0.01 % (B-13). Nesting itself cannot be tested without a lookup file (not in scope); "
        "the manifest's instruction not to add levels is correct and is the safe rule for the loader/UI.",
    )

    # ---- release dates ------------------------------------------------------------------------------------------------------
    cv_e = raw.cover["MS-E02"]
    cv_a = raw.cover["MS-A26"]
    ev.update(cv_e=cv_e, cv_a=cv_a)
    e_first = cv_e["Date of first publication:"][:10]
    e_v2 = cv_e["Date republished - version 2:"][:10]
    e_v3 = cv_e["Date republished - version 3:"][:10]
    a_first = cv_a["Date of first publication:"][:10]
    a_v2 = cv_a["Date republished - version 2:"][:10]
    a_v3 = cv_a["Date republished - version 3:"][:10]
    man_e = m_by_name["census-2021-ms-e02.xlsx"]["official_release_date"]
    man_a = m_by_name["census-2021-ms-a26.xlsx"]["official_release_date"]
    ev.update(dates=dict(e_first=e_first, e_v2=e_v2, e_v3=e_v3, a_first=a_first, a_v2=a_v2, a_v3=a_v3, man_e=man_e, man_a=man_a))
    c.ok(
        "16",
        "MS-E02 release date: manifest 2022-09-22 = workbook 'first publication' = NISRA page 'Date published'",
        man_e == e_first == "2022-09-22",
        f"workbook cover: first {e_first}; v2 {e_v2} ({cv_e['Reason for republication:'][:60]}…); v3 {e_v3}",
    )
    c.add(
        "17",
        "MS-A26 release date: manifest 2023-03-16 (NISRA page) vs workbook cover 'first publication' 2023-03-21",
        "warn" if man_a != a_first else "pass",
        f"NISRA page 'Date published: 16 March 2023'; the workbook's own cover says first publication {a_first}; v2 {a_v2} (correction of a processing error); v3 {a_v3}. "
        f"NISRA's two sources differ by 5 days; manifest follows the web page. Correction 7 Sep 2023 and 30 Nov 2023 agree with revision_notes.",
    )
    rev_e = manifest["revision_notes"]
    c.add(
        "18",
        "MS-E02 revision_notes wording: says the 30 Nov 2023 re-issue added data zone, super data zone, DEA, ward AND settlement sheets",
        "warn",
        f"Workbook cover: DZ, SDZ and DEA were added in version 2 on {e_v2}; only settlement and ward came on {e_v3}. "
        "Dates 22 Sep 2022 and 30 Nov 2023 are right; the split is slightly wrong. No effect on values.",
    )
    c.ok(
        "19",
        "MS-A26 caveat: corrected 7 Sep 2023 (DC002/DC003) and pinned file is the corrected version",
        a_v2 == "2023-09-07" and "DC002" in manifest["caveats"] and "DC003" in manifest["caveats"],
        f"workbook cover lists republication {a_v2}; NISRA quality page lists both DC002 and DC003 added 7 Sep 2023 (DC002 names MS-A26 explicitly)",
    )

    # ---- caveats against headings ----------------------------------------------------------------------------------------------
    heads_e = [ni_clean(k) for k in raw.data.get(("MS-E02", "country"), {}).get(ni_code, {})]
    caveat = manifest["caveats"]
    c.ok(
        "20",
        "Caveat: NI top band is '6 or more' (vs 8 or more in Scotland / E&W); lone parents split by sex; students = 'all in full-time education'",
        "size_6_plus" in raw.data[("MS-E02", "country")][ni_code]
        and "lone_parent_female_one_dep" in raw.data[("MS-A26", "country")][ni_code]
        and "other_all_students" in raw.data[("MS-A26", "country")][ni_code]
        and "6 or more" in caveat
        and "8 or more" in caveat,
        "MS-E02 heading 'Households: 6 or more people'; MS-A26 has '(female)' and '(male)' lone-parent headings and 'All in full-time education'; Scotland heading 'Eight or more people' (see A-16)",
    )

    # ---- git / size ---------------------------------------------------------------------------------------------------------------------
    cur = base / "curated/observations.csv"
    ign, trk = git_status(cur)
    c.ok(
        "21",
        "Curated CSV (18 MB) is git-ignored and not tracked; raw xlsx ignored",
        ign and not trk and all(git_status(p)[0] and not git_status(p)[1] for p in files.values()),
        f"{cur.stat().st_size:,} bytes; {cur.stat().st_size / len(curated_rows):.0f} bytes/row; ignored={ign}; tracked={trk}",
    )
    return c, ev


# --------------------------------------------------------------------------------------
# Report
# --------------------------------------------------------------------------------------
def verdict(checks: Checks, forced: str | None = None) -> str:
    p, w, f = checks.counts()
    if forced:
        return forced
    if f:
        return "not confirmed"
    if w:
        return "confirmed with caveat"
    return "Ready recommendation confirmed"


def table(checks: Checks) -> list[str]:
    lines = ["| ID | Check | Result | Evidence |", "|----|-------|--------|----------|"]
    for cid, check, result, notes in checks.rows:
        lines.append(f"| {cid} | {check} | **{result}** | {notes} |")
    return lines


def write_report(a: Checks, a_ev: dict, b: Checks, b_ev: dict) -> None:
    ap, aw, af = a.counts()
    bp, bw, bf = b.counts()
    a_verdict = "not confirmed"  # one open documentation blocker (A-Z1); see report
    b_verdict = verdict(b)
    ev = a_ev
    out: list[str] = [
        f"# QA report — People 03 Census households: Scotland 2022 and Northern Ireland 2021 — {DATE}",
        "",
        "**Owner:** Validation (read-only; no People data, docs, web, Notion or cloud database touched)",
        "**Script:** `validation.qa_people_scotland_ni_census_households_2026_12_02` — re-run: `cd src && uv run python -m validation.qa_people_scotland_ni_census_households_2026_12_02`",
        "**Method:** raw zip / workbooks re-parsed with my own code (no `people.connectors` import); **100 % of cells** compared with the curated CSVs (this includes the requested ≥200-row random sample: 300 per indicator, seed 20261202); every derived number recomputed; web sources read on 2026-12-02.",
        "",
        "## Verdicts",
        "| Indicator | Verdict | Pass / Warn / Fail |",
        "|---|---|---|",
        f"| A `scotland-census-households` | **{a_verdict}** — the numbers are right; one rule blocker is open (A-Z1: no NRS wording defines '-') | {ap} / {aw} / {af} |",
        f"| B `ni-census-households` | **{b_verdict}** — no blockers; warns are wording and date points | {bp} / {bw} / {bf} |",
        "",
        "Validation does not mark anything Ready; the Orchestrator decides. Nothing was loaded anywhere.",
        "",
        "## A. `scotland-census-households` — checks",
        *table(a),
        "",
        "## B. `ni-census-households` — checks",
        *table(b),
        "",
        "## Zero handling (A) — what NRS says, what the data show",
        "**Project rule:** missing is not zero. The connector turns `-` into `0.0` with `zero_symbol=dash`.",
        "",
        "**Documentation search.** I looked in (1) the footers of every CSV in the zip, (2) the NRS pages and (3) the UKDS pages:",
        f"- Zip: the two table files carry three title lines and a footer ('Crown copyright 2024', a pointer to the metadata page, and a statistical-disclosure statement). There is **no symbol key**. Searching the footers of all {ev.get('n_members', 71)} CSV members for 'dash', 'zero', 'suppress', 'symbol' found: {ev.get('zip_hits_text', 'nothing')}.",
        *[f"- {text} <{url}>" for text, url in WEB_EVIDENCE_ZERO],
        "",
        "**Conclusion on the documents:** nothing from NRS says in words that `-` is a true zero. NRS says zeros are published (not suppressed) and not perturbed, which makes 'zero' the only sensible reading but is not a definition of the symbol. Per the brief, this is reported as a **blocking issue for the rule** (A-Z1 = fail).",
        "",
        "**What the data show (A-Z2, supports 'dash = zero'):**",
        f"- In both tables the only non-number is `-`. The number `0` **never** appears; with {ev['dash_cells']['UV406']:,} dashes in UV406 and {ev['dash_cells']['UV113']:,} in UV113, a dash is the only way a zero can be printed. There is no `*`, `..`, `x`, `c` or blank anywhere, and no dash in the 'All households' total column.",
        f"- If dashes hid small counts (1 or 2) the size bands would fall short of the total by at least the number of dashes. Across Scotland the shortfall (total − Σ bands, dash = 0) is **{ev['uv406_resid'][2]:+,.0f}** households for **{ev['dash_band_cells']:,}** dashes, i.e. **{ev['mean_hidden_per_dash']:+.4f}** per dash (zero would be exactly 0).",
        "- Residual by number of dashes in the output area (UV406): " + "; ".join(f"{d}: n={n:,}, mean {m:+.2f}" for d, (n, m) in ev["by_dash"].items()) + ". It drifts by about 1 household across 0 to 6 dashes (small households have more dashes and fewer big cells to perturb); it does not rise by 1 per dash.",
        f"- UV406 residual range {ev['uv406_resid'][0]} to +{ev['uv406_resid'][1]}; exact in {ev['uv406_resid'][3]:,} OAs. That is ordinary perturbation noise, symmetric around zero.",
        "",
        "**Options for the Orchestrator (not my decision):**",
        "1. Ask NRS (census@nrscotland.gov.uk) or UKDS to confirm in writing that `-` = 0 in the output-area tables; quote the reply in the manifest and close A-Z1.",
        "2. Or accept the empirical evidence above as a *documented assumption*: put 'NRS does not define the dash; evidence is that it is the only zero code and no counts are hidden' in the manifest caveats (and the Reference band) instead of asserting that NRS prints a dash for zero.",
        "3. Or load only what avoids the question: the published Scotland / council-area rows from UKDS (no dashes expected at that scale) and keep the output-area grain out of the cloud.",
        "Whichever is chosen, the manifest sentence 'NRS prints a dash for a zero count' (connector docstring) should not be presented as an NRS statement.",
        "",
        "## Release dates",
        "**A. Scotland**",
        "| Source | UV406 household size | UV113 household composition |",
        "|---|---|---|",
        f"| Zip member timestamp | {ev['m406']} | {ev['m113']} |",
        "| NRS outputs schedule | 21 May 2024 (households by size, OA, unrounded) | 1 Aug 2024 (Demography and migration topic) |",
        "| UKDS CKAN 'Created' | 21 May 2024 | not fetched (page not found by the tool) |",
        f"| Manifest `official_release_date` / register | {ev['manifest_date']} (one date for the whole zip) | {ev['manifest_date']} |",
        "| Manifest `revision_notes` | 'first published 21 May 2024' | 'published with Demography and migration on 1 Aug 2024' |",
        "",
        f"Consistent with the sources: yes for revision_notes and the connector comments. Caveat (A-15): the single stored date is the later one and is not 'first publication' for UV406. The zip is a later compilation: newest member {ev['newest']}; URL token `Topic2H_20241120_1747`; NRS page dated 26 Mar 2025; the manifest's 'HTTP Last-Modified 21 Jul 2026' is not stored in the evidence and I could not re-check it.",
        *[f"- {text} <{url}>" for text, url in WEB_EVIDENCE_RELEASE_SCOT],
        "",
        "**B. Northern Ireland**",
        "| Source | MS-E02 household size | MS-A26 household composition |",
        "|---|---|---|",
        f"| Workbook cover: first publication | {b_ev['dates']['e_first']} | {b_ev['dates']['a_first']} |",
        f"| Workbook cover: republished v2 | {b_ev['dates']['e_v2']} (new geographies DZ, SDZ, DEA) | {b_ev['dates']['a_v2']} (correction of a processing error) |",
        f"| Workbook cover: republished v3 | {b_ev['dates']['e_v3']} (settlement, ward) | {b_ev['dates']['a_v3']} (settlement, ward) |",
        "| NISRA page 'Date published' | 22 Sep 2022 (last updated 30 Nov 2023) | 16 Mar 2023 (last updated 30 Nov 2023) |",
        f"| Manifest `official_release_date` | {b_ev['dates']['man_e']} | {b_ev['dates']['man_a']} |",
        "",
        "Manifest is consistent with the NISRA pages. Two wording points: (B-17) MS-A26's own cover says 21 Mar 2023 while the NISRA page says 16 Mar 2023; (B-18) MS-E02 revision_notes put the DZ/SDZ/DEA sheets in the 30 Nov 2023 re-issue, but the cover dates them 31 May 2023. The Excel files' internal 'modified' stamps are 28 Nov 2023 (E02) and 28 Nov 2023 (A26), consistent with the 30 Nov 2023 release; the manifest's 'HTTP Last-Modified 30 Nov 2023' is not stored and I did not re-check it.",
        *[f"- {text} <{url}>" for text, url in WEB_EVIDENCE_NI],
        "",
        "## Caveats checked against source",
        "| Caveat | Result | Where |",
        "|---|---|---|",
        f"| Scotland: cell-key perturbation, cells need not add to totals | confirmed: zip footer says so; UV406 residual {ev['uv406_resid'][0]} to +{ev['uv406_resid'][1]} households per OA | A-11, A-18 |",
        "| Scotland: not comparable across nations (20 Mar 2022 vs 21 Mar 2021) | confirmed in text; E&W tables not re-opened (outside these files) | A-19 |",
        "| Scotland: dashes as zero | documented by People, **not documented by NRS**; evidence supports it | A-Z1, A-Z2 |",
        "| Scotland: 8 or more (NRS) vs 6 or more (NI) top bands | confirmed from the raw headings | A-16, B-20 |",
        f"| Scotland: derived total 2,508,542 vs NRS 2,509,300 | numbers right; NRS unrounded is 2,509,269 (derived −727); suggest citing it | A-12, A-12b |",
        "| NI: MS-E02 vs MS-A26 totals 768,804 vs 768,808 | confirmed (difference +4 at NI level). The 11 district totals add to exactly the NI total inside each table (768,804 and 768,808) | B-7, B-11 |",
        "| NI: geographies overlap and cannot be added across levels | confirmed: each level alone sums to ≈ the NI total, so adding levels counts NI about 7 times | B-13 |",
        "| NI: settlements only for ≥500 usual residents | confirmed in both workbooks' Notes (note numbers differ). Extra finding: everything else is in a catch-all row 'ELSEWHERE IN NI' (21 % of households) that the manifest does not mention | B-14, B-13b |",
        "| NI: MS-A26 corrected 7 Sep 2023 (DC002, DC003) | confirmed from workbook cover and NISRA quality page | B-19 |",
        "",
        "## Storage (A) and what a cloud load would involve",
        f"- Curated CSV: **{ev['curated_bytes']:,} bytes (≈{ev['curated_bytes']/1e6:,.0f} MB)**, {ev['curated_rows']:,} rows ≈ {ev['bytes_per_row']:.0f} bytes per row of text. `git check-ignore` confirms it is ignored (`.gitignore`: `data/people/**/curated/**`) and `git ls-files` shows it is **not tracked**. The raw zip (73.6 MB) is ignored by `data/**/raw/**`. Nothing large is committed.",
        f"- The same facts in a wide file (one row per output area, 35 number columns): {ev['wide_bytes']/1e6:.1f} MB, {ev['wide_gz']/1e6:.1f} MB gzipped. The long format repeats the long `notes` text on every row, which is why it is ~{ev['curated_bytes']/ev['wide_bytes']:.0f}× bigger.",
        "- AGENTS.md cloud rule: Ready series go to Postgres; heavy blobs go to Supabase Storage (`bx-data-archive`) behind an API route. **Recommendation:** do not put 1.62 M output-area rows in Postgres. Options: (i) Storage blob for the output-area grain (wide/gzipped, read by an API route) + only the 35 derived Scotland rows in Postgres (flagged derived); (ii) or load published Scotland and council-area rows (once fetched) in Postgres and keep OA in Storage. Rough Postgres size if loaded anyway: 0.3–0.5 GB including indexes (estimate from bytes/row; not measured, nothing was loaded).",
        "- B is 65,391 rows / 18 MB (≈277 bytes/row): small enough for Postgres as is. Note one `indicator_id` carries three units (households, persons (usual residents), persons per household); the loader/API must key on `kind` and `unit`.",
        "- A Scotland row built by summing perturbed output areas (2,508,542 households) is not the NRS number (2,509,269). If loaded it must show `derived=sum_of_output_areas` to the user, or be replaced by the published figure.",
        "",
        "## Issues and fix requests (owner: People unless stated)",
        "| ID | Indicator | Severity | Issue | Evidence | Suggested fix |",
        "|---|---|---|---|---|---|",
        "| FR-A-1 | A | **BLOCKER (rule)** | No NRS documentation says `-` means a true zero; manifest and connector present it as fact. | A-Z1; zip footers; NRS SDC page; third parties disagree | Get NRS/UKDS confirmation, or reword the manifest as a documented assumption with the evidence in A-Z2 (Orchestrator decides which). |",
        "| FR-A-2 | A | cloud-load decision | 1.62 M rows / 470 MB is too heavy for the observations table. | A-23 | Orchestrator to choose Storage blob + derived rows, or published Scotland/council rows. |",
        "| FR-A-3 | A | low | Derived Scotland total is 727 below NRS's unrounded 2,509,269; caveat cites only the rounded 2,509,300. | A-12, A-12b | Add the unrounded figure to the caveat; prefer the UKDS 'All of Scotland' rows if they can be fetched. |",
        "| FR-A-4 | A | low | `official_release_date` 2024-08-01 is the later of two release dates in one zip. | A-15 | Say 'UV406 2024-05-21; UV113 2024-08-01' in the manifest or register note. |",
        "| FR-B-1 | B | low | MS-A26 date: NISRA page 16 Mar 2023 vs workbook cover 21 Mar 2023. | B-17 | Keep the page date but note the cover date. |",
        "| FR-B-2 | B | low | MS-E02 revision_notes put DZ/SDZ/DEA sheets in the 30 Nov 2023 re-issue; the cover dates them 31 May 2023. | B-18 | Reword the sentence. |",
        "| FR-B-3 | B | info | 'NISRA notes 2 to 4' applies to MS-E02; MS-A26's matching notes are 4 to 6. | B-14 | Optional wording. |",
        f"| FR-B-4 | B | low (UI/API) | Settlement sheet includes catch-all row `ELSEWHERE IN NI` (code N11999999), stored as geo_level=settlement; '223 settlements' is really {b_ev['n_real_settlements']} settlements + this row ({b_ev['elsewhere_hh']:,.0f} households). | B-13b | Say so in the manifest geography/caveats; UI must not treat it as a place. |",
        "",
        "## Summary",
        f"- **A:** {ap} pass / {aw} warn / {af} fail → **{a_verdict}**. Blocking: FR-A-1 (rule) and FR-A-2 (how to load 1.62 M rows).",
        f"- **B:** {bp} pass / {bw} warn / {bf} fail → **{b_verdict}**. No blockers for a cloud load.",
        "- Not run: UKDS file downloads (no network files fetched; web pages read through a search tool only); E&W TS017/TS003 comparison; any cloud or Notion call (out of scope by instruction).",
        "",
    ]
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(out), encoding="utf-8")
    print(f"A: {ap} pass / {aw} warn / {af} fail → {a_verdict}")
    print(f"B: {bp} pass / {bw} warn / {bf} fail → {b_verdict}")
    print(f"report → {REPORT}")


def main() -> None:
    a, a_ev = run_scotland()
    zip_path = PEOPLE_DATA / SCOT / "raw/2026-12-02/Census-2022-Output-Area-v1.zip"
    n_members, hits = scan_zip_for_symbol_docs(zip_path)
    a_ev["n_members"] = n_members
    a_ev["zip_hits_text"] = "; ".join(hits) if hits else f"no line in the footers of the {n_members} CSV members explains the dash"
    b, b_ev = run_ni()
    write_report(a, a_ev, b, b_ev)


if __name__ == "__main__":
    main()
