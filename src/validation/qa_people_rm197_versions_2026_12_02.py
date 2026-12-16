"""QA: is ONS RM197 version 2 different from the pinned version 1? (read-only)

Plain-language idea
-------------------
The People build pinned RM197 *version 1* and said version 2 was identical.
This script re-checks that with four independent comparisons:

1. SHA-256 of the files downloaded into ``/tmp/qa_ons_check/``.
2. The ``Dataset`` sheet of the v1 and v2 workbooks, cell by cell.
3. The v2 workbook against the v2 CSV (is the workbook the same numbers?).
4. The pinned curated rows (``multigenerational`` and ``total``) against
   totals recomputed from the v2 workbook.

It does not import ``people.connectors`` (independence rule) and writes nothing;
it prints a summary that the Markdown report quotes.

Run: ``uv run python -m validation.qa_people_rm197_versions_2026_12_02``

Python notes: ``hashlib.sha256`` is in the standard library
(https://docs.python.org/3/library/hashlib.html); ``openpyxl`` reads .xlsx
(https://openpyxl.readthedocs.io/).
"""

from __future__ import annotations

import csv
import hashlib
import re
import zipfile
from collections import defaultdict
from pathlib import Path

import openpyxl

TMP = Path("/tmp/qa_ons_check")
REPO = Path(__file__).resolve().parents[2]
OBS = REPO / "data/people/census-household-composition-extended/curated/observations.csv"
PINNED_RAW = REPO / "data/people/census-household-composition-extended/raw/2026-12-02/RM197-2021-1.csv"

Row = tuple[str, str, int, str, int, str, int]


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read_dataset_sheet(path: Path) -> list[Row]:
    wb = openpyxl.load_workbook(path, data_only=True)
    return [tuple(r) for r in wb["Dataset"].iter_rows(min_row=2, values_only=True)]  # type: ignore[misc]


def read_csv(path: Path) -> list[Row]:
    with path.open(newline="", encoding="utf-8") as fh:
        rows = list(csv.reader(fh))[1:]
    return [(r[0], r[1], int(r[2]), r[3], int(r[4]), r[5], int(r[6])) for r in rows]


def totals(rows: list[Row]) -> tuple[dict[str, int], dict[str, int]]:
    """Per LTLA: multigenerational (4 tenure cells) and total (all 8 cells).

    Rows with tenure code -8 ('Does not apply') are zero marginals and are skipped,
    which mirrors how the pinned build defined the two kinds.
    """
    multi: dict[str, int] = defaultdict(int)
    total: dict[str, int] = defaultdict(int)
    for code, _n, generation, _g, tenure, _t, obs in rows:
        if tenure == -8:
            continue
        total[code] += obs
        if generation == 1:
            multi[code] += obs
    return multi, total


def main() -> None:
    print("== 1. checksums")
    for name in ("RM197_v1.xlsx", "RM197_v2.xlsx", "RM197_v1.txt", "RM197_v2.txt", "RM197_v2.csv"):
        p = TMP / name
        print(f"{name:15s} {p.stat().st_size:>8,d} bytes  {sha256(p)}")
    print(f"{'pinned v1 csv':15s} {PINNED_RAW.stat().st_size:>8,d} bytes  {sha256(PINNED_RAW)}")

    print("== 2. Dataset sheet v1 vs v2")
    v1 = read_dataset_sheet(TMP / "RM197_v1.xlsx")
    v2 = read_dataset_sheet(TMP / "RM197_v2.xlsx")
    csv_v2 = read_csv(TMP / "RM197_v2.csv")
    differing = sum(a != b for a, b in zip(v1, v2))
    print(f"rows v1={len(v1)} v2={len(v2)} differing rows={differing}")
    print("v2 workbook == v2 csv:", v2 == csv_v2, "| v1 workbook == v2 csv:", v1 == csv_v2)
    m1, t1 = totals(v1)
    m2, t2 = totals(v2)
    max_diff = max([abs(m1[k] - m2[k]) for k in m1] + [abs(t1[k] - t2[k]) for k in t1])
    print(f"LTLAs={len(m2)} multigenerational diffs={sum(m1[k] != m2[k] for k in m1)} "
          f"total diffs={sum(t1[k] != t2[k] for k in t1)} max abs diff={max_diff}")

    print("== 3. pinned curated values vs v2")
    pinned = {}
    with OBS.open(newline="", encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            if "series=RM197" in r["notes"]:
                kind = re.search(r"kind=(\w+)", r["notes"]).group(1)  # type: ignore[union-attr]
                pinned[(r["geography_code"], kind)] = float(r["value"])
    diffs = [
        (k, v, (m2 if k[1] == "multigenerational" else t2).get(k[0]))
        for k, v in pinned.items()
        if (m2 if k[1] == "multigenerational" else t2).get(k[0]) != v
    ]
    print(f"pinned RM197 rows={len(pinned)} differing from v2={len(diffs)}")

    print("== 4. workbook internals that differ")
    za, zb = zipfile.ZipFile(TMP / "RM197_v1.xlsx"), zipfile.ZipFile(TMP / "RM197_v2.xlsx")
    for name in sorted(set(za.namelist()) | set(zb.namelist())):
        if za.read(name) != zb.read(name):
            print("differs:", name)


if __name__ == "__main__":
    main()
