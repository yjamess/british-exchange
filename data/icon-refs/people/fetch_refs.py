# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10"]
# ///
"""Download Wikimedia Commons references for the People & Society domains and screen
them to rail icon masks (web/public/brand/plates/i-ref-people-<domain>.png).

Same treatment as the Housing, Energy and Economy references: 320px square, 4.0 cell.
One plate per People & Society tab; ids are the tab slugs (population … life-stages).
Places and objects, not portraits: no identifiable people.
"""

from __future__ import annotations

import json
import subprocess
import time
import urllib.parse
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
REF = Path(__file__).resolve().parent
OUT = ROOT / "web/public/brand/plates"
SCRIPT = ROOT / ".claude/skills/observatory-imprint/scripts/photo-to-icon.py"

# Domain id → (Commons filename, licence, credit)
REFS: dict[str, tuple[str, str, str]] = {
    "population": (
        "Traffic and pedestrians on Oxford Street (geograph 8289519).jpg",
        "CC BY-SA 2.0",
        "Traffic and pedestrians on Oxford Street, Dan MacLeod (Geograph, Wikimedia Commons)",
    ),
    "migration": (
        "Heathrow Terminal 5 ePassport gates.jpg",
        "CC BY 2.0",
        "ePassport gates, Heathrow Terminal 5, Home Office (Flickr, Wikimedia Commons)",
    ),
    "moving": (
        "Removal van in Christchurch Road - geograph.org.uk - 1714425.jpg",
        "CC BY-SA 2.0",
        "Removal van in Christchurch Road, Basher Eyre (Geograph, Wikimedia Commons)",
    ),
    "born-abroad": (
        "Brick Lane street signs.JPG",
        "CC BY 2.0",
        "Brick Lane street signs, James Cridland (Flickr, Wikimedia Commons)",
    ),
    "households": (
        "Washing lines, Bourne Estate - geograph.org.uk - 3915236.jpg",
        "CC BY-SA 2.0",
        "Washing lines, Bourne Estate, Jim Osley (Geograph, Wikimedia Commons)",
    ),
    "health": (
        "Defibrillator in former phone box - geograph.org.uk - 6078497.jpg",
        "CC BY-SA 2.0",
        "Defibrillator in former phone box, Bob Harvey (Geograph, Wikimedia Commons)",
    ),
    "nhs": (
        "Accident and Emergency entrance to Royal Bournemouth Hospital - geograph.org.uk - 1091944.jpg",
        "CC BY-SA 2.0",
        "A&E entrance, Royal Bournemouth Hospital, Peter Facey (Geograph, Wikimedia Commons)",
    ),
    "education": (
        "Gallery Classroom, British Schools Museum, Hitchin - geograph.org.uk - 2261646.jpg",
        "CC BY-SA 2.0",
        "Gallery Classroom, British Schools Museum, Hitchin, Paul Shreeve (Geograph, Wikimedia Commons)",
    ),
    "inequality": (
        "Bognor Regis Food Bank - Argyle Road - geograph.org.uk - 4439091.jpg",
        "CC BY-SA 2.0",
        "Bognor Regis Food Bank, Argyle Road, Betty Longbottom (Geograph, Wikimedia Commons)",
    ),
    "communities": (
        "Carrbridge Village Hall (geograph 7334841).jpg",
        "CC BY-SA 2.0",
        "Carrbridge Village Hall, Jim Barton (Geograph, Wikimedia Commons)",
    ),
    "wellbeing": (
        "Bench in Clissold Park - geograph.org.uk - 4577631.jpg",
        "CC BY-SA 2.0",
        "Bench in Clissold Park, Mike Quinn (Geograph, Wikimedia Commons)",
    ),
    "life-stages": (
        "Registry Office of Births Deaths and Marriages - geograph.org.uk - 118316.jpg",
        "CC BY-SA 2.0",
        "Registry Office of Births, Deaths & Marriages, Dunfermline, Simon Johnston (Geograph, Wikimedia Commons)",
    ),
}

# Optional crop box (left, top, right, bottom as fractions) before the converter's centre square.
CROPS: dict[str, tuple[float, float, float, float]] = {
    "population": (0.25, 0.15, 1.0, 1.0),  # the crowded pavement and buses, clear of the bus livery
    "migration": (0.08, 0.08, 0.75, 0.95),  # the row of gates
    "moving": (0.1, 0.2, 0.7, 0.85),  # the open removal van on a terraced street
    "born-abroad": (0.02, 0.0, 0.64, 1.0),  # the street name in English and Bengali on old brick
    "households": (0.08, 0.0, 0.92, 0.92),  # balconies hung with washing
    "health": (0.0, 0.08, 0.72, 0.58),  # the defibrillator cabinet in the kiosk
    "nhs": (0.35, 0.08, 0.98, 0.9),  # the Accident Centre entrance and ambulance
    "education": (0.12, 0.0, 0.88, 1.0),  # rows of desks
    "inequality": (0.02, 0.05, 0.9, 0.95),  # the foodbank shopfront
    "communities": (0.0, 0.08, 0.78, 0.92),  # the hall
    "wellbeing": (0.0, 0.03, 0.85, 0.97),  # the cast-iron benches
    "life-stages": (0.0, 0.2, 0.72, 1.0),  # the wedding car at the register office
}
# Per-domain converter overrides (e.g. --gamma for dark photographs).
ARGS: dict[str, list[str]] = {
    "population": ["--gamma", "0.75"],
    "education": ["--gamma", "0.8"],
    "communities": ["--gamma", "0.78"],
    "life-stages": ["--gamma", "0.82"],
}


def page(filename: str) -> str:
    return "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(filename.replace(" ", "_"))


def fetch(name: str, filename: str) -> Path:
    dest = REF / f"{name}.src"
    if dest.exists() and dest.stat().st_size > 1000:
        return dest
    url = "https://commons.wikimedia.org/wiki/Special:FilePath/" + urllib.parse.quote(filename) + "?width=1600"
    print(f"GET {name}: {url}")
    for attempt in range(5):
        r = subprocess.run(
            ["curl", "-fsSL", "-A", "BritishExchangeBot/0.1 (research; local icon lab)", "-o", str(dest), url]
        )
        if r.returncode == 0:
            return dest
        time.sleep(20 * (attempt + 1))
    raise RuntimeError(f"could not fetch {name}")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for domain, (filename, _, _) in REFS.items():
        src = fetch(domain, filename)
        img = Image.open(src).convert("RGB")
        if domain in CROPS:
            l, t, r, b = CROPS[domain]
            w, h = img.size
            img = img.crop((round(l * w), round(t * h), round(r * w), round(b * h)))
        work = REF / f"{domain}.png"
        img.save(work)
        dst = OUT / f"i-ref-people-{domain}.png"
        subprocess.run(
            ["uv", "run", str(SCRIPT), str(work), str(dst), "--size", "320", "--cell", "4.0", *ARGS.get(domain, [])],
            check=True,
        )
        time.sleep(2)
    sources = {d: {"page": page(f), "license": lic, "credit": credit} for d, (f, lic, credit) in REFS.items()}
    (REF / "SOURCES.json").write_text(json.dumps(sources, indent=2) + "\n")
    print("wrote", REF / "SOURCES.json")


if __name__ == "__main__":
    main()
