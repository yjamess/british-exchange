# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Trade-section specimen plates — Economy › Trade › Trading world (HMRC goods by SITC section).

Same floor, camera, light, fit budget and screen as the manufacturing and work-section sets
(manufacturing-types.py, work-sections.py), so all three read as one family. Five SITC sections
reuse a manufacturing plate (the UI maps them); this script draws the five that have no fit:

  beverages  a cask on its side on chocks, three bottles in front    (1 – beverages and tobacco)
  crude      a pyramid of logs beside a heap of ore                  (2 – crude materials)
  oils       a flagon of oil beside an open sack heaped with seed  (4 – animal and vegetable oils)
  misc       a dress form on a tripod beside an open shoebox         (8 – miscellaneous manufactures)
  gold       a 3-2-1 stack of bullion bars on a pallet               (9 – not classified: mostly gold)

Reused (no new drawing): 0 food → m-food, 3 fuels → m-refinery, 5 chemicals → m-chemicals,
6 goods by material → m-metals, 7 machinery and transport → m-transport.

Illustrative specimens only — plate area is NOT trade value. No logos, labels or flags.

Usage:
  uv run trade-sections.py OUT_DIR [--only beverages,gold] [--size 1000x1000] [--preview]
Writes OUT_DIR/x-<id>.png (mask for <Plate>).
"""

from __future__ import annotations

import argparse
import importlib.util
import math
from pathlib import Path

import numpy as np

_HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("work_sections", _HERE / "work-sections.py")
assert _spec and _spec.loader
W = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(W)
M, E, P = W.M, W.E, W.P

TAU = 2 * math.pi
box, cyl, sstep = M.box, M.cyl, M.sstep
cyl_x, cyl_z, cap = M.cyl_x, M.cyl_z, M.cap
floor_albedo, up_of, stripes, rot_y = M.floor_albedo, W.up_of, W.stripes, W.rot_y


def ellipsoid(p, c, r):
    """Approximate ellipsoid distance (good enough for marching with a small step factor)."""
    r = np.array(r, float)
    d = p - np.array(c, float)
    k0 = np.linalg.norm(d / r, axis=1)
    k1 = np.linalg.norm(d / (r * r), axis=1)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-6)


def bottle(p, cx, cz, r=0.5, h=2.6, neck=1.3):
    body = cyl(p, (cx, cz), r, 0.0, h)
    shoulder = P.sd_sphere(p, np.array([cx, h, cz]), r * 0.98)
    neck_ = cyl(p, (cx, cz), r * 0.36, h, h + neck)
    lip = cyl(p, (cx, cz), r * 0.44, h + neck - 0.18, h + neck)
    return np.minimum.reduce([body, shoulder, neck_, lip])


# ───────────────────────── scenes ─────────────────────────


def scene_beverages():
    """A cask lying along x on two chocks, hoops banded; three bottles stand in front of it."""
    cy, cz, half = 2.15, 1.0, 2.7

    def cask(p):
        u = np.clip((p[:, 0]) / half, -1, 1)
        r = 2.0 - 0.42 * u * u
        d = np.hypot(p[:, 1] - cy, p[:, 2] - cz) - r
        return np.maximum(d * 0.9, np.abs(p[:, 0]) - half)

    def sdf(p):
        floor = p[:, 1]
        chocks = np.minimum(box(p, (-1.6, 0.3, cz), (0.35, 0.3, 1.6)), box(p, (1.6, 0.3, cz), (0.35, 0.3, 1.6)))
        bottles = np.minimum.reduce([bottle(p, -3.9, -1.2, h=3.0, neck=1.4), bottle(p, -3.4, -2.5, h=3.0, neck=1.4), bottle(p, -2.2, -2.9, h=3.0, neck=1.4)])
        return np.minimum.reduce([floor, cask(p), chocks, bottles])

    def albedo(p, n, t):
        a = floor_albedo(p)
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        up = up_of(p)
        a = np.where(up, 0.55, a)
        on_cask = up & (np.hypot(y - cy, z - cz) > 1.4) & (z > -1.2) & (x > -half - 0.1)
        staves = stripes(np.arctan2(y - cy, z - cz), TAU / 26, 0.16)
        a = np.where(on_cask, 0.6 - 0.16 * staves, a)
        hoops = on_cask & ((np.abs(np.abs(x) - 2.15) < 0.16) | (np.abs(np.abs(x) - 1.0) < 0.12))
        a = np.where(hoops, 0.28, a)
        head = up & (np.abs(x) > half - 0.03) & (np.abs(x) < half + 0.1) & (z > -1.2)
        a = np.where(head, 0.74 - 0.12 * stripes(z, 0.42, 0.1), a)
        bung = on_cask & (np.hypot(x, z - cz) < 0.25) & (y > cy + 1.5)
        a = np.where(bung, 0.3, a)
        glass = up & ((z < -1.6) | (x < -half - 0.4))
        a = np.where(glass, 0.36, a)
        label = glass & (y > 0.8) & (y < 2.0)
        a = np.where(label, 0.86, a)
        a = np.where(glass & (y > 4.1), 0.25, a)  # caps
        return a

    return sdf, albedo


def scene_crude():
    """Six logs stacked 3-2-1 along x, end grain to the camera; a lumpy heap of ore in front."""
    r = 0.95
    rows = [(-1.9, 0.95), (0.0, 0.95), (1.9, 0.95), (-0.95, 2.6), (0.95, 2.6), (0.0, 4.25)]

    def logs(p):
        d = np.full(len(p), 1e9)
        for zc, yc in rows:
            d = np.minimum(d, cyl_x(p, yc, zc + 1.2, r, -0.6, 3.4))
        return d

    def heap(p):
        cx, cz = -2.4, -2.0
        rr = np.hypot(p[:, 0] - cx, p[:, 2] - cz)
        cone = (rr * 0.7 + p[:, 1] - 1.7) * 0.8
        lumps = 0.32 * (P.fbm(p[:, 0] * 1.6, p[:, 1] * 1.6, p[:, 2] * 1.6, 3) - 0.5)
        return np.maximum(cone + lumps, -p[:, 1] - 0.01)

    def sdf(p):
        return np.minimum.reduce([p[:, 1], logs(p), heap(p)])

    def albedo(p, n, t):
        a = floor_albedo(p)
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        up = up_of(p)
        a = np.where(up, 0.5, a)
        bark = up & (x > -0.55) & (z > -0.9)
        a = np.where(bark, 0.42 + 0.14 * stripes(x + 0.3 * np.sin(y * 3), 0.33, 0.3), a)
        # end grain: rings on the near log faces
        ends = up & (x <= -0.55) & (z > -0.9) & (y > 0.05)
        ring = np.full(len(p), 9.0)
        for zc, yc in rows:
            ring = np.minimum(ring, np.hypot(y - yc, z - zc - 1.2))
        a = np.where(ends, 0.84 - 0.3 * stripes(ring, 0.22, 0.25) - 0.3 * (ring > 0.85), a)
        ore = up & (z < -0.9) & (x < -0.55)
        grain = P.fbm(x * 4.0, y * 4.0, z * 4.0, 2)
        a = np.where(ore, 0.3 + 0.35 * grain, a)
        return a

    return sdf, albedo


def scene_oils():
    """A tall flagon of oil with a loop handle, beside an open sack heaped with seed; a few seeds spilt."""
    fx, fz = -1.1, 0.2
    sx, sz = 2.1, -1.0
    seeds = [(0.2 + 0.6 * math.cos(i * 2.4), -2.9 + 0.45 * math.sin(i * 1.7)) for i in range(9)]

    def sdf(p):
        floor = p[:, 1]
        body = cyl(p, (fx, fz), 1.45, 0.0, 3.6)
        shoulder = ellipsoid(p, (fx, 3.6, fz), (1.45, 0.9, 1.45))
        neck = cyl(p, (fx, fz), 0.5, 3.6, 5.3)
        capd = cyl(p, (fx, fz), 0.62, 5.1, 5.75)
        handle = np.minimum.reduce(
            [
                cap((fx + 0.35, 4.85, fz + 0.4), (fx + 1.1, 4.95, fz + 1.2), 0.17)(p),
                cap((fx + 1.1, 4.95, fz + 1.2), (fx + 1.2, 3.6, fz + 1.25), 0.17)(p),
            ]
        )
        # an open sack, its mouth rolled down, heaped with seed
        rr = np.hypot(p[:, 0] - sx, p[:, 2] - sz)
        ang = np.arctan2(p[:, 2] - sz, p[:, 0] - sx)
        folds = 0.07 * np.sin(ang * 7 + p[:, 1] * 0.8)
        bulge = 1.45 + 0.14 * np.sin(np.clip(p[:, 1] / 2.6, 0, 1) * math.pi) + folds
        sack = np.maximum((rr - bulge) * 0.85, np.maximum(-p[:, 1], p[:, 1] - 2.6))
        sack = np.maximum(sack, -np.maximum(rr - 1.3, 0.6 - p[:, 1]))
        rim = (np.hypot(rr - 1.5, p[:, 1] - 2.6) - 0.24) * 0.9
        heap_ = (rr * 0.78 + (p[:, 1] - 3.75)) * 0.75 + 0.1 * (P.fbm(p[:, 0] * 3, p[:, 1] * 3, p[:, 2] * 3, 2) - 0.5)
        mound = np.maximum(heap_, np.maximum(rr - 1.32, 1.5 - p[:, 1]))
        pile = np.full(len(p), 1e9)
        for x0, z0 in seeds:
            pile = np.minimum(pile, P.sd_sphere(p, np.array([x0, 0.09, z0]), 0.11))
        return np.minimum.reduce([floor, body, shoulder, neck, capd, handle, sack, rim, mound, pile])

    def albedo(p, n, t):
        a = floor_albedo(p)
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        up = up_of(p)
        a = np.where(up, 0.55, a)
        flagon = up & (np.hypot(x - fx, z - fz) < 1.6) & (x < 0.5)
        level = 2.7
        a = np.where(flagon & (y < level), 0.34, a)
        a = np.where(flagon & (y >= level) & (y < 4.5), 0.84, a)
        a = np.where(flagon & (np.abs(y - level) < 0.07), 0.2, a)
        a = np.where(flagon & (y > 5.1), 0.3, a)
        rr = np.hypot(x - sx, z - sz)
        sack = up & (rr < 1.85) & (x > 0.4)
        weave = stripes(x + z, 0.16, 0.3) ^ stripes(y, 0.16, 0.3)
        a = np.where(sack, 0.68 - 0.1 * weave, a)
        a = np.where(sack & (y > 2.3) & (rr > 1.3), 0.5, a)  # rolled rim
        seed = sack & (rr < 1.34) & (y > 2.3)
        a = np.where(seed, 0.8 - 0.4 * (P.fbm(x * 9, y * 9, z * 9, 1) > 0.55), a)
        a = np.where(up & (z < -2.0) & (y < 0.4), 0.3, a)  # seeds
        return a

    return sdf, albedo


def scene_misc():
    """A dress form on a pole and tripod, beside an open shoebox with its lid leant against it."""
    bx, bz = 2.5, -1.9

    def sdf(p):
        floor = p[:, 1]
        legs = np.minimum.reduce(
            [cap((0.0, 0.9, 0.6), (1.5 * math.cos(a), 0.08, 0.6 + 1.5 * math.sin(a)), 0.1)(p) for a in (0.4, 0.4 + TAU / 3, 0.4 + 2 * TAU / 3)]
        )
        pole = cyl(p, (0.0, 0.6), 0.14, 0.8, 3.0)
        torso = ellipsoid(p, (0.0, 4.6, 0.6), (1.6, 1.75, 1.05))
        hips = ellipsoid(p, (0.0, 3.4, 0.6), (1.5, 0.85, 1.05))
        body = np.maximum(np.minimum(torso, hips), np.maximum(2.85 - p[:, 1], p[:, 1] - 5.95))
        neck = cyl(p, (0.0, 0.6), 0.36, 5.8, 6.35)
        knob = P.sd_sphere(p, np.array([0.0, 6.5, 0.6]), 0.26)
        sbox = box(p, (bx, 0.5, bz), (1.25, 0.5, 0.72))
        hollow = box(p, (bx, 0.7, bz), (1.15, 0.5, 0.62))
        shoebox = np.maximum(sbox, -hollow)
        lq = W.rot_z(p, -0.35, bx + 1.65, 0.0)
        lid = box(lq, (bx + 1.65 - 0.08, 0.85, bz + 0.1), (0.08, 0.85, 0.78))
        tissue = ellipsoid(p, (bx, 0.95, bz), (1.05, 0.16, 0.52))
        return np.minimum.reduce([floor, legs, pole, body, neck, knob, shoebox, lid, tissue])

    def albedo(p, n, t):
        a = floor_albedo(p)
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        up = up_of(p)
        a = np.where(up, 0.5, a)
        form = up & (np.abs(x) < 1.7) & (y > 2.8) & (y < 6.0) & (z > -0.6)
        a = np.where(form, 0.56, a)
        a = np.where(form & (np.abs(x) < 0.06), 0.25, a)  # centre seam
        a = np.where(form & (np.abs(y - 3.9) < 0.05), 0.3, a)  # waist line
        a = np.where(up & (y > 6.2), 0.3, a)
        box_ = up & (x > 1.0) & (z < -0.9) & (y < 1.8)
        a = np.where(box_, 0.6, a)
        a = np.where(box_ & (y > 0.85) & (y < 1.15) & (np.abs(x - bx) < 1.1), 0.88, a)  # tissue paper
        a = np.where(box_ & (x > bx + 1.3), 0.5 + 0.12 * stripes(y, 0.5, 0.1), a)
        return a

    return sdf, albedo


def scene_gold():
    """Bullion bars stacked 3-2-1 on a low pallet, each a tapered bar with a stamped top."""
    L, W0, W1, H = 1.5, 0.6, 0.42, 0.6  # half length, half width bottom/top, height
    bars = []
    for layer, count in enumerate((3, 2, 1)):
        y0 = 0.5 + layer * H
        for i in range(count):
            bars.append((0.0, y0, (i - (count - 1) / 2) * 1.32))

    def bar(p, cx, y0, cz):
        h = np.clip((p[:, 1] - y0) / H, 0, 1)
        hx = L - 0.18 * h
        hz = W0 - (W0 - W1) * h
        return np.maximum.reduce([np.abs(p[:, 0] - cx) - hx, np.abs(p[:, 2] - cz) - hz, y0 - p[:, 1], p[:, 1] - (y0 + H)]) * 0.8

    def sdf(p):
        floor = p[:, 1]
        pallet = np.minimum.reduce(
            [box(p, (0.0, 0.42, 0.0), (1.9, 0.08, 2.4))] + [box(p, (0.0, 0.17, zc), (1.9, 0.17, 0.25)) for zc in (-2.0, 0.0, 2.0)]
        )
        d = np.minimum(floor, pallet)
        for b in bars:
            d = np.minimum(d, bar(p, *b))
        return d

    def albedo(p, n, t):
        a = floor_albedo(p)
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        up = up_of(p)
        a = np.where(up, 0.6, a)
        wood = up & (y < 0.52)
        a = np.where(wood, 0.66 - 0.14 * stripes(z, 0.5, 0.1), a)
        gold = up & (y > 0.52)
        top = gold & (n[:, 1] > 0.9)
        a = np.where(gold, 0.36, a)
        a = np.where(top, 0.88, a)
        stamp = top & (np.abs(x) < 0.55) & (np.abs(np.mod(z + 0.66, 1.32) - 0.66) < 0.2)
        a = np.where(stamp, 0.6, a)
        return a

    return sdf, albedo


SCENES = {
    "beverages": scene_beverages,  # SITC 1
    "crude": scene_crude,  # SITC 2
    "oils": scene_oils,  # SITC 4
    "misc": scene_misc,  # SITC 8
    "gold": scene_gold,  # SITC 9
}


def build(name: str, out: Path, seed: int, scale: float | None = None) -> None:
    sdf0, albedo0 = SCENES[name]()
    k = scale if scale else W.fit_scale(sdf0)
    print(f"{name}: scale {k:.2f}", flush=True)
    w, h = P.W // 2, P.H // 2
    cam = P.Cam(M.CAM[0], M.CAM[1], M.CAM[2], w, h)
    r0, r1 = M.FLOOR_R0 * k, M.FLOOR_R1 * k

    def to_paper(p):
        d = np.hypot(p[:, 0], p[:, 2] - 0.5 * k)
        return np.maximum(sstep(r0, r1, d) * (p[:, 1] < 0.2), sstep(r1, r1 + 1.0, d))

    def sdf(p):
        return sdf0(p / k) * k

    def albedo(p, n, t):
        q = p / k
        q[:, 1] = np.where(p[:, 1] < 0.06, 0.0, q[:, 1])
        return albedo0(q, n, t)

    geo = W.ScaledGeo(sdf, cam, k)
    tone = np.nan_to_num(geo.shade(albedo, 0.0), nan=1.0)
    tone = geo.to_paper(tone, to_paper)
    E.write_plate(tone, out / f"x-{name}.png", seed)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("out", type=Path)
    ap.add_argument("--only", default=",".join(SCENES))
    ap.add_argument("--size", default="1000x1000")
    ap.add_argument("--seed", type=int, default=11)
    ap.add_argument("--preview", action="store_true", help="two-colour PNG instead of a mask")
    ap.add_argument("--scale", type=float, default=None, help="override the fitted scale (tests only)")
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    P.BARE, P.MASK, P.PREFIX = True, not a.preview, ""
    P.W, P.H = (int(v) for v in a.size.lower().split("x"))
    for name in a.only.split(","):
        build(name.strip(), a.out, a.seed, a.scale)


if __name__ == "__main__":
    main()
