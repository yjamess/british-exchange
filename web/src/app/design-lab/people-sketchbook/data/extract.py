"""Lab-only extract for the People sketchbook (not a pipeline, not Ready data).

Reads the pinned ONS MYEB1 workbook (People agent raw evidence, release 2026-10-01)
and writes a small JSON the lab studies draw from:
  - UK population by single year of age (0..90, 90 = 90+) and sex, mid-2011..mid-2025
  - per local authority (LAD23): population 2011 and 2025, median age 2025, share 65+

Usage (from repo root):
  uv run --with openpyxl python -I web/src/app/design-lab/people-sketchbook/data/extract.py \
    data/people/population-age-structure/raw/2026-11-18/myebtablesuk20112025.xlsx \
    web/src/app/design-lab/people-sketchbook/data/age.json
"""

from __future__ import annotations

import json
import sys
from collections import defaultdict

import openpyxl

YEARS = list(range(2011, 2026))
MAX_AGE = 90


def main() -> None:
    src, out = sys.argv[1], sys.argv[2]
    ws = openpyxl.load_workbook(src, read_only=True)["MYEB1"]
    uk = {s: [[0] * (MAX_AGE + 1) for _ in YEARS] for s in ("female", "male")}
    la: dict[str, dict] = {}
    la_age = defaultdict(lambda: [0] * (MAX_AGE + 1))  # 2025, both sexes
    for i, row in enumerate(ws.iter_rows(values_only=True)):
        if i < 2 or not row[0]:
            continue
        code, name, country, sex, age = row[:5]
        vals = [int(v or 0) for v in row[5 : 5 + len(YEARS)]]
        s = "female" if str(sex).lower().startswith("f") else "male"
        a = min(int(age), MAX_AGE)
        for y, v in enumerate(vals):
            uk[s][y][a] += v
        rec = la.setdefault(code, {"code": code, "name": name, "country": country, "p2011": 0, "p2025": 0})
        rec["p2011"] += vals[0]
        rec["p2025"] += vals[-1]
        la_age[code][a] += vals[-1]
    places = []
    for code, rec in la.items():
        ages = la_age[code]
        total = sum(ages)
        acc, median = 0, 0
        for a, v in enumerate(ages):
            acc += v
            if acc >= total / 2:
                median = a
                break
        rec["median"] = median
        rec["old"] = round(sum(ages[65:]) / total, 4)
        places.append(rec)
    json.dump(
        {
            "source": "ONS – Mid-year population estimates (MYEB1) – LAD23 – mid-2011 to mid-2025 – release 1 Oct 2026",
            "years": YEARS,
            "maxAge": MAX_AGE,
            "uk": uk,
            "places": sorted(places, key=lambda p: p["code"]),
        },
        open(out, "w"),
        separators=(",", ":"),
    )


if __name__ == "__main__":
    main()
