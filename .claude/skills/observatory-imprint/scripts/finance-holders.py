# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Public-finance specimen plates — same camera, floor, light and fit as work-sections.py.

Spending (Economy › Public finance › Where spending goes):
  social                                 a walking frame beside a pram   → w-social.png
                                         (social protection: state pensions and benefits)

Gilt holders (who owns UK government bonds) → h-gilt-<id>.png:
  overseas                               a container ship, bow on
  insurance-pension-funds                a stack of ledgers under a parasol on its weighted base
  bank-of-england-apf                    a windowless classical bank wall with engaged columns
                                         and a rounded corner, balustrade on top
  monetary-financial-institutions        a high-street bank front with a cash machine in the wall
  other-financial-pnfc                   an office tower (glass grid) beside a north-light factory
  households-npish                       a terraced house front with its door and letterbox
  local-authorities-public-corporations  a town hall with a square clock tower

Illustrative specimens only — plate area is never money or share. No people, logos, crowns or
real brands. Unlike the work set, these plates carry NO registration crosses (clean edges).

Usage:
  uv run finance-holders.py OUT_DIR [--only social,overseas] [--size 1000x1000] [--preview]
Renders one plate at a time (no process pool).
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

TAU = W.TAU
box, cyl, cyl_x, cyl_z, cap, sstep = W.box, W.cyl, W.cyl_x, W.cyl_z, W.cap, W.sstep
cone, gable, sawtooth, rot_y, up_of, stripes = W.cone, W.gable, W.sawtooth, W.rot_y, W.up_of, W.stripes
floor_albedo = W.floor_albedo


def rbox(p, c, b, r):
    return P.sd_box(p, np.array(c, float), np.array(b, float) - r) - r


def gable_x(p, cz, y_base, half_w, height, x0, x1):
    """Triangular prism along x: ridge at (cz, y_base + height)."""
    u = np.abs(p[:, 2] - cz)
    roof = p[:, 1] - (y_base + height * (1 - u / half_w))
    return np.maximum.reduce([roof, y_base - p[:, 1], u - half_w, x0 - p[:, 0], p[:, 0] - x1]) * 0.7


def pyramid(p, cx, cz, y0, y1, r0):
    """Square pyramid from half-width r0 at y0 to a point at y1."""
    m = np.maximum(np.abs(p[:, 0] - cx), np.abs(p[:, 2] - cz))
    rad = r0 * (1 - np.clip((p[:, 1] - y0) / (y1 - y0), 0, 1))
    return np.maximum(m - rad, np.maximum(y0 - p[:, 1], p[:, 1] - y1)) * 0.6


def brick(x, y, h=0.3, l=0.72):
    return stripes(y, h, 0.14) | stripes(x + 0.5 * l * np.mod(np.floor(y / h), 2), l, 0.1)


# ───────────────────────── spending ─────────────────────────


def scene_social():
    """A walking frame beside a pram: the two ends of social protection (pensions, child benefit)."""
    fx, fz = 3.3, -0.4  # frame
    px, pz = -1.9, 0.6  # pram

    def sdf(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        floor = y
        # walking frame: four legs, U of handgrips open at the back, side and front rails, rubber feet
        legs = np.full(len(p), 1e9)
        feet = np.full(len(p), 1e9)
        for sx in (-1, 1):
            for sz in (-1, 1):
                top = (fx + sx * 0.95, 3.3, fz + sz * 0.75)
                bot = (fx + sx * 1.1, 0.25, fz + sz * 0.9)
                legs = np.minimum(legs, cap(top, bot, 0.1)(p))
                feet = np.minimum(feet, cyl(p, (bot[0], bot[2]), 0.17, 0.0, 0.3))
        rails = np.minimum.reduce(
            [
                cap((fx - 0.95, 3.3, fz - 0.75), (fx + 0.95, 3.3, fz - 0.75), 0.1)(p),  # front bar
                cap((fx - 0.95, 3.3, fz - 0.75), (fx - 0.95, 3.3, fz + 0.75), 0.1)(p),
                cap((fx + 0.95, 3.3, fz - 0.75), (fx + 0.95, 3.3, fz + 0.75), 0.1)(p),
                cap((fx - 1.03, 1.6, fz - 0.83), (fx - 1.03, 1.6, fz + 0.83), 0.07)(p),
                cap((fx + 1.03, 1.6, fz - 0.83), (fx + 1.03, 1.6, fz + 0.83), 0.07)(p),
                cap((fx - 1.0, 2.4, fz - 0.8), (fx + 1.0, 2.4, fz - 0.8), 0.07)(p),
            ]
        )
        grips = np.minimum(
            cap((fx - 0.95, 3.32, fz - 0.1), (fx - 0.95, 3.32, fz + 0.65), 0.16)(p),
            cap((fx + 0.95, 3.32, fz - 0.1), (fx + 0.95, 3.32, fz + 0.65), 0.16)(p),
        )
        # pram: boxy body, folding hood at the handle end, handle, sprung chassis, four wheels
        body = rbox(p, (px, 2.05, pz), (1.55, 0.72, 0.95), 0.3)
        hood = np.maximum.reduce([np.hypot(x - (px + 1.1), y - 2.6) - 1.25, np.abs(z - pz) - 0.98, 2.6 - y, x - (px + 1.1)])
        handle = np.minimum.reduce(
            [
                cap((px + 1.4, 2.4, pz - 0.8), (px + 2.45, 4.0, pz - 0.8), 0.08)(p),
                cap((px + 1.4, 2.4, pz + 0.8), (px + 2.45, 4.0, pz + 0.8), 0.08)(p),
                cap((px + 2.45, 4.0, pz - 0.85), (px + 2.45, 4.0, pz + 0.85), 0.12)(p),
            ]
        )
        wheels = np.full(len(p), 1e9)
        chassis = np.full(len(p), 1e9)
        for wx in (px - 1.15, px + 1.05):
            for sz in (-1, 1):
                wz = pz + sz * 1.08
                wheels = np.minimum(wheels, cyl_z(p, wx, 0.62, 0.62, wz - 0.09, wz + 0.09))
                chassis = np.minimum(chassis, cap((wx, 0.62, wz), (px + (wx - px) * 0.6, 1.35, pz + sz * 0.7), 0.06)(p))
            chassis = np.minimum(chassis, cyl_z(p, wx, 0.62, 0.06, pz - 1.1, pz + 1.1))
        return np.minimum.reduce([floor, legs, feet, rails, grips, body, hood, handle, wheels, chassis])

    def albedo(p, n, t):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = floor_albedo(p)
        up = up_of(p)
        a = np.where(up, 0.72, a)  # aluminium frame
        a = np.where(up & (x > fx - 1.4) & (y < 0.32), 0.3, a)  # rubber feet
        a = np.where(up & (x > fx - 1.3) & (y > 3.15), 0.35, a)  # foam grips
        pram = up & (x < px + 1.9) & (y > 1.25) & (y < 2.8)
        a = np.where(pram, 0.5 - 0.08 * stripes(y, 0.36, 0.14), a)
        a = np.where(pram & (np.abs(y - 2.55) < 0.08), 0.92, a)  # piping round the rim
        hood = up & (y > 2.6) & (x < px + 1.25) & (x > px - 0.3)
        ang = np.arctan2(y - 2.6, x - (px + 1.1))
        a = np.where(hood, 0.42 + 0.3 * stripes(ang, TAU / 14, 0.18), a)
        wheel = up & (y < 1.3) & (np.abs(np.abs(z - pz) - 1.08) < 0.12)
        hub = np.minimum(np.hypot(x - (px - 1.15), y - 0.62), np.hypot(x - (px + 1.05), y - 0.62))
        a = np.where(wheel, np.where(hub < 0.5, 0.82 - 0.4 * stripes(np.arctan2(y - 0.62, x - px), TAU / 16, 0.3), 0.3), a)
        a = np.where(up & (y > 3.85) & (x > px + 2.2) & (x < px + 2.7), 0.32, a)  # handle grip
        return a

    return sdf, albedo


# ───────────────────────── gilt holders ─────────────────────────


def scene_overseas():
    """A container ship, bow on at three-quarters: flared bow, stacks of boxes, bridge and funnel aft."""
    ang = 1.53
    L, B = 5.6, 1.35

    def q(p):
        return rot_y(p, ang)

    def sdf(p0):
        p = q(p0)
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        floor = p0[:, 1]
        taper = np.clip((L + 0.4 - x) / 3.0, 0, 1) ** 0.7
        hull = np.maximum(box(p, (0.0, 0.85, 0.0), (L, 0.85, B)), (np.abs(z) - B * taper) * 0.7)
        hull = np.maximum(hull, -box(p, (-L - 0.2, 1.9, 0.0), (0.4, 0.5, B + 1)))
        stacks = np.full(len(p), 1e9)
        tiers = (3, 4, 4, 3, 4, 2)
        for k, tz in enumerate(tiers):
            cx = -3.0 + k * 1.45
            if cx > L - 2.2:
                continue
            stacks = np.minimum(stacks, box(p, (cx, 1.7 + tz * 0.28, 0.0), (0.66, tz * 0.28, B - 0.12)))
        bridge = box(p, (-5.2, 2.9, 0.0), (0.7, 1.25, B - 0.05))
        wings = box(p, (-4.7, 4.0, 0.0), (0.3, 0.12, B + 0.3))
        funnel = box(p, (-5.9, 3.0, 0.0), (0.35, 1.3, 0.45))
        mast = cap((L - 0.8, 1.7, 0.0), (L - 0.8, 3.3, 0.0), 0.07)(p)
        return np.minimum.reduce([floor, hull, stacks, bridge, wings, funnel, mast])

    def albedo(p0, n, t):
        a = floor_albedo(p0)
        p = q(p0)
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        up = up_of(p0)
        a = np.where(up, 0.4, a)
        a = np.where(up & (y < 0.55), 0.62, a)  # boot topping
        a = np.where(up & (y > 1.6) & (y < 1.75), 0.85, a)  # deck line
        boxes = up & (y > 1.72) & (x > -3.8) & (x < L - 2.0)
        ribs = stripes(x + 0.66, 1.45 / 2, 0.06) | stripes(y - 1.7, 0.56, 0.08) | stripes(z, 0.14, 0.3)
        shade = 0.5 + 0.28 * np.mod(np.floor((x + 3.66) / 0.725) + np.floor((y - 1.7) / 0.56), 3) / 2
        a = np.where(boxes, shade - 0.18 * ribs, a)
        house = up & (x < -4.4) & (y > 1.7)
        a = np.where(house, 0.9 - 0.55 * (stripes(y - 1.7, 0.55, 0.22) & (np.abs(n[:, 1]) < 0.5)), a)
        a = np.where(up & (x < -5.5) & (y > 3.9), 0.3, a)  # funnel top
        return a

    return sdf, albedo


def scene_insurance():
    """A tall stack of ledgers and policy files sheltered by a parasol on its weighted base."""
    sx, sz = -0.5, 0.4
    books = [(0.62, 0.06), (0.5, -0.08), (0.56, 0.12), (0.44, -0.05), (0.58, 0.04), (0.5, -0.1), (0.46, 0.08)]

    def sdf(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        floor = y
        stack = np.full(len(p), 1e9)
        y0 = 0.0
        for h, yaw in books:
            bq = rot_y(p, yaw, sx, sz)
            stack = np.minimum(stack, rbox(bq, (sx, y0 + h / 2, sz), (1.35, h / 2 - 0.01, 1.0), 0.05))
            y0 += h
        base = box(p, (2.2, 0.22, -0.4), (0.75, 0.22, 0.75))
        pole = cyl(p, (2.2, -0.4), 0.09, 0.4, 6.5)
        canopy = np.maximum(cone(p, 1.2, 0.2, 5.3, 6.6, 3.5, 0.15), -cone(p, 1.2, 0.2, 5.05, 6.35, 3.4, 0.05))
        tip = cyl(p, (1.2, 0.2), 0.08, 6.4, 7.0)
        arm = cap((2.2, 6.0, -0.4), (1.2, 6.45, 0.2), 0.08)(p)
        return np.minimum.reduce([floor, stack, base, pole, canopy, tip, arm])

    def albedo(p, n, t):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = floor_albedo(p)
        up = up_of(p)
        a = np.where(up, 0.6, a)
        st = up & (y < 3.8) & (np.abs(x - sx) < 1.7) & (np.abs(z - sz) < 1.5)
        side = np.abs(n[:, 1]) < 0.5
        edge = np.abs(n[:, 0]) > 0.6  # page edges on the -x face read pale with ruled lines
        level = np.cumsum([0] + [h for h, _ in books])
        band = np.searchsorted(level, y) % 2 == 0
        spine = np.where(band, 0.42, 0.62)
        a = np.where(st & side, np.where(edge, 0.92 - 0.25 * stripes(y, 0.07, 0.3), spine - 0.15 * stripes(x, 0.9, 0.12)), a)
        a = np.where(st & ~side, 0.55, a)
        can = up & (y > 5.0)
        ang = np.arctan2(z - 0.2, x - 1.2)
        a = np.where(can, 0.5 + 0.32 * (np.mod(np.floor(ang / (TAU / 8)), 2)), a)
        a = np.where(can & (y < 5.45), 0.3, a)  # valance
        a = np.where(up & (y < 0.5) & (x > 1.3), 0.45, a)  # weighted base
        return a

    return sdf, albedo


def scene_boe():
    """A windowless classical bank wall: rusticated base, engaged columns between blind niches,
    a rounded corner, cornice and balustrade. No pediment, no portico."""
    x0, x1, z0, z1, R = -4.8, 3.2, -1.2, 2.2, 1.6

    def plan(p):  # rounded-corner rectangle in x-z (corner at x1, z0)
        x, z = p[:, 0], p[:, 2]
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        hx, hz = (x1 - x0) / 2 - R, (z1 - z0) / 2 - R
        qx = np.abs(x - cx) - hx
        qz = np.abs(z - cz) - hz
        rounded = np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - R
        sharp = np.maximum(np.abs(x - cx) - (x1 - x0) / 2, np.abs(z - cz) - (z1 - z0) / 2)
        corner = (x > x1 - R) & (z < z0 + R)
        return np.where(corner, rounded, sharp)

    def column_spots():
        spots = [(cx, z0) for cx in np.arange(x0 + 0.8, x1 - R, 1.25)]
        for k in (0.25, 0.5, 0.75):
            a = -math.pi / 2 + k * math.pi / 2
            spots.append((x1 - R + R * math.cos(a), z0 + R + R * math.sin(a)))
        spots += [(x1, cz) for cz in np.arange(z0 + R + 0.4, z1 - 0.3, 1.25)]
        return spots

    cols = column_spots()

    def sdf(p):
        y = p[:, 1]
        floor = y
        pl = plan(p)
        base = np.maximum(pl - 0.12, np.maximum(-y, y - 1.9))
        wall = np.maximum(pl, np.maximum(-y, y - 5.4))
        cornice = np.maximum(pl - 0.3, np.maximum(5.3 - y, y - 5.75))
        attic = np.maximum(pl + 0.05, np.maximum(5.7 - y, y - 6.15))
        rail = np.maximum(pl - 0.05, np.maximum(6.7 - y, y - 6.9))
        posts = np.full(len(p), 1e9)
        colm = np.full(len(p), 1e9)
        for cx, cz in cols:
            colm = np.minimum(colm, cyl(p, (cx, cz), 0.3, 1.9, 5.3))
            colm = np.minimum(colm, box(p, (cx, 5.2, cz), (0.38, 0.12, 0.38)))
            posts = np.minimum(posts, box(p, (cx, 6.45, cz), (0.18, 0.3, 0.18)))
        balusters = np.maximum(pl + 0.1, np.maximum(6.15 - y, y - 6.7))
        return np.minimum.reduce([floor, base, wall, cornice, attic, rail, colm, posts, balusters])

    def albedo(p, n, t):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = floor_albedo(p)
        up = up_of(p)
        a = np.where(up, 0.88, a)
        face = up & (np.abs(n[:, 1]) < 0.5)
        a = np.where(face & (y < 1.9), 0.8 - 0.3 * stripes(y, 0.38, 0.14), a)  # rusticated base
        # blind niches between columns on the long front
        niche = face & (y > 2.4) & (y < 4.6) & (z < z0 + 0.1) & (x < x1 - R) & (np.abs(np.mod(x - x0 - 0.8, 1.25) - 0.625) < 0.3)
        a = np.where(niche, 0.6, a)
        a = np.where(face & (y > 1.9) & (y < 5.3) & ~niche, 0.86 - 0.1 * stripes(y, 0.5, 0.06), a)
        colm = np.full(len(p), False)
        for cx, cz in cols:
            colm |= np.hypot(x - cx, z - cz) < 0.34
        flute = stripes(x + z, 0.16, 0.35)
        a = np.where(up & colm & (y > 1.95) & (y < 5.1), 0.92 - 0.2 * flute, a)
        a = np.where(face & (y > 5.3) & (y < 5.75), 0.7 - 0.25 * stripes(y, 0.15, 0.3), a)
        a = np.where(face & (y > 6.15) & (y < 6.7), np.where(stripes(x + z, 0.16, 0.4), 0.9, 0.6), a)  # balusters
        return a

    return sdf, albedo


def scene_mfi():
    """A high-street bank front: stone pilasters, a blank fascia, a glazed door, and a cash machine set in the wall."""

    def sdf(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        floor = y
        wall = box(p, (0.0, 2.9, 1.0), (3.6, 2.9, 0.6))
        atm_recess = box(p, (-1.2, 2.25, 0.4), (0.95, 1.15, 0.25))
        door_recess = box(p, (1.5, 1.75, 0.4), (1.05, 1.75, 0.3))
        wall = np.maximum(wall, -np.minimum(atm_recess, door_recess))
        pilasters = np.minimum.reduce([box(p, (x_, 2.5, 0.32), (0.32, 2.5, 0.1)) for x_ in (-3.3, 0.05, 3.3)])
        fascia = box(p, (0.0, 4.95, 0.2), (3.75, 0.45, 0.22))
        cornice = box(p, (0.0, 5.55, 0.25), (3.85, 0.12, 0.3))
        atm = box(p, (-1.2, 2.1, 0.62), (0.88, 1.0, 0.05))
        screen = box(p, (-1.2, 2.55, 0.55), (0.45, 0.32, 0.04))
        shelf = box(p, (-1.2, 1.7, 0.42), (0.6, 0.06, 0.2))
        hood = box(p, (-1.2, 3.15, 0.45), (0.9, 0.06, 0.25))
        door = box(p, (1.5, 1.7, 0.68), (0.95, 1.7, 0.05))
        step = box(p, (1.5, 0.12, 0.0), (1.2, 0.12, 0.4))
        return np.minimum.reduce([floor, wall, pilasters, fascia, cornice, atm, screen, shelf, hood, door, step])

    def albedo(p, n, t):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = floor_albedo(p)
        up = up_of(p)
        a = np.where(up, 0.85, a)
        face = up & (n[:, 2] < -0.5)
        a = np.where(face & (z > 0.35), 0.82 - 0.16 * (stripes(y, 0.6, 0.06) | stripes(x + 0.6 * np.mod(np.floor(y / 0.6), 2), 1.2, 0.04)), a)
        a = np.where(up & (y > 4.5) & (y < 5.4), 0.55, a)  # fascia (no lettering)
        atm = up & (np.abs(x + 1.2) < 0.9) & (y > 1.1) & (y < 3.1) & (z < 0.7)
        a = np.where(atm, 0.28, a)  # dark housing
        a = np.where(atm & (np.abs(x + 1.2) < 0.45) & (np.abs(y - 2.55) < 0.32), 0.97 - 0.5 * stripes(y - 2.23, 0.16, 0.15), a)  # lit screen
        keys = (np.abs(x + 1.2) < 0.3) & (y > 1.78) & (y < 2.12) & (stripes(x + 1.5, 0.15, 0.55) & stripes(y - 1.78, 0.11, 0.55))
        a = np.where(up & keys, 0.95, a)
        a = np.where(up & (np.abs(x + 0.65) < 0.14) & (np.abs(y - 2.0) < 0.03), 0.15, a)  # card slot
        a = np.where(up & (np.abs(x + 1.2) < 0.32) & (np.abs(y - 1.45) < 0.04), 0.15, a)  # cash slot
        door = up & (np.abs(x - 1.5) < 0.95) & (y < 3.4) & (z > 0.55) & (z < 0.75)
        glass = door & (np.abs(x - 1.5) < 0.78) & (y > 0.35) & (y < 3.2)
        a = np.where(door, 0.45, a)
        a = np.where(glass, 0.9 - 0.45 * (np.abs(x - 1.5) < 0.04) - 0.45 * (np.abs(y - 1.6) < 0.04), a)
        return a

    return sdf, albedo


def scene_pnfc():
    """An office tower with a glass grid beside a north-light factory shed."""
    tx, tz = 1.4, 1.0

    def sdf(p):
        floor = p[:, 1]
        tower = box(p, (tx, 4.6, tz), (1.4, 4.6, 1.4))
        crown = box(p, (tx, 9.35, tz), (1.2, 0.15, 1.2))
        podium = box(p, (tx, 0.4, tz), (1.7, 0.4, 1.7))
        shed = box(p, (-2.4, 0.9, -0.6), (2.0, 0.9, 1.6))
        bays = np.full(len(p), 1e9)
        for k in range(3):
            bays = np.minimum(bays, np.maximum(sawtooth(p, -4.4 + k * 1.333, 1.8, 1.333, 0.85, 1.6), np.abs(p[:, 2] + 0.6) - 1.6))
        bays = np.maximum(bays, box(p, (-2.4, 2.4, -0.6), (2.0, 1.0, 1.6)))
        chimney = cyl(p, (-3.8, 0.5), 0.22, 0.0, 4.2)
        return np.minimum.reduce([floor, tower, crown, podium, shed, bays, chimney])

    def albedo(p, n, t):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = floor_albedo(p)
        up = up_of(p)
        a = np.where(up, 0.8, a)
        tw = up & (np.abs(x - tx) < 1.45) & (np.abs(z - tz) < 1.45) & (y > 0.8) & (y < 9.2) & (np.abs(n[:, 1]) < 0.5)
        along = np.where(np.abs(n[:, 0]) > 0.5, z, x)
        grid = stripes(y - 0.8, 0.52, 0.16) | stripes(along, 0.47, 0.14)
        a = np.where(tw, np.where(grid, 0.78, 0.38 + 0.12 * (n[:, 0] < -0.5)), a)
        a = np.where(up & (y > 9.2), 0.6, a)
        a = np.where(up & (y < 0.8) & (np.abs(x - tx) < 1.75), 0.7, a)
        shed = up & (x < -0.35) & (y < 1.8) & (np.abs(n[:, 1]) < 0.5)
        a = np.where(shed, 0.78 - 0.16 * brick(x + z, y), a)
        glazed = up & (x < -0.35) & (y > 1.8) & (np.abs(n[:, 0]) > 0.9)
        a = np.where(glazed, 0.95 - 0.5 * (stripes(y, 0.28, 0.16) | stripes(z, 0.5, 0.12)), a)
        slope = up & (x < -0.35) & (y > 1.8) & (n[:, 1] > 0.3)
        a = np.where(slope, 0.6 - 0.1 * stripes(z, 0.45, 0.12), a)
        a = np.where(up & (np.hypot(x + 3.8, z - 0.5) < 0.3) & (y > 2.4), 0.6 - 0.15 * stripes(y, 0.25, 0.14), a)
        return a

    return sdf, albedo


def scene_households():
    """A terraced house front: a big panelled front door with fanlight, bright letterbox and step,
    a window beside it and two upstairs, slate roof; the terrace runs on past the party walls."""
    fz = -1.4  # front face
    dx = 0.55  # door centre

    def sdf(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        floor = y
        row = box(p, (0.0, 2.6, 0.2), (4.4, 2.6, 1.6))
        roof = gable_x(p, 0.2, 5.2, 1.75, 1.5, -4.4, 4.4)
        stacks = np.full(len(p), 1e9)
        for sx in (-2.1, 2.1):
            stacks = np.minimum(stacks, box(p, (sx, 6.3, 0.2), (0.32, 0.75, 0.5)))
            for dz in (-0.22, 0.22):
                stacks = np.minimum(stacks, cyl(p, (sx, 0.2 + dz), 0.1, 7.0, 7.35))
        door_rev = box(p, (dx, 1.75, fz), (0.82, 1.75, 0.2))
        row = np.maximum(row, -door_rev)
        door = box(p, (dx, 1.55, fz + 0.14), (0.75, 1.55, 0.05))
        letterbox = box(p, (dx, 1.3, fz + 0.06), (0.36, 0.09, 0.05))
        knocker = box(p, (dx, 2.15, fz + 0.06), (0.09, 0.11, 0.05))
        step = box(p, (dx, 0.12, fz - 0.32), (1.0, 0.12, 0.34))
        sills = np.minimum.reduce([box(p, (x_, y_, fz - 0.06), (0.62, 0.05, 0.1)) for x_, y_ in ((-1.2, 0.95), (-1.2, 3.35), (dx, 3.35))])
        return np.minimum.reduce([floor, row, roof, stacks, door, letterbox, knocker, step, sills])

    def albedo(p, n, t):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = floor_albedo(p)
        up = up_of(p)
        a = np.where(up, 0.82, a)
        wall = up & (y < 5.2) & (np.abs(n[:, 1]) < 0.5)
        a = np.where(wall, 0.76 - 0.16 * brick(x + z, y, 0.22, 0.5), a)
        a = np.where(up & (np.abs(np.abs(x) - 2.1) < 0.05) & (y < 5.2) & (z < fz + 0.05), 0.45, a)  # party walls
        a = np.where(up & (y > 5.2) & (n[:, 1] > 0.2), 0.45 - 0.12 * (stripes(y, 0.2, 0.18) | stripes(x + 0.2 * np.mod(np.floor(y / 0.2), 2), 0.45, 0.1)), a)
        front = z < fz + 0.06
        door = up & (np.abs(x - dx) < 0.76) & (y < 3.1) & (z > fz) & (z < fz + 0.22)
        panel = door & (np.abs(np.abs(x - dx) - 0.36) < 0.24) & ((np.abs(y - 0.7) < 0.42) | (np.abs(y - 2.3) < 0.55))
        a = np.where(door, 0.22, a)
        a = np.where(panel, 0.38, a)
        a = np.where(up & (np.abs(x - dx) < 0.78) & (y > 3.15) & (y < 3.5) & (z < fz + 0.22), 0.95 - 0.55 * stripes(x - dx, 0.26, 0.18), a)  # fanlight
        a = np.where(up & (np.abs(x - dx) < 0.37) & (np.abs(y - 1.3) < 0.1) & (z < fz + 0.12), 0.98, a)  # letterbox plate
        a = np.where(up & (np.abs(x - dx) < 0.27) & (np.abs(y - 1.3) < 0.025) & (z < fz + 0.12), 0.1, a)  # slot
        a = np.where(up & (np.abs(x - dx) < 0.1) & (np.abs(y - 2.15) < 0.12) & (z < fz + 0.12), 0.95, a)  # knocker
        a = np.where(up & (y < 0.25) & (z < fz), 0.9, a)  # step
        win = up & front & (((np.abs(x + 1.2) < 0.58) & (((y > 1.0) & (y < 2.6)) | ((y > 3.4) & (y < 4.7)))) | ((np.abs(x - dx) < 0.58) & (y > 3.4) & (y < 4.7)))
        sash = stripes(y - 1.0, 0.8, 0.08) | stripes(y - 3.4, 0.65, 0.09) | stripes(x + 1.2, 0.58, 0.08) | stripes(x - dx, 0.58, 0.08)
        a = np.where(win, np.where(sash, 0.92, 0.28), a)
        # neighbours' doors, cut by the frame of the terrace
        a = np.where(up & front & (np.abs(np.abs(x) - 3.5) < 0.45) & (y < 2.9), 0.32, a)
        a = np.where(up & (y > 5.6) & (np.abs(np.abs(x) - 2.1) < 0.35) & (y < 7.02), 0.7 - 0.16 * brick(x + z, y, 0.22, 0.5), a)
        return a

    return sdf, albedo


def scene_civic_hall():
    """A town hall: two-storey block with a hipped roof, arched entrance, and a square clock tower
    with square clock faces, louvred belfry and a pyramid spire."""
    fz = -1.4

    def sdf(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        floor = y
        hall = box(p, (0.0, 1.9, 0.3), (4.4, 1.9, 1.7))
        roof = np.maximum(gable_x(p, 0.3, 3.8, 1.9, 1.3, -4.4, 4.4), (np.abs(x) - (4.4 - (y - 3.8) * 1.2)) * 0.7)
        cornice = box(p, (0.0, 3.82, 0.3), (4.55, 0.1, 1.85))
        plinth = box(p, (0.0, 0.25, 0.3), (4.5, 0.25, 1.8))
        tower = box(p, (0.0, 4.6, fz + 1.0), (0.9, 4.6, 0.9))
        belfry = box(p, (0.0, 8.3, fz + 1.0), (1.0, 0.12, 1.0))
        clock = box(p, (0.0, 7.0, fz + 1.0), (1.02, 0.9, 1.02))
        spire = pyramid(p, 0.0, fz + 1.0, 9.2, 10.8, 1.05)
        parapet = box(p, (0.0, 9.15, fz + 1.0), (1.1, 0.1, 1.1))
        porch = box(p, (0.0, 1.2, fz - 0.15), (1.1, 1.2, 0.3))
        arch = np.minimum(box(p, (0.0, 0.8, fz - 0.4), (0.55, 0.8, 0.4)), cyl_z(p, 0.0, 1.6, 0.55, fz - 0.8, fz + 0.2))
        porch = np.maximum(porch, -arch)
        step = box(p, (0.0, 0.1, fz - 0.65), (1.4, 0.1, 0.3))
        return np.minimum.reduce([floor, hall, roof, cornice, plinth, tower, belfry, clock, spire, parapet, porch, step])

    def albedo(p, n, t):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = floor_albedo(p)
        up = up_of(p)
        a = np.where(up, 0.86, a)
        face = up & (np.abs(n[:, 1]) < 0.5)
        along = np.where(np.abs(n[:, 0]) > 0.5, z, x)
        a = np.where(face & (y < 3.75), 0.84 - 0.12 * stripes(y, 0.42, 0.08), a)
        hallwin = face & (np.abs(x) > 1.3) & (np.abs(x) < 4.1) & (((y > 0.8) & (y < 1.9)) | ((y > 2.4) & (y < 3.4))) & (np.abs(np.mod(along + 0.35, 0.95) - 0.475) < 0.2)
        a = np.where(hallwin, 0.3 + 0.55 * stripes(y, 0.55, 0.12), a)
        a = np.where(up & (y > 3.85) & (n[:, 1] > 0.2) & (np.abs(x) > 0.95), 0.5 - 0.1 * stripes(y, 0.22, 0.2), a)
        tw = face & (np.abs(x) < 1.1) & (y > 3.9) & (z < fz + 2.1)
        a = np.where(tw & (y < 6.1), 0.82 - 0.14 * stripes(y, 0.42, 0.08), a)
        # square clock face on each visible side: pale panel, dark border, hour marks, two hands
        u = along - np.where(np.abs(n[:, 0]) > 0.5, fz + 1.0, 0.0)
        v = y - 7.0
        dial = tw & (np.abs(u) < 0.82) & (np.abs(v) < 0.82)
        border = dial & ((np.abs(u) > 0.68) | (np.abs(v) > 0.68))
        marks = dial & ((np.abs(u) < 0.05) | (np.abs(v) < 0.05)) & ((np.abs(u) > 0.45) | (np.abs(v) > 0.45))
        hands = dial & (((np.abs(u) < 0.06) & (v > -0.05) & (v < 0.5)) | ((np.abs(v) < 0.06) & (u > -0.05) & (u < 0.36)))
        a = np.where(dial, 0.97, a)
        a = np.where(border | marks | hands, 0.15, a)
        a = np.where(tw & (np.abs(y - 7.0) < 0.9) & ~dial, 0.7, a)
        louvre = tw & (y > 8.45) & (y < 9.05) & (np.abs(u) < 0.6)
        a = np.where(louvre, 0.3 + 0.4 * stripes(y, 0.12, 0.4), a)
        a = np.where(up & (y > 9.2), 0.55 - 0.15 * stripes(y, 0.25, 0.15), a)
        a = np.where(up & (np.abs(x) < 0.55) & (y < 2.1) & (z < fz), 0.3, a)  # doorway
        return a

    return sdf, albedo


PLATES = {
    "social": ("w-social", scene_social),
    "overseas": ("h-gilt-overseas", scene_overseas),
    "insurance-pension-funds": ("h-gilt-insurance-pension-funds", scene_insurance),
    "bank-of-england-apf": ("h-gilt-bank-of-england-apf", scene_boe),
    "monetary-financial-institutions": ("h-gilt-monetary-financial-institutions", scene_mfi),
    "other-financial-pnfc": ("h-gilt-other-financial-pnfc", scene_pnfc),
    "households-npish": ("h-gilt-households-npish", scene_households),
    "local-authorities-public-corporations": ("h-gilt-local-authorities-public-corporations", scene_civic_hall),
}


def write_clean(tone_small, path, seed):
    """E.write_plate without the registration crosses: halftone only, clean edges."""
    from PIL import Image

    size = (P.W, P.H)
    tone = np.asarray(Image.fromarray((np.clip(tone_small, 0, 1) * 255).astype(np.uint8)).resize(size, Image.Resampling.LANCZOS), np.float32) / 255
    tone = E.curve(tone)
    ink = P.halftone(tone, cell=5.2 * min(P.W / 1000, 1.0), seed=seed)
    ink &= tone < 0.985
    if P.MASK:
        a = np.zeros((*ink.shape, 2), np.uint8)
        a[..., 0] = 255
        a[..., 1] = ink * 255
        Image.fromarray(a, "LA").save(path, optimize=True)
    else:
        rgb = np.where(ink[..., None], np.array(P.INK, np.uint8), np.array(P.PAPER, np.uint8))
        Image.fromarray(rgb).quantize(colors=2).save(path, optimize=True)
    print(f"saved {path}", flush=True)


def build(key: str, out: Path, seed: int) -> None:
    fname, scene = PLATES[key]
    sdf0, albedo0 = scene()
    k = W.fit_scale(sdf0)
    print(f"{key}: scale {k:.2f}", flush=True)
    w, h = P.W // 2, P.H // 2
    cam = P.Cam(M.CAM[0], M.CAM[1], M.CAM[2], w, h)
    r0, r1 = M.FLOOR_R0 * k, M.FLOOR_R1 * k

    def to_paper(p):
        d = np.hypot(p[:, 0], p[:, 2] - 0.5 * k)
        return np.maximum(sstep(r0, r1, d) * (p[:, 1] < 0.2), sstep(r1, r1 + 1.0, d))

    def sdf(p):
        return sdf0(p / k) * k

    def albedo(p, n, tt):
        q = p / k
        q[:, 1] = np.where(p[:, 1] < 0.06, 0.0, q[:, 1])
        return albedo0(q, n, tt)

    geo = W.ScaledGeo(sdf, cam, k)
    tone = np.nan_to_num(geo.shade(albedo, 0.0), nan=1.0)
    tone = geo.to_paper(tone, to_paper)
    write_clean(tone, out / f"{fname}.png", seed)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("out", type=Path)
    ap.add_argument("--only", default=",".join(PLATES))
    ap.add_argument("--size", default="1000x1000")
    ap.add_argument("--seed", type=int, default=11)
    ap.add_argument("--preview", action="store_true", help="two-colour PNG instead of a mask")
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    P.BARE, P.MASK, P.PREFIX = True, not a.preview, ""
    P.W, P.H = (int(v) for v in a.size.lower().split("x"))
    for key in a.only.split(","):
        build(key.strip(), a.out, a.seed)


if __name__ == "__main__":
    main()
