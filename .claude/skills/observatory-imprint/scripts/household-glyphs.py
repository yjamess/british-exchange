# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Household & family life glyphs — round 1 studies for People › Households (lab only).

Two directions, the same six household types in each, so the owner can compare like for like:

  A  hh-<type>    household groups: figures with round heads (matching the population map's resident) standing together
                  on one ground. Families join hands; children are smaller with larger heads; sharers
                  stand apart, each turned their own way.
  B  door-<type>  by the front door: no people — coats on a peg rail and boots on the mat. Children's
                  coats hang on low pegs; a walking stick on the rail marks an older relative.

Types: one (one person), couple, children (couple with children), lone (lone parent),
sharers (unrelated adults), generations (multi-family / three generations).

One camera, light and scale per direction; size is never a quantity. No circles.

Usage:
  uv run household-glyphs.py OUT_DIR [--only hh-one,door-one] [--size 480x320] [--preview]
Writes OUT_DIR/f-household-<type>.png for A (approved 2026-12-09, HOUSEHOLD_PLATES in Plate.tsx) and
OUT_DIR/door-<type>.png for B (dropped) — masks, ink as alpha, or two-colour PNGs with --preview.
Renders one glyph at a time (no process pool).
"""

from __future__ import annotations

import argparse
import importlib.util
import math
from pathlib import Path

import numpy as np

_HERE = Path(__file__).resolve().parent


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, _HERE / file)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


P = _load("halftone_plates", "halftone-plates.py")
G = _load("people_glyphs", "people-glyphs.py")

LIGHT = G.LIGHT
BODY, DARK, PROP, MID, LIGHTP = G.BODY, G.DARK, G.PROP, G.MID, G.LIGHTP
rbox, limb, moved = G.rbox, G.limb, G.moved


def at(parts, x=0.0, z=0.0, yaw=0.0, s=1.0):
    return [(moved(f, off=(x, 0, z), yaw=yaw, s=s), a) for f, a in parts]


# ───────────────────────── A: household groups ─────────────────────────
CHILD = 0.6  # child body scale; head is drawn larger than this


def ball(c, r):
    """Round head, as on the population map's resident figure (the one exemption from square heads)."""
    c = np.array(c, float)
    return lambda p: P.sd_sphere(p, c, r)


def adult_body(x, z=0.0, yaw=0.0):
    return at(G.legs() + G.trunk() + [(ball((0, 2.8, 0), 0.3), DARK)], x, z, yaw)


def child_body(x, z=0.0):
    body = at(G.legs() + G.trunk(), x, z, s=CHILD)
    head = [(ball((x, 1.78, z), 0.23), DARK)]
    return body + head


def arm_to(sh, hand, r=0.105):
    """Arm from shoulder to a hand point with a slight outward elbow."""
    sh, hand = np.array(sh, float), np.array(hand, float)
    mid = (sh + hand) / 2 + np.array([0.06 * np.sign(hand[0] - sh[0] or 1), 0.05, 0.03])
    return [(limb([tuple(sh), tuple(mid), tuple(hand)], r), BODY)]


def shoulders(kind, x):
    if kind == "child":
        return (x - 0.47 * CHILD, 2.36 * CHILD, 0.0), (x + 0.47 * CHILD, 2.36 * CHILD, 0.0)
    return (x - 0.47, 2.36, 0.0), (x + 0.47, 2.36, 0.0)


def rest_hand(kind, x, side):
    s = -1 if side == "l" else 1
    if kind == "child":
        return (x + s * 0.42 * CHILD, 1.52 * CHILD, 0.0)
    return (x + s * 0.7, 1.52, 0.0)


def elder_extras(x, side):
    """Standing older person: flat cap and a cane on the outer side."""
    s = -1 if side == "l" else 1
    hand = (x + s * 0.78, 1.45, -0.3)
    cap = [
        (rbox((x, 3.06, 0.02), (0.31, 0.08, 0.31), 0.06), PROP),
        (rbox((x, 2.99, -0.36), (0.28, 0.03, 0.16), 0.03), PROP),  # peak
    ]
    cane = [
        (limb([hand, (x + s * 0.86, 0.02, -0.36)], 0.075), PROP),
        (limb([hand, (x + s * 0.78, 1.55, -0.12), (x + s * 0.78, 1.45, -0.02)], 0.055), PROP),
    ]
    return cap + cane, hand


def group(members, hold=True):
    """members: list of (kind, x) left→right, kind in adult/child/elder. Neighbours join hands."""
    parts = []
    hands: dict[tuple[int, str], tuple] = {}
    for i, (kind, x) in enumerate(members):
        parts += child_body(x) if kind == "child" else adult_body(x)
    if hold:
        for i in range(len(members) - 1):
            (ka, xa), (kb, xb) = members[i], members[i + 1]
            ya = 1.52 * (CHILD if ka == "child" else 1)
            yb = 1.52 * (CHILD if kb == "child" else 1)
            meet = ((xa + xb) / 2, min(ya, yb) + 0.05 if "child" in (ka, kb) else (ya + yb) / 2, -0.08)
            hands[(i, "r")] = meet
            hands[(i + 1, "l")] = meet
    for i, (kind, x) in enumerate(members):
        sl, sr = shoulders("child" if kind == "child" else "adult", x)
        r = 0.105 * (0.75 if kind == "child" else 1)
        for side, sh in (("l", sl), ("r", sr)):
            if kind == "elder" and (i, side) not in hands:
                extra, hand = elder_extras(x, side)
                parts += extra + arm_to(sh, hand, r)
                continue
            hand = hands.get((i, side), rest_hand("child" if kind == "child" else "adult", x, side))
            parts += arm_to(sh, hand, r)
    return parts


def sharers():
    """Three adults, apart, each turned their own way; nobody's hands joined."""
    parts = []
    for x, yaw in ((-2.1, math.radians(28)), (0.0, math.radians(-12)), (2.1, math.radians(-40))):
        z = 0.15 if x == 0 else 0.0
        parts += adult_body(x, z, yaw) + at(G.arm("l") + G.arm("r"), x, z, yaw)
    return parts


HH = {
    "hh-one": lambda: group([("adult", 0.0)]),
    "hh-couple": lambda: group([("adult", -0.8), ("adult", 0.8)]),
    "hh-children": lambda: group([("adult", -1.75), ("child", -0.75), ("child", 0.25), ("adult", 1.3)]),
    "hh-lone": lambda: group([("adult", -0.6), ("child", 0.65)]),
    "hh-sharers": sharers,
    "hh-generations": lambda: group([("elder", -2.15), ("adult", -0.65), ("child", 0.35), ("adult", 1.35)]),
    # Families by number of children (round 2, 2026-12-09): couple + 1/3, lone parent + 2/3.
    "hh-couple1": lambda: group([('adult', -1.1), ('child', 0.0), ('adult', 1.1)]),
    "hh-couple3": lambda: group([('adult', -2.0), ('child', -0.95), ('child', -0.05), ('child', 0.85), ('adult', 1.9)]),
    "hh-lone2": lambda: group([('adult', -0.95), ('child', 0.15), ('child', 1.05)]),
    "hh-lone3": lambda: group([('adult', -1.4), ('child', -0.3), ('child', 0.6), ('child', 1.5)]),
}
HH_FEET = {
    "hh-one": [0.0],
    "hh-couple": [-0.8, 0.8],
    "hh-children": [-1.75, -0.75, 0.25, 1.3],
    "hh-lone": [-0.6, 0.65],
    "hh-sharers": [-2.1, 0.0, 2.1],
    "hh-generations": [-2.15, -0.65, 0.35, 1.35],
    "hh-couple1": [-1.1, 0.0, 1.1],
    "hh-couple3": [-2.0, -0.95, -0.05, 0.85, 1.9],
    "hh-lone2": [-0.95, 0.15, 1.05],
    "hh-lone3": [-1.4, -0.3, 0.6, 1.5],
}

# ───────────────────────── B: by the front door ─────────────────────────
WALL_Z = 0.32  # wall face; coats hang just in front of it
HOOK_Y = 3.0  # adult peg height
LOW_Y = 2.25  # child peg height


def xbox(c, b, ang, r=0.05):
    """Rounded box in the x-y plane, rotated by ang (radians) about z."""
    c, b = np.array(c, float), np.array(b, float) - r
    ca, sa = math.cos(ang), math.sin(ang)

    def f(p):
        q = p - c
        q = np.stack([q[:, 0] * ca + q[:, 1] * sa, -q[:, 0] * sa + q[:, 1] * ca, q[:, 2]], -1)
        qq = np.abs(q) - b
        return np.linalg.norm(np.maximum(qq, 0), axis=-1) + np.minimum(np.max(qq, axis=-1), 0) - r

    return f


def coat(x, hook_y, s=1.0, long=True):
    """A coat hung by its loop: sloping shoulders, straight body, sleeves hanging, placket line."""
    z = WALL_Z - 0.34
    k = s
    L = (1.45 if long else 1.05) * k
    top = hook_y - 0.12 * k
    parts = [
        (xbox((x, top - 0.1 * k - L / 2, z), (0.38 * k, L / 2, 0.15 * k), 0, 0.07 * k), BODY),
        (xbox((x, top + 0.05 * k, z + 0.16 * k), (0.2 * k, 0.24 * k, 0.09 * k), 0, 0.08 * k), DARK),  # hood hanging behind
        (xbox((x - 0.2 * k, top - 0.25 * k - L * 0.62, z - 0.155 * k), (0.11 * k, 0.025 * k, 0.01), 0, 0.01), LIGHTP),  # pocket flaps
        (xbox((x + 0.2 * k, top - 0.25 * k - L * 0.62, z - 0.155 * k), (0.11 * k, 0.025 * k, 0.01), 0, 0.01), LIGHTP),
        (xbox((x - 0.2 * k, top - 0.12 * k, z), (0.24 * k, 0.09 * k, 0.12 * k), 0.5, 0.05 * k), BODY),
        (xbox((x + 0.2 * k, top - 0.12 * k, z), (0.24 * k, 0.09 * k, 0.12 * k), -0.5, 0.05 * k), BODY),
        (limb([(x - 0.4 * k, top - 0.28 * k, z - 0.02), (x - 0.47 * k, top - 0.28 * k - 0.95 * k, z - 0.04)], 0.1 * k), DARK),
        (limb([(x + 0.4 * k, top - 0.28 * k, z - 0.02), (x + 0.47 * k, top - 0.28 * k - 0.95 * k, z - 0.04)], 0.1 * k), DARK),
        (xbox((x, top - 0.25 * k - L / 2, z - 0.155 * k), (0.025 * k, L / 2 - 0.1 * k, 0.01), 0, 0.01), LIGHTP),
        (xbox((x, top + 0.02, z + 0.02), (0.14 * k, 0.08 * k, 0.1 * k), 0, 0.04 * k), DARK),  # collar
    ]
    return parts


def peg(x, y):
    return [(limb([(x, y, WALL_Z), (x, y - 0.02, WALL_Z - 0.42), (x, y + 0.1, WALL_Z - 0.48)], 0.045), PROP)]


def rail(x0, x1, y):
    return [(rbox(((x0 + x1) / 2, y + 0.02, WALL_Z - 0.03), ((x1 - x0) / 2, 0.07, 0.035), 0.015), MID)]


def boots(x, s=1.0, tall=True):
    """A pair of boots side by side on the floor, toes to the camera."""
    k = s
    h = (0.55 if tall else 0.25) * k
    out = []
    for dx in (-0.17 * k, 0.17 * k):
        out += [
            (rbox((x + dx, h / 2 + 0.06 * k, WALL_Z - 0.45), (0.13 * k, h / 2, 0.13 * k), 0.05 * k), DARK),
            (rbox((x + dx, 0.07 * k, WALL_Z - 0.55 * k - 0.15), (0.13 * k, 0.07 * k, 0.26 * k), 0.05 * k), DARK),
        ]
    return out


def stick(x):
    """Walking stick hooked over the rail by its crook."""
    y, z = HOOK_Y + 0.22, WALL_Z - 0.12
    return [
        (limb([(x, y, z), (x, 0.06, z - 0.12)], 0.055), PROP),
        (limb([(x, y, z), (x + 0.12, y + 0.17, z), (x + 0.3, y + 0.17, z), (x + 0.38, y + 0.02, z), (x + 0.38, y - 0.12, z)], 0.05), PROP),
    ]


def door(coats_, boots_, extra=()):
    """coats_: list of (x, 'adult'|'child'); boots_: list of (x, 'adult'|'child')."""
    parts = rail(-2.7, 2.7, HOOK_Y)
    for x, k in coats_:
        y = HOOK_Y if k == "adult" else LOW_Y
        parts += peg(x, y) + coat(x, y, 1.0 if k == "adult" else 0.62, long=k == "adult")
    for x, k in boots_:
        parts += boots(x, 1.0 if k == "adult" else 0.6, tall=True)
    return parts + list(extra)


DOOR = {
    "door-one": lambda: door([(0.0, "adult")], [(0.0, "adult")]),
    "door-couple": lambda: door([(-0.55, "adult"), (0.55, "adult")], [(-0.55, "adult"), (0.55, "adult")]),
    "door-children": lambda: door(
        [(-1.7, "adult"), (-0.6, "adult"), (0.5, "child"), (1.35, "child")],
        [(-1.7, "adult"), (-0.6, "adult"), (0.5, "child"), (1.35, "child")],
    ),
    "door-lone": lambda: door([(-0.5, "adult"), (0.55, "child")], [(-0.5, "adult"), (0.55, "child")]),
    # sharers: three coats on three separate single pegs, no shared rail
    "door-sharers": lambda: (
        [p for x in (-1.9, 0.0, 1.9) for p in rbox_plaque(x)]
        + [p for x in (-1.9, 0.0, 1.9) for p in peg(x, HOOK_Y) + coat(x, HOOK_Y)]
        + [p for x in (-1.9, 0.0, 1.9) for p in boots(x)]
    ),
    "door-generations": lambda: door(
        [(-1.75, "adult"), (-0.55, "adult"), (0.65, "adult"), (1.7, "child")],
        [(-1.75, "adult"), (-0.55, "adult"), (0.65, "adult"), (1.7, "child")],
        extra=stick(-2.6),
    ),
}


def rbox_plaque(x):
    """A small single-peg board — each sharer's own peg."""
    return [(rbox((x, HOOK_Y + 0.02, WALL_Z - 0.03), (0.16, 0.16, 0.035), 0.015), MID)]


# ───────────────────────── render ─────────────────────────
CAM_HH = ((-1.8, 2.7, -10.8), (0.0, 1.55, 0.0), 26)
CAM_DOOR = ((-1.7, 2.3, -10.2), (0.0, 1.7, 0.0), 26)


def render(name, w, h):
    is_door = name.startswith("door-")
    parts = (DOOR if is_door else HH)[name]()
    cam_def = CAM_DOOR if is_door else CAM_HH

    def env(p):
        d = p[:, 1]
        if is_door:
            d = np.minimum(d, WALL_Z - p[:, 2])
        return d

    def objs(p):
        return np.minimum.reduce([f(p) for f, _ in parts])

    def sdf(p):
        return np.minimum(env(p), objs(p))

    def albedo(p):
        ds = np.stack([f(p) for f, _ in parts], -1)
        return np.array([a for _, a in parts])[np.argmin(ds, -1)]

    W, H = w * 2, h * 2
    cam = P.Cam(cam_def[0], cam_def[1], cam_def[2], W, H)
    rd = cam.rays()
    t, hit = P.march(sdf, cam.pos, rd, steps=180, far=50.0)
    tone = np.ones(rd.shape[0])
    p = cam.pos + rd[hit] * t[hit, None]
    n = P.normals(sdf, p)
    dif = np.clip(n @ LIGHT, 0, 1)
    sh = P.shadow(sdf, p + n * 0.02, LIGHT, tmax=12.0)
    oc = P.ao(sdf, p, n, 0.25)
    fig = objs(p) < 0.03
    lit = np.ones(len(p))
    lit[fig] = albedo(p[fig]) * 0.95 * (0.45 * oc[fig] + 0.8 * dif[fig] * sh[fig])
    shade = np.clip(1 - (1 - sh) * 0.3 - (1 - oc) * 0.45, 0, 1)
    if is_door:
        # wall and floor stay paper except shadow and contact right around the objects
        shade_w = np.clip(1 - (1 - sh) * 0.22, 0, 1)  # cast shadow only, light; no AO haze
        near = np.clip((objs(p) - 0.05) / 0.5, 0, 1)
        envt = 1 - (1 - shade_w) * (1 - near)
        # faint floor line where wall meets floor, ending short of the frame
        envt = np.where((np.abs(p[:, 2] - WALL_Z) < 0.03) & (p[:, 1] < 0.03) & (np.abs(p[:, 0]) < 3.0), 0.55, envt)
    else:
        feet = HH_FEET[name]
        r = np.min([np.hypot((p[:, 0] - fx) / 1.1, (p[:, 2] - 0.05) / 1.0) for fx in feet], axis=0)
        fade = np.clip((r - 0.42) / 0.38, 0, 1)
        envt = np.where(r > 1.0, 1.0, 1 - (1 - shade) * (1 - fade))
    tone[hit] = np.where(fig, lit, envt)
    return tone.reshape(H, W)


def write(tone, path, w, h, seed, preview):
    from PIL import Image

    img = Image.fromarray((np.clip(tone, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.Resampling.LANCZOS)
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


ALL = {**HH, **DOOR}


# ───────────────────────── callout anchors (AnnotatedPlate) ─────────────────────────
# Named points on each household plate, in the scene's own coordinates; projected through CAM_HH to
# fractions of the image, so UI tags sit on the figures at any display size (same idea as plate-anchors.py).
ADULT, CHILD, HAND_AA, HAND_AC = 2.0, 1.2, 1.55, 0.96
ANCHORS = {
    "hh-one": {"person": (0.0, ADULT, -0.2)},
    "hh-couple": {"adult-1": (-0.8, ADULT, -0.2), "adult-2": (0.8, ADULT, -0.2), "hands": (0.0, HAND_AA, -0.1)},
    "hh-children": {
        "adult-1": (-1.75, ADULT, -0.2),
        "child-1": (-0.75, CHILD, -0.15),
        "child-2": (0.25, CHILD, -0.15),
        "adult-2": (1.3, ADULT, -0.2),
        "hands": (-1.25, HAND_AC, -0.1),
    },
    "hh-lone": {"parent": (-0.6, ADULT, -0.2), "child": (0.65, CHILD, -0.15), "hands": (0.03, HAND_AC, -0.1)},
    "hh-sharers": {"adult-1": (-2.1, ADULT, -0.2), "adult-2": (0.0, ADULT, -0.05), "adult-3": (2.1, ADULT, -0.2), "apart": (-1.05, 0.9, 0.0)},
    "hh-generations": {
        "elder": (-2.15, 3.1, -0.1),
        "stick": (-2.95, 0.7, -0.36),
        "adult-1": (-0.65, ADULT, -0.2),
        "child": (0.35, CHILD, -0.15),
        "adult-2": (1.35, ADULT, -0.2),
    },
}


def write_anchors(out: Path, w: int, h: int) -> None:
    import json

    for name, pts in ANCHORS.items():
        cam = P.Cam(CAM_HH[0], CAM_HH[1], CAM_HH[2], w, h)
        got = {}
        for part, xyz in pts.items():
            (xy,), (z,) = cam.project(np.array(xyz, float), 1.0, 1.0)
            assert z > 0, f"{name}/{part} behind camera"
            got[part] = [round(float(xy[0]), 4), round(float(xy[1]), 4)]
        file = f"f-household-{name[3:]}"
        (out / f"{file}.anchors.json").write_text(json.dumps({"plate": file, "anchors": got}, indent=2) + "\n")
        print(f"saved {out / file}.anchors.json", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("out", type=Path)
    ap.add_argument("--only", default=",".join(ALL))
    ap.add_argument("--size", default="480x320")
    ap.add_argument("--seed", type=int, default=5)
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--anchors", action="store_true", help="write f-household-<type>.anchors.json only (no render)")
    a = ap.parse_args()
    w, h = (int(v) for v in a.size.lower().split("x"))
    a.out.mkdir(parents=True, exist_ok=True)
    if a.anchors:
        write_anchors(a.out, w, h)
        return
    for name in a.only.split(","):
        name = name.strip()
        file = f"f-household-{name[3:]}" if name.startswith("hh-") else name  # approved set sits with the f- figures
        write(render(name, w, h), a.out / f"{file}.png", w, h, a.seed, a.preview)


if __name__ == "__main__":
    main()
