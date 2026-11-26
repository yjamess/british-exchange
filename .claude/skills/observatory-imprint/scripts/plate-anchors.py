# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Callout anchors for specimen plates: where each named part lands on the published image.

Uses the plate's own camera (from energy-tech-types.py), so numbered callout tags in the UI sit
exactly on the blade tip, nacelle, dome… without re-rendering. Positions are fractions of the
image (0–1, origin top-left), so they hold at any display size.

Usage:
  uv run plate-anchors.py OUT_DIR [--only offshore,nuclear]
Writes OUT_DIR/e-<id>.anchors.json  →  {"plate": "e-offshore", "anchors": {"hub": [x, y], …}}
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import math
from pathlib import Path

import numpy as np

_HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("energy_tech_types", _HERE / "energy-tech-types.py")
assert _spec and _spec.loader
E = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(E)


def _offshore():
    base, hub_h, blade, rot = np.array([0.0, 6.2, 0.0]), 19.0, 13.0, 0.35  # frame 0 of the still
    hub = base + [0.0, hub_h, -1.4]
    tip = hub + [-(blade + 0.4) * math.sin(rot), (blade + 0.4) * math.cos(rot), 0.0]
    return {
        "blade-tip": tip,
        "hub": base + [0.0, hub_h, -1.1],
        "nacelle": base + [0.0, hub_h + 0.1, 1.6],
        "tower": base + [0.0, 9.0, -0.75],
        "transition-piece": [0.0, 4.5, -1.15],
        "monopile": [0.0, 1.2, -1.0],
    }


def _nuclear():
    return {
        "dome": [-3.5, 16.5, -3.0],
        "reactor-building": [0.0, 6.0, -6.0],
        "turbine-hall": [10.0, 8.0, -4.0],
        "vent-stack": [-15.0, 24.0, 5.2],
        "shoreline": [4.0, 0.0, -18.0],
    }


def _onshore():
    b0 = float(E.hill_h(np.array([0.0]), np.array([0.0]))[0])
    b1 = float(E.hill_h(np.array([-14.0]), np.array([88.0]))[0])
    base, hub_h, blade, rot = np.array([0.0, b0, 0.0]), 19.0, 13.0, 0.9
    hub = base + [0.0, hub_h, -1.4]
    return {
        "blade-tip": hub + [-(blade + 0.4) * math.sin(rot), (blade + 0.4) * math.cos(rot), 0.0],
        "hub": base + [0.0, hub_h, -1.1],
        "tower": base + [0.0, 8.0, -0.75],
        "hilltop": base + [3.0, 0.2, -3.0],
        "wind-farm": [-14.0, b1 + 19.0, 88.0],
    }


def _solar():
    return {
        "panel-row": [3.0, 1.5, -6.2],
        "mounting-frame": [-5.0, 0.45, -6.6],
        "next-row": [0.0, 1.6, 5.0],
        "field": [-7.0, 0.0, -11.0],
    }


def _hydro():
    back = lambda y: 1.4 + 9.0 * (1 - min(max(y, 0.0), 16.0) / 16.0)
    return {
        "reservoir": [-6.0, 14.8, 22.0],
        "dam": [-14.0, 8.0, -back(8.0)],
        "spillway": [0.0, 6.0, -back(6.0) - 0.3],
        "penstocks": [9.0, 9.0, -7.0],
        "power-house": [9.0, 3.0, -18.0],
        "river": [-1.0, 0.3, -28.0],
    }


def _bioenergy():
    return {
        "fuel-store": [-17.0, 8.5, -4.6],
        "conveyor": [-3.0, 14.5, 1.2],
        "boiler-house": [11.0, 15.0, -3.6],
        "turbine-hall": [12.0, 6.0, -15.6],
        "stack": [22.0, 40.0, 10.2],
    }


ANCHORS = {"offshore": _offshore, "onshore": _onshore, "solar": _solar, "hydro": _hydro, "bioenergy": _bioenergy, "nuclear": _nuclear}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("out", type=Path)
    ap.add_argument("--only", default=",".join(ANCHORS))
    ap.add_argument("--size", default="1000x1000", help="the plate's render size (aspect is what matters)")
    a = ap.parse_args()
    w, h = (int(v) for v in a.size.lower().split("x"))
    for name in a.only.split(","):
        name = name.strip()
        cam_args = E.SCENES[name]()[0]
        cam = E.P.Cam(cam_args[0], cam_args[1], cam_args[2], w, h)
        pts = ANCHORS[name]()
        out = {}
        for part, xyz in pts.items():
            (xy,), (z,) = cam.project(np.array(xyz, float), 1.0, 1.0)
            if z <= 0:
                raise SystemExit(f"{name}/{part} is behind the camera")
            out[part] = [round(float(xy[0]), 4), round(float(xy[1]), 4)]
        path = a.out / f"e-{name}.anchors.json"
        path.write_text(json.dumps({"plate": f"e-{name}", "anchors": out}, indent=2) + "\n")
        print(f"saved {path}", out)


if __name__ == "__main__":
    main()
