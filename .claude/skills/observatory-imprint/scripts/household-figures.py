# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow"]
# ///
"""Household plates, round 2 (2026-12-09): fuller figures for the People › Households field guide.

The owner kept the field guide's design and motion but found the round-1 group plates too basic.
Same camera, light, floor fade and 45° screen as household-glyphs.py (so the set still matches the
population figures), with figures that read as people: blended limbs with elbows and knees, an egg
head with hair, a pale face, darker trousers and shoes, skirts / coats / cardigans, children in child
proportions (bigger head, shorter legs), and hands that meet by two-bone IK rather than stretched arms.

    uv run household-figures.py OUT [--only children,generations] [--size 480x320] [--preview] [--anchors]

Writes f-household-<type>.png (ink mask; --preview writes two-colour) and, with --anchors,
f-household-<type>.anchors.json for AnnotatedPlate. Scene +x is image left (mirrored camera).
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import math
from pathlib import Path

import numpy as np

_HERE = Path(__file__).resolve().parent


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, _HERE / file)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


P = _load("halftone_plates", "halftone-plates.py")
HG = _load("household_glyphs", "household-glyphs.py")
LIGHT, CAM_HH, write = HG.LIGHT, HG.CAM_HH, HG.write

# albedo: lower = more ink
SKIN, HAIR, GREY, SHOE, DENIM, DARKC = 0.9, 0.28, 0.72, 0.22, 0.42, 0.36


# ───────────────────────── primitives ─────────────────────────
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def ellipsoid(c, r):
    c, r = np.array(c, float), np.array(r, float)

    def f(p):
        q = p - c
        k0 = np.linalg.norm(q / r, axis=-1)
        k1 = np.linalg.norm(q / (r * r), axis=-1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)

    return f


def cone(a, b, r1, r2):
    """Round cone (tapered capsule) from a (radius r1) to b (radius r2)."""
    a, b = np.array(a, float), np.array(b, float)
    ba = b - a
    l2 = float(ba @ ba)
    rr = r1 - r2
    a2 = l2 - rr * rr
    il2 = 1.0 / l2

    def f(p):
        pa = p - a
        y = pa @ ba
        z = y - l2
        v = pa * l2 - y[:, None] * ba
        x2 = np.einsum("ij,ij->i", v, v)
        y2, z2 = y * y * l2, z * z * l2
        k = math.copysign(1, rr) * rr * rr * x2 if rr else np.zeros_like(x2)
        d_top = np.sqrt(x2 + z2) * il2 - r2
        d_bot = np.sqrt(x2 + y2) * il2 - r1
        d_mid = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
        return np.where(np.sign(z) * a2 * z2 > k, d_top, np.where(np.sign(y) * a2 * y2 < k, d_bot, d_mid))

    return f


def rbox(c, b, r=0.04):
    c, b = np.array(c, float), np.array(b, float) - r
    return lambda p: P.sd_box(p, c, b) - r


def cut_below(f, y0):
    """Keep only the part of f above height y0 (hair caps, cap crowns)."""
    return lambda p: np.maximum(f(p), y0 - p[:, 1])


def solve_arm(sh, hand, l1, l2, hint):
    """Two-bone IK: elbow between shoulder and hand, bent towards hint. Hand is pulled in if out of reach."""
    sh, hand, hint = (np.array(v, float) for v in (sh, hand, hint))
    d = hand - sh
    L = np.linalg.norm(d)
    if L > (l1 + l2) * 0.995:
        hand = sh + d / L * (l1 + l2) * 0.995
        d, L = hand - sh, (l1 + l2) * 0.995
    u = d / L
    a = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    h = math.sqrt(max(l1 * l1 - a * a, 0))
    w = hint - (hint @ u) * u
    w = w / (np.linalg.norm(w) or 1)
    return tuple(sh + u * a + w * h), tuple(hand)


# ───────────────────────── a person ─────────────────────────
class Person:
    """One figure, facing the camera (-z), feet on y=0. kind: adult / child / elder."""

    def __init__(self, x, kind="adult", z=0.0, top=0.7, legs=DENIM, skirt=False, coat=False, hair="short",
                 hair_al=HAIR, height=1.0, build=1.0, yaw=0.0, cap=False, cane=None):
        self.x, self.z, self.kind, self.yaw = x, z, kind, yaw
        self.s = 0.6 if kind == "child" else height * (0.97 if kind == "elder" else 1.0)
        self.hs = 0.8 if kind == "child" else self.s  # absolute head scale: a child's head is nearly adult size
        self.top, self.legs_al, self.skirt, self.coat = top, legs, skirt, coat
        self.hair, self.hair_al, self.build, self.cap, self.cane = hair, hair_al, build, cap, cane
        self.stoop = 0.07 if kind == "elder" else 0.0
        self.hands: dict[str, tuple] = {}
        s = self.s
        self.sh = {sd: self.W((sd_x * 0.44 * build, 2.3, 0.0)) for sd, sd_x in (("l", -1), ("r", 1))}
        self.L1, self.L2 = 0.55 * s, 0.52 * s

    # local → world (no yaw on held figures; sharers turn but never hold)
    def W(self, q):
        q = np.array(q, float) * self.s
        q[2] += -self.stoop * max(q[1] - 1.5 * self.s, 0)  # lean the upper body forward a touch
        if self.yaw:
            c, sn = math.cos(self.yaw), math.sin(self.yaw)
            q = np.array([q[0] * c + q[2] * sn, q[1], -q[0] * sn + q[2] * c])
        return tuple(q + np.array([self.x, 0, self.z]))

    def rest(self, side):
        sx = -1 if side == "l" else 1
        return self.W((sx * (0.58 * self.build + 0.04), 1.3, -0.08))

    @property
    def chest(self):
        return self.W((0, 2.0, -0.28))

    @property
    def head_c(self):
        neck_top = np.array(self.W((0, 2.6, 0)))
        return tuple(neck_top + np.array([0, 0.25 * self.hs, -0.02]))

    def parts(self):
        s, b, W = self.s, self.build, self.W
        sc = lambda v: v * s  # noqa: E731
        out: list[tuple] = []
        # legs: hip → knee → ankle, tapered; shoes
        for sx in (-1, 1):
            hip, knee, ank = W((sx * 0.17 * b, 1.55, 0)), W((sx * 0.155 * b, 0.84, -0.02)), W((sx * 0.15 * b, 0.15, 0.02))
            out += [(cone(hip, knee, sc(0.18 * b), sc(0.135)), self.legs_al),
                    (cone(knee, ank, sc(0.135), sc(0.095)), self.legs_al),
                    (ellipsoid(W((sx * 0.15 * b, 0.075, -0.09)), (sc(0.11), sc(0.085), sc(0.21))), SHOE)]
        # pelvis + torso + shoulders
        out += [(ellipsoid(W((0, 1.62, 0)), (sc(0.36 * b), sc(0.2), sc(0.21))), self.legs_al),
                (ellipsoid(W((0, 2.0, 0)), (sc(0.45 * b), sc(0.5), sc(0.28))), self.top),
                (cone(W((-0.38 * b, 2.28, 0)), W((0.38 * b, 2.28, 0)), sc(0.15), sc(0.15)), self.top)]
        if self.skirt:
            out.append((cone(W((0, 1.62, 0)), W((0, 1.0, 0)), sc(0.38 * b), sc(0.44 * b)), self.top * 0.75))
        if self.coat:
            out.append((cone(W((0, 2.1, 0)), W((0, 1.0, 0)), sc(0.41 * b), sc(0.47 * b)), self.top))
        # neck, head, hair
        hc = np.array(self.head_c)
        hs = self.hs
        out += [(cone(W((0, 2.4, 0)), W((0, 2.64, 0)), sc(0.1), sc(0.085)), SKIN),
                (ellipsoid(hc, (0.205 * hs, 0.255 * hs, 0.225 * hs)), SKIN)]
        hair_cap = ellipsoid(hc + np.array([0, 0.035, 0.03]) * hs, (0.225 * hs, 0.255 * hs, 0.245 * hs))
        if self.hair == "short":
            out.append((cut_below(hair_cap, hc[1] + 0.02 * hs), self.hair_al))
            out.append((ellipsoid(hc + np.array([0, -0.02, 0.1]) * hs, (0.21 * hs, 0.22 * hs, 0.16 * hs)), self.hair_al))
        elif self.hair == "long":
            out.append((cut_below(hair_cap, hc[1] - 0.02 * hs), self.hair_al))
            out.append((ellipsoid(hc + np.array([0, -0.22, 0.12]) * hs, (0.25 * hs, 0.34 * hs, 0.14 * hs)), self.hair_al))
        elif self.hair == "bun":
            out.append((cut_below(hair_cap, hc[1] + 0.0 * hs), self.hair_al))
            out.append((ellipsoid(hc + np.array([0, 0.2, 0.17]) * hs, (0.11 * hs, 0.1 * hs, 0.1 * hs)), self.hair_al))
        elif self.hair == "pony":
            out.append((cut_below(hair_cap, hc[1] + 0.0 * hs), self.hair_al))
            out.append((cone(hc + np.array([0, 0.1, 0.22]) * hs, hc + np.array([0, -0.3, 0.28]) * hs, 0.07 * hs, 0.04 * hs), self.hair_al))
        if self.cap:  # flat cap
            out += [(cut_below(ellipsoid(hc + np.array([0, 0.1, 0.03]) * hs, (0.265 * hs, 0.22 * hs, 0.285 * hs)), hc[1] + 0.1 * hs), DARKC),
                    (ellipsoid(hc + np.array([0, 0.13, -0.22]) * hs, (0.19 * hs, 0.035 * hs, 0.12 * hs)), DARKC)]
        # arms by IK to the hand targets (held, cane, or resting)
        for sd in ("l", "r"):
            hand = self.hands.get(sd) or self.rest(sd)
            sh = np.array(self.sh[sd])
            sx = -1 if sd == "l" else 1
            hint = sh + np.array([sx * 0.15, 0.0, 1.0])  # elbows bend back, a little out
            el, hand = solve_arm(sh, hand, self.L1, self.L2, hint)
            out += [(cone(sh, el, sc(0.13), sc(0.105)), self.top),
                    (cone(el, hand, sc(0.105), sc(0.08)), self.top),
                    (ellipsoid(hand, (sc(0.075), sc(0.095), sc(0.075))), SKIN)]
            self.hands[sd] = hand
        if self.cane:
            hand = np.array(self.hands[self.cane])
            sx = -1 if self.cane == "l" else 1
            tipp = hand + np.array([sx * 0.12, -hand[1] + 0.02, -0.25])
            out += [(cone(tuple(hand), tuple(tipp), 0.045, 0.04), SHOE),
                    (cone(tuple(hand + np.array([-sx * 0.02, 0.06, 0.0])), tuple(hand + np.array([sx * 0.16, 0.06, 0.02])), 0.042, 0.042), SHOE)]
        return out


def hold(a: Person, b: Person):
    """a stands left of b (scene x); a's right hand meets b's left at the shorter one's reach."""
    x, y = (a.x + b.x) / 2, 1.34 * min(a.s, b.s)
    if a.kind == "child" and b.kind != "child":  # the adult's arm hangs almost straight; the child reaches up
        x, y = b.x - 0.5 * b.build, 1.36 * b.s
    elif b.kind == "child" and a.kind != "child":
        x, y = a.x + 0.5 * a.build, 1.36 * a.s
    elif a.kind == b.kind == "child":
        y = 0.82 * min(a.s, b.s) / 0.6
    meet = (x, y, -0.18)
    a.hands["r"] = meet
    b.hands["l"] = meet
    return meet


def family(people: list[Person], hold_hands=True):
    meets = [hold(a, b) for a, b in zip(people, people[1:])] if hold_hands else []
    groups = [p.parts() for p in people]
    return groups, people, meets


# ───────────────────────── the plates ─────────────────────────
def pl_one():
    return family([Person(0.0, top=0.66, coat=True, hair="short")])


def pl_couple():
    return family([Person(-0.62, top=0.78, hair="long", skirt=True, height=0.95, build=0.9),
                   Person(0.62, top=0.58, hair="short")])


def pl_children():
    return family([Person(-1.55, top=0.8, hair="long", height=0.95, build=0.9),
                   Person(-0.7, "child", top=0.86, hair="pony", skirt=True),
                   Person(0.35, "child", top=0.55, hair="short", legs=0.5),
                   Person(1.25, top=0.6, hair="short")])


def pl_lone():
    return family([Person(-0.42, top=0.74, hair="bun", height=0.95, build=0.9, coat=True),
                   Person(0.45, "child", top=0.6, hair="short")])


def pl_grown():
    return family([Person(-1.4, top=0.8, hair="bun", skirt=True, height=0.95, build=0.9),
                   Person(0.0, top=0.66, hair="short", height=0.98),
                   Person(1.4, top=0.56, hair="short", hair_al=0.45)])


def pl_older():
    return family([Person(-0.62, "elder", top=0.82, hair="bun", hair_al=GREY, skirt=True, build=0.9, coat=True),
                   Person(0.62, "elder", top=0.62, hair="short", hair_al=GREY, cap=True, cane="r")])


def pl_sharers():
    out = []
    for x, yaw, kw in ((-2.0, math.radians(26), dict(top=0.6, hair="long")),
                       (0.0, math.radians(-10), dict(top=0.82, hair="short", z=0.15)),
                       (2.0, math.radians(-36), dict(top=0.5, hair="pony", skirt=True, build=0.9))):
        out.append(Person(x, yaw=yaw, **kw))
    return family(out, hold_hands=False)


def pl_generations():
    return family([Person(-2.05, "elder", top=0.8, hair="short", hair_al=GREY, cap=True, cane="l"),
                   Person(-0.7, top=0.74, hair="long", height=0.95, build=0.9),
                   Person(0.25, "child", top=0.6, hair="short"),
                   Person(1.15, top=0.6, hair="short")])


def pl_related():
    """Two related adults (brothers, sisters, a parent and a grown child's partner…): side by side, not one family."""
    return family([Person(-0.85, top=0.62, hair="pony", build=0.9, height=0.96, yaw=math.radians(10)),
                   Person(0.85, top=0.78, hair="short", coat=True, yaw=math.radians(-10))], hold_hands=False)


PLATES = {"one": pl_one, "couple": pl_couple, "children": pl_children, "lone": pl_lone, "grown": pl_grown,
          "older": pl_older, "sharers": pl_sharers, "generations": pl_generations, "related": pl_related}


# ───────────────────────── anchors ─────────────────────────
def anchors_for(name, people, meets):
    adults = [p for p in people if p.kind != "child"]
    kids = [p for p in people if p.kind == "child"]
    pts: dict[str, tuple] = {}
    if name == "one":
        pts["person"] = people[0].chest
    elif name == "lone":
        pts.update(parent=adults[0].chest, child=kids[0].chest, hands=meets[0])
    elif name == "generations":
        pts["elder"] = tuple(np.array(people[0].head_c) + [0, 0.32, 0])
        pts["stick"] = tuple(np.array(people[0].hands["l"]) + [0.1, -0.7, -0.15])
        pts["adult-1"], pts["child"], pts["adult-2"] = people[1].chest, people[2].chest, people[3].chest
    elif name == "sharers":
        for i, p in enumerate(people, 1):
            pts[f"adult-{i}"] = p.chest
        pts["apart"] = (-1.0, 0.9, 0.0)
    elif name == "older":
        pts.update({"adult-1": people[0].chest, "adult-2": people[1].chest, "hands": meets[0]})
    elif name == "related":
        pts.update({"adult-1": people[0].chest, "adult-2": people[1].chest})
    else:
        ai = ki = 0
        for p in people:
            if p.kind == "child":
                ki += 1
                pts[f"child-{ki}"] = p.chest
            else:
                ai += 1
                pts[f"adult-{ai}"] = p.chest
        if meets:
            pts["hands"] = meets[0]
    return pts


# ───────────────────────── render ─────────────────────────
def render(name, w, h):
    groups, people, _ = PLATES[name]()
    flat = [pa for g in groups for pa in g]
    feet = [p.x for p in people]

    def person_sdf(g, p):
        d = g[0][0](p)
        for f, _ in g[1:]:
            d = smin(d, f(p), 0.035)
        return d

    def objs(p):
        return np.minimum.reduce([person_sdf(g, p) for g in groups])

    def sdf(p):
        return np.minimum(p[:, 1], objs(p))

    def albedo(p):
        ds = np.stack([f(p) for f, _ in flat], -1)
        return np.array([a for _, a in flat])[np.argmin(ds, -1)]

    W, H = w * 2, h * 2
    cam = P.Cam(CAM_HH[0], CAM_HH[1], CAM_HH[2], W, H)
    rd = cam.rays()
    t, hit = P.march(sdf, cam.pos, rd, steps=200, far=50.0)
    tone = np.ones(rd.shape[0])
    p = cam.pos + rd[hit] * t[hit, None]
    n = P.normals(sdf, p)
    dif = np.clip(n @ LIGHT, 0, 1)
    sh = P.shadow(sdf, p + n * 0.02, LIGHT, tmax=12.0)
    oc = P.ao(sdf, p, n, 0.25)
    fig = objs(p) < 0.03
    lit = np.ones(len(p))
    lit[fig] = albedo(p[fig]) * 0.95 * (0.42 * oc[fig] + 0.82 * dif[fig] * sh[fig])
    shade = np.clip(1 - (1 - sh) * 0.3 - (1 - oc) * 0.45, 0, 1)
    zf = np.array([q.z for q in people])
    r = np.min([np.hypot((p[:, 0] - fx) / 1.1, (p[:, 2] - 0.05 - fz) / 1.0) for fx, fz in zip(feet, zf)], axis=0)
    fade = np.clip((r - 0.42) / 0.38, 0, 1)
    envt = np.where(r > 1.0, 1.0, 1 - (1 - shade) * (1 - fade))
    tone[hit] = np.where(fig, lit, envt)
    return tone.reshape(H, W)


def write_anchors(out: Path, w: int, h: int, names) -> None:
    for name in names:
        _, people, meets = PLATES[name]()
        cam = P.Cam(CAM_HH[0], CAM_HH[1], CAM_HH[2], w, h)
        got = {}
        for part, xyz in anchors_for(name, people, meets).items():
            (xy,), (z,) = cam.project(np.array(xyz, float), 1.0, 1.0)
            assert z > 0, f"{name}/{part} behind camera"
            got[part] = [round(float(xy[0]), 4), round(float(xy[1]), 4)]
        file = f"f-household-{name}"
        (out / f"{file}.anchors.json").write_text(json.dumps({"plate": file, "anchors": got}, indent=2) + "\n")
        print(f"saved {out / file}.anchors.json", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("out", type=Path)
    ap.add_argument("--only", default=",".join(PLATES))
    ap.add_argument("--size", default="480x320")
    ap.add_argument("--seed", type=int, default=5)
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--anchors", action="store_true", help="write anchors JSON only (no render)")
    a = ap.parse_args()
    w, h = (int(v) for v in a.size.lower().split("x"))
    a.out.mkdir(parents=True, exist_ok=True)
    names = [n.strip() for n in a.only.split(",")]
    if a.anchors:
        write_anchors(a.out, w, h, names)
        return
    for name in names:
        write(render(name, w, h), a.out / f"f-household-{name}.png", w, h, a.seed, a.preview)


if __name__ == "__main__":
    main()
