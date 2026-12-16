# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""People Isotype glyphs — one figure per economic state, a matched counting set.

Each state has its own overall silhouette (posture and outline mass), not just a prop, so a mixed
crowd still reads at ~40px:
  work         side-on, striding, hard hat, toolbox swung out ahead at arm's length
  unemployed   facing out, a big blank board held up high above the head with both arms
  student      side-on, walking, big backpack (hump behind), books under the near arm
  family       side-on, leaning into a boxy pram and pushing it ahead (wide, low)
  longsick     side-on, seated in a wheelchair (octagonal wheel, back and push handles)
  tempsick     turned a little, on two splayed crutches, one leg in a pale cast held forward
  retired      side-on, seated on a short bench, stooped, flat cap, cane planted ahead
  discouraged  side-on, seated on the ground, knees up, head down on the knees (lowest)
  other        plain standing figure facing out, arms at the sides (the neutral baseline)
  resident     standing person in a coat, round head (Changing Population map; owner asked for a
               rounder, more human figure — the one glyph exempt from square heads)
  patient      standing person in a coat, round head like resident, turned a little, a folded-top
               pharmacy bag held out at the side (Health › Long-term conditions, GP list counts)

Figures are built from boxes, rounded boxes and capsules — square heads, no circles — and share
one camera, light, scale and ground line, isolated on paper with a short contact shadow, so a row
of mixed glyphs sits level. Size never carries a quantity.

Usage:
  uv run people-glyphs.py OUT_DIR [--only work,retired] [--size 192] [--preview]
Writes OUT_DIR/f-<id>.png (mask, ink as alpha) — or a two-colour PNG with --preview.
Renders one glyph at a time (no process pool).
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

LIGHT = P.nrm(np.array([-0.6, 0.75, -0.35]))
CAM = ((-2.4, 2.8, -9.7), (0.0, 1.95, 0.0), 27)  # same for every glyph; figures face -z, props sit at -x (camera side)

BODY, DARK, PROP, MID, LIGHTP = 0.8, 0.55, 0.2, 0.6, 1.6  # LIGHTP: paper-white props that read as a gap in the ink


# ───────────────────────── parts: each is (sdf(p), albedo) ─────────────────────────
def rbox(c, b, r=0.06):
    c, b = np.array(c, float), np.array(b, float) - r
    return lambda p: P.sd_box(p, c, b) - r


def limb(pts, r):
    pts = [np.array(x, float) for x in pts]

    def f(p):
        return np.minimum.reduce([P.sd_capsule(p, a, b, r) for a, b in zip(pts, pts[1:])] + [np.full(len(p), 1e9)])

    return f


def moved(fn, off=(0, 0, 0), s=1.0, yaw=0.0, pitch=0.0, pivot=(0, 0, 0)):
    """Evaluate a part built in local coordinates: scaled by s, tipped forward (towards -z) by pitch
    about pivot, turned by yaw about the vertical, then offset."""
    off, pv = np.array(off, float), np.array(pivot, float)
    cy, sy, cp, sp = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch)

    def g(p):
        q = p - off
        if yaw:
            q = np.stack([q[:, 0] * cy - q[:, 2] * sy, q[:, 1], q[:, 0] * sy + q[:, 2] * cy], -1)
        if pitch:
            q = q - pv
            q = np.stack([q[:, 0], q[:, 1] * cp - q[:, 2] * sp, q[:, 1] * sp + q[:, 2] * cp], -1) + pv
        return fn(q / s) * s

    return g


def tip(pt, pitch, pivot):
    """Where a local point lands after tipping forward by pitch about pivot (for joining limbs)."""
    x, y, z = np.array(pt, float) - np.array(pivot, float)
    c, s = math.cos(pitch), math.sin(pitch)
    return tuple(np.array([x, y * c + z * s, -y * s + z * c]) + np.array(pivot, float))


# Standard adult (local, facing -z, feet on y=0, head top ~3.1)
SH_L, SH_R = (-0.47, 2.36, 0.0), (0.47, 2.36, 0.0)  # SH_L is on the camera side


def legs():
    return [
        (rbox((-0.22, 0.78, 0), (0.14, 0.78, 0.17), 0.07), DARK),
        (rbox((0.22, 0.78, 0), (0.14, 0.78, 0.17), 0.07), DARK),
        (rbox((-0.22, 0.08, -0.1), (0.14, 0.08, 0.27), 0.05), DARK),
        (rbox((0.22, 0.08, -0.1), (0.14, 0.08, 0.27), 0.05), DARK),
    ]


def trunk():
    return [
        (rbox((0, 1.97, 0), (0.4, 0.56, 0.22), 0.12), BODY),
        (limb([(0, 2.45, 0), (0, 2.62, 0)], 0.11), BODY),
    ]


def head(c=(0, 2.85, 0)):
    return [(rbox(c, (0.25, 0.27, 0.25), 0.07), DARK)]


def arm(side, elbow=None, hand=None, sh=None):
    sx = -1 if side == "l" else 1
    sh = sh or (SH_L if side == "l" else SH_R)
    elbow = elbow or (0.6 * sx, 1.93, 0.02)
    hand = hand or (0.7 * sx, 1.52, 0.0)
    return [(limb([sh, elbow, hand], 0.105), BODY)]


def adult():
    return legs() + trunk() + head() + arm("l") + arm("r")


# ───────────────────────── side-on and posed parts ─────────────────────────
# Posed figures are built in the same local frame (facing -z, feet on y=0) and turned to profile
# with SIDE, so they face camera-left. Local +x is then the near (camera) side.
SIDE = math.radians(90)


def obox(a, b, hx, ht, r=0.08):
    """Rounded box whose long axis runs from a to b (in the y-z plane), hx wide across x, ht thick."""
    a, b = np.array(a, float), np.array(b, float)
    m, d = (a + b) / 2, b - a
    hl = np.linalg.norm(d) / 2
    u = d / (2 * hl)
    v = np.array([0.0, -u[2], u[1]])  # perpendicular to u in the y-z plane
    bb = np.array([hx, hl, ht]) - r

    def f(p):
        q = p - m
        loc = np.stack([q[:, 0], q @ u, q @ v], -1)
        qq = np.abs(loc) - bb
        return np.linalg.norm(np.maximum(qq, 0), axis=-1) + np.minimum(np.max(qq, axis=-1), 0) - r

    return f


def oct_ring(c, rad, tube, half_x):
    """Octagonal wheel rim in the y-z plane at centre c, extruded half_x across x (no circles)."""
    c = np.array(c, float)
    kx, ky, kz = -0.9238795325, 0.3826834323, 0.4142135623

    def f(p):
        y, z = np.abs(p[:, 1] - c[1]), np.abs(p[:, 2] - c[2])
        d = np.minimum(kx * y + ky * z, 0)
        y, z = y - 2 * d * kx, z - 2 * d * ky
        d = np.minimum(-kx * y + ky * z, 0)
        y, z = y + 2 * d * kx, z - 2 * d * ky
        yc = np.clip(y, -kz * rad, kz * rad)
        oct2 = np.hypot(y - yc, z - rad) * np.sign(z - rad)
        ring = np.abs(oct2) - tube
        ex = np.abs(p[:, 0] - c[0]) - half_x
        return np.minimum(np.maximum(ring, ex), 0) + np.hypot(np.maximum(ring, 0), np.maximum(ex, 0))

    return f


def foot(ankle, fwd=0.27):
    x, y, z = ankle
    return (rbox((x, 0.08 if y < 0.25 else y - 0.04, z - fwd * 0.45), (0.14, 0.08, fwd), 0.05), DARK)


def leg(hip, knee, ankle, r=0.14, al=DARK):
    return [(limb([hip, knee, ankle], r), al), foot(ankle)]


def side(parts, off=(0, 0, 0), yaw=SIDE):
    return [(moved(f, off=off, yaw=yaw), a) for f, a in parts]


def torso(hip, neck, al=BODY):
    return [(obox(hip, neck, 0.36, 0.2, 0.12), al)]


def pose_head(c, pitch=0.0, al=DARK):
    return [(moved(rbox((0, 0, 0), (0.24, 0.27, 0.26), 0.07), off=c, pitch=pitch), al)]


def walker(stride=1.0, lean=0.04):
    """Side-on walking body: near (+x) leg forward, far leg back, torso and head."""
    s = stride
    hip = (0, 1.5, 0)
    parts = leg((0.2, 1.5, 0), (0.2, 0.82, -0.28 * s), (0.2, 0.13, -0.5 * s))
    parts += leg((-0.2, 1.5, 0), (-0.2, 0.8, 0.12 * s), (-0.2, 0.16, 0.48 * s))
    neck = (0, 2.47, -lean * 4)
    parts += torso((0, 1.42, 0.02), neck)
    parts += [(limb([neck, (0, 2.6, neck[2] - 0.02)], 0.11), BODY)]
    parts += pose_head((0, 2.86, neck[2] - 0.06))
    return parts


def resident_walk(phase: float):
    """Side-on walk cycle of `resident` (round head, coat). phase 0..1 loops; legs and arms swing
    opposite, the body bobs at the passing pose. Rendered as f-resident-walk-<k>.png for the
    Population Equation motion studies."""
    sphere = lambda c, r: (lambda p: P.sd_sphere(p, np.array(c, float), r))
    a = math.sin(phase * 2 * math.pi)
    bob = 0.05 * abs(math.cos(phase * 2 * math.pi))
    hip_y = 1.48 + bob

    def swing_leg(x, k):
        z_f = -0.5 * k  # foot fore/aft
        knee = (x, hip_y - 0.68, -0.22 * k + (0.12 if k < 0 else 0.0))
        ankle = (x, 0.14 + max(0.0, -k) * 0.12, z_f)
        return leg((x, hip_y, 0), knee, ankle, r=0.13)

    parts = swing_leg(0.18, a) + swing_leg(-0.18, -a)
    neck = (0, hip_y + 0.95, -0.12)
    parts += [(obox((0, hip_y - 0.2, 0.02), neck, 0.36, 0.21, 0.17), BODY)]
    parts += [(limb([neck, (0, neck[1] + 0.13, neck[2] - 0.02)], 0.12), BODY)]
    parts += [(sphere((0, neck[1] + 0.4, neck[2] - 0.06), 0.3), DARK)]
    for x, k in ((0.42, -a), (-0.42, a)):
        sh = (x, neck[1] - 0.12, neck[2] + 0.02)
        el = (x, sh[1] - 0.45, sh[2] - 0.28 * k)
        ha = (x, el[1] - 0.42, el[2] - 0.3 * k)
        parts += [(limb([sh, el, ha], 0.1), BODY)]
    return side(parts)


# ───────────────────────── glyphs ─────────────────────────
# Each state has its own overall outline (posture and mass), so a crowd of mixed glyphs at ~40px
# reads as different people, not one figure with small props.
def other():
    """Neutral baseline: plain standing figure, arms at the sides, facing the camera."""
    return adult()


def resident():
    """Changing Population map: a plain standing person in a coat, round head, rounded shoulders,
    arms close at the sides (owner asked for a more human figure than the square-headed set)."""
    sphere = lambda c, r: (lambda p: P.sd_sphere(p, np.array(c, float), r))
    return [
        (limb([(-0.16, 1.05, 0), (-0.17, 0.14, 0.02)], 0.125), DARK),
        (limb([(0.16, 1.05, 0), (0.17, 0.14, 0.02)], 0.125), DARK),
        (rbox((-0.18, 0.07, -0.08), (0.12, 0.07, 0.22), 0.05), DARK),
        (rbox((0.18, 0.07, -0.08), (0.12, 0.07, 0.22), 0.05), DARK),
        (rbox((0, 1.72, 0), (0.37, 0.72, 0.21), 0.19), BODY),
        (limb([(-0.36, 2.3, 0), (0.36, 2.3, 0)], 0.16), BODY),
        (limb([(0, 2.38, 0), (0, 2.52, 0)], 0.12), BODY),
        (sphere((0, 2.8, 0), 0.3), DARK),
        (limb([(-0.47, 2.27, 0.0), (-0.55, 1.82, 0.02), (-0.53, 1.38, 0.0)], 0.1), BODY),
        (limb([(0.47, 2.27, 0.0), (0.55, 1.82, 0.02), (0.53, 1.38, 0.0)], 0.1), BODY),
    ]


def patient():
    """Health › Long-term conditions ("one patient in 100 on a GP list"): an ordinary adult standing,
    round head like `resident`, turned a little, holding a folded-top pharmacy bag out at the side on
    a slightly bent arm, so the bag sits clear of the legs. No gown, no cross, no symbols."""
    sphere = lambda c, r: (lambda p: P.sd_sphere(p, np.array(c, float), r))
    parts = [
        (limb([(-0.16, 1.05, 0), (-0.17, 0.14, -0.06)], 0.125), DARK),
        (limb([(0.16, 1.05, 0), (0.18, 0.14, 0.08)], 0.125), DARK),
        (rbox((-0.18, 0.07, -0.16), (0.12, 0.07, 0.22), 0.05), DARK),
        (rbox((0.19, 0.07, 0.0), (0.12, 0.07, 0.22), 0.05), DARK),
        (rbox((0, 1.72, 0), (0.37, 0.72, 0.21), 0.19), BODY),
        (limb([(-0.36, 2.3, 0), (0.36, 2.3, 0)], 0.16), BODY),
        (limb([(0, 2.38, 0), (0, 2.52, 0)], 0.12), BODY),
        (sphere((0, 2.8, 0), 0.3), DARK),
        (limb([(-0.47, 2.27, 0.0), (-0.55, 1.82, 0.02), (-0.53, 1.38, 0.0)], 0.1), BODY),
        # bag arm: elbow out, hand held away from the hip
        (limb([(0.47, 2.27, 0.0), (0.7, 1.88, 0.0), (0.92, 1.55, -0.05)], 0.1), BODY),
    ]
    hand = (0.94, 1.5, -0.05)
    bag = [
        (rbox((0.96, 0.92, -0.05), (0.2, 0.42, 0.12), 0.03), PROP),  # tall paper bag, wide face out
        (rbox((0.96, 1.42, -0.05), (0.17, 0.08, 0.05), 0.02), PROP),  # folded-over top, gripped
        (rbox((0.96, 1.2, -0.09), (0.21, 0.022, 0.11), 0.01), LIGHTP),  # fold line
        (limb([hand, (0.96, 1.44, -0.05)], 0.06), BODY),
    ]
    return [(moved(f, yaw=math.radians(-25)), a) for f, a in parts + bag]


def work():
    """Upright and striding, hard hat, toolbox swung out ahead at arm's length."""
    body = walker(1.15)
    hat = [
        (rbox((0, 3.13, -0.2), (0.28, 0.14, 0.3), 0.12), PROP),
        (rbox((0, 3.03, -0.26), (0.36, 0.035, 0.46), 0.03), PROP),
    ]
    sh_n, sh_f = (0.45, 2.3, -0.12), (-0.45, 2.3, -0.12)
    arms = [
        (limb([sh_n, (0.5, 1.95, -0.5), (0.52, 1.72, -0.92)], 0.105), BODY),
        (limb([sh_f, (-0.48, 1.88, 0.25), (-0.5, 1.55, 0.45)], 0.105), BODY),
    ]
    box = [
        (rbox((0.52, 1.28, -1.02), (0.17, 0.27, 0.44), 0.04), PROP),
        (limb([(0.52, 1.56, -1.22), (0.52, 1.72, -1.1), (0.52, 1.72, -0.92), (0.52, 1.56, -0.8)], 0.045), PROP),
        (rbox((0.52, 1.36, -1.02), (0.18, 0.025, 0.45), 0.01), LIGHTP),  # lid line
    ]
    return side(body + hat + arms + box, off=(0.45, 0, 0))


def unemployed():
    """Facing the camera, a big blank board held up high above the head with both arms."""
    arms = [
        (limb([SH_L, (-0.62, 2.85, -0.05), (-0.55, 3.38, -0.12)], 0.105), BODY),
        (limb([SH_R, (0.62, 2.85, -0.05), (0.55, 3.38, -0.12)], 0.105), BODY),
    ]
    board = [
        (rbox((0, 3.62, -0.2), (0.8, 0.4, 0.045), 0.03), PROP),
        (rbox((0, 3.62, -0.25), (0.62, 0.24, 0.01), 0.01), MID),
    ]
    return legs() + trunk() + head() + arms + board


def student():
    """Walking with a big backpack (a wide hump behind) and a stack of books under the near arm."""
    body = walker(0.85)
    pack = [
        (obox((0, 1.55, 0.42), (0, 2.5, 0.38), 0.36, 0.28, 0.14), PROP),
        (rbox((0, 1.75, 0.72), (0.3, 0.22, 0.08), 0.06), PROP),  # front pocket
        (limb([(0.33, 2.42, 0.12), (0.36, 2.2, -0.16), (0.33, 1.7, 0.1)], 0.045), PROP),  # strap
    ]
    books = [
        (rbox((0.52, 1.88, -0.32), (0.13, 0.08, 0.32), 0.02), PROP),
        (rbox((0.52, 1.72, -0.3), (0.13, 0.07, 0.29), 0.02), LIGHTP),
        (rbox((0.52, 1.57, -0.34), (0.13, 0.08, 0.33), 0.02), PROP),
    ]
    sh_n, sh_f = (0.45, 2.3, -0.05), (-0.45, 2.3, -0.05)
    arms = [
        (limb([sh_n, (0.55, 1.85, 0.08), (0.55, 1.5, -0.55)], 0.105), BODY),
        (limb([sh_f, (-0.48, 1.88, -0.3), (-0.5, 1.6, -0.55)], 0.105), BODY),
    ]
    return side(body + pack + books + arms, off=(-0.07, 0, 0))


def family():
    """Adult leaning into a boxy pram, pushing it ahead: a wide, low outline."""
    az = 0.55  # adult stands behind the pram
    body = [(moved(f, off=(0, 0, az)), a) for f, a in walker(0.9, lean=0.08)]
    hands = (0, 1.92, -0.35)
    arms = [
        (limb([(0.45, 2.3, az - 0.2), (0.48, 2.0, az - 0.55), (0.32, hands[1], hands[2])], 0.105), BODY),
        (limb([(-0.45, 2.3, az - 0.2), (-0.48, 2.0, az - 0.55), (-0.32, hands[1], hands[2])], 0.105), BODY),
    ]
    pram = [
        (rbox((0, 1.12, -1.3), (0.36, 0.34, 0.58), 0.1), PROP),  # body
        (obox((0, 1.4, -0.72), (0, 1.98, -0.98), 0.37, 0.14, 0.08), PROP),  # hood, raised at the back
        (limb([(0.3, 1.35, -0.75), hands, (-0.32, hands[1], hands[2])], 0.045), PROP),  # handle
        (limb([(-0.3, 1.35, -0.75), (-0.32, hands[1], hands[2])], 0.045), PROP),
        (rbox((0, 1.32, -1.3), (0.37, 0.03, 0.59), 0.01), LIGHTP),  # rim line
    ]
    for zx in (-1.68, -0.92):
        for x in (0.3, -0.3):
            pram += [
                (limb([(x, 0.85, zx * 0.85 - 0.18), (x, 0.24, zx)], 0.04), PROP),
                (rbox((x, 0.2, zx), (0.06, 0.2, 0.2), 0.05), DARK),
            ]
    return side(body + arms + pram, off=(0.45, 0, 0))


def seated(hip_y, hip_z, knee, ankle_z, lean=0.0, ankle_y=0.13):
    """Seated body: thighs forward to the knee, shins down to the floor, torso up from the hip."""
    parts = []
    for x in (0.2, -0.2):
        parts += leg((x, hip_y, hip_z), (x, knee[0], knee[1]), (x, ankle_y, ankle_z), r=0.15)
    neck = (0, hip_y + 0.98, hip_z - lean)
    parts += torso((0, hip_y - 0.05, hip_z + 0.03), neck)
    parts += [(limb([neck, (0, neck[1] + 0.13, neck[2] - 0.02)], 0.11), BODY)]
    return parts, neck


def longsick():
    """Seated side-on in a wheelchair: big octagonal wheel, back with push handles, footrest."""
    body, neck = seated(1.12, 0.2, (1.18, -0.42), -0.62, ankle_y=0.4)
    hd = pose_head((0, neck[1] + 0.38, neck[2] - 0.05))
    arms = [
        (limb([(0.45, 2.0, 0.2), (0.55, 1.55, 0.35), (0.6, 1.25, 0.05)], 0.105), BODY),
        (limb([(-0.45, 2.0, 0.2), (-0.5, 1.55, 0.3), (-0.52, 1.3, 0.0)], 0.105), BODY),
    ]
    chair = [
        (rbox((0, 0.98, 0.15), (0.42, 0.06, 0.45), 0.03), PROP),  # seat
        (obox((0, 0.98, 0.58), (0, 2.05, 0.66), 0.42, 0.05, 0.03), PROP),  # back
        (limb([(0.36, 2.05, 0.66), (0.36, 2.0, 0.95)], 0.05), PROP),  # push handles
        (limb([(-0.36, 2.05, 0.66), (-0.36, 2.0, 0.95)], 0.05), PROP),
        (oct_ring((0.6, 0.72, 0.38), 0.68, 0.07, 0.05), PROP),  # near wheel, set back under the seat
        (oct_ring((-0.6, 0.72, 0.38), 0.68, 0.07, 0.05), PROP),
        (rbox((0.6, 0.72, 0.38), (0.07, 0.11, 0.11), 0.03), PROP),  # hub
        (limb([(0.6, 0.72, 0.38), (0.5, 0.98, 0.15)], 0.035), PROP),  # axle strut to the seat
        (limb([(0.32, 0.95, -0.25), (0.32, 0.3, -0.62)], 0.04), PROP),  # footrest hangers
        (limb([(-0.32, 0.95, -0.25), (-0.32, 0.3, -0.62)], 0.04), PROP),
        (rbox((0, 0.26, -0.68), (0.36, 0.03, 0.16), 0.02), PROP),
        (rbox((0.3, 0.1, -0.5), (0.05, 0.1, 0.1), 0.03), PROP),  # front casters
        (rbox((-0.3, 0.1, -0.5), (0.05, 0.1, 0.1), 0.03), PROP),
    ]
    return side(body + hd + arms + chair, off=(-0.1, 0, 0))


def tempsick():
    """Standing on two crutches, splayed wide, one leg in a pale cast held forward."""
    parts = [legs()[1], legs()[3]]  # weight on the far leg
    parts += [(limb([(-0.22, 1.5, 0.0), (-0.22, 1.08, -0.5), (-0.22, 0.62, -0.78)], 0.18), MID)]  # cast
    parts += [(rbox((-0.22, 0.54, -0.95), (0.16, 0.09, 0.2), 0.05), MID)]
    parts += trunk() + head()
    crutch = []
    for sx in (-1, 1):
        top, tipg = (sx * 0.66, 2.2, -0.05), (sx * 1.15, 0.03, -0.55)
        crutch += [
            (limb([top, tipg], 0.055), PROP),
            (rbox(top, (0.1, 0.05, 0.2), 0.03), PROP),
            (rbox((sx * 0.78, 1.5, -0.17), (0.06, 0.05, 0.16), 0.03), PROP),
        ]
        sh = SH_L if sx < 0 else SH_R
        parts += [(limb([sh, (sx * 0.66, 1.85, 0.05), (sx * 0.78, 1.5, -0.17)], 0.105), BODY)]
    return [(moved(f, yaw=math.radians(40)), a) for f, a in parts + crutch]


def retired():
    """Seated side-on on a short bench, stooped, flat cap, cane planted ahead."""
    body, neck = seated(1.1, 0.25, (1.12, -0.32), -0.42, lean=0.2)
    hc = (0, neck[1] + 0.33, neck[2] - 0.12)
    hd = pose_head(hc, pitch=0.15)
    cap_ = [
        (rbox((0, hc[1] + 0.25, hc[2] + 0.02), (0.27, 0.07, 0.29), 0.05), PROP),
        (rbox((0, hc[1] + 0.21, hc[2] - 0.34), (0.24, 0.03, 0.12), 0.03), PROP),  # peak
    ]
    hand = (0.48, 1.42, -0.82)
    arms = [
        (limb([(0.45, neck[1] - 0.15, neck[2] + 0.05), (0.52, 1.55, -0.35), hand], 0.105), BODY),
        (limb([(-0.45, neck[1] - 0.15, neck[2] + 0.05), (-0.45, 1.5, 0.05), (-0.3, 1.25, -0.28)], 0.105), BODY),
    ]
    cane = [
        (limb([hand, (0.5, 0.02, -0.9)], 0.075), PROP),
        (limb([hand, (0.5, 1.52, -0.7), (0.5, 1.42, -0.6)], 0.055), PROP),
    ]
    bench = [
        (rbox((0, 0.92, 0.35), (0.46, 0.07, 0.75), 0.03), PROP),  # seat runs on behind
        (rbox((0, 0.42, -0.3), (0.42, 0.42, 0.05), 0.02), PROP),  # end legs
        (rbox((0, 0.42, 1.0), (0.42, 0.42, 0.05), 0.02), PROP),
    ]
    return side(body + hd + cap_ + arms + cane + bench, off=(-0.07, 0, 0))


def discouraged():
    """Seated on the ground, knees drawn up, head down on the knees, arms round the shins."""
    parts = []
    for x in (0.2, -0.2):
        parts += [
            (limb([(x, 0.2, 0.35), (x, 0.98, -0.2), (x, 0.14, -0.5)], 0.15), DARK),
            foot((x, 0.14, -0.55)),
        ]
    neck = (0, 1.12, 0.02)
    parts += torso((0, 0.28, 0.42), neck, DARK)
    parts += pose_head((0, 1.22, -0.25), pitch=1.1)
    for sx in (1, -1):
        parts += [(limb([(sx * 0.42, 1.0, 0.12), (sx * 0.46, 0.62, -0.25), (sx * 0.08, 0.6, -0.42)], 0.105), DARK)]
    return side(parts, off=(0, 0, 0))


GLYPHS = {
    "work": work,
    "unemployed": unemployed,
    "student": student,
    "family": family,
    "longsick": longsick,
    "tempsick": tempsick,
    "retired": retired,
    "discouraged": discouraged,
    "other": other,
    "resident": resident,
    "patient": patient,
    **{f"resident-walk-{k}": (lambda k=k: resident_walk(k / 8)) for k in range(8)},
}

# Contact-shadow footprint (world half-extents in x, z) for the wider glyphs.
FOOTPRINT = {**{f"resident-walk-{k}": (1.3, 1.5) for k in range(8)}, "family": (2.0, 1.0), "longsick": (1.4, 1.0), "retired": (1.4, 1.0), "work": (1.5, 1.0), "tempsick": (1.5, 1.2), "patient": (1.5, 1.2)}


def render(name, size):
    parts = GLYPHS[name]()

    def ground(p):
        return p[:, 1]

    def sdf(p):
        return np.minimum.reduce([ground(p)] + [f(p) for f, _ in parts])

    def albedo(p):
        ds = np.stack([f(p) for f, _ in parts], -1)
        return np.array([a for _, a in parts])[np.argmin(ds, -1)]

    s = size * 2  # supersample the geometry, then screen at output size
    cam = P.Cam(CAM[0], CAM[1], CAM[2], s, s)
    rd = cam.rays()
    t, hit = P.march(sdf, cam.pos, rd, steps=160, far=40.0)
    tone = np.ones(rd.shape[0])
    p = cam.pos + rd[hit] * t[hit, None]
    n = P.normals(sdf, p)
    dif = np.clip(n @ LIGHT, 0, 1)
    sh = P.shadow(sdf, p + n * 0.02, LIGHT, tmax=12.0)
    oc = P.ao(sdf, p, n, 0.25)
    on_ground = (p[:, 1] < 0.01) & (n[:, 1] > 0.9)
    lit = np.ones(len(p))
    fig = np.minimum.reduce([f(p) for f, _ in parts]) < 0.03
    lit[fig] = albedo(p[fig]) * 0.95 * (0.45 * oc[fig] + 0.8 * dif[fig] * sh[fig])
    # Ground is paper except for the short contact shadow right under the figure.
    shade = np.clip(1 - (1 - sh) * 0.3 - (1 - oc) * 0.45, 0, 1)
    fx, fz = FOOTPRINT.get(name, (1.3, 1.3))
    r = np.hypot(p[:, 0] / fx, (p[:, 2] - 0.05) / fz)
    fade = np.clip((r - 0.42) / 0.38, 0, 1)
    ground_tone = 1 - (1 - shade) * (1 - fade)
    tone[hit] = np.where(fig, lit, np.where((r > 1.0) | ~on_ground, 1.0, ground_tone))
    return tone.reshape(s, s)


def write(tone, path, size, seed, preview):
    from PIL import Image

    img = Image.fromarray((np.clip(tone, 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.Resampling.LANCZOS)
    t = np.asarray(img, np.float32) / 255
    t = np.clip((t - 0.04) / 0.9, 0, 1) ** 1.15
    ink = P.halftone(t, cell=3.0, seed=seed)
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
        write(render(name, a.size), a.out / f"f-{name}.png", a.size, a.seed, a.preview)


if __name__ == "__main__":
    main()
