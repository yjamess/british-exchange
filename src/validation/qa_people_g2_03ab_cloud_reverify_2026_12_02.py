"""Validation QA — re-verify earlier Ready releases 361 and 362 against the LIVE cloud.

What this does (plain language)
-------------------------------
1. Re-runs the two existing QA scripts (03a families-and-households, 03b
   census-household-composition) and records what they report.
2. Connects to Supabase Postgres **read-only** (SELECT only) and compares every
   cloud row with the curated CSV: counts, values, labels, status, release id.
3. Prints at least five spot values for each indicator from cloud vs curated.
If the database cannot be reached the checks are marked ``not run`` (never a
silent pass). The database URL is read from the environment / .env and is never
printed.

Run:  cd src && uv run python -m validation.qa_people_g2_03ab_cloud_reverify_2026_12_02
"""

from __future__ import annotations

import contextlib
import io
from dataclasses import dataclass
from datetime import datetime

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA

from . import qa_people_g2_03a_families_households_2026_12_01 as qa03a
from . import qa_people_g2_03b_census_hh_comp_2026_12_01 as qa03b
from .people_qa_common import Obs, Report, load_curated, manifest, manifest_release_date, report_path


@dataclass(frozen=True)
class Target:
    indicator: str
    release_id: int
    rows: int
    spots: tuple[tuple[str, str, str, float], ...]  # (geography, kind, period_end, bulletin value)


TARGETS = (
    Target(
        "families-and-households",
        361,
        680,
        (
            ("K02000001", "all_households", "2025-12-31", 29_003_000.0),
            ("K02000001", "one_person", "2025-12-31", 8_570_000.0),
            ("K02000001", "one_family", "2025-12-31", 19_376_000.0),
            ("K02000001", "all_families", "2025-12-31", 19_880_000.0),
            ("K02000001", "average_household_size", "2025-12-31", 2.36),
        ),
    ),
    Target(
        "census-household-composition",
        362,
        2744,
        (
            ("K04000001", "total", "2021-03-21", 24_783_199.0),
            ("K04000001", "one_person", "2021-03-21", 7_481_788.0),
            ("K04000001", "single_family", "2021-03-21", 15_613_018.0),
            ("K04000001", "other_household", "2021-03-21", 1_688_393.0),
            ("E12000007", "total", "2021-03-21", float("nan")),  # London: compare cloud vs curated only
        ),
    ),
)


def rerun(module) -> str:
    """Run an existing QA script's main() and capture its one-line result."""
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            module.main()
    except SystemExit as exc:  # the old scripts exit(1) on a fail
        return f"exit {exc.code}: {buf.getvalue().strip()}"
    return buf.getvalue().strip()


def fetch_cloud(release_id: int, indicator: str):
    """SELECT-only read of one release; returns (release row, observations)."""
    import psycopg
    from psycopg.rows import dict_row

    from britain_exchange.db import require_database_url

    with psycopg.connect(require_database_url(), row_factory=dict_row, connect_timeout=20) as conn:
        conn.read_only = True  # the server will refuse any write on this session
        release = conn.execute(
            "SELECT release_id, indicator_id, source_version, official_release_date, is_current "
            "FROM data_release WHERE release_id = %s",
            (release_id,),
        ).fetchone()
        all_releases = conn.execute(
            "SELECT release_id, is_current FROM data_release WHERE indicator_id = %s ORDER BY release_id",
            (indicator,),
        ).fetchall()
        rows = conn.execute(
            "SELECT o.period_start, o.period_end, o.geography_code, o.geography_label, o.value, "
            "o.unit, o.observation_status, n.note_text "
            "FROM observation o LEFT JOIN observation_note n ON n.note_id = o.note_id "
            "WHERE o.release_id = %s",
            (release_id,),
        ).fetchall()
    return release, all_releases, rows


def key_of(period_start: str, period_end: str, code: str, notes: str) -> tuple[str, str, str, str]:
    return (str(period_start), str(period_end), code, notes)


def check_target(rep: Report, t: Target, prefix: str) -> None:
    curated: list[Obs] = load_curated(t.indicator)
    cur = {key_of(o.period_start, o.period_end, o.geography_code, o.raw_notes): o for o in curated}
    try:
        release, releases, rows = fetch_cloud(t.release_id, t.indicator)
    except Exception as exc:  # network / auth / SQL problem: say so, never invent a pass
        why = f"{type(exc).__name__}: {str(exc)[:120]}".replace("|", "/")
        for suffix, name in (("a", "Cloud release id/current/source_version"), ("b", "Cloud row count"), ("c", "Cloud rows = curated CSV (value/status/unit/label)"), ("d", "Cloud spot values")):
            rep.add(f"{prefix}{suffix}", f"{t.indicator}: {name}", "not run", f"database access failed — {why}")
        return
    ok_release = (
        release is not None
        and release["indicator_id"] == t.indicator
        and release["is_current"]
        and [r["release_id"] for r in releases] == [t.release_id]
    )
    rel_date = str(release["official_release_date"]) if release else "?"
    want_date = manifest_release_date(t.indicator)
    rep.expect(
        f"{prefix}a",
        f"{t.indicator}: cloud release id = {t.release_id}, current, only release, date = manifest",
        bool(ok_release) and rel_date == want_date,
        f"release ids for indicator {[r['release_id'] for r in releases]}; is_current {release['is_current'] if release else None}; "
        f"official_release_date cloud {rel_date} vs manifest {want_date}; source_version '{release['source_version'] if release else None}'",
    )
    rep.expect(
        f"{prefix}b",
        f"{t.indicator}: cloud row count = curated = {t.rows}",
        len(rows) == len(curated) == t.rows,
        f"cloud {len(rows)}; curated CSV {len(curated)}; expected {t.rows}",
    )
    cloud = {key_of(r["period_start"], r["period_end"], r["geography_code"], r["note_text"] or ""): r for r in rows}
    missing = [k for k in cur if k not in cloud]
    extra = [k for k in cloud if k not in cur]
    mism: list[str] = []
    for k, o in cur.items():
        r = cloud.get(k)
        if r is None:
            continue
        cv = None if r["value"] is None else float(r["value"])
        if cv != o.value and not (cv is not None and o.value is not None and abs(cv - o.value) < 1e-9):
            mism.append(f"{k[2]} {k[3][:40]}: cloud {cv} vs csv {o.value}")
        elif r["observation_status"] != o.status or r["unit"] != o.unit or r["geography_label"] != o.geography_label:
            mism.append(f"{k[2]} {k[3][:40]}: status/unit/label differ")
    rep.expect(
        f"{prefix}c",
        f"{t.indicator}: every cloud row = curated CSV row (value, status, unit, label)",
        not missing and not extra and not mism,
        f"{len(cur)} csv rows matched by (period, geography, notes): missing in cloud {len(missing)}; extra in cloud {len(extra)}; value/status mismatches {len(mism)} {mism[:2]}",
    )
    spot_lines = []
    spot_ok = True
    for code, kind, end, bulletin in t.spots:
        hit = next((r for k, r in cloud.items() if k[2] == code and k[1] == end and f"kind={kind};" in k[3] + ";"), None)
        csvhit = next((o for k, o in cur.items() if k[2] == code and k[1] == end and f"kind={kind};" in k[3] + ";"), None)
        cv = None if hit is None or hit["value"] is None else float(hit["value"])
        same_as_csv = hit is not None and csvhit is not None and cv == csvhit.value
        same_as_bulletin = bulletin != bulletin or cv == bulletin  # NaN = no bulletin figure to compare
        spot_ok &= bool(same_as_csv and same_as_bulletin)
        spot_lines.append(f"{code}/{kind}/{end[:4]}: cloud {cv:,.2f} csv {csvhit.value:,.2f}" + ("" if bulletin != bulletin else f" bulletin {bulletin:,.2f}") if hit and csvhit else f"{code}/{kind}: NOT FOUND")
    rep.expect(f"{prefix}d", f"{t.indicator}: {len(t.spots)} spot values cloud = csv = bulletin", spot_ok, "; ".join(spot_lines))


NEW_INDICATORS = (
    "young-adults-living-with-parents",
    "living-alone-by-age-sex",
    "families-dependent-children",
    "marital-status-living-arrangements",
    "divorces-and-dissolutions",
    "marriages-england-wales",
    "census-household-size",
)
PINNED = {  # the checksums the original 03A / 03B QA scripts pinned on 2026-12-01
    "families-and-households": qa03a.EXPECTED_CHECKSUM,
    "census-household-composition": qa03b.EXPECTED_CHECKSUM,
}


def manifest_pin_check(rep: Report, cid: str, indicator: str) -> None:
    """Are the two Ready releases' manifests untouched since they were pinned?

    ``data/people`` is untracked in git, so there is no old copy to diff byte for
    byte. Four independent pieces of evidence instead:
    1. the checksum written in the manifest = the checksum pinned on 2026-12-01;
    2. the raw file on disk still hashes to it;
    3. the manifest/CSV were last modified BEFORE People's 2026-12-02 regeneration
       of the seven new indicators (so the regeneration did not touch them);
    4. the curated CSV still equals the live cloud rows (check C*c below).
    The manifest's own SHA-256 is printed so the next review can diff it exactly.
    """
    base = PEOPLE_DATA / indicator
    m = manifest(indicator)
    ev = m["raw_evidence"][0]
    raw_ok = sha256_file(base / ev["path"]) == PINNED[indicator]
    man_sha = sha256_file(base / "manifest.yaml")
    mt = datetime.fromtimestamp((base / "manifest.yaml").stat().st_mtime)
    csv_mt = datetime.fromtimestamp((base / "curated/observations.csv").stat().st_mtime)
    regen = min(datetime.fromtimestamp((PEOPLE_DATA / i / "manifest.yaml").stat().st_mtime) for i in NEW_INDICATORS)
    rep.expect(
        cid,
        f"{indicator}: manifest + raw unchanged since pinned (checksum, file times)",
        ev["checksum_sha256"] == PINNED[indicator] and raw_ok and mt < regen and csv_mt < regen,
        f"manifest checksum = pinned {PINNED[indicator][:12]}…: {ev['checksum_sha256'] == PINNED[indicator]}; raw file re-hash = pinned: {raw_ok}; "
        f"manifest last modified {mt:%Y-%m-%d %H:%M:%S}, curated CSV {csv_mt:%Y-%m-%d %H:%M:%S}, both before People's regeneration of the 7 new manifests ({regen:%Y-%m-%d %H:%M:%S}); "
        f"manifest file SHA-256 now {man_sha} (baseline for future diffs; a byte-for-byte comparison with the 2026-12-01 file is impossible — data/people is untracked in git and no earlier hash was recorded)",
    )


def fetch_new_indicator_releases() -> dict[str, list[int]]:
    """SELECT-only: which of the seven new indicators already have a cloud release?"""
    import psycopg

    from britain_exchange.db import require_database_url

    with psycopg.connect(require_database_url(), connect_timeout=20) as conn:
        conn.read_only = True
        rows = conn.execute("SELECT indicator_id, release_id FROM data_release WHERE indicator_id = ANY(%s)", (list(NEW_INDICATORS),)).fetchall()
    out: dict[str, list[int]] = {i: [] for i in NEW_INDICATORS}
    for ind, rid in rows:
        out[ind].append(rid)
    return out


def main() -> None:
    rep = Report(
        indicator="families-and-households + census-household-composition",
        title="People PE-G2-03A/03B re-verification (releases 361 and 362) incl. live cloud compare",
        script="qa_people_g2_03ab_cloud_reverify_2026_12_02",
        report_path=report_path("03ab_cloud_reverify"),
        caveat="Cloud access is SELECT-only (session read_only); DATABASE_URL never printed. Releases of the seven new 03C–03I indicators are not in the cloud yet (outside this check).",
    )
    rep.scope_lines.append("- Existing scripts re-run: `qa_people_g2_03a_families_households_2026_12_01`, `qa_people_g2_03b_census_hh_comp_2026_12_01`")
    for cid, mod, name in (("R1", qa03a, "03A families-and-households script"), ("R2", qa03b, "03B census-household-composition script")):
        result = rerun(mod)
        rep.expect(cid, f"Re-run existing QA: {name}", result.startswith("8 pass / 0 warn / 0 fail"), result.replace("→", "->").split(" -> ")[0])
    check_target(rep, TARGETS[0], "C1")
    check_target(rep, TARGETS[1], "C2")
    manifest_pin_check(rep, "P1", "families-and-households")
    manifest_pin_check(rep, "P2", "census-household-composition")
    try:
        found = fetch_new_indicator_releases()
        rep.expect(
            "C3",
            "The 7 new indicators are NOT in the cloud yet (nothing loaded outside the agreed process)",
            not any(found.values()),
            f"cloud releases per new indicator: { {k: v for k, v in found.items()} }",
        )
    except Exception as exc:  # network problems must never read as a pass
        rep.add("C3", "The 7 new indicators are NOT in the cloud yet", "not run", f"database access failed — {type(exc).__name__}")
    rep.write()


if __name__ == "__main__":
    main()
