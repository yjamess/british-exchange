# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Everyday-basket specimen plates (ONS shopping prices: ten everyday items).

One matched set: the same tabletop camera, one light from the upper left, the same plain
paper ground with a soft contact shadow, and the same 45° screen as the dwelling specimens.
Every item is a raymarched signed-distance object — generic and unbranded: no logos, no
lettering, no supermarket marks.

  bananas            a bunch of five, crown and stalk
  butter             250 g block, foil wrapper peeled back from a cut end
  eggs               half-dozen pulp box, lid open
  instant-coffee     glass jar of granules, ribbed lid, a spoonful beside it
  restaurant-coffee  cup and saucer, crema on top, a teaspoon
  semi-skimmed-milk  plastic milk bottle — striped cap and striped label band
  whole-milk         the same bottle — solid dark cap and solid label band
  white-potatoes     a loose pile
  white-bread        sliced tin loaf, slices fallen forward showing white crumb
  wholemeal-bread    the same loaf, darker crust and flecked brown crumb

Scale: objects are modelled in centimetres at real size, then fitted so the ink (object and
shadow) spans a share of the plate that grows with the log of real size: 46 % for a 12 cm tin,
93 % for anything bike-sized or larger (see fill_for). Big things read big; small ones stay clear.

Usage:
  uv run basket-items.py OUT_DIR [--only bananas,eggs] [--size 1000x1000] [--preview]
Writes OUT_DIR/b-<id>.png — LA masks (ink as alpha) for <Plate src fit="contain">.
Ink is clipped to the object and its shadow: no stray dots on the sheet.
"""

from __future__ import annotations

import argparse
import importlib.util
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

_HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("halftone_plates", _HERE / "halftone-plates.py")
assert _spec and _spec.loader
P = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(P)

TAU = 2 * math.pi
REF_SIZE = 22.0  # cm: an item this size is drawn at scale 1


# ───────────────────────── sdf helpers ─────────────────────────
def box(p, c, b, r=0.0):
    return P.sd_box(p, np.array(c, float), np.array(b, float) - r) - r


def cyl(p, cx, cz, r, y0, y1, rr=0.0):
    """Vertical capped cylinder with rounded edges rr."""
    dx = np.hypot(p[:, 0] - cx, p[:, 2] - cz) - (r - rr)
    dy = np.abs(p[:, 1] - (y0 + y1) / 2) - ((y1 - y0) / 2 - rr)
    return np.minimum(np.maximum(dx, dy), 0) + np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) - rr


def ellipsoid(q, r):
    """IQ's ellipsoid bound; q already in the ellipsoid's local frame."""
    r = np.asarray(r, float)
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def roty(p, c, a):
    """Point p in a frame rotated by `a` about the vertical axis through c (x, z)."""
    x, z = p[:, 0] - c[0], p[:, 2] - c[1]
    ca, sa = math.cos(a), math.sin(a)
    return np.stack([ca * x - sa * z, p[:, 1], sa * x + ca * z], -1)


def rotx(q, a):
    y, z = q[:, 1], q[:, 2]
    ca, sa = math.cos(a), math.sin(a)
    return np.stack([q[:, 0], ca * y - sa * z, sa * y + ca * z], -1)


def hash2(x, y):
    s = np.sin(x * 127.1 + y * 311.7) * 43758.5453
    return s - np.floor(s)


def dots(p, f, thresh, r):
    """Sparse round spots: one per lattice cell (where the hash passes thresh), radius r cells."""
    q = p * f
    i = np.floor(q)
    c = i + 0.25 + 0.5 * np.stack([P.h3(i[:, 0], i[:, 1], i[:, 2] + 5.1), P.h3(i[:, 0] + 3.3, i[:, 1], i[:, 2]), P.h3(i[:, 0], i[:, 1] + 7.7, i[:, 2])], -1)
    return (P.h3(i[:, 0], i[:, 1], i[:, 2]) > thresh) & (np.linalg.norm(q - c, axis=-1) < r)


def speck(p, f, thresh):
    """Sparse flecks: cell noise at frequency f, true where the cell hash exceeds thresh."""
    i, j, k = np.floor(p[:, 0] * f), np.floor(p[:, 1] * f), np.floor(p[:, 2] * f)
    return P.h3(i, j, k) > thresh


# ───────────────────────── camera, light, render ─────────────────────────
CAM_DIR = P.nrm(np.array([-0.52, 0.56, -0.66]))  # raised three-quarter view from the front left
CAM_DIST = 128.0
CAM_LOOK = np.array([0.0, 5.0, 0.0])
CAM_FOV = 14.0


def camera(w, h, canvas=1.0):
    """canvas > 1 widens the view at the same pixel scale (the plate is cropped back later)."""
    fov = math.degrees(2 * math.atan(math.tan(math.radians(CAM_FOV) / 2) * canvas))
    return P.Cam(tuple(CAM_LOOK + CAM_DIR * CAM_DIST), tuple(CAM_LOOK), fov, w, h)


def light_for(cam):
    """One light from the upper left of the picture, a little in front of the objects."""
    return P.nrm(-0.62 * cam.r + 1.3 * np.array([0, 1.0, 0]) - 0.32 * cam.f)


def render(obj_sdf, albedo, w, h, spec=None, canvas=1.0):
    """obj_sdf excludes the table; the table (y = 0) is added here and printed as bare paper."""
    def sdf(p):
        return np.minimum(p[:, 1], obj_sdf(p))

    cam = camera(w, h, canvas)
    L = light_for(cam)
    rd = cam.rays()
    t, hit = P.march(sdf, cam.pos, rd, steps=260, far=400.0, k=0.7)
    # the march stops within 1e-3·t of a surface (≈0.13 units here); walk every hit onto it so
    # albedo tests like `part(q) < 0.05` see the true surface
    th = t[hit]
    for _ in range(6):
        th = th + sdf(cam.pos + rd[hit] * th[:, None]) * 0.9
    t[hit] = th
    p = cam.pos + rd[hit] * t[hit, None]
    n = P.normals(sdf, p, e=2e-3)
    dif = np.clip(n @ L, 0, 1)
    sh = P.shadow(sdf, p + n * 0.02, L, steps=110, k=9.0, tmax=60.0)
    oc = P.ao(sdf, p, n, 0.35)
    ground = p[:, 1] < obj_sdf(p)
    alb = np.where(ground, 1.0, albedo(p, n))
    lit = 0.42 * oc + 1.0 * dif * sh
    col = alb * lit
    # rim darkening at grazing angles, so light objects keep their outline on paper
    ndv = np.abs((n * -rd[hit]).sum(-1))
    col = col * (0.62 + 0.38 * np.clip(ndv * 1.6, 0, 1))
    if spec is not None:
        r = rd[hit] - 2 * (rd[hit] * n).sum(-1, keepdims=True) * n
        col = col + spec(p, n) * np.clip(r @ L, 0, 1) ** 40 * sh
    col = np.clip(col, 0.03, 0.9)  # every object surface carries at least a fine dot
    # ground: pure paper, darkened only by the cast shadow and contact occlusion
    gtone = 1.0 - 0.42 * (1 - sh) - 0.45 * (1 - oc)
    col = np.where(ground, np.clip(gtone, 0.35, 1.0), col)
    tone = np.ones(w * h)
    tone[hit] = col
    obj = np.zeros(w * h, bool)
    obj[hit] = ~ground
    return tone.reshape(h, w), obj.reshape(h, w)


def compose(tone_small, obj_small, path, seed, canvas, cell=5.2):
    """Screen at canvas × plate size, then crop the plate centred on the ink (translation only,
    so every item keeps the set's scale)."""
    W, H = int(round(P.W * canvas)), int(round(P.H * canvas))
    tone = np.asarray(Image.fromarray((np.clip(tone_small, 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.Resampling.LANCZOS), np.float32) / 255
    tone = np.clip((tone - 0.03) / (0.92 - 0.03), 0, 1) ** 1.15
    obj = np.asarray(Image.fromarray((obj_small * 255).astype(np.uint8)).resize((W, H), Image.Resampling.BILINEAR)) > 100
    shadow = tone < 0.93
    region = Image.fromarray(((obj | shadow) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
    region = np.asarray(region) > 0
    ink = P.halftone(tone, cell=cell, seed=seed)
    ink &= region & ((tone < 0.985) | obj)
    # drop isolated specks that the grain leaves in the shadow fringe
    keep = np.asarray(Image.fromarray((ink * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(3))) > 18
    ink &= keep | obj
    ys, xs = np.nonzero(ink)
    cy, cx = (ys.min() + ys.max()) // 2, (xs.min() + xs.max()) // 2
    y0 = int(np.clip(cy - P.H // 2, 0, H - P.H))
    x0 = int(np.clip(cx - P.W // 2, 0, W - P.W))
    if ys.max() - ys.min() > P.H * 0.94 or xs.max() - xs.min() > P.W * 0.94:
        print(f"  warning: {path.name} ink spans {xs.max() - xs.min()}×{ys.max() - ys.min()} px")
    ink = ink[y0 : y0 + P.H, x0 : x0 + P.W]
    if P.MASK:
        a = np.zeros((*ink.shape, 2), np.uint8)
        a[..., 0] = 255
        a[..., 1] = ink * 255
        Image.fromarray(a, "LA").save(path, optimize=True)
    else:
        rgb = np.where(ink[..., None], np.array(P.INK, np.uint8), np.array(P.PAPER, np.uint8))
        Image.fromarray(rgb).save(path, optimize=True)
    print(f"saved {path}", flush=True)


def scaled(sdf, albedo, s, spec=None):
    """Draw an object modelled in cm at display scale s (about the ground origin)."""
    def sdf_s(p):
        return sdf(p / s) * s

    def alb_s(p, n):
        return albedo(p / s, n)

    spec_s = None if spec is None else (lambda p, n: spec(p / s, n))
    return sdf_s, alb_s, spec_s


def display_scale(size_cm):
    """First guess at the drawing scale; build() then fits the item to fill_for(size)."""
    return (REF_SIZE / size_cm) ** 0.6


FILL_SMALL, FILL_BIG = 0.46, 0.93  # share of the plate the ink spans (item + shadow), tin → car
SIZE_SMALL, SIZE_BIG = 12.0, 170.0  # cm


def fill_for(size_cm):
    """Big things read big: the ink's longer side spans 46 % of the plate for a 12 cm tin, rising
    with the log of real size to 93 % for anything bike-sized or larger (bed, sofa, car)."""
    t = np.clip(math.log(size_cm / SIZE_SMALL) / math.log(SIZE_BIG / SIZE_SMALL), 0, 1)
    return FILL_SMALL + (FILL_BIG - FILL_SMALL) * float(t)


# ───────────────────────── items ─────────────────────────
def banana(q, crown, yaw, pitch, R=17.0, sweep=1.22, rmax=1.6):
    """One banana: a tapered tube swept along a circular arc. Returns (dist, t along banana)."""
    lq = roty(q, (crown[0], crown[2]), yaw)
    lq = lq - np.array([0, crown[1], 0])
    lq = rotx(lq, pitch)  # tip rises
    # arc in the x/z plane starting at the crown, heading +x, bending toward +z
    dx, dz = lq[:, 0], lq[:, 2] - R
    th = np.clip(np.arctan2(dx, -dz), 0, sweep)
    ax, az = R * np.sin(th), R - R * np.cos(th)
    d = np.sqrt((lq[:, 0] - ax) ** 2 + lq[:, 1] ** 2 + (lq[:, 2] - az) ** 2)
    t = th / sweep
    neck = np.clip(t / 0.22, 0, 1)
    body = 0.3 + 0.7 * (1 - (1 - neck) ** 2)
    tip = np.clip((1 - t) / 0.28, 0, 1)
    prof = body * (0.22 + 0.78 * np.sqrt(tip))
    # faceted skin: a pentagonal section, the ridges running the length
    off_y = lq[:, 1]
    off_r = (lq[:, 0] - ax) * np.sin(th) - (lq[:, 2] - az) * np.cos(th)
    ang = np.arctan2(off_y, off_r)
    ridge = 1 - 0.07 * (0.5 + 0.5 * np.cos(5 * ang))
    return (d - rmax * prof * ridge) * 0.8, t


BUNCH = [  # crown (x, y, z), yaw, pitch — bottom hand of three, two lying on top
    ((-9.0, 1.7, -2.6), 0.30, 0.0),
    ((-9.0, 1.6, -2.8), 0.04, 0.0),
    ((-9.0, 1.7, -3.0), -0.24, 0.0),
    ((-9.2, 4.4, -2.5), 0.18, -0.03),
    ((-9.2, 4.4, -2.9), -0.09, -0.03),
]


def item_bananas():
    def parts(q):
        ds, ts = [], []
        for crown, yaw, pitch in BUNCH:
            d, t = banana(q, crown, yaw, pitch)
            ds.append(d)
            ts.append(t)
        return np.stack(ds), np.stack(ts)

    def sdf(q):
        ds, _ = parts(q)
        stalk = P.sd_capsule(q, np.array([-9.6, 3.1, -2.8]), np.array([-12.4, 3.9, -2.9]), 0.7)
        crown = P.sd_sphere(q, np.array([-9.5, 3.0, -2.8]), 1.3)
        return np.minimum.reduce([ds.min(0), smin(stalk, crown, 0.6)])

    def albedo(q, n):
        ds, ts = parts(q)
        i = ds.argmin(0)
        t = ts[i, np.arange(len(q))]
        a = 0.86 - 0.06 * P.fbm(q[:, 0] * 0.8, q[:, 1] * 0.8, q[:, 2] * 0.8, 2)
        a = np.where(dots(q, 1.6, 0.75, 0.14), 0.5, a)  # sugar spots
        a = np.where(t > 0.965, 0.12, a)  # black tips
        a = np.where(t < 0.1, 0.5, a)  # green necks
        near_crown = np.hypot(np.hypot(q[:, 0] + 10.4, q[:, 1] - 3.4), q[:, 2] + 2.85) < 3.3
        a = np.where(near_crown & (ds.min(0) > 0.05), 0.32, a)
        return a

    return sdf, albedo, 16.0


def item_butter():
    LX, LY, LZ = 6.4, 1.65, 3.3  # 250 g block, half-sizes (12.8 × 3.3 × 6.6 cm)
    CUT = -2.4  # foil peeled back to here; butter exposed toward -x

    def sdf(q):
        block = box(q, (0, LY, 0), (LX, LY, LZ), 0.3)
        wrap = np.maximum(box(q, (0.04, LY, 0), (LX + 0.07, LY + 0.07, LZ + 0.07), 0.3), CUT - q[:, 0])
        # the peeled foil lies open on the table, gently crumpled
        sheet = box(q, (CUT - 3.4, 0.1, 0), (3.4, 0.1, LZ + 1.6), 0.05) - 0.06 * P.fbm(q[:, 0] * 1.4, 0, q[:, 2] * 1.4, 2)
        pat = box(q, (-9.0, 0.45, -3.6), (1.25, 0.45, 1.05), 0.22)
        knife_blade = box(q, (-6.0, 0.18, -6.2), (3.2, 0.06, 0.75), 0.05)
        knife_handle = box(q, (-0.6, 0.45, -6.4), (2.6, 0.42, 0.6), 0.35)
        return np.minimum.reduce([np.minimum(block, wrap), sheet, pat, knife_blade, knife_handle])

    def albedo(q, n):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        crinkle = P.fbm(x * 2.2, y * 2.2, z * 2.2, 3)
        a = np.full(len(q), 0.9)  # butter
        a = np.where(speck(q, 5.0, 0.9) & (x < CUT), 0.8, a)
        foil = (x > CUT - 0.02) & (y > 0.06)
        fa = 0.34 + 0.4 * crinkle
        # end folds: diagonal creases on the far end face
        endf = n[:, 0] > 0.7
        crease = endf & (np.abs(np.abs(z) - (LZ - np.abs(y - LY) * 1.4)) < 0.16)
        fa = np.where(crease, 0.2, fa)
        seam = (n[:, 1] > 0.7) & (np.abs(z - 0.9) < 0.12)
        fa = np.where(seam, 0.3, fa)
        edge = foil & (x < CUT + 0.35)
        fa = np.where(edge, 0.35, fa)
        a = np.where(foil, fa, a)
        sheet = (x < CUT) & (y < 0.45) & (np.abs(z) < LZ + 1.65) & (x > CUT - 6.9)
        a = np.where(sheet, 0.45 + 0.4 * crinkle, a)
        pat = (np.abs(x + 9.0) < 1.35) & (np.abs(z + 3.6) < 1.15)
        a = np.where(pat & (y > 0.05), 0.9, a)
        blade = (z < -5.3) & (x < -2.7) & (y < 0.35)
        a = np.where(blade, 0.62, a)
        handle = (z < -5.6) & (x > -3.3) & (y > 0.02)
        a = np.where(handle, 0.2, a)
        return a

    def spec(q, n):
        foil = (q[:, 0] > CUT) | ((q[:, 1] < 0.45) & (q[:, 0] > CUT - 7))
        blade = (q[:, 2] < -5.3) & (q[:, 0] < -2.7)
        return np.where(foil | blade, 0.5, 0.0)

    return sdf, albedo, 13.5, spec


EGG_CELLS = [(x, z) for z in (-2.45, 2.45) for x in (-4.9, 0.0, 4.9)]


def egg(q, cx, cz, y0, tilt=0.0):
    lq = q - np.array([cx, y0 + 2.85, cz])
    lq = rotx(lq, tilt)
    k = 1 - 0.1 * np.clip(lq[:, 1] / 2.85, -1, 1)  # narrower at the top
    lq2 = np.stack([lq[:, 0] / k, lq[:, 1], lq[:, 2] / k], -1)
    return ellipsoid(lq2, (2.2, 2.85, 2.2)) * 0.9


def item_eggs():
    BH = 5.4  # base height
    HINGE = np.array([0.0, BH, 5.0])
    OPEN = math.radians(118)
    d_dir = np.array([0.0, math.sin(OPEN), -math.cos(OPEN)])
    u_dir = np.array([0.0, math.cos(OPEN), math.sin(OPEN)])

    def lid_local(q):
        r = q - HINGE
        return np.stack([r[:, 0], r @ u_dir, r @ d_dir], -1)  # x, out of the lid, along the lid

    def sdf(q):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        base = box(q, (0, BH / 2, 0), (7.6, BH / 2, 5.0), 0.7)
        base = np.maximum(base, -box(q, (0, BH + 0.5, 0), (7.15, 0.9, 4.55), 0.4))  # open tray
        cups = np.full(len(q), 1e9)
        for cx, cz in EGG_CELLS:
            cups = np.minimum(cups, P.sd_sphere(q, np.array([cx, BH + 0.4, cz]), 2.55))
        base = np.maximum(base, -cups)
        eggs = np.minimum.reduce([egg(q, cx, cz, 2.4) for cx, cz in EGG_CELLS])
        lq = lid_local(q)
        # lid: a hollow tray hinged at the back, its open side turned toward the camera
        outer = box(lq, (0, 1.4, 5.0), (7.6, 1.4, 5.0), 0.7)
        lid = np.maximum(np.abs(outer) - 0.2, -lq[:, 1] + 0.05)
        return np.minimum.reduce([base, eggs, lid])

    def albedo(q, n):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        pulp = 0.6 + 0.16 * (P.fbm(x * 3, y * 3, z * 3, 2) - 0.5)
        pulp = np.where(speck(q, 6.0, 0.88), 0.45, pulp)
        eggs = np.minimum.reduce([egg(q, cx, cz, 2.4) for cx, cz in EGG_CELLS])
        a = np.where(eggs < 0.05, 0.86 - 0.04 * P.fbm(x * 4, y * 4, z * 4, 2), pulp)
        return a

    return sdf, albedo, 22.0


def item_instant_coffee():
    R, H = 4.4, 12.4
    FILL = 9.6

    def sdf(q):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        body = cyl(q, 0, 0, R, 0, H, 0.8)
        shoulder = cyl(q, 0, 0, 3.5, H - 1.0, H + 1.0, 0.5)
        jar = smin(body, shoulder, 0.9)
        rho = np.hypot(x, z)
        ribs = 0.05 * np.cos(np.arctan2(z, x) * 72)
        lid = cyl(q, 0, 0, 3.95, H + 0.9, H + 3.1, 0.3) - ribs * (np.abs(y - (H + 2.0)) < 0.9)
        spoon_bowl = ellipsoid(q - np.array([-1.0, 0.45, -8.2]), (2.0, 0.45, 1.4))
        spoon_bowl = np.maximum(spoon_bowl, -ellipsoid(q - np.array([-1.0, 0.75, -8.2]), (1.8, 0.45, 1.2)))
        heap = ellipsoid(q - np.array([-1.0, 0.55, -8.2]), (1.6, 0.6, 1.05)) + 0.06 * P.fbm(x * 6, y * 6, z * 6, 2)
        handle = P.sd_capsule(q, np.array([0.9, 0.42, -8.4]), np.array([7.4, 0.2, -9.6]), 0.28)
        spill = np.full(len(q), 1e9)
        for i in range(14):
            gx = -3.2 + 6.0 * math.sin(i * 2.3) * 0.55 + i * 0.12
            gz = -5.8 - 1.1 * math.cos(i * 1.7)
            spill = np.minimum(spill, P.sd_sphere(q, np.array([gx, 0.08, gz]), 0.22))
        del rho
        return np.minimum.reduce([jar, lid, smin(spoon_bowl, handle, 0.3), heap, spill])

    def albedo(q, n):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        rho = np.hypot(x, z)
        injar = (rho < R + 0.2) & (y > 0.02) & (y < H + 0.95)
        gran = 0.14 + 0.24 * speck(q, 3.2, 0.72)
        glass_empty = 0.86 - 0.1 * (np.abs(y - H) < 0.6)
        a = np.full(len(q), 0.8)
        a = np.where(injar, np.where(y < FILL, gran, glass_empty), a)
        a = np.where(injar & (np.abs(y - FILL) < 0.18), 0.08, a)
        lid = (y > H + 0.9) & (rho < 4.1)
        a = np.where(lid, 0.42 + 0.18 * (np.cos(np.arctan2(z, x) * 72) > 0.4) * (n[:, 1] < 0.6), a)
        a = np.where(lid & (n[:, 1] > 0.8), 0.48, a)
        spoon = (z < -7.0) & (y < 1.5)
        a = np.where(spoon, 0.66, a)
        heap = ellipsoid(q - np.array([-1.0, 0.55, -8.2]), (1.6, 0.6, 1.05)) < 0.12
        a = np.where(heap, gran, a)
        a = np.where((z > -7.2) & (z < -4.3) & (y < 0.4) & (rho > R + 0.5), 0.18, a)  # spilt granules
        return a

    def spec(q, n):
        rho = np.hypot(q[:, 0], q[:, 2])
        glass = (rho < R + 0.2) & (q[:, 1] < 13.3) & (q[:, 1] > 0.3)
        spoon = (q[:, 2] < -7.0) & (q[:, 1] < 1.5)
        return np.where(glass, 1.2, np.where(spoon, 0.5, 0.0))

    return sdf, albedo, 19.0, spec


CUP_C = np.array([0.4, 0.0, 0.6])
HANDLE_A = math.radians(-28)  # handle points toward +x, swung toward the camera


def cup_profile(q):
    """Revolved cup + saucer distances in cup-centred coordinates."""
    x, y, z = q[:, 0] - CUP_C[0], q[:, 1], q[:, 2] - CUP_C[2]
    rho = np.hypot(x, z)
    # saucer: shallow dish, raised rim, foot ring
    top = 0.55 + 0.55 * np.clip((rho - 3.6) / 3.8, 0, 1) ** 2
    saucer = np.maximum.reduce([rho - 7.6, (y - top) * 0.8, 0.12 - y])
    saucer = np.minimum(saucer, np.maximum(np.abs(rho - 3.3) - 0.3, y - 0.3))
    saucer = saucer - 0.1
    # cup: bowl sitting in the saucer well
    yb = 0.75
    hgt = 6.3
    ro = 2.4 + 1.9 * np.sqrt(np.clip((y - yb) / hgt, 0, 1))
    outer = np.maximum.reduce([rho - ro, yb - y, y - (yb + hgt)])
    inner = np.maximum(rho - (ro - 0.32), (yb + 0.5) - y)
    cup = np.maximum(outer, -inner) - 0.08
    coffee = np.maximum(rho - (ro - 0.3), y - (yb + hgt - 1.05))
    return saucer, cup, coffee, rho, y


def item_restaurant_coffee():
    hx, hz = math.cos(HANDLE_A), math.sin(HANDLE_A)

    def handle(q):
        x, y, z = q[:, 0] - CUP_C[0], q[:, 1], q[:, 2] - CUP_C[2]
        u = x * hx + z * hz  # radial toward the handle
        v = -x * hz + z * hx
        cu, cy = 4.55, 4.6
        ring = np.hypot(np.hypot(u - cu, y - cy) - 1.35, v) - 0.36
        return np.maximum(ring, 3.9 - u)

    def spoon(q):
        bowl = ellipsoid(q - np.array([-2.6, 1.05, -4.9]), (1.1, 0.22, 0.7))
        stem = P.sd_capsule(q, np.array([-1.6, 1.05, -5.25]), np.array([3.6, 1.15, -6.0]), 0.17)
        return smin(bowl, stem, 0.2)

    def sdf(q):
        saucer, cup, coffee, _, _ = cup_profile(q)
        return np.minimum.reduce([saucer, cup, coffee, handle(q), spoon(q)])

    def albedo(q, n):
        saucer, cup, coffee, rho, y = cup_profile(q)
        a = np.full(len(q), 0.9)
        on_coffee = (coffee < 0.04) & (cup > 0.02) & (n[:, 1] > 0.8) & (y > 5.5)
        crema = 0.42 + 0.18 * P.fbm(q[:, 0] * 2.5, 0, q[:, 2] * 2.5, 3)
        ring = (rho > 3.35)
        a = np.where(on_coffee, np.where(ring, 0.52, np.where(rho < 1.6, crema, 0.2 + 0.2 * P.fbm(q[:, 0] * 3, 0, q[:, 2] * 3, 2))), a)
        a = np.where((spoon(q) < 0.05), 0.6, a)
        # the cup's gilt-free plain rim gets a thin band to hold its edge
        a = np.where((cup < 0.05) & (np.abs(y - 6.95) < 0.12), 0.45, a)
        return a

    def spec(q, n):
        return np.full(len(q), 0.35)

    return sdf, albedo, 15.5, spec


def bottle(q, cap_style):
    """2-pint HDPE milk bottle: rounded square body, sloped shoulder to a front neck, back handle."""
    x, y, z = q[:, 0], q[:, 1], q[:, 2]
    HB = 4.7  # half width of the body
    s = np.clip((y - 12.0) / 6.0, 0, 1)
    s = s * s * (3 - 2 * s)
    half = HB * (1 - s) + 1.75 * s
    cx, cz = 1.0 * s, -1.0 * s  # neck sits toward the front corner, away from the handle
    r = 1.5 * (1 - s) + 1.7 * s
    qx, qz = np.abs(x - cx) - (half - r), np.abs(z - cz) - (half - r)
    d2 = np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - r
    body = np.maximum(d2 * 0.85, np.maximum(-y, y - 18.2))
    body = smin(body, cyl(q, 1.0, -1.0, 1.75, 17.0, 19.0, 0.1), 0.35)
    # handle: a loop on the back corner, hole through it
    hq = roty(q, (0.0, 0.0), math.radians(-45))
    hx, hz2 = hq[:, 0], hq[:, 2]
    loop = np.hypot(np.hypot(hz2 - 4.3, y - 13.6) - 2.2, hx) - 0.8
    loop = np.maximum(loop, 3.2 - hz2)
    body = smin(body, loop, 0.9)
    cap_r = 2.25
    ribs = 0.05 * np.cos(np.arctan2(z + 1.0, x - 1.0) * 40)
    cap = cyl(q, 1.0, -1.0, cap_r, 18.9, 21.1, 0.3) - ribs * (np.abs(y - 20.0) < 0.9)
    return body, cap


def item_milk(cap_style):
    def sdf(q):
        body, cap = bottle(q, cap_style)
        return np.minimum(body, cap)

    def albedo(q, n):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        body, cap = bottle(q, cap_style)
        a = np.full(len(q), 0.88)
        a = np.where(np.mod(y, 2.6) < 0.12, 0.74, a) * (y < 11.5) + a * (y >= 11.5)  # moulded ribs
        # plain label wrap with a cap-matched band (no lettering)
        lab = (y > 4.2) & (y < 10.8) & (cap > 0.05)
        a = np.where(lab, 0.95, a)
        band = (y > 8.2) & (y < 10.1) & lab
        on_cap = cap < 0.05
        if cap_style == "solid":
            a = np.where(band, 0.07, a)
            a = np.where(on_cap, 0.07, a)
        else:
            u = x + y + z  # diagonal hatching on the band
            a = np.where(band, np.where(np.mod(u, 1.1) < 0.55, 0.07, 0.95), a)
            stripes = np.mod(np.arctan2(z + 1.0, x - 1.0) * 6 / math.pi + 0.5 * (y - 19), 1.0) < 0.5
            top = n[:, 1] > 0.75
            rr = np.hypot(x - 1.0, z + 1.0)
            topring = (np.mod(rr, 1.0) < 0.5)
            a = np.where(on_cap, np.where(top, np.where(topring, 0.07, 0.95), np.where(stripes, 0.07, 0.95)), a)
        return a

    def spec(q, n):
        return np.full(len(q), 0.25)

    return sdf, albedo, 23.5, spec


POTATOES = [  # centre (x, y, z), radii, yaw
    ((-3.6, 2.5, -2.2), (4.0, 2.5, 2.9), 0.4),
    ((3.4, 2.4, -2.8), (3.6, 2.4, 2.7), -0.7),
    ((-0.2, 2.6, 2.8), (4.2, 2.6, 3.0), 0.1),
    ((5.4, 2.3, 2.6), (3.3, 2.3, 2.6), 1.2),
    ((-6.4, 2.2, 2.4), (3.0, 2.2, 2.5), -0.3),
    ((0.2, 2.2, -6.4), (3.1, 2.2, 2.4), 0.9),
    ((-0.6, 6.4, -0.6), (3.8, 2.5, 2.8), -0.35),
    ((3.2, 5.6, 0.9), (3.2, 2.3, 2.5), 0.8),
]


def potatoes_d(q):
    ds = []
    for c, r, yaw in POTATOES:
        lq = roty(q, (c[0], c[2]), yaw) - np.array([0, c[1], 0])
        ds.append(ellipsoid(lq, r))
    return np.stack(ds)


def item_potatoes():
    def sdf(q):
        d = potatoes_d(q).min(0)
        lumpy = 0.32 * (P.fbm(q[:, 0] * 0.45, q[:, 1] * 0.45, q[:, 2] * 0.45, 2) - 0.5)
        return d * 0.85 + lumpy

    def albedo(q, n):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        a = 0.74 + 0.12 * (P.fbm(x * 1.6, y * 1.6, z * 1.6, 3) - 0.5)
        a = np.where(dots(q, 1.3, 0.9, 0.16), 0.28, a)  # eyes
        a = np.where(dots(q, 4.0, 0.7, 0.3), a - 0.1, a)  # skin flecks
        return a

    return sdf, albedo, 20.0


# tin loaf, long axis along z, cut end facing the camera
LOAF_Z0, LOAF_Z1 = -6.5, 13.5
SLICE = 1.3


def section(x, y):
    """2-D cross-section of a tin loaf: straight sides, a domed crown that mushrooms over."""
    sides = np.maximum(np.abs(x) - 5.6, np.maximum(-y, y - 8.2))
    crown = np.hypot(x / 6.3, (y - 8.2) / 3.6) - 1.0
    crown = np.maximum(crown * 3.6, 7.0 - y)
    return smin(sides, crown, 0.5)


SLICES = [  # z of the slice's back face, tilt (rad; + falls toward -z, - leans back), x offset
    (-8.9, -0.2, 0.0),
    (-5.2, 1.5, 7.0),
]


def slice_local(q, z0, tilt, dx=0.0):
    """Slice frame: hinge at its bottom front edge, rotating forward."""
    lq = q - np.array([dx, 0, z0])
    c, s = math.cos(tilt), math.sin(tilt)
    y, z = lq[:, 1], lq[:, 2]
    return np.stack([lq[:, 0], c * y - s * z, s * y + c * z], -1)


def loaf_parts(q):
    x, y, z = q[:, 0], q[:, 1], q[:, 2]
    sec = section(x, y)
    loaf = np.maximum(sec, np.maximum(LOAF_Z0 - z, z - LOAF_Z1))
    loaf = np.maximum(loaf, -0.0)
    sl = []
    for z0, tilt, dx in SLICES:
        lq = slice_local(q, z0, tilt, dx)
        s2 = section(lq[:, 0], lq[:, 1])
        sl.append(np.maximum(s2, np.abs(lq[:, 2] + SLICE / 2) - SLICE / 2))
    return loaf, np.stack(sl)


def item_bread(kind):
    if kind == "white":
        crumb_base, crust_top, crust_side = 0.95, 0.52, 0.7
    else:
        crumb_base, crust_top, crust_side = 0.58, 0.3, 0.46

    def sdf(q):
        loaf, sl = loaf_parts(q)
        return np.minimum(loaf, sl.min(0))

    def albedo(q, n):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        loaf, sl = loaf_parts(q)
        on_slice = sl.min(0) < loaf
        i = sl.argmin(0)
        # local section coords for the surface point
        sx = x.copy()
        sy = y.copy()
        sz = z.copy()
        for k, (z0, tilt, dx) in enumerate(SLICES):
            lq = slice_local(q, z0, tilt, dx)
            m = on_slice & (i == k)
            sx = np.where(m, lq[:, 0], sx)
            sy = np.where(m, lq[:, 1], sy)
            sz = np.where(m, lq[:, 2], sz)
        sec = section(sx, sy)
        face = sec < -0.42  # inside the crust ring → a cut face
        crust = np.where(sy > 7.6, crust_top, crust_side) + 0.06 * (P.fbm(x * 2, y * 2, z * 2, 2) - 0.5)
        if kind == "white":
            crumb = crumb_base - 0.1 * speck(np.stack([sx, sy, sz * 0], -1), 3.4, 0.82)
        else:
            fp = np.stack([sx, sy, sz * 0], -1)
            crumb = crumb_base + 0.1 * (P.fbm(sx * 3, sy * 3, 0, 2) - 0.5)
            crumb = np.where(speck(fp, 4.2, 0.6), 0.2, crumb)  # bran flecks
            crumb = np.where(speck(fp + 0.37, 2.6, 0.8), 0.78, crumb)  # oat/light flecks
        a = np.where(face, crumb, crust)
        # slice lines down the loaf's crust
        lines = (~on_slice) & (np.mod(z - LOAF_Z0, SLICE) < 0.07) & (z > LOAF_Z0 + 0.2) & ~face
        a = np.where(lines, a * 0.55, a)
        # the loaf's cut end is crumb too
        return a

    return sdf, albedo, 36.0


# ───────────────────────── basket archetypes (generic pictures by item type) ─────────────────────────
# Every other basket item shows one of these by type. Same camera, light, ground and screen as the
# featured ten; files are b-type-<id>.png.


def seg(p, a, b, r):
    """Flat-capped cylinder between points a and b (IQ)."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    ba, pa = b - a, p - a
    baba = ba @ ba
    paba = pa @ ba
    x = np.linalg.norm(pa * baba - ba[None, :] * paba[:, None], axis=-1) - r * baba
    y = np.abs(paba - baba * 0.5) - baba * 0.5
    x2, y2 = x * x, y * y * baba
    d = np.where(np.maximum(x, y) < 0, -np.minimum(x2, y2), np.where(x > 0, x2, 0) + np.where(y > 0, y2, 0))
    return np.sign(d) * np.sqrt(np.abs(d)) / baba


def lathe(q, cx, cz, radius, y0, y1, k=0.75):
    """Pseudo-distance to a solid of revolution with radius(y), between y0 and y1."""
    y = q[:, 1]
    rho = np.hypot(q[:, 0] - cx, q[:, 2] - cz)
    return np.maximum((rho - radius(y)) * k, np.maximum(y0 - y, y - y1))


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cone(q, a, b, ra, rb):
    """Tapered round rod from a (radius ra) to b (radius rb), pseudo-distance."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    u = b - a
    L = np.linalg.norm(u)
    u = u / L
    pa = q - a
    t = np.clip(pa @ u / L, 0, 1)
    return (np.linalg.norm(pa - u[None, :] * (t * L)[:, None], axis=-1) - (ra + (rb - ra) * t)) * 0.9, t


def side_toward_cam(n, cos_min=0.9):
    """Normals that face the camera horizontally (for front-panel graphics)."""
    h = np.array([-CAM_DIR[0], -CAM_DIR[2]])
    h = h / np.linalg.norm(h)
    nh = np.hypot(n[:, 0], n[:, 2]) + 1e-6
    return ((-n[:, 0] * h[0] - n[:, 2] * h[1]) / nh > cos_min) & (np.abs(n[:, 1]) < 0.5)


def glass_spec(level):
    return lambda q, n: np.full(len(q), level)

# ───────────────────────── screen frame (for the newer archetypes) ─────────────────────────
# x to the right of the picture, z toward the camera, y up. An object modelled with its front
# at +z faces the viewer; turn it by a (radians, negative = front toward the light) for a
# three-quarter view.
_SR = np.array([CAM_DIR[2], 0.0, -CAM_DIR[0]])
SCR = math.atan2(-_SR[2], _SR[0])


def scr(q, cx=0.0, cz=0.0, a=0.0):
    return roty(roty(q, (0.0, 0.0), SCR), (cx, cz), a)


def cap(p, a, b, r):
    return P.sd_capsule(p, np.asarray(a, float), np.asarray(b, float), r)


def chair_parts(q):
    """Spindle-back kitchen chair in cm, seat front toward −z, back at +z."""
    seat = box(q, (0, 45, 0), (21, 2.2, 20), 1.2)
    legs = np.minimum.reduce([seg(q, (sx * 18.5, 0, sz * 17), (sx * 17.5, 44, sz * 16.5), 2.0) for sx in (-1, 1) for sz in (-1, 1)])
    posts = np.minimum.reduce([seg(q, (sx * 17.5, 45, 16.5), (sx * 18.5, 90, 20.5), 2.1) for sx in (-1, 1)])
    rail = box(q, (0, 85, 19.8), (19, 4.2, 1.5), 0.8)
    spindles = np.minimum.reduce([seg(q, (x, 46, 17.2), (x, 81, 19.4), 1.2) for x in (-9.0, 0.0, 9.0)])
    stretch = np.minimum.reduce([seg(q, (sx * 18.2, 15, -16.5), (sx * 18.2, 15, 16.5), 1.3) for sx in (-1, 1)])
    stretch = np.minimum(stretch, seg(q, (-18, 13, 0), (18, 13, 0), 1.3))
    return seat, np.minimum.reduce([legs, posts, rail, spindles, stretch])


def grain(q, f=0.5):
    return 0.08 * (np.mod(q[:, 0] * f + 2 * P.fbm(q[:, 0] * 0.1, q[:, 1] * 0.05, q[:, 2] * 0.1, 2), 1) < 0.3)



def type_bottle():
    def R(y):
        return np.where(y < 18.5, 3.7, 3.7 + (1.45 - 3.7) * ss(18.5, 24.0, y)) + 0.18 * (np.abs(y - 29.3) < 0.45)

    def sdf(q):
        return lathe(q, 0, 0, R, 0, 30.0) - 0.05

    def albedo(q, n):
        y = q[:, 1]
        a = np.full(len(q), 0.2)  # dark green glass
        lab = (y > 5.5) & (y < 13.5)
        a = np.where(lab, 0.9, a)
        a = np.where(lab & ((np.abs(y - 6.2) < 0.25) | (np.abs(y - 12.8) < 0.25)), 0.35, a)
        a = np.where(lab & (np.abs(y - 9.6) < 1.5) & side_toward_cam(n, 0.75), 0.45, a)  # emblem, no lettering
        a = np.where(y > 24.5, 0.42, a)  # foil capsule
        return a

    def spec(q, n):
        return np.where((q[:, 1] > 5.5) & (q[:, 1] < 13.5), 0.2, 1.5)

    return sdf, albedo, 30.0, spec


def type_pint():
    def R(y):
        return 2.9 + 1.05 * (y / 15.0) + 0.32 * np.exp(-(((y - 12.6) / 0.8) ** 2))

    HEAD = 13.0

    def sdf(q):
        return lathe(q, 0, 0, R, 0, 15.2) - 0.04

    def albedo(q, n):
        y = q[:, 1]
        a = 0.36 + 0.14 * dots(q, 2.0, 0.6, 0.12)  # beer, rising bubbles
        a = np.where(y < 0.9, 0.55, a)  # thick glass base
        a = np.where(y > HEAD, 0.94 - 0.06 * P.fbm(q[:, 0] * 3, y * 3, q[:, 2] * 3, 2), a)  # head
        a = np.where(np.abs(y - HEAD) < 0.15, 0.6, a)
        return a

    return sdf, albedo, 15.0, glass_spec(1.3)


def type_tin():
    H = 10.6

    def R(y):
        ribs = 0.08 * (0.5 + 0.5 * np.cos(TAU * y / 0.85)) * ((y > 1.4) & (y < H - 1.4))
        rims = 0.12 * ((y < 0.45) | (y > H - 0.45))
        return 3.7 - ribs + rims

    def sdf(q):
        body = lathe(q, 0, 0, R, 0, H) - 0.03
        body = np.maximum(body, -cyl(q, 0, 0, 3.45, H - 0.25, H + 1.0))
        pull = np.hypot(np.hypot(q[:, 0] - 1.7, q[:, 2] + 0.2) - 0.75, q[:, 1] - (H - 0.15)) - 0.13
        tab = box(q, (0.5, H - 0.15, -0.2), (0.7, 0.08, 0.45), 0.05)
        return np.minimum.reduce([body, pull, tab])

    def albedo(q, n):
        y = q[:, 1]
        rho = np.hypot(q[:, 0], q[:, 2])
        a = np.full(len(q), 0.62)
        top = (y > H - 0.5) & (n[:, 1] > 0.6)
        a = np.where(top, 0.72 - 0.25 * (np.mod(rho, 0.7) < 0.12), a)
        return a

    return sdf, albedo, 12.0, glass_spec(0.9)


def type_box():
    HX, HY, HZ = 9.5, 14.0, 3.5
    YAW = -0.15

    def lq(q):
        return roty(q, (0.0, 0.0), YAW)

    def sdf(q):
        return box(lq(q), (0, HY, 0), (HX, HY, HZ), 0.15)

    def albedo(q, n):
        l = lq(q)
        x, y, z = l[:, 0], l[:, 1], l[:, 2]
        front = z < -HZ + 0.05
        a = np.full(len(q), 0.66)
        a = np.where(y > 2 * HY - 0.05, 0.78 - 0.4 * (np.abs(z) < 0.08), a)  # top, tuck flap line
        f = np.full(len(q), 0.86)
        f = np.where(y > 22.5, 0.3, f)  # top band
        f = np.where(np.abs(y - 21.6) < 0.3, 0.55, f)
        bowl = ((x / 6.8) ** 2 + ((y - 10.5) / 5.0) ** 2 < 1) & (y < 10.5)
        flakes = ((x / 6.2) ** 2 + ((y - 11.0) / 2.6) ** 2 < 1) & (y >= 10.5)
        f = np.where(bowl, 0.28, f)
        f = np.where(flakes, np.where(dots(l * np.array([1, 1, 0]), 1.4, 0.15, 0.42), 0.48, 0.75), f)
        f = np.where(np.abs(np.hypot(x - 5.2, y - 18.0) - 2.2) < 0.35, 0.4, f)  # a roundel, no lettering
        f = np.where(y < 3.0, 0.55, f)
        return np.where(front, f, a)

    return sdf, albedo, 36.0


def type_packet():
    TILT = math.radians(30)  # leans back, face up to the light
    BASE = np.array([0.0, 0.0, 0.0])

    def lq(q):
        l = rotx(q - np.array([0, 11.6 * math.cos(TILT), 0]) * 1.0, -TILT)
        return l

    def sdf(q):
        l = lq(q)
        x, y, z = l[:, 0], l[:, 1], l[:, 2]
        t = 2.4 * np.sqrt(np.clip(1 - (y / 10.2) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (x / 8.3) ** 4, 0, 1))
        crumple = 0.12 * (P.fbm(x * 0.7, y * 0.7, 0, 2) - 0.5)
        pillow = np.maximum.reduce([(np.abs(z) - t - 0.12 + crumple) * 0.55, np.abs(x) - 8.0, np.abs(y) - 10.0])
        tri = np.abs(np.mod(x * 2.6, 1.0) - 0.5)
        seal = np.maximum.reduce([np.abs(z) - 0.13, np.abs(x) - 8.0, np.abs(y) - (11.3 - 0.35 * tri)])
        return np.minimum(pillow, seal)

    def albedo(q, n):
        l = lq(q)
        x, y = l[:, 0], l[:, 1]
        a = 0.5 + 0.16 * (P.fbm(x * 1.2, y * 1.2, 0, 2) - 0.5)
        oval = (x / 5.4) ** 2 + ((y + 0.5) / 4.0) ** 2 < 1
        a = np.where(oval, 0.88, a)
        crisp = oval & (dots(np.stack([x, y, x * 0], -1), 0.75, 0.25, 0.45))
        a = np.where(crisp, 0.62, a)
        a = np.where(np.abs(y - 6.6) < 0.55, 0.85, a)  # a plain stripe, no lettering
        sealz = np.abs(y) > 10.0
        a = np.where(sealz, np.where(np.mod(x * 2.6, 1.0) < 0.5, 0.35, 0.65), a)
        return a

    return sdf, albedo, 24.0, glass_spec(0.6)


def type_jar():
    def R(y):
        return np.where(y < 7.6, 4.2, 3.6) + 0.35 * ((y > 8.2) & (y < 10.3))

    def sdf(q):
        return lathe(q, 0, 0, R, 0, 10.3) - 0.25

    def albedo(q, n):
        y = q[:, 1]
        ang = np.arctan2(q[:, 2], q[:, 0])
        a = np.where(y < 7.0, 0.26 + 0.12 * dots(q, 1.8, 0.5, 0.25), 0.8)  # preserve, glass headspace
        lab = (y > 2.0) & (y < 5.6)
        a = np.where(lab, 0.92, a)
        a = np.where(lab & ((np.abs(y - 2.3) < 0.18) | (np.abs(y - 5.3) < 0.18)), 0.4, a)
        lid = y > 8.1
        side = lid & (n[:, 1] < 0.6)
        a = np.where(side, 0.45 + 0.3 * (np.cos(ang * 64) > 0.3), a)
        a = np.where(lid & (n[:, 1] >= 0.6), 0.55 - 0.2 * (np.abs(np.hypot(q[:, 0], q[:, 2]) - 3.2) < 0.15), a)
        return a

    def spec(q, n):
        return np.where((q[:, 1] < 8.1) & ~((q[:, 1] > 2.0) & (q[:, 1] < 5.6)), 1.2, 0.3)

    return sdf, albedo, 13.0, spec


def type_carton():
    HX, HZ, H = 3.7, 3.7, 18.0
    YAW = 0.2

    def lq(q):
        return roty(q, (0.0, 0.0), YAW)

    def sdf(q):
        l = lq(q)
        x, y, z = l[:, 0], l[:, 1], l[:, 2]
        body = box(l, (0, H / 2, 0), (HX, H / 2, HZ), 0.12)
        roof = np.maximum.reduce([(y - (H + 3.4) + 0.92 * np.abs(z)) / math.hypot(1, 0.92), H - 0.1 - y, np.abs(x) - HX])
        fin = box(l, (0, H + 3.9, 0), (HX, 0.6, 0.14), 0.05)
        cap = seg(l, (0.0, H + 1.55, -1.85), (0.0, H + 2.55, -2.75), 1.05)
        return np.minimum.reduce([body, roof, fin, cap])

    def albedo(q, n):
        l = lq(q)
        x, y, z = l[:, 0], l[:, 1], l[:, 2]
        a = np.full(len(q), 0.9)
        wave = 9.0 + 0.9 * np.sin(x * 0.9 + z * 0.9)
        a = np.where((y < wave) & (y > 1.0) & (n[:, 1] < 0.5), 0.42, a)
        a = np.where((y < 1.0), 0.6, a)
        cap = np.linalg.norm(l - np.array([0, H + 2.2, -2.3]), axis=-1) < 1.5
        a = np.where(cap, 0.3, a)
        a = np.where(y > H + 3.3, 0.8 - 0.3 * (np.mod(x * 3, 1) < 0.15), a)
        return a

    return sdf, albedo, 24.0


def type_fruit():
    A = np.array([-2.6, 0.0, 0.4])
    O = np.array([3.9, 3.6, 2.2])

    def apple(q):
        l = q - (A + np.array([0, 3.8, 0]))
        d = ellipsoid(l, (4.1, 3.8, 4.1))
        dimple = P.sd_sphere(l, np.array([0, 4.2, 0]), 1.5)
        return -smin(-d, dimple, 0.8)

    def sdf(q):
        ap = apple(q)
        stem = P.sd_capsule(q, A + np.array([0, 6.6, 0]), A + np.array([0.35, 8.9, 0.1]), 0.17)
        leaf_l = rotx(roty(q, (A[0] - 1.6, A[2] + 0.2), 0.6) - np.array([0, A[1] + 8.4, 0]), 0.35)
        leaf = ellipsoid(leaf_l, (1.9, 0.12, 0.85))
        orange = P.sd_sphere(q, O, 3.6) + 0.04 * dots(q, 3.0, 0.0, 0.3)
        return np.minimum.reduce([ap, stem, leaf, orange])

    def albedo(q, n):
        dA = np.linalg.norm(q - (A + np.array([0, 3.8, 0])), axis=-1)
        dO = np.linalg.norm(q - O, axis=-1)
        ang = np.arctan2(q[:, 2] - A[2], q[:, 0] - A[0])
        a = np.full(len(q), 0.3)  # stem / leaf
        appl = (dA < 4.4) & (q[:, 1] < A[1] + 7.6)
        a = np.where(appl, 0.4 + 0.12 * (np.cos(ang * 9 + P.fbm(q[:, 0], q[:, 1], q[:, 2], 2) * 6) > 0.4), a)
        org = dO < 3.8
        a = np.where(org, 0.64 - 0.14 * dots(q, 3.0, 0.0, 0.28), a)
        a = np.where(org & (np.hypot(q[:, 0] - O[0], q[:, 2] - O[2]) < 0.35) & (q[:, 1] > O[1] + 3.3), 0.2, a)
        leaf = (q[:, 1] > A[1] + 7.9) & (dA > 4.0)
        a = np.where(leaf, 0.28, a)
        return a

    return sdf, albedo, 16.0, glass_spec(0.6)


CARROTS = [((-9.5, 1.75, -1.2), (5.5, 0.4, -4.6), 1.75), ((-9.0, 1.7, 1.9), (6.5, 0.35, -1.0), 1.7), ((-9.4, 4.4, 0.3), (5.0, 2.2, -2.6), 1.55)]
BROC = np.array([4.5, 0.0, 5.0])
BROC_FLORETS = [BROC + np.array([0.0, 9.2, 0.0])] + [
    BROC + np.array([3.9 * math.cos(th), 8.3 - 0.9 * (i % 2), 3.9 * math.sin(th)]) for i, th in enumerate(0.2 + k * TAU / 6 for k in range(6))
]
FLORET_BUDS = [np.array([0.0, 0.5, 0.0])] + [np.array([0.8 * math.cos(i * TAU / 5), 0.0, 0.8 * math.sin(i * TAU / 5)]) for i in range(5)]


def veg_parts(q):
    car = np.full(len(q), 1e9)
    tcar = np.zeros(len(q))
    for a, b, r in CARROTS:
        d, t = cone(q, a, b, r, 0.18)
        tcar = np.where(d < car, t, tcar)
        car = np.minimum(car, d)
    tops = np.full(len(q), 1e9)
    for a, b, r in CARROTS:
        a = np.array(a)
        for k in range(4):
            ang = -0.5 + 0.33 * k
            end = a + np.array([-5.5 * math.cos(ang), 1.2 + 0.9 * k, 5.5 * math.sin(ang)])
            tops = np.minimum(tops, P.sd_capsule(q, a, end, 0.22))
            tops = np.minimum(tops, ellipsoid(q - end, (1.5, 0.35, 1.0)) - 0.05 * P.fbm(q[:, 0] * 3, q[:, 1] * 3, q[:, 2] * 3, 1))
    # broccoli: a thick stalk forking into separate stems, each topped by a knobbly floret
    # cluster, with gaps between the clusters so the branching reads
    top = BROC + np.array([0, 4.0, 0])
    stalk = cone(q, BROC, top, 1.7, 1.35)[0]
    head = np.full(len(q), 1e9)
    for c in BROC_FLORETS:
        stalk = np.minimum(stalk, cone(q, top - np.array([0, 0.6, 0]), c - np.array([0, 1.3, 0]) + 0.25 * (c - BROC) * np.array([1, 0, 1]) / 4, 0.85, 0.5)[0])
        for o in FLORET_BUDS:
            head = np.minimum(head, P.sd_sphere(q, c + o, 0.95))
    head = head - 0.12 * (np.sin(q[:, 0] * 7.0) * np.sin(q[:, 1] * 7.0) * np.sin(q[:, 2] * 7.0)) - 0.12 * (P.fbm(q[:, 0] * 2.2, q[:, 1] * 2.2, q[:, 2] * 2.2, 2) - 0.5)
    return car, tcar, tops, stalk, head


def type_veg():
    def sdf(q):
        car, _, tops, stalk, head = veg_parts(q)
        return np.minimum.reduce([car, tops, smin(stalk, head, 0.8)]) * 0.9

    def albedo(q, n):
        car, tcar, tops, stalk, head = veg_parts(q)
        m = np.argmin(np.stack([car, tops, stalk, head]), 0)
        a = np.full(len(q), 0.55)
        a = np.where(m == 0, 0.46 - 0.25 * (np.mod(tcar * 16, 1.0) < 0.09), a)  # carrot rings
        a = np.where(m == 1, 0.3, a)
        a = np.where(m == 2, 0.66, a)
        a = np.where(m == 3, 0.24 + 0.2 * dots(q, 3.5, 0.35, 0.3), a)  # floret buds
        return a

    return sdf, albedo, 22.0


STEAKS = [((-2.9, 1.25, 0.4), 0.35), ((3.0, 1.55, -0.4), -0.45)]


def steak_d(q):
    d = np.full(len(q), 1e9)
    for (cx, cy, cz), yaw in STEAKS:
        l = roty(q, (cx, cz), yaw) - np.array([0, cy, 0])
        # a flat cut: an irregular oval slab 1.2 cm thick with softened edges
        wob = 0.35 * (P.fbm(q[:, 0] * 0.45, 0, q[:, 2] * 0.45, 2) - 0.5)
        dxz = (np.hypot(l[:, 0] / 4.4, l[:, 2] / 3.2) - 1) * 3.2 + wob + 0.35
        dy = np.abs(l[:, 1]) - 0.6 + 0.35
        slab = np.minimum(np.maximum(dxz, dy), 0) + np.hypot(np.maximum(dxz, 0), np.maximum(dy, 0)) - 0.35
        d = np.minimum(d, slab)
    return d


def type_meat():
    TOP = 2.2

    def tray(q):
        t = box(q, (0, TOP / 2, 0), (9.4, TOP / 2, 6.8), 0.6)
        t = np.maximum(t, -box(q, (0, TOP + 0.6, 0), (8.7, TOP, 6.1), 0.5))
        lip = np.maximum(box(q, (0, TOP - 0.08, 0), (10.0, 0.08, 7.4), 0.08), -box(q, (0, TOP, 0), (8.9, 1.0, 6.3), 0.5))
        return np.minimum(t, lip)

    def label(q):
        return box(q, (-5.4, 2.85, -3.4), (2.6, 0.04, 1.7), 0.02)

    def sdf(q):
        return np.minimum.reduce([tray(q), steak_d(q) * 0.8, label(q)])

    def albedo(q, n):
        x, z = q[:, 0], q[:, 2]
        a = np.full(len(q), 0.88)
        meat = steak_d(q) < 0.08
        marbling = 0.2 + 0.4 * (np.abs(P.fbm(x * 1.1, 0, z * 1.1, 3) - 0.5) < 0.04)
        a = np.where(meat, np.where(n[:, 1] < 0.6, 0.8, marbling), a)  # fat rind on the sides
        lab = label(q) < 0.05
        bars = np.mod(x * 4.5, 1) < 0.45
        a = np.where(lab, np.where((np.abs(z + 4.1) < 0.6) & (np.abs(x + 6.0) < 1.4) & bars, 0.2, 0.96), a)
        a = np.where(lab & (np.abs(z + 2.5) < 0.18) & (np.abs(x + 5.4) < 2.1), 0.45, a)
        return a

    def spec(q, n):
        return np.full(len(q), 0.12)  # a trace of film sheen

    return sdf, albedo, 19.0, spec


PEAS = [(0.6 + 1.1 * math.cos(i * 2.39) * math.sqrt(i) * 0.55, 3.6 + 1.1 * math.sin(i * 2.39) * math.sqrt(i) * 0.55) for i in range(14)]


def type_meal():
    def plate_d(q):
        rho = np.hypot(q[:, 0], q[:, 2])
        top = 0.75 + 0.65 * ss(6.8, 11.5, rho)
        return np.maximum.reduce([rho - 11.8, (q[:, 1] - top) * 0.8, 0.2 - q[:, 1]]) - 0.08

    def food(q):
        fillet = ellipsoid(roty(q, (-2.6, -1.0), 0.4) - np.array([0, 1.6, 0]), (4.2, 1.0, 2.4))
        mash = P.sd_sphere(q, np.array([3.4, 1.0, -1.6]), 2.5) - 0.3 * (P.fbm(q[:, 0] * 1.2, q[:, 1] * 1.2, q[:, 2] * 1.2, 2) - 0.5)
        mash = np.maximum(mash, 0.8 - q[:, 1])
        peas = np.full(len(q), 1e9)
        for px, pz in PEAS:
            peas = np.minimum(peas, P.sd_sphere(q, np.array([px, 1.35, pz]), 0.55))
        return fillet, mash, peas

    def cutlery(q):
        knife = np.minimum(box(q, (13.8, 0.12, -3.0), (0.55, 0.08, 6.2), 0.06), box(q, (13.8, 0.3, 6.0), (0.6, 0.3, 4.0), 0.25))
        fork = box(q, (-13.8, 0.3, 6.0), (0.55, 0.3, 4.0), 0.25)
        fork = np.minimum(fork, box(q, (-13.8, 0.15, -1.2), (0.25, 0.08, 4.0), 0.05))
        fork = np.minimum(fork, box(q, (-13.8, 0.15, -5.6), (0.95, 0.08, 0.8), 0.05))
        tines = np.maximum(box(q, (-13.8, 0.15, -7.9), (0.95, 0.08, 1.6), 0.03), 0.07 - np.abs(np.mod(q[:, 0] + 13.8 + 0.95, 0.63) - 0.315))
        return knife, np.minimum(fork, tines)

    def sdf(q):
        fillet, mash, peas = food(q)
        knife, fork = cutlery(q)
        return np.minimum.reduce([plate_d(q), fillet, mash, peas, knife, fork])

    def albedo(q, n):
        fillet, mash, peas = food(q)
        knife, fork = cutlery(q)
        rho = np.hypot(q[:, 0], q[:, 2])
        a = np.where(np.abs(rho - 10.6) < 0.18, 0.5, 0.93)  # plate rim line
        a = np.where(fillet < 0.05, 0.55 - 0.18 * dots(q, 2.5, 0.4, 0.3), a)
        a = np.where(mash < 0.05, 0.9, a)
        a = np.where(peas < 0.05, 0.32, a)
        a = np.where(knife < 0.05, np.where(q[:, 2] > 2.0, 0.25, 0.62), a)
        a = np.where(fork < 0.05, np.where(q[:, 2] > 2.0, 0.25, 0.62), a)
        return a

    return sdf, albedo, 29.0, glass_spec(0.4)


def type_toiletry():
    B = np.array([-3.4, 0.0, 2.2])

    def R(y):
        return np.where(y < 11.5, 3.1, 3.1 + (1.35 - 3.1) * ss(11.5, 13.5, y)) + 0.25 * ((y > 13.5) & (y < 14.8)) - 0.85 * (y > 14.8)

    def pump(q):
        body = lathe(q, B[0], B[2], R, 0, 16.4) - 0.1
        head = box(q, (B[0], 16.9, B[2]), (1.0, 0.55, 1.0), 0.3)
        nozzle = seg(q, (B[0], 17.0, B[2]), (B[0] + 2.9, 17.0, B[2] - 1.0), 0.32)
        return np.minimum.reduce([body, head, nozzle])

    def tube(q):
        x = q[:, 0]
        t = np.clip((x + 1.0) / 13.0, 0, 1)
        hw = 1.65 + 0.85 * t
        ht = 1.65 * (1 - t) ** 0.7 + 0.12
        yy, zz = q[:, 1] - ht, q[:, 2] + 5.6
        r = np.minimum(ht, hw) * 0.95
        qy, qz = np.abs(yy) - (ht - r), np.abs(zz) - (hw - r)
        d2 = np.hypot(np.maximum(qy, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qy, qz), 0) - r
        d = np.maximum(d2, np.maximum(-1.0 - x, x - 12.6)) * 0.85
        capd = seg(q, (-3.2, 1.65, -5.6), (-0.9, 1.65, -5.6), 1.5) - 0.05
        return np.minimum(d, capd)

    def sdf(q):
        return np.minimum(pump(q), tube(q))

    def albedo(q, n):
        x, y = q[:, 0], q[:, 1]
        a = np.full(len(q), 0.82)
        isp = pump(q) < tube(q)
        lab = isp & (y > 3.0) & (y < 9.5)
        a = np.where(lab, 0.94, a)
        a = np.where(lab & (np.abs(y - 8.4) < 0.5), 0.45, a)
        a = np.where(isp & (y > 13.4), 0.25, a)
        tb = ~isp
        a = np.where(tb & (np.abs(x - 6.5) < 1.0), 0.45, a)  # a band, no lettering
        a = np.where(tb & (x > 11.6), 0.7 - 0.35 * (np.mod(x * 4, 1) < 0.3), a)  # crimp
        a = np.where(tb & (x < -0.9), 0.28, a)  # cap
        return a

    return sdf, albedo, 24.0, glass_spec(0.5)


TOWELS = [(0.0, 0.0, 0.55), (0.5, 0.25, 0.86), (-0.4, -0.15, 0.68), (0.3, 0.1, 0.9)]


def type_textile():
    T = 1.9

    def parts(q):
        ds = []
        for i, (dx, yaw, _) in enumerate(TOWELS):
            l = roty(q, (dx, 0.0), yaw * 0.25) - np.array([0, T * (2 * i + 1) + 0.02 * i, 0])
            ds.append(box(l, (0, 0, 0), (8.4, T, 5.6), T * 0.92) + 0.06 * (P.fbm(q[:, 0] * 2, q[:, 1] * 2, q[:, 2] * 2, 2) - 0.5))
        return np.stack(ds)

    def sdf(q):
        return parts(q).min(0) * 0.9

    def albedo(q, n):
        ds = parts(q)
        i = ds.argmin(0)
        base = np.array([t[2] for t in TOWELS])[i]
        x = q[:, 0]
        terry = 0.08 * (P.fbm(q[:, 0] * 6, q[:, 1] * 6, q[:, 2] * 6, 2) - 0.5)
        hem = (np.abs(np.abs(x) - 6.6) < 0.55)
        return np.where(hem, base - 0.32, base + terry)

    return sdf, albedo, 18.0


def type_kitchenware():
    PC = np.array([-2.5, 0.0, 2.5])
    PL = np.array([-5.5, 0.0, -8.8])

    def pan(q):
        outer = cyl(q, PC[0], PC[2], 6.6, 0, 7.2, 0.5)
        inner = cyl(q, PC[0], PC[2], 6.2, 0.6, 9.0, 0.3)
        handle = seg(q, PC + np.array([6.3, 6.0, -2.0]), PC + np.array([14.0, 7.4, -7.0]), 0.62) - 0.12
        return np.minimum(np.maximum(outer, -inner), handle)

    def plate(q):
        l = q - PL
        rho = np.hypot(l[:, 0], l[:, 2])
        top = 0.5 + 0.55 * ss(4.8, 8.6, rho)
        return np.maximum.reduce([rho - 8.8, (l[:, 1] - top) * 0.8, 0.15 - l[:, 1]]) - 0.06

    def sdf(q):
        return np.minimum(pan(q), plate(q))

    def albedo(q, n):
        ispl = plate(q) < pan(q)
        rho = np.hypot(q[:, 0] - PL[0], q[:, 2] - PL[2])
        a = np.full(len(q), 0.58)
        rhop = np.hypot(q[:, 0] - PC[0], q[:, 2] - PC[2])
        a = np.where((rhop < 6.25) & (q[:, 1] < 6.9), 0.4, a)  # pan interior
        a = np.where(np.linalg.norm(q - (PC + np.array([10.0, 6.7, -4.5])), axis=-1) < 4.6, 0.18, a)  # handle
        a = np.where(ispl, np.where(np.abs(rho - 7.4) < 0.3, 0.4, 0.93), a)
        return a

    def spec(q, n):
        return np.where(plate(q) < pan(q), 0.5, 1.2)

    return sdf, albedo, 25.0, spec


def type_appliance():
    """Small electricals: an iron on its soleplate, its flex running to a three-pin plug lying
    pins-up, and a pear light bulb on its side."""
    BULB_C = np.array([-9.5, 3.0, 8.5])
    BULB_D = P.nrm(np.array([0.8, -0.26, 0.5]))

    def parts(q):
        l = scr(q, -1.0, -3.0, 0.12)
        u, y, v = l[:, 0], l[:, 1], l[:, 2]
        f = np.clip((u + 12.0) / 23.0, 0, 1)
        w = 5.6 * f ** 0.55 + 0.05
        d2 = np.maximum(np.abs(v) - w, np.maximum(-12.0 - u, u - 11.0)) * 0.75
        sole = np.maximum(d2, np.abs(y - 0.6) - 0.6)
        top = 1.2 + 4.4 * ss(-12.0, -2.0, u) - 1.8 * (v / (w + 0.3)) ** 2
        shell = np.maximum(d2 + 0.3, (y - top) * 0.7)
        handle = np.minimum.reduce([cap(l, (-5.5, 4.0, 0), (-2.8, 10.6, 0), 1.25), cap(l, (-2.8, 10.6, 0), (7.8, 11.3, 0), 1.4), cap(l, (7.8, 11.3, 0), (10.0, 4.2, 0), 1.3)])
        body = smin(shell, handle, 1.0)
        pts = [(11.0, 3.0, 0.0), (14.5, 0.45, 1.5), (16.5, 0.45, 6.0), (13.8, 0.45, 9.8), (9.0, 0.45, 11.0)]
        flex = np.minimum.reduce([cap(l, pts[i], pts[i + 1], 0.45) for i in range(len(pts) - 1)])
        plug = box(l, (5.8, 1.5, 11.0), (3.0, 1.5, 2.5), 0.6)
        pins = np.minimum.reduce([
            box(l, (4.3, 3.6, 11.0), (0.3, 0.9, 0.55), 0.05),
            box(l, (6.9, 3.6, 9.8), (0.55, 0.9, 0.3), 0.05),
            box(l, (6.9, 3.6, 12.2), (0.55, 0.9, 0.3), 0.05),
        ])
        b = l - BULB_C
        t = b @ BULB_D
        rho = np.linalg.norm(b - t[:, None] * BULB_D[None, :], axis=-1)
        globe = np.linalg.norm(b, axis=-1) - 3.0
        neck = np.maximum((rho - (2.5 - 1.15 * np.clip((t - 1.6) / 3.0, 0, 1))) * 0.9, np.maximum(1.0 - t, t - 4.8))
        glass = smin(globe, neck, 0.6)
        screw = np.maximum((rho - 1.38 - 0.08 * np.cos(TAU * t / 0.55)) * 0.9, np.maximum(4.6 - t, t - 6.9))
        tip = np.linalg.norm(b - BULB_D * 7.0, axis=-1) - 0.6
        return sole, body, flex, np.minimum(plug, pins), glass, np.minimum(screw, tip), l, t, pins

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:6]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:6]).argmin(0)
        l, t, pins = ps[6], ps[7], ps[8]
        a = np.array([0.58, 0.86, 0.22, 0.9, 0.92, 0.5])[i]
        a = np.where((i == 1) & (l[:, 1] > 8.5), 0.3, a)  # handle grip
        a = np.where((i == 1) & (np.hypot(l[:, 0] + 1.0, l[:, 2]) < 1.6) & (l[:, 1] > 5.0) & (l[:, 1] < 8.5), 0.35, a)  # dial
        a = np.where((i == 3) & (pins < 0.05), 0.5, a)
        a = np.where((i == 5) & (np.mod(t, 0.55) < 0.14), 0.3, a)  # screw threads
        a = np.where((i == 5) & (t > 6.85), 0.2, a)
        return a

    def spec(q, n):
        ps = parts(q)
        i = np.stack(ps[:6]).argmin(0)
        return np.array([1.2, 0.5, 0.2, 0.3, 1.6, 0.9])[i]

    return sdf, albedo, 30.0, spec


def type_whitegoods():
    """Large appliances: a fridge-freezer beside a freestanding cooker."""
    FR = (-34.0, -10.0, -0.42)
    CK = (33.0, 6.0, -0.42)

    def parts(q):
        lf = scr(q, *FR)
        fridge = box(lf, (0, 90, 0), (30, 90, 31), 2.5)
        fh = np.minimum(box(lf, (-24, 140, 32.8), (1.2, 17, 1.4), 0.6), box(lf, (-24, 97, 32.8), (1.2, 13, 1.4), 0.6))
        lc = scr(q, *CK)
        cooker = box(lc, (0, 45, 0), (30, 45, 30), 1.5)
        rings = np.minimum.reduce([cyl(lc, x, z, r, 89.0, 90.7, 0.3) for x, z, r in ((-13.5, -12, 8.0), (13.5, -12, 6.5), (-13.5, 12, 6.5), (13.5, 12, 8.0))])
        knobs = np.minimum.reduce([seg(lc, (x, 83.0, 29.0), (x, 83.0, 32.4), 1.7) for x in (-21.0, -8.0, 8.0, 21.0)])
        handle = np.minimum.reduce([seg(lc, (-23, 71.5, 33.4), (23, 71.5, 33.4), 1.0)] + [seg(lc, (x, 71.5, 29.5), (x, 71.5, 33.4), 0.7) for x in (-21, 21)])
        return fridge, fh, cooker, rings, knobs, handle, lf, lc

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:6]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:6]).argmin(0)
        lf, lc = ps[6], ps[7]
        a = np.array([0.9, 0.42, 0.9, 0.16, 0.25, 0.42])[i]
        ff = (i == 0) & (lf[:, 2] > 30.5)
        a = np.where(ff & (np.abs(lf[:, 1] - 117) < 0.7), 0.2, a)  # door gap
        a = np.where((i == 0) & (lf[:, 1] < 6.0), 0.3, a)  # plinth
        cf = (i == 2) & (lc[:, 2] > 29.5)
        a = np.where(cf & (lc[:, 1] > 77) & (lc[:, 1] < 89), 0.55, a)  # control strip
        a = np.where(cf & (np.abs(lc[:, 1] - 76.0) < 0.5), 0.25, a)
        a = np.where(cf & (lc[:, 1] > 28) & (lc[:, 1] < 64) & (np.abs(lc[:, 0]) < 21), 0.14, a)  # oven window
        a = np.where(cf & (np.abs(lc[:, 1] - 16.0) < 0.5), 0.25, a)  # drawer line
        a = np.where(cf & (lc[:, 1] < 4.0), 0.3, a)
        top = (i == 2) & (lc[:, 1] > 89.5)
        a = np.where(top, 0.8, a)
        return a

    def spec(q, n):
        return np.full(len(q), 0.7)

    return sdf, albedo, 120.0, spec



def type_chair():
    # modelled in cm at full size; drawn at a fixed scale (see SCALE_OVERRIDE)
    def parts(q):
        return chair_parts(q)

    def sdf(q):
        seat, frame = parts(q)
        return np.minimum(seat, frame)

    def albedo(q, n):
        seat, frame = parts(q)
        grain = 0.08 * (np.mod(q[:, 0] * 0.5 + 2 * P.fbm(q[:, 0] * 0.1, q[:, 1] * 0.02, q[:, 2] * 0.1, 2), 1) < 0.3)
        a = np.where(seat < frame, 0.6 - grain, 0.5)
        return a

    return sdf, albedo, 90.0


def type_tools():
    """DIY and trades: a cordless drill on its battery, a paint tin with a brush across the lid."""

    def parts(q):
        d = scr(q, -6.0, -3.0, 0.0)
        battery = box(d, (2.0, 2.4, 0), (5.2, 2.4, 3.8), 0.8)
        grip = cap(d, (2.3, 5.0, 0), (0.6, 13.5, 0), 2.0)
        housing = smin(cap(d, (-4.5, 17.0, 0), (6.5, 17.0, 0), 3.5), grip, 0.8)
        trigger = box(d, (-1.4, 13.0, 0), (0.7, 1.3, 0.9), 0.4)
        chuck = cone(d, (-4.8, 17.0, 0), (-9.0, 17.0, 0), 2.3, 1.3)[0]
        bit = seg(d, (-8.8, 17.0, 0), (-15.0, 17.0, 0), 0.38)
        drill = np.minimum.reduce([battery, housing, trigger])
        t = scr(q, 11.0, 6.0, 0.0)
        tin = cyl(t, 0, 0, 7.5, 0, 10.6, 0.4)
        rimr = np.hypot(np.hypot(t[:, 0], t[:, 2]) - 7.0, t[:, 1] - 10.6) - 0.45
        bristles = box(t, (-3.0, 11.6, 0), (2.8, 0.7, 2.6), 0.25)
        ferrule = box(t, (0.6, 11.6, 0), (1.0, 0.85, 2.7), 0.25)
        handle = box(t, (7.0, 11.7, 0), (5.6, 0.6, 1.3), 0.55)
        return drill, chuck, bit, np.minimum(tin, rimr), bristles, ferrule, handle, d, t

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:7]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:7]).argmin(0)
        d, t = ps[7], ps[8]
        a = np.array([0.32, 0.5, 0.62, 0.62, 0.3, 0.7, 0.55])[i]
        a = np.where((i == 0) & (d[:, 1] < 4.8), 0.2, a)  # battery pack
        a = np.where((i == 0) & (d[:, 1] > 6) & (d[:, 1] < 14.5), 0.14, a)  # rubber grip
        a = np.where((i == 0) & (d[:, 0] > 3.5) & (d[:, 1] > 14.0) & (np.mod(d[:, 0], 0.9) < 0.3), 0.15, a)  # vents
        a = np.where((i == 1) & (np.mod(d[:, 0], 0.7) < 0.2), 0.3, a)  # chuck ribs
        a = np.where((i == 2) & (np.mod(d[:, 0] + np.arctan2(d[:, 2], d[:, 1] - 17.0) * 0.25, 0.8) < 0.3), 0.3, a)  # flutes
        lab = (i == 3) & (t[:, 1] > 1.8) & (t[:, 1] < 8.6)
        a = np.where(lab, 0.9, a)
        a = np.where(lab & (t[:, 1] > 3.0) & (t[:, 1] < 6.0) & side_toward_cam(n, 0.6), 0.3, a)  # colour swatch, no lettering
        a = np.where((i == 3) & (t[:, 1] > 10.4) & (np.hypot(t[:, 0], t[:, 2]) > 6.4), 0.4, a)  # rim
        a = np.where((i == 4) & (np.mod(t[:, 2] * 3.0, 1) < 0.3), 0.18, a)
        return a

    def spec(q, n):
        ps = parts(q)
        i = np.stack(ps[:7]).argmin(0)
        return np.array([0.6, 1.2, 1.4, 1.0, 0.1, 1.2, 0.4])[i]

    return sdf, albedo, 30.0, spec


COINS = [(7.6, 4.2, 0.0), (7.6, 4.2, 0.27), (7.7, 4.15, 0.54), (10.4, 2.0, 0.0)]


def type_ticket():
    """Fares and fees: a till receipt curling off the table, a card ticket and a few plain coins."""

    def receipt_lift(u):
        return 0.05 + 2.6 * np.clip((u - 2.0) / 9.0, 0, 1) ** 2

    def parts(q):
        r = scr(q, -2.0, -1.0, 0.3)
        u, y, v = r[:, 0], r[:, 1], r[:, 2]
        zig = -11.0 + 0.3 * np.abs(np.mod(v * 1.6, 1.0) - 0.5)
        receipt = np.maximum.reduce([np.abs(y - receipt_lift(u)) - 0.05, zig - u, u - 11.0, np.abs(v) - 3.4]) * 0.6
        k = scr(q, 3.0, 4.6, -0.35)
        ku, kv = k[:, 0], k[:, 2]
        notch = np.minimum(np.hypot(ku - 2.6, kv - 2.6), np.hypot(ku - 2.6, kv + 2.6)) - 0.3
        card = np.maximum.reduce([np.abs(k[:, 1] - 0.05) - 0.06, np.abs(ku) - 5.6, np.abs(kv) - 2.6, -notch]) * 0.7
        c = scr(q, 0.0, 0.0, 0.0)
        coins = np.minimum.reduce([cyl(c, x, z, 1.7, y0 + 0.12, y0 + 0.4, 0.06) for x, z, y0 in COINS])
        return receipt, card, coins, r, k, c

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:3]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        r, k, c = ps[3], ps[4], ps[5]
        u, v = r[:, 0], r[:, 1] * 0 + r[:, 2]
        row = np.floor(u / 0.95)
        end = -2.4 + 3.6 * P.h3(row, row * 0.3, 1.7)
        lines = (u > -9.6) & (u < 9.6) & (np.mod(u, 0.95) < 0.36) & (v > -2.7) & (v < end)
        price = (u > -9.6) & (u < 9.6) & (np.mod(u, 0.95) < 0.36) & (v > 1.6) & (v < 2.7) & (P.h3(row, 2.1, 0.4) > 0.35)
        rule = (np.abs(u - 4.3) < 0.1) & (np.abs(v) < 2.9)
        total = (u > 4.8) & (u < 5.6) & (np.abs(v) < 2.7)
        ra = np.where(lines | price, 0.45, 0.96)
        ra = np.where(rule, 0.3, ra)
        ra = np.where(total, 0.22, ra)
        ku, kv = k[:, 0], k[:, 2]
        band = kv < -0.9
        perf = (np.abs(ku - 2.6) < 0.09) & (np.mod(kv, 0.5) < 0.25)
        kl = (ku > -4.8) & (ku < 1.6) & (kv > -1.0) & (kv < 1.9) & (np.mod(kv + 1.0, 0.75) < 0.3)
        ka = np.where(band, 0.3, np.where(perf, 0.25, np.where(kl, 0.5, 0.94)))
        ca = np.where(c[:, 1] > 0.3, np.where(n[:, 1] > 0.8, 0.4, 0.25), 0.25)
        return np.where(i == 0, ra, np.where(i == 1, ka, ca))

    def spec(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        return np.where(i == 2, 1.4, 0.1)

    return sdf, albedo, 26.0, spec



def type_bike():
    # modelled in cm at full size, drawn at a fixed scale; tubes thickened so it reads small
    YAW = math.atan2(CAM_DIR[2], CAM_DIR[0]) + math.radians(12)
    RW, TYRE = 33.0, 4.0
    BB = (0.0, 32.0)
    SC = (-13.0, 80.0)
    HT, HB = (42.0, 84.0), (46.0, 68.0)
    RA, FA = (-53.0, RW + TYRE), (55.0, RW + TYRE)

    def lq(q):
        return roty(q, (0.0, 0.0), YAW)

    def wheel(l, cx, cy):
        x, y, z = l[:, 0] - cx, l[:, 1] - cy, l[:, 2]
        r = np.hypot(x, y)
        tyre = np.hypot(r - RW, z) - TYRE
        th = np.arctan2(y, x)
        step = TAU / 12
        dth = th - np.round(th / step) * step
        spokes = np.maximum(np.hypot(r * np.sin(dth), z) - 0.9, r - RW)
        hub = seg(l, (cx, cy, -4), (cx, cy, 4), 2.6)
        return np.minimum.reduce([tyre, spokes, hub])

    def parts(l):
        def t(a, b, r):
            return seg(l, (a[0], a[1], 0), (b[0], b[1], 0), r)

        wheels = np.minimum(wheel(l, *RA), wheel(l, *FA))
        frame = np.minimum.reduce([t(BB, SC, 2.8), t(SC, HT, 2.6), t(BB, HB, 3.0), t(HB, HT, 3.1), t(BB, RA, 2.0), t(SC, RA, 1.8), t(HB, FA, 2.2)])
        post = t(SC, (-16.0, 92.0), 1.8)
        saddle = ellipsoid(l - np.array([-14.0, 94.5, 0.0]), (12.0, 2.6, 5.5))
        stem = t(HT, (38.0, 93.0), 1.8)
        bars = seg(l, (40.0, 93.0, -22.0), (40.0, 93.0, 22.0), 1.7)
        ring = np.hypot(np.hypot(l[:, 0] - BB[0], l[:, 1] - BB[1]) - 10.0, l[:, 2] + 5.0) - 1.2
        crank = seg(l, (BB[0], BB[1], -7.0), (BB[0] + 7.0, BB[1] - 15.0, -7.0), 1.4)
        pedal = box(l, (BB[0] + 7.0, BB[1] - 15.0, -11.0), (4.5, 1.2, 3.5), 0.5)
        stand = seg(l, (-14.0, 30.0, 4.0), (-24.0, 0.8, 16.0), 1.4)
        return wheels, np.minimum.reduce([frame, post, stem, bars, crank, stand]), saddle, np.minimum(ring, pedal)

    def sdf(q):
        return np.minimum.reduce(list(parts(lq(q))))

    def albedo(q, n):
        l = lq(q)
        ps = np.stack(parts(l))
        i = ps.argmin(0)
        a = np.array([0.2, 0.5, 0.18, 0.3])[i]
        # tyre tread dark, rim lighter
        for cx, cy in (RA, FA):
            r = np.hypot(l[:, 0] - cx, l[:, 1] - cy)
            a = np.where((i == 0) & (np.abs(r - RW) < 2.2) & (r < RW - 1.0), 0.65, a)
            a = np.where((i == 0) & (r < RW - 3.5), 0.55, a)
        return a

    return sdf, albedo, 170.0, glass_spec(0.6)


def type_car():
    # modelled in decimetres (a 4 m hatchback is 40 long), front at −x
    WX = (-11.2, 10.8)

    def parts(q):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        body = box(q, (-0.6, 4.9, 0), (16.6, 3.3, 8.4), 2.2)
        arches = np.minimum.reduce([seg(q, (wx, 3.3, -9.5), (wx, 3.3, 9.5), 4.0) for wx in WX])
        body = np.maximum(body, -arches)
        cab = box(q, (3.0, 10.0, 0), (12.2, 3.2, 7.3), 1.9)
        ws = (-(x + 7.4)) * 0.72 + (y - 7.6) * 0.69  # raked windscreen
        rh = (x - 15.6) * 0.97 + (y - 7.6) * 0.24  # near-upright hatch
        cab = np.maximum.reduce([cab, ws, rh])
        shell = smin(body, cab, 0.7)
        wheels = np.minimum.reduce([seg(q, (wx, 3.3, sz * 8.4), (wx, 3.3, sz * 6.5), 3.3) for wx in WX for sz in (-1, 1)]) - 0.15
        return shell, wheels

    def sdf(q):
        shell, wheels = parts(q)
        return np.minimum(shell, wheels)

    def albedo(q, n):
        shell, wheels = parts(q)
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        a = np.full(len(q), 0.74)
        glass = (y > 8.4) & (y < 12.6) & (n[:, 1] < 0.85)
        pillar = ((np.abs(x - 1.0) < 0.55) | (np.abs(x - 10.4) < 0.9)) & (np.abs(n[:, 2]) > 0.6)
        a = np.where(glass & ~pillar, 0.14, a)
        front = x < -16.6
        lamps = front & (np.abs(z) > 4.3) & (np.abs(z) < 7.4) & (np.abs(y - 6.1) < 0.9)
        grille = front & (np.abs(z) < 3.6) & (np.abs(y - 4.7) < 0.8)
        a = np.where(lamps, 0.95, np.where(grille, 0.18, a))
        a = np.where((y < 2.9) & (shell < wheels), 0.35, a)  # bumpers, sills
        a = np.where((np.abs(x + 2.0) < 0.12) & (y > 2.8) & (y < 8.2) & (np.abs(n[:, 2]) > 0.6), 0.3, a)  # door line
        a = np.where((np.abs(x - 0.0) < 0.9) & (np.abs(y - 7.2) < 0.2) & (np.abs(n[:, 2]) > 0.6), 0.25, a)  # handle
        wh = wheels < shell
        hub = np.hypot(x - np.where(x < 0, WX[0], WX[1]), y - 3.3) < 1.9
        a = np.where(wh, np.where(hub & (np.abs(n[:, 2]) > 0.8), 0.62, 0.12), a)
        return a

    def spec(q, n):
        return np.where(q[:, 1] > 8.4, 1.2, 0.8)

    return sdf, albedo, 40.0, spec



def type_bed():
    """A double bed: panelled headboard, two pillows, duvet turned down over the mattress."""
    T = -0.62

    def parts(q):
        l = scr(q, 0.0, 0.0, T)
        frame = box(l, (0, 21, 0), (74, 12, 102), 2.5)
        legs = np.minimum.reduce([box(l, (sx * 68, 5, sz * 96), (4, 5, 4), 0.6) for sx in (-1, 1) for sz in (-1, 1)])
        mattress = box(l, (0, 42, 1), (71, 9, 98), 6)
        wob = 0.5 * (P.fbm(l[:, 0] * 0.06, l[:, 1] * 0.06, l[:, 2] * 0.06, 2) - 0.5)
        duvet = smin(box(l, (0, 45, 26), (75, 11, 77), 8), seg(l, (-74, 55, -50), (74, 55, -50), 5.5), 2.0) + wob
        pillows = np.minimum.reduce([ellipsoid(l - np.array([sx * 35, 56, -82]), (31, 7.5, 15)) for sx in (-1, 1)])
        head = box(l, (0, 64, -104), (76, 44, 4), 3)
        return np.minimum(frame, legs), mattress, duvet, pillows, head, l

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:5]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:5]).argmin(0)
        l = ps[5]
        a = np.array([0.42, 0.8, 0.9, 0.96, 0.42])[i]
        a = np.where((i == 0) & (l[:, 1] < 9.5), 0.25, a)
        a = np.where((i == 0) | (i == 4), a - grain(l, 0.12), a)
        a = np.where((i == 4) & (np.abs(np.mod(l[:, 0] + 76, 30.4) - 15.2) > 14.4), 0.2, a)  # headboard panels
        a = np.where((i == 2) & (np.abs(l[:, 2] - 40) < 0.6) & (l[:, 1] > 50), 0.7, a)  # duvet stitch line
        return a

    return sdf, albedo, 200.0


def type_table():
    """A dining table with a chair drawn up at one end."""
    T = -0.42

    def parts(q):
        l = scr(q, -8.0, 0.0, T)
        top = box(l, (0, 74, 0), (78, 2.4, 44), 0.8)
        apron = box(l, (0, 65.5, 0), (71, 6, 37), 0.4)
        legs = np.minimum.reduce([box(l, (sx * 71, 36, sz * 37), (3.6, 36, 3.6), 0.5) for sx in (-1, 1) for sz in (-1, 1)])
        c = roty(l, (96.0, 6.0), math.pi / 2)
        seat, frame = chair_parts(c)
        return top, np.minimum(apron, legs), seat, frame, l, c

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:4]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:4]).argmin(0)
        l, c = ps[4], ps[5]
        a = np.array([0.6, 0.42, 0.6, 0.48])[i]
        a = np.where(i == 0, a - grain(l, 0.15), a)
        a = np.where(i == 2, a - grain(c, 0.5), a)
        return a

    return sdf, albedo, 180.0


def type_cabinet():
    """Case furniture: a chest of drawers, bar handles, a top that overhangs."""
    T = -0.5

    def parts(q):
        l = scr(q, 0.0, 0.0, T)
        carcass = box(l, (0, 46, 0), (40, 40, 22), 0.8)
        grooves = np.minimum.reduce([box(l, (0, yy, 22), (38.4, 0.5, 1.2), 0.1) for yy in (6.5, 26, 46, 66)] + [box(l, (0, 76, 22), (0.5, 10, 1.2), 0.1)])
        carcass = np.maximum(carcass, -grooves)
        top = box(l, (0, 87.4, 0.6), (42, 1.6, 23.6), 0.6)
        feet = np.minimum.reduce([box(l, (sx * 35, 3, sz * 17), (3, 3, 3), 0.5) for sx in (-1, 1) for sz in (-1, 1)])
        handles = np.minimum.reduce([box(l, (0, yy, 23.0), (8, 0.9, 1.0), 0.5) for yy in (16, 36, 56)] + [box(l, (sx * 19, 76, 23.0), (5.5, 0.9, 1.0), 0.5) for sx in (-1, 1)])
        return np.minimum.reduce([carcass, top, feet]), handles, l, grooves

    def sdf(q):
        ps = parts(q)
        return np.minimum(ps[0], ps[1])

    def albedo(q, n):
        body, handles, l, grooves = parts(q)
        a = np.where(handles < body, 0.2, 0.62 - grain(l, 0.25))
        a = np.where((handles >= body) & (grooves < 0.25), 0.15, a)
        a = np.where((handles >= body) & (l[:, 1] < 6.2), 0.3, a)
        return a

    return sdf, albedo, 95.0


def type_sofa():
    """A two-seat settee: rolled arms, two seat and two back cushions, short legs."""
    T = -0.42

    def parts(q):
        l = scr(q, 0.0, 0.0, T)
        base = box(l, (0, 24, 2), (80, 13, 40), 4)
        legs = np.minimum.reduce([box(l, (sx * 74, 5.5, sz * 35), (2.5, 5.5, 2.5), 0.6) for sx in (-1, 1) for sz in (-1, 1)])
        seats = np.minimum.reduce([box(l, (sx * 37.5, 43, 9), (36.5, 6.5, 33), 5) for sx in (-1, 1)])
        back = box(l, (0, 58, -31), (78, 25, 10), 6)
        backc = np.minimum.reduce([box(l, (sx * 37.5, 60, -18), (36, 17, 7), 6.5) for sx in (-1, 1)])
        arms = np.minimum.reduce([box(l, (sx * 80, 44, 1), (10, 21, 42), 8) for sx in (-1, 1)])
        return np.minimum.reduce([base, back, arms]), legs, np.minimum(seats, backc), l

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:3]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        l = ps[3]
        weave = 0.05 * (np.mod(l[:, 0] * 0.8 + l[:, 1] * 0.8, 1) < 0.5)
        a = np.array([0.46, 0.2, 0.58])[i] - weave
        return a

    return sdf, albedo, 170.0


def type_lamp():
    """Homeware: a table lamp with a drum shade and a framed picture on a stand."""

    def parts(q):
        l = scr(q, -7.0, -5.0, 0.0)

        def jar(y):
            t = np.clip(y / 27.0, 0, 1)
            return 3.8 + 5.6 * np.sin(math.pi * t) ** 0.7

        base = lathe(l, 0, 0, jar, 0, 27.0) - 0.2
        stem = cyl(l, 0, 0, 0.9, 26.0, 37.0, 0.2)
        rho = np.hypot(l[:, 0], l[:, 2])
        sr = 16.0 - 5.0 * np.clip((l[:, 1] - 36.0) / 22.0, 0, 1)
        shade = np.maximum((np.abs(rho - sr) - 0.35) * 0.9, np.maximum(36.0 - l[:, 1], l[:, 1] - 58.0))
        f = scr(q, 15.0, 9.0, -0.4)
        pr = rotx(f, 0.26)
        board = box(pr, (0, 10, 0), (8, 10, 0.8), 0.3)
        return np.minimum(base, stem), shade, board, l, pr

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:3]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        l, pr = ps[3], ps[4]
        a = np.array([0.5, 0.82, 0.3])[i]
        a = np.where((i == 0) & (l[:, 1] < 1.5), 0.25, a)
        a = np.where((i == 1) & ((np.abs(l[:, 1] - 36.8) < 0.6) | (np.abs(l[:, 1] - 57.2) < 0.6)), 0.4, a)  # shade trims
        x, y = pr[:, 0], pr[:, 1]
        front = (i == 2) & (pr[:, 2] > 0.4)
        mount = front & (np.abs(x) < 6.5) & (y > 2.0) & (y < 18.0)
        pic = front & (np.abs(x) < 4.6) & (y > 4.2) & (y < 15.8)
        hill = y < 8.0 + 1.6 * np.sin(x * 0.7 + 1.0)
        a = np.where(mount, 0.94, a)
        a = np.where(pic, np.where(hill, 0.3, 0.7), a)
        return a

    def spec(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        return np.where(i == 0, 1.2, 0.2)

    return sdf, albedo, 50.0, spec


def type_stationery():
    """Stationery: a wrapped ream of printer paper, a ballpoint pen across it, a roll of tape."""

    def parts(q):
        l = scr(q, -3.0, -1.0, -0.35)
        ream = box(l, (0, 2.6, 0), (15, 2.6, 10.6), 0.25)
        a0, a1 = np.array([-10.0, 5.95, -2.5]), np.array([5.0, 5.95, 4.0])
        pen = cap(l, a0, a1, 0.55)
        tipc = cone(l, a0, a0 + P.nrm(a0 - a1) * 1.8, 0.5, 0.1)[0]
        capd = cap(l, a1 - P.nrm(a1 - a0) * 0.2, a1 + P.nrm(a1 - a0) * 4.5, 0.66)
        clip = box(roty(l, (4.0, 5.0), -math.atan2(a1[2] - a0[2], a1[0] - a0[0])), (2.0, 6.75, 0.0), (2.4, 0.18, 0.3), 0.1)
        t = scr(q, 13.0, 8.0, 0.0)
        rho = np.hypot(t[:, 0], t[:, 2])
        tape = np.maximum(np.abs(rho - 3.7) - 1.0, np.abs(t[:, 1] - 0.95) - 0.95)
        return ream, np.minimum.reduce([pen, tipc]), np.minimum(capd, clip), tape, l, rho, t

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:4]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:4]).argmin(0)
        l, rho, t = ps[4], ps[5], ps[6]
        a = np.array([0.92, 0.62, 0.22, 0.55])[i]
        side = (i == 0) & (np.abs(n[:, 1]) < 0.5)
        a = np.where(side & (np.mod(l[:, 1], 0.3) < 0.1), 0.7, a)  # sheet edges
        top = (i == 0) & (n[:, 1] >= 0.5)
        a = np.where(top & (np.abs(l[:, 0] + 6.0) < 2.6), 0.4, a)  # wrapper band, no lettering
        a = np.where((i == 3) & (rho < 3.1), 0.82, a)  # card core
        a = np.where((i == 3) & (rho >= 3.1) & (n[:, 1] > 0.6) & (np.mod(rho, 0.18) < 0.06), 0.4, a)
        return a

    def spec(q, n):
        ps = parts(q)
        i = np.stack(ps[:4]).argmin(0)
        return np.array([0.1, 0.8, 0.9, 1.4])[i]

    return sdf, albedo, 32.0, spec


COAL = [(-4.0, 36.5, -2.0, 3.0), (2.0, 37.5, 1.0, 3.3), (6.5, 35.8, -3.0, 2.6), (-7.0, 35.5, 3.0, 2.5), (0.5, 39.0, -3.5, 2.6),
        (-2.0, 36.5, 4.5, 2.5), (8.0, 35.0, 3.5, 2.3), (-9.0, 35.2, -3.5, 2.2), (-1.0, 40.5, 1.5, 2.2), (4.0, 39.0, -1.0, 2.0)]
SPILT = [(-4.0, 1.3, 15.0, 1.9), (2.5, 1.2, 17.0, 1.7), (-9.5, 1.1, 13.0, 1.5), (7.0, 1.0, 14.0, 1.4), (-0.5, 0.9, 19.5, 1.2)]


def type_fuel():
    """Home fuel: an open sack heaped with coal, lumps spilt in front, a fuel can beside it."""

    def lumps(q, spec_list):
        """Angular lumps: rounded blocks at random attitudes, so the coal breaks into facets."""
        d = np.full(len(q), 1e9)
        for k, (x, y, z, r) in enumerate(spec_list):
            lq = rotx(roty(q, (x, z), 1.7 * k + 0.4) - np.array([0, y, 0]), 0.9 * k + 0.3)
            d = np.minimum(d, box(lq, (0, 0, 0), (r, 0.72 * r, 0.86 * r), 0.18 * r))
        return d

    def parts(q):
        l = scr(q, -9.0, -3.0, -0.25)
        wr = 0.6 * (P.fbm(l[:, 0] * 0.18, l[:, 1] * 0.18, l[:, 2] * 0.18, 2) - 0.5)
        outer = box(l, (0, 18.5, 0), (14, 18.5, 10), 6)
        sack = np.maximum(outer + wr, l[:, 1] - 35.0)
        sack = np.maximum(sack, -box(l, (0, 36, 0), (12.6, 4, 8.6), 5.0))
        lip = box(l, (0, 34.5, 0), (14.6, 1.4, 10.6), 1.4) + wr
        lip = np.maximum(lip, -box(l, (0, 36, 0), (12.4, 4, 8.4), 5.0))
        coal = np.minimum(lumps(l, COAL), lumps(l, SPILT))
        j = scr(q, 17.0, 3.0, -0.55)
        can = box(j, (0, 23, 0), (17, 23, 8), 2.0)
        hdl = np.minimum.reduce([cap(j, (x, 45.0, 0), (x, 53.0, 0), 1.5) for x in (-11.0, -4.0, 3.0)] + [cap(j, (-11.0, 53.0, 0), (3.0, 53.0, 0), 1.7)])
        spout = cyl(j, 11.5, 0.0, 3.2, 44.0, 52.0, 0.5)
        return np.minimum(sack, lip), coal, np.minimum.reduce([can, hdl, spout]), l, j

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:3]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        l, j = ps[3], ps[4]
        weave = 0.08 * ((np.mod(l[:, 0] * 2.2, 1) < 0.35) ^ (np.mod(l[:, 1] * 2.2, 1) < 0.35))
        a = np.array([0.64, 0.1, 0.42])[i]
        a = np.where(i == 0, a - weave, a)
        face = (i == 2) & (j[:, 2] > 7.5) & (j[:, 1] > 4) & (j[:, 1] < 42) & (np.abs(j[:, 0]) < 14)
        cross = (np.abs(np.abs(j[:, 0]) - (j[:, 1] - 23.0) * 0.0 - np.abs(j[:, 1] - 23.0) * 0.72) < 0.9)
        a = np.where(face & cross, 0.22, a)  # pressed X, no lettering
        a = np.where((i == 2) & (j[:, 1] > 44.5), 0.25, a)
        return a

    def spec(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        return np.array([0.1, 1.6, 0.6])[i]

    return sdf, albedo, 55.0, spec


def type_cleaning():
    """Cleaning: a bucket of water with its wire handle, a trigger spray bottle and a sponge."""

    def R(y):
        return 11.5 + 2.6 * np.clip(y / 24.0, 0, 1)

    def parts(q):
        b = scr(q, -7.0, -3.0, 0.0)
        y = b[:, 1]
        rho = np.hypot(b[:, 0], b[:, 2])
        outer = lathe(b, 0, 0, R, 0, 24.0)
        inner = lathe(b, 0, 0, lambda yy: R(yy) - 0.6, 1.0, 40.0)
        bucket = np.minimum(np.maximum(outer, -inner), np.hypot(rho - R(24.0), y - 24.0) - 0.6)
        water = np.maximum(rho - (R(14.0) - 0.5), y - 14.0)
        hx = b[:, 0]
        handle = np.maximum(np.hypot(np.hypot(hx, y - 22.0) - 14.4, b[:, 2]) - 0.35, 22.0 - y)
        hh = cap(b, (-3.5, 36.4, 0), (3.5, 36.4, 0), 1.0)
        s = scr(q, 12.0, 6.0, -0.4)
        sb = box(s, (0, 9.0, 0), (4.4, 9.0, 2.8), 2.2)
        neck = cyl(s, 0, 0, 1.3, 17.5, 20.5, 0.2)
        head = box(s, (0.8, 22.4, 0), (3.4, 2.2, 1.5), 0.9)
        nozzle = seg(s, (-2.0, 23.0, 0), (-4.3, 23.0, 0), 0.75)
        trig = box(s, (-1.7, 19.2, 0), (0.55, 1.8, 0.9), 0.45)
        spray = np.minimum.reduce([sb, neck, head, nozzle, trig])
        g = scr(q, 1.0, 14.0, 0.35)
        sponge = box(g, (0, 2.2, 0), (6.0, 2.2, 3.8), 0.9)
        return bucket, water, np.minimum(handle, hh), spray, sponge, b, s, g

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:5]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:5]).argmin(0)
        b, s, g = ps[5], ps[6], ps[7]
        a = np.array([0.58, 0.38, 0.3, 0.86, 0.74])[i]
        a = np.where((i == 1) & dots(b, 1.2, 0.6, 0.35), 0.85, a)  # suds
        a = np.where((i == 3) & (s[:, 1] > 17.4), 0.3, a)  # trigger head
        a = np.where((i == 3) & (s[:, 1] > 6.0) & (s[:, 1] < 12.0) & (s[:, 2] > 2.0), 0.45, a)  # label band
        a = np.where((i == 4) & (g[:, 1] > 3.0), 0.25 + 0.1 * speck(g, 3.0, 0.5), a)  # scourer
        a = np.where((i == 4) & (g[:, 1] <= 3.0) & dots(g, 2.4, 0.4, 0.3), 0.5, a)  # pores
        return a

    def spec(q, n):
        ps = parts(q)
        i = np.stack(ps[:5]).argmin(0)
        return np.array([0.7, 1.4, 0.8, 0.7, 0.0])[i]

    return sdf, albedo, 36.0, spec


def type_garage():
    """Motoring work: a road wheel standing on its tread and a combination spanner in front."""

    def parts(q):
        t = scr(q, -6.0, -6.0, -0.55)
        rho = np.hypot(t[:, 0], t[:, 1] - 32.0)
        ax = t[:, 2]
        qx, qy = np.abs(rho - 26.0) - 2.0, np.abs(ax) - 6.0
        tyre = (np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - 4.0) * 0.9
        rim = np.maximum(rho - 20.6, np.abs(ax) - 6.5)
        dish = np.maximum(rho - 15.0, ax - 4.2)
        rim = np.maximum(rim, -np.maximum(rho - 18.0, 3.0 - ax))
        rim = np.minimum(rim, np.maximum(dish, -ax - 6.5))
        hub = np.maximum(rho - 4.0, np.abs(ax) - 6.0)
        s = scr(q, 16.0, 18.0, 0.45) / 1.6  # a 30 cm spanner, modelled at 1/1.6
        x, y, z = s[:, 0], s[:, 1], s[:, 2]
        flat = np.abs(y - 0.5) - 0.45
        shaft = np.maximum(box(s, (0, 0.5, 0), (8.5, 0.45, 1.0), 0.3), flat)
        ring = np.maximum(np.abs(np.hypot(x + 10.5, z) - 2.0) - 0.8, flat)
        jaw = np.maximum.reduce([np.hypot(x - 10.5, z) - 2.5, flat, -box(s, (12.6, 0.5, 0), (2.4, 1.0, 1.0), 0.0)])
        spanner = smin(smin(shaft, ring, 0.6), jaw, 0.6) * 1.6
        return tyre, np.minimum(rim, hub), spanner, t, rho, s

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:3]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        t, rho = ps[3], ps[4]
        ang = np.arctan2(t[:, 1] - 32.0, t[:, 0])
        a = np.array([0.16, 0.68, 0.66])[i]
        tread = (i == 0) & (rho > 29.0) & (np.abs(t[:, 2]) < 7.0)
        a = np.where(tread & ((np.mod(ang * 40 / TAU, 1) < 0.3) | (np.abs(np.abs(t[:, 2]) - 2.5) < 0.5)), 0.05, a)
        a = np.where((i == 0) & (np.abs(rho - 23.4) < 0.35), 0.3, a)  # sidewall bead line
        bolts = np.zeros(len(q), bool)
        for k in range(5):
            th = k * TAU / 5
            bolts |= np.hypot(t[:, 0] - 6.5 * math.cos(th), t[:, 1] - 32.0 - 6.5 * math.sin(th)) < 0.9
        a = np.where((i == 1) & bolts, 0.25, a)
        a = np.where((i == 1) & (rho > 9.0) & (rho < 15.0) & (np.mod(ang * 6 / TAU, 1) < 0.35), 0.3, a)  # vents
        return a

    def spec(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        return np.array([0.15, 1.3, 1.5])[i]

    return sdf, albedo, 70.0, spec


def type_salon():
    """Personal services: hairdressing scissors lying open beside a comb."""
    ANG = 0.26

    def parts(q):
        l = scr(q, -2.0, -2.0, 0.35)
        x, y, z = l[:, 0], l[:, 1], l[:, 2]
        blades, rings = [], []
        for k, sg in enumerate((1, -1)):
            dx, dz = -math.cos(sg * ANG), math.sin(sg * ANG)
            s = x * dx + z * dz
            t = -x * dz + z * dx
            y0 = 0.25 + 0.36 * k
            w = 0.95 * np.clip(1 - s / 11.0, 0, 1) + 0.12
            blade = np.maximum.reduce([np.abs(t + sg * 0.25 * np.clip(s, 0, None) / 11.0) - w, -s - 0.5, s - 11.0, np.abs(y - y0) - 0.17]) * 0.9
            sh_t = t - sg * np.clip(-s / 5.0, 0, 1) * 1.4
            shank = np.maximum.reduce([np.abs(sh_t) - 0.55, s, -s - 4.6, np.abs(y - y0) - 0.17])
            cx, cz = -6.1 * dx - sg * 2.2 * dz, -6.1 * dz + sg * 2.2 * dx  # each ring at the end of its own shank
            ring = np.maximum(np.abs(np.hypot(x - cx, z - cz) - 1.75) - 0.5, np.abs(y - y0) - 0.32)
            blades.append(np.minimum(blade, shank))
            rings.append(ring)
        pivot = cyl(l, 0, 0, 0.5, 0.0, 1.05, 0.1)
        c = scr(q, 2.0, 7.0, -0.15)
        cx_, cz_ = c[:, 0], c[:, 2]
        spine = box(c, (0, 0.25, -1.1), (9.0, 0.25, 0.9), 0.15)
        teeth = np.maximum(box(c, (0, 0.22, 1.1), (8.6, 0.22, 1.5), 0.05), (0.1 - np.abs(np.mod(cx_, 0.42) - 0.21)) * 0.9)
        del cz_
        return np.minimum.reduce(blades + [pivot]), np.minimum.reduce(rings), np.minimum(spine, teeth), l

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:3]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        return np.array([0.45, 0.18, 0.28])[i]

    def spec(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        return np.array([1.6, 0.6, 0.4])[i]

    return sdf, albedo, 19.0, spec


BLOCKS = [((-3.0, 2.5, 0.0), 0.15, 0), ((2.6, 2.5, 0.9), -0.3, 1), ((-0.4, 7.5, 0.3), 0.45, 2)]


def type_blocks():
    """Childcare: a small stack of wooden toy blocks with a roof block on top, plain inset shapes."""
    H = 2.5

    def locs(q):
        s = scr(q)
        out = []
        for (x, y, z), a, _ in BLOCKS:
            out.append(roty(s, (x, z), a) - np.array([0, y, 0]))
        r = roty(s, (-0.4, 0.3), 0.45) - np.array([0, 10.0, 0])
        return out, r

    def parts(q):
        ls, r = locs(q)
        cubes = [box(l, (0, 0, 0), (H, H, H), 0.3) for l in ls]
        roof = np.maximum(box(r, (0, H * 0.5, 0), (H, H * 0.5, H), 0.15), (np.abs(r[:, 0]) * 0.9 + (r[:, 1]) * 0.9 - H * 0.92) * 0.7)
        return cubes + [roof], ls, r

    def sdf(q):
        ds, _, _ = parts(q)
        return np.minimum.reduce(ds)

    def albedo(q, n):
        ds, ls, r = parts(q)
        st = np.stack(ds)
        i = st.argmin(0)
        a = np.full(len(q), 0.7)
        for k, l in enumerate(ls):
            m = i == k
            ax = np.abs(l)
            # face coordinates (u, v) on whichever face the point lies on
            fx = (ax[:, 0] >= ax[:, 1]) & (ax[:, 0] >= ax[:, 2])
            fy = (ax[:, 1] > ax[:, 0]) & (ax[:, 1] >= ax[:, 2])
            u = np.where(fx, l[:, 2], l[:, 0])
            v = np.where(fx | ~fy, l[:, 1], l[:, 2])
            border = (np.maximum(np.abs(u), np.abs(v)) > H - 0.45)
            shape = BLOCKS[k][2]
            if shape == 0:
                inner = np.maximum(np.abs(u), np.abs(v)) < 1.1
            elif shape == 1:
                inner = (v > -1.0) & (np.abs(u) < (1.2 - v) * 0.6) & (v < 1.2)
            else:
                inner = np.abs(u) + np.abs(v) < 1.4
            t = np.where(border, 0.42, np.where(inner, 0.3, 0.78))
            a = np.where(m, t, a)
        a = np.where(i == 3, 0.5, a)
        return a

    return sdf, albedo, 14.0


def type_helmet():
    """A cycle helmet: a long vented shell swept to a point at the back, straps and buckle on the table."""

    def shell_d(l, grow=0.0):
        c = l - np.array([0, 1.0, 0])
        front = ellipsoid(c, (13.0 + grow, 11.0 + grow, 10.5 + grow))
        tail = ellipsoid(c - np.array([7.5, -1.5, 0]), (10.0 + grow, 7.5 + grow, 7.0 + grow))
        return smin(front, tail, 3.0)

    def parts(q):
        l = scr(q, -2.0, 0.0, -0.25)
        shell = np.maximum(np.maximum(shell_d(l), -shell_d(l, -1.6)), 1.0 - l[:, 1])
        vents = np.minimum.reduce([box(l, (xv, 12.0, zv), (lv, 9.0, 0.8), 0.75) for xv, lv, zs in ((-5.0, 3.0, (-4.6, -1.6, 1.6, 4.6)), (4.0, 4.2, (-3.2, 0.0, 3.2)), (12.0, 2.4, (-1.6, 1.6))) for zv in zs])
        shell = np.maximum(shell, -np.maximum(vents, 5.0 - l[:, 1]))
        straps = np.minimum.reduce([cap(l, (-4.5, 1.4, sz * 9.8), (-1.0, 0.3, sz * 14.0), 0.35) for sz in (-1, 1)] + [cap(l, (-1.0, 0.3, -14.0), (2.5, 0.3, 14.5), 0.35)])
        buckle = box(l, (0.6, 0.45, 0.0), (1.3, 0.4, 1.0), 0.2)
        return shell, np.minimum(straps, buckle), l

    def sdf(q):
        ps = parts(q)
        return np.minimum(ps[0], ps[1])

    def albedo(q, n):
        shell, straps, l = parts(q)
        a = np.where(straps < shell, 0.2, 0.8)
        inside = (straps >= shell) & (shell_d(l, -0.8) < 0)
        a = np.where(inside, 0.18, a)
        band = (straps >= shell) & (l[:, 1] < 3.6)
        a = np.where(band, 0.3, a)  # dark rim, no lettering
        stripe = (straps >= shell) & (np.abs(l[:, 2]) < 0.9) & (n[:, 1] > 0.5)
        a = np.where(stripe, 0.35, a)  # one plain centre stripe
        return a

    def spec(q, n):
        return np.full(len(q), 1.0)

    return sdf, albedo, 30.0, spec


def type_suitcase():
    """Travel: a hard-shell trolley case, ribbed, its handle pulled up, on four spinner wheels."""
    T = -0.5

    def parts(q):
        l = scr(q, 0.0, 0.0, T)
        body = box(l, (0, 38, 0), (22, 32, 12.5), 4.0)
        ribs = np.minimum.reduce([box(l, (xr, 38, sz * 12.5), (0.45, 27, 0.6), 0.2) for xr in (-12.0, -4.0, 4.0, 12.0) for sz in (-1, 1)])
        body = np.maximum(body, -ribs)
        rods = np.minimum.reduce([seg(l, (sx * 8.0, 69.0, -9.0), (sx * 8.0, 98.0, -9.0), 0.75) for sx in (-1, 1)])
        grip = box(l, (0, 99.0, -9.0), (9.5, 1.7, 1.8), 0.9)
        hous = box(l, (0, 70.0, -9.0), (10.5, 0.9, 2.4), 0.7)
        wheels = np.minimum.reduce([seg(l, (sx * 18.0 - 0.9, 2.6, sz * 9.5), (sx * 18.0 + 0.9, 2.6, sz * 9.5), 2.6) for sx in (-1, 1) for sz in (-1, 1)])
        forks = np.minimum.reduce([box(l, (sx * 18.0, 5.4, sz * 9.5), (2.0, 1.2, 2.2), 0.5) for sx in (-1, 1) for sz in (-1, 1)])
        return body, np.minimum.reduce([rods, grip, hous]), np.minimum(wheels, forks), l

    def sdf(q):
        ps = parts(q)
        return np.minimum.reduce(list(ps[:3]))

    def albedo(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        l = ps[3]
        a = np.array([0.5, 0.42, 0.14])[i]
        a = np.where((i == 0) & (np.abs(l[:, 2]) < 0.5), 0.12, a)  # zip line
        a = np.where((i == 1) & (l[:, 1] > 97), 0.2, a)
        return a

    def spec(q, n):
        ps = parts(q)
        i = np.stack(ps[:3]).argmin(0)
        return np.array([1.1, 1.3, 0.2])[i]

    return sdf, albedo, 100.0, spec


TYPES = {
    "bottle": type_bottle,
    "pint": type_pint,
    "tin": type_tin,
    "box": type_box,
    "packet": type_packet,
    "jar": type_jar,
    "carton": type_carton,
    "fruit": type_fruit,
    "veg": type_veg,
    "meat": type_meat,
    "meal": type_meal,
    "toiletry": type_toiletry,
    "textile": type_textile,
    "kitchenware": type_kitchenware,
    "appliance": type_appliance,
    "chair": type_chair,
    "tools": type_tools,
    "ticket": type_ticket,
    "bike": type_bike,
    "car": type_car,
    "whitegoods": type_whitegoods,
    "bed": type_bed,
    "table": type_table,
    "cabinet": type_cabinet,
    "sofa": type_sofa,
    "lamp": type_lamp,
    "stationery": type_stationery,
    "fuel": type_fuel,
    "cleaning": type_cleaning,
    "garage": type_garage,
    "salon": type_salon,
    "blocks": type_blocks,
    "helmet": type_helmet,
    "suitcase": type_suitcase,
}

# first-guess scales for things modelled at full size (build() refits every item to fill_for)
SCALE_OVERRIDE = {"type-chair": 0.25, "type-bike": 0.155, "type-car": 0.7}
# real size in cm where an item's model units or nominal size don't say it (the car is in dm)
REAL_SIZE = {"type-car": 400.0}


ITEMS = {
    "bananas": lambda: item_bananas(),
    "butter": lambda: item_butter(),
    "eggs": lambda: item_eggs(),
    "instant-coffee": lambda: item_instant_coffee(),
    "restaurant-coffee": lambda: item_restaurant_coffee(),
    "semi-skimmed-milk": lambda: item_milk("striped"),
    "whole-milk": lambda: item_milk("solid"),
    "white-potatoes": lambda: item_potatoes(),
    "white-bread": lambda: item_bread("white"),
    "wholemeal-bread": lambda: item_bread("wholemeal"),
}
FEATURED = list(ITEMS)
ITEMS.update({f"type-{k}": v for k, v in TYPES.items()})

# per-item placement so each sits centred under the shared camera (cm, after scaling)
OFFSET = {
    "bananas": (1.5, 0.0, -0.5),
    "butter": (1.0, 0.0, 1.0),
    "eggs": (0.0, 0.0, -0.5),
    "instant-coffee": (0.0, 0.0, 2.0),
    "restaurant-coffee": (0.0, 0.0, 0.5),
    "semi-skimmed-milk": (0.0, 0.0, 0.0),
    "whole-milk": (0.0, 0.0, 0.0),
    "white-potatoes": (0.0, 0.0, 0.0),
    "white-bread": (0.0, 0.0, -3.0),
    "wholemeal-bread": (0.0, 0.0, -3.0),
}


def placed(sdf, albedo, spec, s, off):
    sdf_s, alb_s, spec_s = scaled(sdf, albedo, s, spec)

    def sdf_o(p):
        return sdf_s(p - off)

    def alb_o(p, n):
        return alb_s(p - off, n)

    spec_o = None if spec_s is None else (lambda p, n: spec_s(p - off, n))
    return sdf_o, alb_o, spec_o


def ink_extent(sdf, albedo, spec, s, off, px=180, canvas=3.0):
    """Longer side of the printed region (object + cast shadow) as a share of the plate side,
    from a quick low-resolution render on a wide canvas."""
    w = int(px * canvas)
    sdf_o, alb_o, _ = placed(sdf, albedo, spec, s, off)
    tone, obj = render(sdf_o, alb_o, w, w, None, canvas)
    t = np.clip((tone - 0.03) / (0.92 - 0.03), 0, 1) ** 1.15
    ys, xs = np.nonzero(obj | (t < 0.93))
    return max(xs.max() - xs.min(), ys.max() - ys.min()) / px


def build(name, out, seed, res):
    made = ITEMS[name]()
    sdf, albedo, size = made[:3]
    spec = made[3] if len(made) > 3 else None
    off = np.array(OFFSET.get(name, (0, 0, 0)), float)
    target = fill_for(REAL_SIZE.get(name, size))
    s = SCALE_OVERRIDE.get(name) or display_scale(size)
    for _ in range(2):  # perspective is gentle, so two refits land within a percent
        s *= target / ink_extent(sdf, albedo, spec, s, off)
    canvas = 1.4
    w, h = int(P.W * res * canvas), int(P.H * res * canvas)
    sdf_o, alb_o, spec_o = placed(sdf, albedo, spec, s, off)
    tone, obj = render(sdf_o, alb_o, w, h, spec_o, canvas)
    print(f"  {name}: scale {s:.3f}, fill {target:.2f}", flush=True)
    compose(tone, obj, out / f"b-{name}.png", seed, canvas)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("out", type=Path)
    ap.add_argument("--only", default=",".join(ITEMS))
    ap.add_argument("--size", default="1000x1000")
    ap.add_argument("--res", type=float, default=0.6, help="render resolution as a fraction of --size")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--preview", action="store_true", help="two-colour PNG instead of an alpha mask")
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    P.BARE, P.MASK, P.PREFIX = True, not a.preview, ""
    P.W, P.H = (int(v) for v in a.size.lower().split("x"))
    names = []
    for key in a.only.split(","):
        key = key.strip()
        names += FEATURED if key == "featured" else [f"type-{t}" for t in TYPES] if key == "types" else [key if key in ITEMS else f"type-{key}"]
    for name in names:
        build(name.strip(), a.out, a.seed, a.res)


if __name__ == "__main__":
    main()
