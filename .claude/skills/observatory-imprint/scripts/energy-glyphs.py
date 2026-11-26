# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Energy Isotype glyphs — one small halftone machine per fuel, a matched counting set.

Isotype units for counting rows (one glyph = a fixed quantity, repeated, never stretched):
  coal       cooling tower beside a boiler-house chimney
  oil        squat storage tank with a coned roof, a smaller tank behind
  gas        long turbine hall with twin slim exhaust stacks
  nuclear    reactor building: cylinder under a dome, block alongside
  wind       three-blade turbine on a tower
  solar      tilted panel row on legs
  hydro      curved dam wall with a spillway face
  bioenergy  two low storage domes on a conveyor

Every glyph shares one camera, light, scale box and screen, isolated on paper (a short
contact shadow, no landscape), so a row of mixed glyphs reads as one family.
Glyphs are symbols: they never encode a quantity by size.

Usage:
  uv run energy-glyphs.py OUT_DIR [--only coal,gas] [--size 192] [--preview]
Writes OUT_DIR/g-<id>.png (mask, ink as alpha) — or a two-colour PNG with --preview.
"""

from __future__ import annotations

import argparse
import importlib.util
import math
from pathlib import Path

import numpy as np

_HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("halftone_plates", _HERE / "halftone-plates.py")
assert _spec and _spec.loader
P = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(P)

TAU = 2 * math.pi
LIGHT = P.nrm(np.array([-0.6, 0.75, -0.35]))
CAM = ((-7.2, 4.6, -9.6), (0.0, 1.55, 0.0), 27)  # same for every glyph


def box(p, c, b):
    return P.sd_box(p, np.array(c, float), np.array(b, float))


def cyl(p, c, r, y0, y1):
    d = np.hypot(p[:, 0] - c[0], p[:, 2] - c[1]) - r
    return np.maximum(d, np.maximum(y0 - p[:, 1], p[:, 1] - y1))


def ground(p):
    return p[:, 1]


# ───────────────────────── subjects (fit roughly a 4 × 3.4 × 4 box, base on y=0) ─────────────────────────
def coal():
    def sdf(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        yw = 2.2  # waist height
        r = 0.78 * np.sqrt(1 + ((y - yw) / 1.15) ** 2) * 0.86
        tower = np.maximum(np.hypot(x + 0.4, z - 0.2) - r, np.maximum(-y, y - 3.3)) * 0.7
        stack = cyl(p, (1.55, 0.9), 0.17, 0, 3.6)
        house = box(p, (1.3, 0.55, 0.2), (0.55, 0.55, 0.7))
        return np.minimum.reduce([ground(p), tower, stack, house])

    def albedo(p, n):
        x, y = p[:, 0], p[:, 1]
        a = np.full(len(p), 0.86)
        a = np.where((np.hypot(x - 1.55, p[:, 2] - 0.9) < 0.2) & (y > 3.2), 0.3, a)  # stack band
        return a

    return sdf, albedo


def oil():
    def sdf(p):
        y = p[:, 1]
        t1 = cyl(p, (-0.3, -0.1), 1.0, 0, 1.3)
        roof = np.maximum(np.hypot(p[:, 0] + 0.3, p[:, 2] + 0.1) * 0.3 + (y - 1.6), -(y - 1.25))
        t2 = cyl(p, (1.35, 1.2), 0.6, 0, 1.0)
        roof2 = np.maximum(np.hypot(p[:, 0] - 1.35, p[:, 2] - 1.2) * 0.3 + (y - 1.18), -(y - 0.95))
        return np.minimum.reduce([ground(p), t1, roof, t2, roof2])

    def albedo(p, n):
        y = p[:, 1]
        a = np.full(len(p), 0.86)
        side = np.abs(n[:, 1]) < 0.3
        a = np.where(side & (np.mod(y, 0.42) < 0.05), 0.5, a)  # plate seams
        return a

    return sdf, albedo


def gas():
    def sdf(p):
        hall = box(p, (0.0, 0.62, 0.0), (1.7, 0.62, 0.75))
        roof = box(p, (0.0, 1.3, 0.0), (1.55, 0.08, 0.6))
        hrsg = box(p, (-0.6, 0.95, 1.25), (0.45, 0.95, 0.5))
        s1 = cyl(p, (-0.6, 1.55), 0.16, 0, 3.4)
        s2 = cyl(p, (0.55, 1.55), 0.16, 0, 3.4)
        hrsg2 = box(p, (0.55, 0.95, 1.25), (0.45, 0.95, 0.5))
        return np.minimum.reduce([ground(p), hall, roof, hrsg, hrsg2, s1, s2])

    def albedo(p, n):
        x, y = p[:, 0], p[:, 1]
        a = np.full(len(p), 0.86)
        side = np.abs(n[:, 1]) < 0.3
        a = np.where(side & (np.abs(p[:, 2]) < 0.8) & (np.mod(x * 3, 1) < 0.12), 0.58, a)  # cladding ribs
        stack = (np.hypot(x + 0.6, p[:, 2] - 1.55) < 0.2) | (np.hypot(x - 0.55, p[:, 2] - 1.55) < 0.2)
        a = np.where(stack & (y > 3.1), 0.3, a)
        return a

    return sdf, albedo


def nuclear():
    def sdf(p):
        y = p[:, 1]
        rx = cyl(p, (0.0, 0.0), 1.0, 0, 1.9)
        dome = np.maximum(P.sd_sphere(p, np.array([0.0, 1.9, 0.0]), 1.0), 1.9 - y)
        th = box(p, (1.75, 0.7, 0.3), (0.65, 0.7, 0.85))
        return np.minimum.reduce([ground(p), rx, dome, th])

    def albedo(p, n):
        y = p[:, 1]
        a = np.full(len(p), 0.86)
        a = np.where((np.hypot(p[:, 0], p[:, 2]) < 1.05) & (y < 1.9) & (np.mod(y, 0.38) < 0.05), 0.55, a)
        return a

    return sdf, albedo


def wind():
    rot = 0.35

    def sdf(p):
        q = p - np.array([0.0, 0.0, 0.0])
        tower = np.maximum(np.hypot(q[:, 0], q[:, 2]) - (0.11 - 0.012 * q[:, 1]), np.maximum(-q[:, 1], q[:, 1] - 2.55))
        nac = box(q, (0, 2.6, 0.12), (0.12, 0.11, 0.3))
        hub = P.sd_sphere(q, np.array([0.0, 2.6, -0.2]), 0.12)
        d = np.minimum.reduce([ground(p), tower, nac, hub])
        L = 1.55
        for k in range(3):
            a = rot + k * TAU / 3
            r = q - np.array([0.0, 2.6, -0.24])
            x = r[:, 0] * math.cos(-a) - r[:, 1] * math.sin(-a)
            yy = r[:, 0] * math.sin(-a) + r[:, 1] * math.cos(-a)
            loc = np.stack([x, yy, r[:, 2]], -1)
            width = 0.09 - 0.06 * np.clip(yy / L, 0, 1)
            qd = np.abs(loc - np.array([0, L / 2 + 0.05, 0])) - np.stack([width, np.full_like(width, L / 2), np.full_like(width, 0.025)], -1)
            bl = np.linalg.norm(np.maximum(qd, 0), axis=-1) + np.minimum(qd.max(-1), 0)
            d = np.minimum(d, bl * 0.8)
        return d

    def albedo(p, n):
        return np.full(len(p), 0.88)

    return sdf, albedo


def solar():
    tilt = math.radians(30)

    def panel_local(p, zc):
        y, z = p[:, 1] - 0.75, p[:, 2] - zc
        u = z * math.cos(tilt) + y * math.sin(tilt)
        v = -z * math.sin(tilt) + y * math.cos(tilt)
        return np.stack([p[:, 0], v, u], -1)

    def sdf(p):
        d = ground(p)
        for zc in (-0.9, 0.9):
            loc = panel_local(p, zc)
            d = np.minimum(d, P.sd_box(loc, np.array([0.0, 0.0, 0.0]), np.array([1.9, 0.04, 0.62])))
            for xl in (-1.5, 0.0, 1.5):
                d = np.minimum(d, cyl(p, (xl, zc), 0.05, 0, 0.75))
        return d

    def albedo(p, n):
        a = np.full(len(p), 0.86)
        top = n[:, 1] > 0.6
        for zc in (-0.9, 0.9):
            loc = panel_local(p, zc)
            on = (np.abs(loc[:, 1]) < 0.06) & (np.abs(loc[:, 2]) < 0.63)
            cells = (np.mod(loc[:, 0] * 2.2, 1) < 0.1) | (np.mod(loc[:, 2] * 3.2, 1) < 0.1)
            a = np.where(on & top, np.where(cells, 0.78, 0.36), a)
        return a

    return sdf, albedo


def hydro():
    """Hydro: a turbine house at the foot of a hillside, three penstocks running down the slope to it."""
    K, Z0, Y0, ZT = 0.95, -0.25, 0.35, 2.55  # slope rises away from the camera
    PIPES = (-0.45, 0.0, 0.45)

    def slope_y(z):
        return Y0 + (z - Z0) * K

    def sdf(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        face = (y - slope_y(z)) / math.sqrt(1 + K * K)
        hill = np.maximum.reduce([face, -y, np.abs(x) - 0.95, z - ZT, Z0 - 0.05 - z]) * 0.9
        d = np.minimum(ground(p), hill)
        for px in PIPES:
            a = np.array([px, slope_y(ZT - 0.15) + 0.14, ZT - 0.15])
            b = np.array([px, Y0 + 0.12, Z0 - 0.2])
            d = np.minimum(d, P.sd_capsule(p, a, b, 0.12))
        house = box(p, (0.0, 0.45, -0.85), (0.95, 0.45, 0.6))
        roof = box(p, (0.0, 0.95, -0.85), (1.02, 0.06, 0.66))
        valve = box(p, (0.0, slope_y(ZT) + 0.15, ZT - 0.1), (0.7, 0.15, 0.15))  # intake house at the top
        return np.minimum.reduce([d, house, roof, valve])

    def albedo(p, n):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = np.full(len(p), 0.86)
        hill = (y > 0.02) & (z > Z0 - 0.06) & (np.abs(x) < 0.96) & (y < slope_y(z) + 0.02)
        a = np.where(hill, np.where(n[:, 1] > 0.5, 0.97, 1.25), a)  # slope pale, flank paper-light so the pipes carry the form
        pipe = np.zeros(len(p), bool)
        for px in PIPES:
            pipe |= (np.abs(x - px) < 0.13) & (y > slope_y(z) - 0.05) & (z > Z0 - 0.3)
        a = np.where(pipe, np.where(np.mod(z * 3.5, 1) < 0.14, 0.18, 0.36), a)  # pipe collars
        house = (np.abs(x) < 0.97) & (z < -0.2) & (y > 0.05) & (y < 0.9) & (np.abs(n[:, 1]) < 0.3)
        win = house & (np.mod(x * 2.2 + 0.25, 1) < 0.35) & (y > 0.35) & (y < 0.7)
        a = np.where(win, 0.35, a)
        tail = (y < 0.03) & (z < -1.45) & (z > -2.1) & (np.abs(x) < 0.8)  # tailrace in front
        a = np.where(tail, np.where(np.mod(z * 6 + x * 0.5, 1) < 0.3, 0.45, 0.8), a)
        return a

    return sdf, albedo


def bioenergy():
    def sdf(p):
        y = p[:, 1]
        d1 = np.maximum(P.sd_sphere(p, np.array([-0.8, -0.2, 0.3]), 1.35), -y)
        d2 = np.maximum(P.sd_sphere(p, np.array([1.05, -0.2, 0.9]), 1.15), -y)
        conv = P.sd_capsule(p, np.array([-0.8, 1.25, 0.3]), np.array([1.05, 1.05, 0.9]), 0.07)
        stack = cyl(p, (1.9, -0.7), 0.13, 0, 3.0)
        return np.minimum.reduce([ground(p), d1, d2, conv, stack])

    def albedo(p, n):
        a = np.full(len(p), 0.86)
        a = np.where((np.hypot(p[:, 0] - 1.9, p[:, 2] + 0.7) < 0.16) & (p[:, 1] > 2.75), 0.3, a)
        return a

    return sdf, albedo


GLYPHS = {"coal": coal, "oil": oil, "gas": gas, "nuclear": nuclear, "wind": wind, "solar": solar, "hydro": hydro, "bioenergy": bioenergy}


def render(name, size):
    sdf, albedo = GLYPHS[name]()
    s = size * 2  # supersample the geometry, then screen at output size
    cam = P.Cam(CAM[0], CAM[1], CAM[2], s, s)
    rd = cam.rays()
    t, hit = P.march(sdf, cam.pos, rd, steps=180, far=60.0)
    tone = np.ones(rd.shape[0])
    p = cam.pos + rd[hit] * t[hit, None]
    n = P.normals(sdf, p)
    dif = np.clip(n @ LIGHT, 0, 1)
    sh = P.shadow(sdf, p + n * 0.02, LIGHT, tmax=20.0)
    oc = P.ao(sdf, p, n, 0.35)
    lit = albedo(p, n) * 0.84 * (0.4 * oc + 0.85 * dif * sh)
    on_ground = (p[:, 1] < 0.02) & (n[:, 1] > 0.9)
    # Ground is paper except for the contact shadow and occlusion right under the subject.
    shade = np.clip(1 - (1 - sh) * 0.4 - (1 - oc) * 0.55, 0, 1)
    fade = np.clip((np.hypot(p[:, 0], p[:, 2]) - 1.4) / 1.0, 0, 1)
    ground_tone = 1 - (1 - shade) * (1 - fade)
    far = np.hypot(p[:, 0], p[:, 2]) > (3.4 if name == "hydro" else 3.0)  # anything beyond the specimen's plinth prints as paper
    tone[hit] = np.where(far, 1.0, np.where(on_ground, ground_tone, lit))
    return tone.reshape(s, s)


def write(tone, path, size, seed, preview):
    from PIL import Image

    img = Image.fromarray((np.clip(tone, 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.Resampling.LANCZOS)
    t = np.asarray(img, np.float32) / 255
    t = np.clip((t - 0.04) / 0.9, 0, 1) ** 1.15
    ink = P.halftone(t, cell=3.4, seed=seed)
    ink &= t < 0.97
    if preview:
        rgb = np.where(ink[..., None], np.array(P.INK, np.uint8), np.array(P.PAPER, np.uint8))
        Image.fromarray(rgb).save(path, optimize=True)
    else:
        a = np.zeros((*ink.shape, 2), np.uint8)
        a[..., 0] = 255
        a[..., 1] = ink * 255
        Image.fromarray(a, "LA").save(path, optimize=True)
    print(f"saved {path}", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("out", type=Path)
    ap.add_argument("--only", default=",".join(GLYPHS))
    ap.add_argument("--size", type=int, default=192)
    ap.add_argument("--seed", type=int, default=5)
    ap.add_argument("--preview", action="store_true")
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    for name in a.only.split(","):
        name = name.strip()
        write(render(name, a.size), a.out / f"g-{name}.png", a.size, a.seed, a.preview)


if __name__ == "__main__":
    main()
