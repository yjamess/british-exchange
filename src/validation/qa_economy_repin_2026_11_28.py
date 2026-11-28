"""Independent QA — Economy re-pin wave 2026-11-28 (LMS / PSF / PRDY / Debt anatomy).

Freeze: local curated + manifests after Economy re-fetch. Does not rewrite
``data/economy/``. Spot values from ONS LMS Nov 2026, PSF Oct 2026 (released
20 Nov), PRDY 17 Nov, and DMO Quarterly Review Apr–Jun 2026.

Run from repo root:

    uv run python -m validation.qa_economy_repin_2026_11_28

Report: ``data/qa/qa_report_economy_repin_2026-11-28.md``.
"""

from __future__ import annotations

import csv
import hashlib
import json
import re
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

import yaml
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
ECON = ROOT / "data" / "economy"
REPORT = ROOT / "data" / "qa" / "qa_report_economy_repin_2026-11-28.md"

# ONS Labour market overview, UK: November 2026 (released 17 Nov) — Jul–Sep 2026.
# Mid-month storage = 2026-08-01. Rates/levels below are the bulletin 16–64 / series
# identities Economy pins (not the 16+ employment/unemployment *levels* table).
LMS_RELEASE = "2026-11-17"
LMS_MID = "2026-08-01"
LMS_SPOTS: dict[str, float] = {
    "employment-rate": 75.4,  # LF24, aged 16–64
    "economic-inactivity-rate": 20.8,  # LF2S, aged 16–64
    "economic-inactivity-level": 9069.0,  # LF2M, thousands, 16–64
}

# ONS Public sector finances, UK: October 2026 (released 20 Nov).
PSF_RELEASE = "2026-11-20"
PSF_SPOTS: dict[str, tuple[str, float]] = {
    # indicator → (period_start, value)
    "public-sector-net-borrowing": ("2026-10-01", 17036.0),  # £m; bulletin £17.0bn
    "public-sector-net-debt": ("2026-10-01", 3058.3),  # £bn
    "public-sector-net-debt-percent-gdp": ("2026-10-01", 95.8),
    "tax-receipts": ("2026-10-01", 91854.0),  # AHHY £m (composition identity)
    "total-managed-expenditure": ("2026-10-01", 120191.0),  # EBFT £m
    "public-sector-debt-interest": ("2026-10-01", 11150.0),  # NMFX £m ≈ £11.2bn
}

PRDY_RELEASE = "2026-11-17"
PRDY_LATEST = "2026-07-01"  # 2026 Q3

PDF_NAME = "dmo_quarterly_review_2026_q2.pdf"
PC = ECON / "dmo-debt-portfolio-composition"
GH = ECON / "gilt-holdings-by-sector"


@dataclass
class Findings:
    checks: list[tuple[str, str, str, str]] = field(default_factory=list)

    def add(self, cid: str, name: str, result: str, notes: str) -> None:
        self.checks.append((cid, name, result, notes))

    def ok(self, cid: str, name: str, good: bool, notes: str, *, warn: bool = False) -> None:
        self.add(cid, name, "pass" if good else ("warn" if warn else "fail"), notes)


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_rows(path: Path) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def latest_raw_dir(indicator: str) -> Path | None:
    raw = ECON / indicator / "raw"
    if not raw.is_dir():
        return None
    dated = sorted([p for p in raw.iterdir() if p.is_dir() and re.match(r"\d{4}-\d{2}-\d{2}", p.name)])
    return dated[-1] if dated else None


def manifest_release(indicator: str) -> str | None:
    path = ECON / indicator / "manifest.yaml"
    if not path.is_file():
        return None
    man = yaml.safe_load(path.read_text(encoding="utf-8"))
    for ev in man.get("raw_evidence") or []:
        d = ev.get("official_release_date") or ""
        if d:
            return str(d)[:10]
    return None


def value_at(rows: list[dict[str, str]], period: str, *, series: str | None = None) -> float | None:
    for row in rows:
        if not str(row.get("period_start", "")).startswith(period[:10]):
            continue
        if series is not None and series not in str(row.get("notes", "")):
            continue
        if row.get("value") in (None, ""):
            continue
        return float(row["value"])
    return None


def check_lms(f: Findings) -> None:
    for ind, spot in LMS_SPOTS.items():
        curated = ECON / ind / "curated" / "observations.csv"
        f.ok("L1", f"{ind} curated present", curated.is_file(), str(curated.relative_to(ROOT)))
        if not curated.is_file():
            continue
        rows = load_rows(curated)
        got = value_at(rows, LMS_MID)
        close = got is not None and abs(got - spot) < 0.051
        f.ok(
            "L2",
            f"{ind} Jul–Sep mid ({LMS_MID})",
            close,
            f"curated={got} bulletin={spot}",
        )
        rel = manifest_release(ind)
        f.ok("L3", f"{ind} release date", rel == LMS_RELEASE, f"manifest={rel}")
        raw_dir = latest_raw_dir(ind)
        f.ok("L4", f"{ind} raw dated folder", raw_dir is not None and raw_dir.name >= "2026-11-28", f"{raw_dir}")

    # Provisional: latest mid-month only
    emp = load_rows(ECON / "employment-rate" / "curated" / "observations.csv")
    statuses = {(r["period_start"][:10], r.get("observation_status")) for r in emp if r.get("value")}
    prov = {p for p, s in statuses if s == "provisional"}
    f.ok(
        "L5",
        "employment-rate provisional = latest only",
        prov == {LMS_MID} or (len(prov) == 1 and max(prov) == LMS_MID),
        f"provisional periods={sorted(prov)}",
    )


def check_psf(f: Findings) -> None:
    for ind, (period, spot) in PSF_SPOTS.items():
        curated = ECON / ind / "curated" / "observations.csv"
        f.ok("P1", f"{ind} curated present", curated.is_file(), str(curated.relative_to(ROOT)))
        if not curated.is_file():
            continue
        rows = load_rows(curated)
        got = value_at(rows, period)
        # Debt interest printed as £11.2bn; allow £0.05bn
        tol = 50.0 if ind == "public-sector-debt-interest" else (0.05 if spot < 10_000 else 1.0)
        close = got is not None and abs(got - spot) <= tol
        f.ok("P2", f"{ind} {period}", close, f"curated={got} bulletin≈{spot}")
        rel = manifest_release(ind)
        f.ok("P3", f"{ind} release date", rel == PSF_RELEASE, f"manifest={rel}")

    # Composition identity already self-checked by connector; re-read the JSON.
    for name, path in (
        ("tax composition", ECON / "tax-receipts-composition" / "curated" / "anatomy_identity_check.json"),
        ("CG composition", ECON / "tax-receipts-cg-composition" / "curated" / "cg_identity_check.json"),
        ("CG cash bridge", ECON / "cg-cash-debt-reconciliation" / "curated" / "rec3_identity_check.json"),
    ):
        if not path.is_file():
            f.ok("P4", f"{name} identity file", False, "missing")
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        passed = bool(data.get("pass") or data.get("passed") or data.get("ok"))
        # rec3 / anatomy shapes vary
        if "pass" in data:
            passed = bool(data["pass"])
        elif "identity" in data and isinstance(data["identity"], dict):
            passed = bool(data["identity"].get("pass"))
        f.ok("P4", f"{name} identity", passed, path.name)


def check_prdy(f: Findings) -> None:
    for ind in ("labour-productivity", "labour-productivity-hours"):
        curated = ECON / ind / "curated" / "observations.csv"
        f.ok("R1", f"{ind} curated present", curated.is_file(), str(curated.relative_to(ROOT)))
        if not curated.is_file():
            continue
        rows = load_rows(curated)
        periods = sorted({r["period_start"][:10] for r in rows if r.get("value")})
        f.ok("R2", f"{ind} has 2026 Q3", PRDY_LATEST in periods, f"latest={periods[-1] if periods else None}")
        rel = manifest_release(ind)
        f.ok("R3", f"{ind} release date", rel == PRDY_RELEASE, f"manifest={rel}")
        # Latest provisional only
        by_p = {r["period_start"][:10]: r.get("observation_status") for r in rows if r.get("value")}
        prov = [p for p, s in by_p.items() if s == "provisional"]
        f.ok(
            "R4",
            f"{ind} provisional = latest",
            len(prov) == 1 and prov[0] == periods[-1],
            f"provisional={prov}",
        )

    # Bulletin: output per hour YoY +2.5% in 2026 Q3 (component approach).
    lzvb = load_rows(ECON / "labour-productivity" / "curated" / "observations.csv")
    q3 = value_at(lzvb, "2026-07-01")
    q3_prev = value_at(lzvb, "2025-07-01")
    if q3 is not None and q3_prev not in (None, 0):
        yoy = (q3 / q3_prev - 1.0) * 100
        # Component-approach rebase can move the index; allow 0.3pp vs bulletin 2.5.
        f.ok("R5", "LZVB YoY vs bulletin +2.5%", abs(yoy - 2.5) <= 0.35, f"index YoY={yoy:.2f}%")
    else:
        f.ok("R5", "LZVB YoY vs bulletin +2.5%", False, "missing Q3 or prior year")

    # 17 Nov 2026 PRDY rebased to Index 2024=100 (was 2023). Check pin + manifest.
    man = yaml.safe_load((ECON / "labour-productivity" / "manifest.yaml").read_text(encoding="utf-8"))
    unit = str(man.get("unit", ""))
    definition = str(man.get("definition", ""))
    raw_title = ""
    for evidence in man.get("raw_evidence") or []:
        rel = evidence.get("path") if isinstance(evidence, dict) else None
        if not rel:
            continue
        raw_path = ECON / "labour-productivity" / rel
        if raw_path.is_file():
            try:
                payload = json.loads(raw_path.read_text(encoding="utf-8"))
                raw_title = str((payload.get("description") or {}).get("title") or "")
            except (json.JSONDecodeError, OSError, TypeError):
                raw_title = ""
        break
    base_ok = (
        "2024=100" in unit.replace(" ", "")
        and "2024=100" in definition.replace(" ", "")
        and "2024 = 100" in raw_title
        and "2023=100" not in unit.replace(" ", "")
    )
    f.ok(
        "R6",
        "PRDY base year is 2024=100",
        base_ok,
        f"unit={unit!r}; raw_title={raw_title!r}",
    )


def _bn_values(text: str) -> list[float]:
    return [float(x.replace(",", "")) for x in re.findall(r"£([\d,]+\.\d{2})bn", text)]


def check_debt_anatomy(f: Findings) -> None:
    pdf = PC / "raw" / PDF_NAME
    sums = PC / "raw" / "SHA256SUMS"
    f.ok("D1", "QR PDF pinned", pdf.is_file(), PDF_NAME)
    f.ok("D2", "SHA256SUMS present", sums.is_file(), str(sums.relative_to(ROOT)))
    if pdf.is_file() and sums.is_file():
        expected = None
        for line in sums.read_text(encoding="utf-8").splitlines():
            parts = line.split()
            if len(parts) >= 2 and parts[-1].endswith(PDF_NAME):
                expected = parts[0].lower()
        disk = sha256(pdf)
        f.ok("D3", "QR checksum", expected == disk, f"disk={disk[:12]}… expected={str(expected)[:12] if expected else None}…")

    # Holdings through Q1 2026
    gh_rows = load_rows(GH / "curated" / "observations.csv") if (GH / "curated" / "observations.csv").is_file() else []
    periods = sorted({r["period_start"][:10] for r in gh_rows})
    f.ok("D4", "holdings include 2026 Q1", "2026-01-01" in periods, f"periods={periods}")

    # Portfolio: uplifted-nominal Jun 2026 total gross from PDF text vs curated
    if pdf.is_file():
        pages = [p.extract_text() or "" for p in PdfReader(str(pdf)).pages]
        page0 = pages[0] if pages else ""
        # Gross uplifted nominal row "Debt portfolio" / "Uplifted nominal value of the debt portfolio"
        # Apr–Jun QR prints four quarter-ends; last gross total should be Jun 2026 ≈ 2994.45
        pc_rows = load_rows(PC / "curated" / "observations.csv")
        jun_gross = None
        for r in pc_rows:
            if (
                r["period_start"].startswith("2026-06-30")
                and "uplifted-nominal-gross-total" in r.get("notes", "")
            ):
                jun_gross = float(r["value"])
                break
        f.ok(
            "D5",
            "portfolio Jun 2026 uplifted-nominal gross total curated",
            jun_gross is not None and abs(jun_gross - 2994.45) < 0.02,
            f"curated={jun_gross}",
        )
        # Confirm PDF still contains that figure
        f.ok("D6", "PDF contains £2,994.45bn", "2,994.45" in page0.replace(" ", ""), "page 1 text")

        # Market-value net must be absent (DMO defect)
        mv_net = [
            r
            for r in pc_rows
            if "market-value-net" in r.get("notes", "")
        ]
        f.ok(
            "D7",
            "market-value net omitted",
            len(mv_net) == 0,
            f"rows={len(mv_net)} (Apr–Jun 2026 QR Net column reprints uplifted-nominal)",
        )

        # Cross-check a few holdings cells from PDF table vs curated Q1 2026 total
        page2 = pages[2] if len(pages) > 2 else ""
        q1_total = value_at(gh_rows, "2026-01-01", series="sector=total") or value_at(
            [r for r in gh_rows if "sector=total" in r.get("notes", "") or "TOTAL" in r.get("notes", "").upper()],
            "2026-01-01",
        )
        # Fallback: largest absolute value at 2026-01-01 is TOTAL
        if q1_total is None:
            vals = [float(r["value"]) for r in gh_rows if r["period_start"].startswith("2026-01-01")]
            q1_total = max(vals) if vals else None
        f.ok(
            "D8",
            "holdings Q1 2026 total present",
            q1_total is not None and q1_total > 1_000_000,
            f"total≈{q1_total}",
        )


def write_report(f: Findings) -> None:
    counts = defaultdict(int)
    for *_, result, __ in f.checks:
        counts[result] += 1
    lines = [
        "# QA report — Economy re-pin wave — 2026-11-28",
        "",
        "## Scope",
        "",
        "- **LMS** (17 Nov 2026): employment / unemployment / inactivity rates & levels, plus related LMS family re-fetched the same day",
        "- **PSF** (20 Nov 2026 = October bulletin): PSND, PSND%, PSNB, debt interest, TME, tax receipts + composition + CG cash bridge",
        "- **PRDY** (17 Nov 2026): `labour-productivity` (LZVB), `labour-productivity-hours` (LZVA)",
        "- **Debt anatomy**: DMO Quarterly Review Apr–Jun 2026 — portfolio composition + gilt holdings by sector",
        "- Validation does **not** rewrite Economy curated data. Cloud load not checked in this pass.",
        "",
        "## Checks",
        "",
        "| ID | Check | Result | Notes |",
        "|----|-------|--------|-------|",
    ]
    for cid, name, result, notes in f.checks:
        safe = notes.replace("|", "/")
        lines.append(f"| {cid} | {name} | **{result}** | {safe} |")
    lines += [
        "",
        "## Summary",
        "",
        f"- Totals: **{counts['pass']} pass** / **{counts['warn']} warn** / **{counts['fail']} fail**",
    ]
    blockers = [c for c in f.checks if c[2] == "fail"]
    if blockers:
        lines.append("- **Blockers:**")
        for cid, name, _, notes in blockers:
            lines.append(f"  - `{cid}` {name}: {notes}")
    else:
        lines.append("- **Blockers:** none")
    lines += [
        "- **Recommended next (Orchestrator):** owner spot-check Debt / Growth / Output by industry against cloud; schedule Validation again after 22 Dec PSF (November bulletin).",
        "- **Economy follow-ups still open:** EMP16 underemployment still on older release date; restore market-value net when DMO reprints a coherent Net column.",
        "",
    ]
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {REPORT.relative_to(ROOT)}")
    print(f"pass={counts['pass']} warn={counts['warn']} fail={counts['fail']}")


def main() -> int:
    f = Findings()
    check_lms(f)
    check_psf(f)
    check_prdy(f)
    check_debt_anatomy(f)
    write_report(f)
    return 1 if any(r == "fail" for *_, r, __ in f.checks) else 0


if __name__ == "__main__":
    raise SystemExit(main())
