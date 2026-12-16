# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Country-of-birth specimens — one matched set for People › Residents › Birthplace.

Each plate is the country as a relief model on a light sea, drawn the same way as the UK
relief hero (sector-plates.py `relief`): hill shading lit from the north-west, contour lines,
a drawn coastline, a dashed graticule and registration crosses. One camera for the set: every
country is fitted to the same box, north up, so they read as a row of specimens. That means
plate size is NOT land area or residents. Numbers live in the UI.

Outlines come from the site's world map (web/src/brand/map/world-countries-display.json,
Natural Earth 1:110m), so plates match the map exactly. Relief is illustrative, not elevation.

Default set = every country in any region's Census 2021 TS012 top three (England, Wales and
the English regions), plus the next most common countries of birth so a data refresh is covered.

Usage:
  uv run birth-countries.py OUT_DIR [--only IND,POL] [--size 1000x1000] [--preview]
Writes c-birth-<iso3>.png (ink-as-alpha masks; --preview writes two-colour PNGs).
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import re
import zlib
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("hp", HERE / "halftone-plates.py")
hp = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(hp)  # type: ignore[union-attr]
_spec2 = importlib.util.spec_from_file_location("sp", HERE / "sector-plates.py")
sp = importlib.util.module_from_spec(_spec2)
_spec2.loader.exec_module(sp)  # type: ignore[union-attr]

ROOT = HERE.parents[3]
WORLD = ROOT / "web/src/brand/map/world-countries-display.json"

# Region top threes (TS012, Census 2021) first, then the next largest countries of birth in E&W.
DEFAULT = "IND,POL,PAK,ROU,DEU,BGD,ZAF,CHN,ITA,IRL,NGA,USA,LTU,ESP,FRA,KEN,PHL,PRT,JAM,LKA"

R = 500  # render size; compose screens at full size
FILL = 0.74  # the country's longer side as a share of the frame


def rings(path: str) -> list[list[tuple[float, float]]]:
    out = []
    for ring in re.findall(r"M([^MZ]+)Z?", path):
        nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", ring)]
        out.append(list(zip(nums[0::2], nums[1::2])))
    return out


def main_rings(shape: dict) -> tuple[list[list[tuple[float, float]]], tuple[float, float, float, float]]:
    """Drop far-flung fragments (overseas territories) so the mainland fills the frame."""
    rs = rings(shape["path"])

    def area(r):
        x, y = np.array(r).T
        return abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2

    big = max(rs, key=area)
    bx, by = np.array(big).T
    cx, cy, span = bx.mean(), by.mean(), max(np.ptp(bx), np.ptp(by))
    keep = [r for r in rs if np.hypot(*(np.array(r).mean(0) - (cx, cy))) < span * 1.2]
    pts = np.concatenate([np.array(r) for r in keep])
    return keep, (pts[:, 0].min(), pts[:, 1].min(), pts[:, 0].max(), pts[:, 1].max())


def plate_country(shape: dict, out: Path, seed: int):
    keep, (x0, y0, x1, y1) = main_rings(shape)
    w, h = x1 - x0, y1 - y0
    res = R * FILL / max(w, h)
    ox, oy = R / 2 - w * res / 2, R / 2 - h * res / 2
    # draw at 4× and blur back down so the 1:110m facets round off like a moulded model
    S = 4
    big = Image.new("L", (R * S, R * S), 0)
    dr = ImageDraw.Draw(big)
    for r in keep:
        dr.polygon([((ox + (x - x0) * res) * S, (oy + (y - y0) * res) * S) for x, y in r], fill=255)
    mask = np.asarray(big.resize((R, R), Image.Resampling.LANCZOS), np.float32) / 255
    mask = (sp.blur(mask, 2) > 0.5).astype(np.float32)

    yy, xx = np.mgrid[0:R, 0:R].astype(np.float32)
    salt = zlib.crc32(shape["id"].encode()) % 997 / 97.0
    hills = hp.fbm(xx * 0.022 + salt, yy * 0.022, 1.7 + salt, 5)
    inland = sp.blur(mask, 6)
    height = inland * (0.4 + np.clip(hills - 0.4, 0, None) * 4.5)
    height = sp.blur(height, 1)
    gy, gx = np.gradient(height)
    shade = np.clip(0.64 - (gx * -0.7 + gy * -0.7) * 4.0, 0.08, 1.0)  # light from the north-west
    contour = (np.abs(np.sin(height * 9.0)) < 0.12) & (height > 0.05)
    land = np.where(contour, shade * 0.55, shade)
    shadow = sp.blur(np.roll(np.roll(mask, 5, 0), 5, 1), 2) * (1 - mask)  # model on the table
    swell = (np.abs(np.sin(yy * 0.30 + 1.5 * np.sin(xx * 0.02))) < 0.07) * 0.1
    sea = 0.975 - swell - shadow * 0.45
    tone = np.where(mask > 0.5, land, sea)
    edge = (sp.blur(mask, 1) > 0.15) & (mask < 0.5)
    tone = np.where(edge, 0.22, tone)  # coastline drawn

    N = hp.Notes(hp.W, hp.H)
    sx = hp.W / R
    for k in range(1, 6):  # graticule, dashed
        N.line((hp.W * k / 6, 40), (hp.W * k / 6, hp.H - 40), w=1, dash=(10, 14))
        N.line((40, hp.H * k / 6), (hp.W - 40, hp.H * k / 6), w=1, dash=(10, 14))
    N.cross((ox * sx - 18, oy * sx - 18))
    N.cross(((ox + w * res) * sx + 18, (oy + h * res) * sx + 18))
    compose_name = out / f"birth-{shape['id'].lower()}.png"
    hp.compose(tone, N, compose_name, seed, size=(hp.W, hp.H), lo=0.04, hi=0.97, gamma=1.1, cell=6.0)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("out", type=Path)
    ap.add_argument("--only", default=DEFAULT)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--size", default="1000x1000")
    ap.add_argument("--preview", action="store_true")
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    hp.BARE, hp.MASK, hp.PREFIX = True, not a.preview, "c-"
    hp.W, hp.H = (int(v) for v in a.size.lower().split("x"))
    shapes = {s["id"]: s for s in json.loads(WORLD.read_text())["shapes"]}
    for iso in a.only.split(","):
        iso = iso.strip().upper()
        if iso not in shapes:
            print(f"skip {iso}: not on the 1:110m world map")
            continue
        plate_country(shapes[iso], a.out, a.seed)


if __name__ == "__main__":
    main()
