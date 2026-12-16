"""Shared helpers for the People Domain 03 QA scripts (read-only).

Plain-language idea
-------------------
Every QA script does the same boring things: read the curated CSV, read the
manifest, hash the raw file, collect "checks", and write a Markdown report.
Those jobs live here so each indicator script can stay small and only hold the
*interesting* part: re-reading the raw ONS / Nomis file with openpyxl, zipfile
or csv and comparing it with what People stored.

Independence rule: nothing here imports ``people.connectors``. The only shared
code used is ``britain_exchange`` (paths + SHA-256), which is the project
contract, not a People parser.

Python notes for a beginner
- ``@dataclass`` gives a tiny typed record without writing ``__init__``
  (https://docs.python.org/3/library/dataclasses.html).
- ``pathlib.Path`` is the modern way to handle file paths
  (https://docs.python.org/3/library/pathlib.html).
- ``csv.DictReader`` reads each CSV row as a dict
  (https://docs.python.org/3/library/csv.html).
"""

from __future__ import annotations

import csv
import re
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

import yaml

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

NOTES_PAIR = re.compile(r"^[a-z0-9_]+=.*$")


@dataclass(frozen=True)
class Obs:
    """One curated observation with its ``notes`` already split into a dict."""

    period_start: str
    period_end: str
    geography_code: str
    geography_label: str
    value: float | None
    unit: str
    status: str
    notes: dict[str, str]
    raw_notes: str


def parse_notes(text: str) -> dict[str, str] | None:
    """Split ``key=value; key=value`` into a dict; return None if it is malformed."""
    out: dict[str, str] = {}
    for part in text.split(";"):
        chunk = part.strip()
        if not chunk:
            continue
        if not NOTES_PAIR.match(chunk):
            return None
        key, value = chunk.split("=", 1)
        if key in out:
            return None  # duplicate key
        out[key] = value
    return out


def load_curated(indicator: str) -> list[Obs]:
    """Read ``data/people/<indicator>/curated/observations.csv``."""
    path = PEOPLE_DATA / indicator / "curated/observations.csv"
    rows: list[Obs] = []
    with path.open(encoding="utf-8", newline="") as handle:
        for raw in csv.DictReader(handle):
            text = (raw["value"] or "").strip()
            notes = parse_notes(raw["notes"] or "")
            rows.append(
                Obs(
                    period_start=raw["period_start"],
                    period_end=raw["period_end"],
                    geography_code=raw["geography_code"],
                    geography_label=raw["geography_label"],
                    value=float(text) if text else None,
                    unit=raw["unit"],
                    status=raw["observation_status"],
                    notes=notes if notes is not None else {"_unparsed": "1"},
                    raw_notes=raw["notes"] or "",
                )
            )
    return rows


def manifest_checksums(indicator: str) -> dict[str, str]:
    """Return ``{raw path: sha256}`` exactly as written in manifest.yaml."""
    path = PEOPLE_DATA / indicator / "manifest.yaml"
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    return {e["path"]: e["checksum_sha256"] for e in data["raw_evidence"]}


def manifest(indicator: str) -> dict:
    """The whole manifest.yaml as a dict (read-only)."""
    return yaml.safe_load((PEOPLE_DATA / indicator / "manifest.yaml").read_text(encoding="utf-8"))


def workbook_text(path: Path) -> str:
    """All text cells of an .xlsx joined into one lower-case string.

    Used to confirm that a sentence in a manifest caveat is backed by the
    publisher's own Cover / Notes sheets (plain substring search).
    """
    from openpyxl import load_workbook

    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        parts = [str(c) for ws in wb.worksheets for row in ws.iter_rows(values_only=True) for c in row if isinstance(c, str)]
    finally:
        wb.close()
    return " ".join(parts).lower().replace("\u2019", "'")


def manifest_release_date(indicator: str) -> str:
    data = yaml.safe_load((PEOPLE_DATA / indicator / "manifest.yaml").read_text(encoding="utf-8"))
    return str(data["raw_evidence"][0].get("official_release_date"))


@dataclass
class Report:
    """Collects checks and writes the Markdown report (same layout as 03a)."""

    indicator: str
    title: str
    script: str
    report_path: Path
    date: str = "2026-12-02"
    checks: list[tuple[str, str, str, str]] = field(default_factory=list)
    sections: list[tuple[str, list[str]]] = field(default_factory=list)
    fix_requests: list[str] = field(default_factory=list)
    caveat: str = ""
    scope_lines: list[str] = field(default_factory=list)

    def add(self, cid: str, check: str, result: str, notes: str = "") -> None:
        """Record one check. ``result`` must be pass / warn / fail / not run."""
        assert result in {"pass", "warn", "fail", "not run"}, result
        self.checks.append((cid, check, result, notes.replace("|", "/").replace("\n", " ")))

    def expect(self, cid: str, check: str, ok: bool, notes: str = "", *, otherwise: str = "fail") -> None:
        """Shortcut: pass if ``ok`` else ``otherwise`` (fail by default)."""
        self.add(cid, check, "pass" if ok else otherwise, notes)

    def section(self, heading: str, lines: list[str]) -> None:
        self.sections.append((heading, lines))

    def counts(self) -> tuple[int, int, int]:
        tally = Counter(r[2] for r in self.checks)
        return tally["pass"], tally["warn"], tally["fail"]

    def write(self) -> None:
        passes, warns, fails = self.counts()
        not_run = sum(1 for r in self.checks if r[2] == "not run")
        lines = [
            f"# QA report — {self.date}",
            "",
            "**Owner:** Validation (read-only)",
            f"**Package:** {self.title}",
            f"**Script:** `validation.{self.script}`",
            "",
            "## Scope",
            f"- People file: `{self.indicator}`",
            *self.scope_lines,
            "",
            "## Checks",
            "| ID | Check | Result | Notes |",
            "|----|-------|--------|-------|",
        ]
        for cid, check, result, notes in self.checks:
            lines.append(f"| {cid} | {check} | {result} | {notes} |")
        for heading, body in self.sections:
            lines.extend(["", f"## {heading}", *body])
        if self.fix_requests:
            lines.extend(["", "## Fix requests (owner: People)", *self.fix_requests])
        ready = (
            "not until fails cleared"
            if fails
            else ("recommended with caveat (see warns)" if warns else "recommended")
        )
        lines.extend(
            [
                "",
                "## Summary",
                f"- **{passes} pass / {warns} warn / {fails} fail**"
                + (f" ({not_run} not run)" if not_run else ""),
                f"- Blockers: {'none' if fails == 0 else 'see fails'}",
                f"- Ready: {ready} (Validation does not mark Ready; Orchestrator decides)",
                *([f"- Caveat: {self.caveat}"] if self.caveat else []),
                "",
            ]
        )
        self.report_path.parent.mkdir(parents=True, exist_ok=True)
        self.report_path.write_text("\n".join(lines), encoding="utf-8")
        print(f"{passes} pass / {warns} warn / {fails} fail → {self.report_path}")
        if fails:
            raise SystemExit(1)


def report_path(name: str) -> Path:
    return REPO_ROOT / f"data/qa/qa_report_people_g2_{name}_2026-12-02.md"


def basic_checks(
    rep: Report,
    obs: list[Obs],
    *,
    raw_file: Path,
    expected_rows: int,
    row_explanation: str,
    measure_type: str,
    geo_levels: dict[str, int] | None,
    required_keys: tuple[str, ...] = ("series", "kind", "geo_level", "measure_type"),
) -> None:
    """The checks every report starts with (V1–V7)."""
    indicator = rep.indicator
    rel = raw_file.relative_to(PEOPLE_DATA / indicator).as_posix()
    expected = manifest_checksums(indicator).get(rel)
    rep.scope_lines.append(f"- Raw: `{raw_file.relative_to(REPO_ROOT)}`")
    digest = sha256_file(raw_file)
    rep.expect(
        "V1",
        "Raw checksum vs manifest",
        expected is not None and digest == expected,
        f"computed {digest[:16]}… manifest {(expected or 'MISSING')[:16]}…",
    )
    rep.expect(
        "V2",
        "Row count",
        len(obs) == expected_rows,
        f"{len(obs)} rows (expected {expected_rows}) — {row_explanation}",
    )
    bad_notes = [o.raw_notes for o in obs if "_unparsed" in o.notes]
    missing_keys = Counter(k for o in obs for k in required_keys if k not in o.notes)
    rep.expect(
        "V3",
        "Notes keys parse (key=value; …)",
        not bad_notes and not missing_keys,
        f"unparsed={len(bad_notes)}; rows missing required keys {dict(missing_keys) or 'none'}",
    )
    mt = Counter(o.notes.get("measure_type") for o in obs)
    rep.expect("V4", f"measure_type = {measure_type} on every row", set(mt) == {measure_type}, str(dict(mt)))
    if geo_levels is not None:
        gl = Counter(o.notes.get("geo_level") for o in obs)
        rep.expect("V5", "geo_level coverage as expected", dict(gl) == geo_levels, f"{dict(gl)} (expected {geo_levels})")
    # Identity = period + geography + every notes key except the "quality" ones.
    quality = {"cv", "ci95", "gap", "reliability"}
    keys = Counter(
        (
            o.period_start,
            o.period_end,
            o.geography_code,
            tuple(sorted((k, v) for k, v in o.notes.items() if k not in quality)),
        )
        for o in obs
    )
    dupes = [k for k, n in keys.items() if n > 1]
    rep.expect("V6", "No duplicate observation keys", not dupes, f"{len(dupes)} duplicates")
    inconsistent = [
        o
        for o in obs
        if (o.status == "final") != (o.value is not None)
    ]
    rep.expect(
        "V7",
        "status ↔ value consistent (final has value; missing has none)",
        not inconsistent,
        f"{len(inconsistent)} inconsistent rows; statuses {dict(Counter(o.status for o in obs))}",
    )
    manifest_hygiene(rep, indicator)


def manifest_hygiene(rep: "Report", indicator: str) -> None:
    """M0: manifest is complete, every raw checksum is true, registry URL looks right."""
    m = manifest(indicator)
    problems: list[str] = []
    for ev in m["raw_evidence"]:
        f = PEOPLE_DATA / indicator / ev["path"]
        if not f.exists():
            problems.append(f"{ev['path']} missing")
        elif sha256_file(f) != ev["checksum_sha256"]:
            problems.append(f"{ev['path']} checksum differs")
    url = str(m.get("notion_registry_url") or "")
    if not re.fullmatch(r"https://app\.notion\.com/p/[0-9a-f]{32}", url):
        problems.append(f"registry url odd: {url!r}")
    for key in ("definition", "transformations", "caveats", "revision_notes", "status_note"):
        if not str(m.get(key) or "").strip():
            problems.append(f"{key} empty")
    rep.expect(
        "M0",
        "Manifest hygiene: every raw checksum re-computes; registry row URL present and well-formed; text fields filled",
        not problems,
        f"{len(m['raw_evidence'])} raw file(s) re-hashed; registry URL {url}; problems {problems or 'none'}",
    )


def cell(value: object) -> tuple[float | None, str]:
    """Read one spreadsheet cell my own way: ``(number, symbol)``.

    ONS symbols are written like ``[x]`` (not available), ``[z]`` (not
    applicable), ``[u]`` (unreliable), ``[w]`` (none estimated), ``[low]``.
    A real number gives ``(number, "")``; a symbol gives ``(None, "x")``;
    an empty cell gives ``(None, "blank")``.
    """
    if value is None:
        return None, "blank"
    if isinstance(value, bool):
        return None, "bool"
    if isinstance(value, (int, float)):
        return float(value), ""
    text = str(value).strip()
    if not text:
        return None, "blank"
    match = re.fullmatch(r"\[([A-Za-z]+)\]", text)
    if match:
        return None, match.group(1).lower()
    try:
        return float(text.replace(",", "")), ""
    except ValueError:
        return None, f"text:{text}"


def pct(num: float, den: float) -> float:
    return 100.0 * num / den if den else float("nan")
