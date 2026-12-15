# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Public spending by function (UN COFOG) — the rest of the matched set begun by w-social.png.

Same camera, floor, light, fit scale and clean edges (no registration crosses) as
finance-holders.py, which this script loads and renders through. One plate per function:

  general      a filing cabinet with a despatch box on top, ledgers beside   (general public services)
  defence      an army helmet on a stack of crates, a jerrycan beside        (defence)
  order        a police box with its lamp, a traffic cone beside             (public order and safety)
  economic     an articulated lorry, cab towards us                          (economic affairs)
  environment  a wheelie bin beside a recycling crate                        (environment protection)
  housing      a short terrace of two houses with a street lamp              (housing and community amenities)
  health       a hospital bed with a drip stand                              (health)
  recreation   a football goal with a ball                                   (recreation, culture and religion)
  education    a blackboard on an easel beside a stack of books              (education)

economic, health, recreation and education reuse the work-sections.py scenes (same kit), drawn
here without crosses. Illustrative specimens only — plate area is never spending or share.

Usage:
  uv run spend-functions.py OUT_DIR [--only general,defence] [--size 1000x1000] [--preview]
Writes OUT_DIR/w-spend-<id>.png. Renders one plate at a time (no process pool).
"""

from __future__ import annotations

import argparse
import importlib.util
import math
from pathlib import Path

import numpy as np

_HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("finance_holders", _HERE / "finance-holders.py")
assert _spec and _spec.loader
F = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F)
W, P = F.W, F.P

TAU = W.TAU
box, cyl, cyl_x, cyl_z, cap = W.box, W.cyl, W.cyl_x, W.cyl_z, W.cap
cone, rot_y, up_of, stripes = W.cone, W.rot_y, W.up_of, W.stripes
floor_albedo, rbox, gable_x, pyramid, brick = W.floor_albedo, F.rbox, F.gable_x, F.pyramid, F.brick


# ───────────────────────── general public services ─────────────────────────


def scene_general():
    """A closed four-drawer filing cabinet with a despatch box on top; two ledgers on the floor beside."""
    ang = 0.3

    def sdf(p0):
        p = rot_y(p0, ang)
        floor = p0[:, 1]
        body = box(p, (0.0, 2.75, 0.3), (1.35, 2.65, 1.35))
        plinth = box(p, (0.0, 0.1, 0.3), (1.3, 0.1, 1.3))
        fronts = np.full(len(p), 1e9)
        for fy in (0.85, 2.15, 3.45, 4.75):
            fronts = np.minimum(fronts, box(p, (0.0, fy, -1.1), (1.2, 0.58, 0.08)))
            fronts = np.minimum(fronts, box(p, (0.0, fy + 0.3, -1.2), (0.42, 0.06, 0.05)))  # label holder
            fronts = np.minimum(fronts, cap((-0.35, fy - 0.12, -1.24), (0.35, fy - 0.12, -1.24), 0.08)(p))  # pull
        # despatch box: rounded case, slightly turned, brass handle on the lid, lock on the front
        dq = rot_y(p, -0.18, 0.0, 0.3)
        case = rbox(dq, (0.0, 5.95, 0.3), (1.2, 0.55, 0.8), 0.12)
        lid = rbox(dq, (0.0, 6.55, 0.3), (1.24, 0.08, 0.84), 0.05)
        handle = np.minimum.reduce(
            [
                cap((-0.45, 6.62, 0.3), (-0.45, 6.95, 0.3), 0.07)(dq),
                cap((0.45, 6.62, 0.3), (0.45, 6.95, 0.3), 0.07)(dq),
                cap((-0.45, 6.95, 0.3), (0.45, 6.95, 0.3), 0.1)(dq),
            ]
        )
        lock = box(dq, (0.0, 6.2, -0.52), (0.2, 0.2, 0.06))
        # two ledgers on the floor
        lq = rot_y(p0, -0.25, 3.5, -1.8)
        ledgers = np.minimum(
            rbox(lq, (3.5, 0.28, -1.8), (1.05, 0.28, 0.75), 0.06),
            rbox(rot_y(lq, 0.2, 3.5, -1.8), (3.5, 0.8, -1.8), (0.95, 0.24, 0.7), 0.06),
        )
        return np.minimum.reduce([floor, body, plinth, fronts, case, lid, handle, lock, ledgers])

    def albedo(p0, n, t):
        a = floor_albedo(p0)
        p = rot_y(p0, ang)
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        up = up_of(p0)
        a = np.where(up, 0.7, a)
        cab = up & (y < 5.42) & (np.abs(x) < 1.4)
        a = np.where(cab & (z < -1.0) & (np.abs(n[:, 2]) > 0.6), 0.8, a)
        a = np.where(cab & (z < -1.15) & (np.abs(y - np.round((y - 0.85) / 1.3) * 1.3 - 0.85 - 0.3) < 0.06) & (np.abs(x) < 0.42), 0.97, a)  # labels
        dq = rot_y(p, -0.18, 0.0, 0.3)
        dx, dz = dq[:, 0], dq[:, 2]
        case = up & (y > 5.38) & (np.abs(dx) < 1.3) & (np.abs(dz - 0.3) < 0.9)
        a = np.where(case, 0.3, a)  # dark leather case
        a = np.where(case & (np.abs(y - 6.47) < 0.05), 0.75, a)  # lid seam
        a = np.where(case & (y > 6.6), 0.85, a)  # brass handle
        a = np.where(case & (np.abs(dx) < 0.22) & (np.abs(y - 6.2) < 0.22) & (dz < -0.4), 0.9, a)  # brass lock
        led = up & (x > 2.0) & (y < 1.1)
        side = np.abs(n[:, 1]) < 0.5
        a = np.where(led & side, 0.9 - 0.3 * stripes(y, 0.08, 0.3), a)  # page edges
        a = np.where(led & ~side, 0.42, a)  # covers
        a = np.where(led & (y > 0.5) & (y < 0.6), 0.4, a)
        return a

    return sdf, albedo


# ───────────────────────── defence ─────────────────────────


def scene_defence():
    """An army helmet on the floor, large and plain, beside a stack of three metal ammunition boxes."""
    hx, hz = 1.4, -1.0  # helmet (screen left, nearer)
    cx, cz = -1.6, 1.6  # boxes (screen right)
    boxes = ((0.0, 0.0), (0.12, 1.5), (-0.1, 3.0))  # (yaw, base y)

    def sdf(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        floor = y
        # helmet: shallow dome over a flared brim, thick rim edge
        hy = 0.35
        d = np.stack([(x - hx) / 1.75, (y - hy) / 1.95, (z - hz) / 1.95], -1)
        dome = (np.linalg.norm(d, axis=1) - 1.0) * 1.4
        dome = np.maximum(dome, hy - y)
        rr = np.hypot((x - hx) / 1.95, (z - hz) / 2.2)
        brim = np.maximum(rr - 1.0, np.abs(y - (hy + 0.06 + 0.25 * np.clip(1.0 - rr, 0, 1))) - 0.09) * 1.5
        brim = np.maximum(brim, y - hy - 0.4)
        # ammunition boxes: rounded metal cans, lid lip, fold-down handle, clasp at the end
        cans = np.full(len(p), 1e9)
        for yaw, by in boxes:
            q = rot_y(p, yaw, cx, cz)
            cans = np.minimum(cans, rbox(q, (cx, by + 0.68, cz), (1.6, 0.68, 0.85), 0.1))
            cans = np.minimum(cans, box(q, (cx, by + 1.3, cz), (1.66, 0.08, 0.9)))
            cans = np.minimum(cans, cap((cx - 0.5, by + 1.44, cz), (cx + 0.5, by + 1.44, cz), 0.08)(q))
            cans = np.minimum(cans, box(q, (cx - 1.66, by + 0.95, cz), (0.08, 0.3, 0.32)))
        return np.minimum.reduce([floor, dome, brim, cans])

    def albedo(p, n, t):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = floor_albedo(p)
        up = up_of(p)
        a = np.where(up, 0.6, a)
        helm = up & (np.hypot(x - hx, z - hz) < 2.6) & (y < 2.5)
        net = stripes(x + z, 0.32, 0.18) | stripes(x - z, 0.32, 0.18)  # helmet net
        a = np.where(helm, 0.55 - 0.22 * net, a)
        a = np.where(helm & (y < 0.62), 0.3, a)  # brim edge
        a = np.where(helm & (np.abs(y - 1.15) < 0.1) & (y > 0.62), 0.92, a)  # band
        can = up & (np.hypot(x - cx, z - cz) < 2.3)
        side = np.abs(n[:, 1]) < 0.5
        a = np.where(can & side, 0.66, a)
        rel = np.mod(y, 1.5)
        a = np.where(can & side & (np.abs(rel - 0.6) < 0.2), 0.94, a)  # stencil band
        a = np.where(can & (np.abs(rel - 1.24) < 0.05), 0.3, a)  # lid seam
        a = np.where(can & ~side, 0.74, a)
        a = np.where(can & (rel > 1.36), 0.4, a)  # handles
        return a

    return sdf, albedo


# ───────────────────────── public order and safety ─────────────────────────


def scene_order():
    """A police box: square kiosk on a plinth, sign band under a stepped roof, lamp on top,
    six-pane windows over panelled doors; a traffic cone on the floor beside it."""
    bx, bz, hw = 0.0, 0.8, 1.45

    def sdf(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        floor = y
        plinth = box(p, (bx, 0.15, bz), (hw + 0.2, 0.15, hw + 0.2))
        body = box(p, (bx, 2.85, bz), (hw - 0.05, 2.6, hw - 0.05))
        posts = np.full(len(p), 1e9)
        for sx in (-1, 1):
            for sz in (-1, 1):
                posts = np.minimum(posts, box(p, (bx + sx * hw, 2.95, bz + sz * hw), (0.17, 2.75, 0.17)))
        sign = box(p, (bx, 5.95, bz), (hw + 0.12, 0.32, hw + 0.12))
        roof1 = box(p, (bx, 6.38, bz), (hw + 0.05, 0.12, hw + 0.05))
        roof2 = box(p, (bx, 6.6, bz), (hw - 0.2, 0.12, hw - 0.2))
        roof3 = pyramid(p, bx, bz, 6.7, 7.2, hw - 0.3)
        lamp = np.minimum.reduce(
            [
                cyl(p, (bx, bz), 0.28, 7.0, 7.3),
                cyl(p, (bx, bz), 0.22, 7.3, 7.8),
                cone(p, bx, bz, 7.8, 8.1, 0.32, 0.05),
            ]
        )
        cone_ = np.minimum.reduce(
            [
                cone(p, -3.0, 3.0, 0.15, 2.1, 0.6, 0.1),
                box(p, (-3.0, 0.08, 3.0), (0.8, 0.08, 0.8)),
            ]
        )
        return np.minimum.reduce([floor, plinth, body, posts, sign, roof1, roof2, roof3, lamp, cone_])

    def albedo(p, n, t):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = floor_albedo(p)
        up = up_of(p)
        a = np.where(up, 0.32, a)  # dark blue paint
        kiosk = up & (np.abs(x - bx) < hw + 0.3) & (np.abs(z - bz) < hw + 0.3)
        face = kiosk & (np.abs(n[:, 1]) < 0.5)
        along = np.where(np.abs(n[:, 0]) > 0.5, z - bz, x - bx)
        # each face: two leaves, windows in the top third, two raised panels each below
        leaf = np.abs(np.abs(along) - 0.62) < 0.5
        win = face & leaf & (y > 3.95) & (y < 5.2)
        mull = stripes(np.abs(along) - 0.12, 1.0 / 3, 0.12) | stripes(y - 3.95, 0.625, 0.1)
        a = np.where(win, np.where(mull, 0.32, 0.95), a)
        pan = face & leaf & ~win & (((y > 2.55) & (y < 3.75)) | ((y > 0.75) & (y < 2.35)))
        a = np.where(pan, 0.24, a)
        a = np.where(face & (np.abs(along) < 0.08) & (y > 0.4) & (y < 5.4), 0.2, a)  # centre stile
        a = np.where(kiosk & (np.abs(y - 5.95) < 0.32) & (np.abs(n[:, 1]) < 0.5), 0.12, a)  # sign band
        a = np.where(kiosk & (np.abs(y - 5.95) < 0.13) & (np.abs(along) < 0.95) & (np.abs(n[:, 1]) < 0.5), 0.92, a)  # lit panel
        a = np.where(up & (y > 7.0) & (y < 7.8) & (np.hypot(x - bx, z - bz) < 0.3), 0.97 - 0.5 * stripes(y, 0.25, 0.2), a)  # lamp glass
        a = np.where(up & (y < 0.3) & kiosk, 0.6, a)  # plinth
        con = up & (np.hypot(x + 3.0, z - 3.0) < 1.2) & (y < 2.2)
        a = np.where(con, np.where((y > 0.7) & (y < 1.25), 0.95, 0.42), a)  # cone with reflective band
        a = np.where(con & (y < 0.17), 0.25, a)
        return a

    return sdf, albedo


# ───────────────────────── environment protection ─────────────────────────


def scene_environment():
    """A wheelie bin with its handle and wheels towards us, beside a recycling crate of bottles and cans."""
    ang = -0.25
    bxc, bzc = 1.0, 0.4

    def sdf(p0):
        floor = p0[:, 1]
        p = rot_y(p0, ang, bxc, bzc)
        # body tapers in towards the base; back (handle, wheels) faces -z
        k = 1.0 - 0.12 * np.clip((4.0 - p[:, 1]) / 4.0, 0, 1)
        q = p.copy()
        q[:, 0] = bxc + (p[:, 0] - bxc) / k
        q[:, 2] = bzc + (p[:, 2] - bzc) / k
        body = rbox(q, (bxc, 2.2, bzc), (1.25, 1.95, 1.45), 0.14) * 0.88
        lid = rbox(p, (bxc, 4.27, bzc + 0.1), (1.42, 0.13, 1.68), 0.06)
        lip = box(p, (bxc, 4.05, bzc + 1.72), (1.3, 0.22, 0.1))
        hinge = box(p, (bxc, 4.0, bzc - 1.55), (1.38, 0.32, 0.2))
        handle = cap((bxc - 1.15, 4.45, bzc - 1.85), (bxc + 1.15, 4.45, bzc - 1.85), 0.11)(p)
        wheels = np.minimum(cyl_x(p, 0.52, bzc - 1.3, 0.52, bxc - 1.6, bxc - 1.28), cyl_x(p, 0.52, bzc - 1.3, 0.52, bxc + 1.28, bxc + 1.6))
        axle = cyl_x(p, 0.52, bzc - 1.3, 0.1, bxc - 1.6, bxc + 1.6)
        # recycling crate: open box, bottles and cans standing in it
        ccx, ccz = -2.3, 2.0
        cq = rot_y(p0, 0.2, ccx, ccz)
        crate = rbox(cq, (ccx, 0.7, ccz), (1.4, 0.7, 1.0), 0.08)
        crate = np.maximum(crate, -box(cq, (ccx, 0.95, ccz), (1.28, 0.8, 0.88)))
        bottles = np.full(len(p0), 1e9)
        for dx, dz, h in ((-0.7, 0.2, 1.6), (-0.15, -0.25, 1.95), (0.5, 0.3, 1.5)):
            bottles = np.minimum(bottles, cyl(cq, (ccx + dx, ccz + dz), 0.26, 0.2, h))
            bottles = np.minimum(bottles, cone(cq, ccx + dx, ccz + dz, h, h + 0.35, 0.26, 0.1))
            bottles = np.minimum(bottles, cyl(cq, (ccx + dx, ccz + dz), 0.1, h, h + 0.75))
        cans = np.minimum(cyl(cq, (ccx + 0.6, ccz - 0.45), 0.3, 0.2, 1.55), cyl(cq, (ccx - 0.8, ccz - 0.5), 0.3, 0.2, 1.3))
        return np.minimum.reduce([floor, body, lid, lip, hinge, handle, wheels, axle, crate, bottles, cans])

    def albedo(p0, n, t):
        a = floor_albedo(p0)
        x, y, z = p0[:, 0], p0[:, 1], p0[:, 2]
        up = up_of(p0)
        a = np.where(up, 0.5, a)
        p = rot_y(p0, ang, bxc, bzc)
        binz = up & (x > -0.6)
        side = np.abs(n[:, 1]) < 0.5
        a = np.where(binz & side, 0.62 - 0.12 * stripes(p[:, 1], 1.3, 0.07), a)  # moulded ribs
        a = np.where(binz & (p[:, 1] > 3.82), 0.3, a)  # dark lid
        a = np.where(binz & (p[:, 1] > 4.32) & (p[:, 2] < bzc - 1.6), 0.85, a)  # handle bar catches light
        a = np.where(binz & (p[:, 1] < 1.05) & (np.abs(np.abs(p[:, 0] - bxc) - 1.44) < 0.17), 0.22, a)  # tyres
        a = np.where(binz & (p[:, 1] < 1.05) & (np.abs(np.abs(p[:, 0] - bxc) - 1.44) < 0.17) & (np.hypot(p[:, 1] - 0.52, p[:, 2] - bzc + 1.3) < 0.22), 0.85, a)  # hubs
        crate = up & (x < -0.7)
        cq = rot_y(p0, 0.2, -2.3, 2.0)
        holes = stripes(cq[:, 0] + cq[:, 2], 0.35, 0.4) & stripes(cq[:, 1], 0.3, 0.45) & (cq[:, 1] > 0.3) & (cq[:, 1] < 1.2)
        a = np.where(crate & side & (cq[:, 1] < 1.42), 0.62 - 0.34 * holes, a)
        a = np.where(crate & (cq[:, 1] > 1.42), 0.95 - 0.2 * stripes(np.arctan2(cq[:, 2] - 2.0, cq[:, 0] + 2.3), TAU / 16, 0.3), a)  # bottles
        a = np.where(crate & (np.abs(cq[:, 1] - 1.38) < 0.04), 0.9, a)  # crate rim
        return a

    return sdf, albedo


# ───────────────────────── housing and community amenities ─────────────────────────


def scene_housing():
    """A short terrace of two houses under one slate roof with a shared chimney stack, and a street lamp."""
    fz = -1.3

    def sdf(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        floor = y
        row = box(p, (-0.4, 2.4, 0.2), (3.4, 2.4, 1.5))
        roof = gable_x(p, 0.2, 4.8, 1.65, 1.5, -3.8, 3.0)
        stack = box(p, (-0.4, 6.0, 0.2), (0.4, 0.8, 0.55))
        pots = np.minimum(cyl(p, (-0.4, 0.0), 0.12, 6.7, 7.1), cyl(p, (-0.4, 0.4), 0.12, 6.7, 7.1))
        ends = np.minimum(box(p, (-3.6, 4.9, 0.2), (0.22, 0.12, 1.7)), box(p, (2.8, 4.9, 0.2), (0.22, 0.12, 1.7)))
        recess = np.minimum(box(p, (-1.4, 1.2, fz), (0.5, 1.2, 0.15)), box(p, (0.6, 1.2, fz), (0.5, 1.2, 0.15)))
        row = np.maximum(row, -recess)
        steps = np.minimum(box(p, (-1.4, 0.1, fz - 0.25), (0.65, 0.1, 0.3)), box(p, (0.6, 0.1, fz - 0.25), (0.65, 0.1, 0.3)))
        sills = np.minimum.reduce([box(p, (x_, y_, fz - 0.05), (0.55, 0.05, 0.1)) for x_ in (-2.7, -1.4, 0.6, 1.9) for y_ in (0.9, 3.1) if not (y_ == 0.9 and x_ in (-1.4, 0.6))])
        # street lamp at the kerb in front of the right-hand house
        lx, lz = 2.6, -3.4
        post = np.minimum(cyl(p, (lx, lz), 0.14, 0.0, 6.4), cyl(p, (lx, lz), 0.26, 0.0, 0.9))
        arm = cap((lx, 6.3, lz), (lx - 1.3, 6.55, lz), 0.07)(p)
        head = rbox(p, (lx - 1.45, 6.5, lz), (0.45, 0.12, 0.22), 0.05)
        glow = box(p, (lx - 1.45, 6.33, lz), (0.36, 0.06, 0.16))
        return np.minimum.reduce([floor, row, roof, stack, pots, ends, steps, sills, post, arm, head, glow])

    def albedo(p, n, t):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        a = floor_albedo(p)
        up = up_of(p)
        a = np.where(up, 0.8, a)
        wall = up & (y < 4.8) & (np.abs(n[:, 1]) < 0.5) & (z > -1.6)
        a = np.where(wall, 0.76 - 0.15 * brick(x + z, y, 0.22, 0.5), a)
        a = np.where(up & (np.abs(x + 0.4) < 0.05) & (y < 4.8) & (z < fz + 0.05), 0.45, a)  # party wall
        a = np.where(up & (y > 4.8) & (n[:, 1] > 0.2), 0.42 - 0.12 * (stripes(y, 0.2, 0.18) | stripes(x + 0.2 * np.mod(np.floor(y / 0.2), 2), 0.45, 0.1)), a)
        front = z < fz + 0.18
        doors = up & front & (np.abs(np.abs(x + 0.4) - 1.0) < 0.5) & (y < 2.4) & (y > 0.2)
        a = np.where(doors, 0.22, a)
        a = np.where(doors & (y > 2.0), 0.9 - 0.5 * stripes(x, 0.25, 0.2), a)  # fanlights
        a = np.where(up & front & (np.abs(np.abs(x + 0.4) - 1.0) < 0.15) & (np.abs(y - 1.15) < 0.06), 0.95, a)  # letterboxes
        win_x = np.minimum(np.abs(x + 2.7), np.abs(x - 1.9))
        win_up = np.minimum.reduce([np.abs(x + 2.7), np.abs(x + 1.4), np.abs(x - 0.6), np.abs(x - 1.9)])
        win = up & (z < fz + 0.06) & (((win_x < 0.5) & (y > 0.95) & (y < 2.3)) | ((win_up < 0.5) & (y > 3.15) & (y < 4.3)))
        sash = stripes(y - 0.95, 0.68, 0.1) | stripes(y - 3.15, 0.58, 0.11) | (np.minimum(win_x, win_up) < 0.05)
        a = np.where(win, np.where(sash, 0.92, 0.28), a)
        a = np.where(up & (y > 5.2) & (np.abs(x + 0.4) < 0.45) & (y < 6.8), 0.7 - 0.16 * brick(x + z, y, 0.22, 0.5), a)  # stack
        lamp = up & (z < -2.8)
        a = np.where(lamp, 0.3, a)
        a = np.where(lamp & (y > 6.2) & (y < 6.4) & (x < 2.0), 0.98, a)  # lit lantern
        a = np.where(lamp & (y < 0.9), 0.4 - 0.12 * stripes(y, 0.2, 0.3), a)
        return a

    return sdf, albedo


def scene_economic():
    """The work-sections articulated lorry, turned so the cab leads, broadside on."""
    sdf0, albedo0 = W.scene_transport()

    def sdf(p):
        return sdf0(rot_y(p, -2.3, 0.0, 0.5))

    def albedo(p, n, t):
        return albedo0(rot_y(p, -2.3, 0.0, 0.5), rot_y(n, -2.3), t)

    return sdf, albedo


PLATES = {
    "general": ("w-spend-general", scene_general),
    "defence": ("w-spend-defence", scene_defence),
    "order": ("w-spend-order", scene_order),
    "economic": ("w-spend-economic", scene_economic),
    "environment": ("w-spend-environment", scene_environment),
    "housing": ("w-spend-housing", scene_housing),
    "health": ("w-spend-health", W.scene_health),
    "recreation": ("w-spend-recreation", W.scene_recreation),
    "education": ("w-spend-education", W.scene_education),
}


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
    F.PLATES.update(PLATES)  # render through finance-holders' camera, floor, fit and clean writer
    for key in a.only.split(","):
        F.build(key.strip(), a.out, a.seed)


if __name__ == "__main__":
    main()
