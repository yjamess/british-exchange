"""Load Ready curated packages from disk into PostgreSQL.

Preserves prior ``data_release`` rows and their observations. A refresh upserts
the matching release (or inserts a new one), replaces only that release's
observations, and marks it ``is_current``.

Usage:
  export DATABASE_URL=postgresql://britain:britain@127.0.0.1:5432/britain_exchange
  uv run python -m britain_exchange.load_ready

  # Or load via Supabase PostgREST when DATABASE_URL is not yet set
  # (schema must already exist; see apply_migration / dashboard SQL):
  uv run python -m britain_exchange.load_ready --via-rest
"""

from __future__ import annotations

import argparse
import csv
import os
from datetime import date, datetime
from pathlib import Path

import httpx

from britain_exchange.catalog import IndicatorPackage, iter_indicator_packages
from britain_exchange.db import apply_migrations, connect, load_repo_env
from britain_exchange.dimensions import (
    dimensions_from_notes,
    dimensions_to_db_fields,
    observation_identity_hash,
)
from britain_exchange.manifest import Manifest


def _parse_date(raw: str) -> date | None:
    text = (raw or "").strip()
    if not text:
        return None
    return date.fromisoformat(text[:10])


def _parse_timestamptz(raw: str) -> datetime | None:
    text = (raw or "").strip()
    if not text:
        return None
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def upsert_indicator(conn, manifest: Manifest) -> None:
    conn.execute(
        """
        INSERT INTO indicator (
            indicator_id, title, sector, publisher, source_url, series_id,
            geography, frequency, unit, definition, licence, caveats,
            revision_notes, notion_registry_url, agent_owner, update_cadence,
            status_note, updated_at
        ) VALUES (
            %(indicator_id)s, %(title)s, %(sector)s, %(publisher)s, %(source_url)s,
            %(series_id)s, %(geography)s, %(frequency)s, %(unit)s, %(definition)s,
            %(licence)s, %(caveats)s, %(revision_notes)s, %(notion_registry_url)s,
            %(agent_owner)s, %(update_cadence)s, %(status_note)s, NOW()
        )
        ON CONFLICT (indicator_id) DO UPDATE SET
            title = EXCLUDED.title,
            sector = EXCLUDED.sector,
            publisher = EXCLUDED.publisher,
            source_url = EXCLUDED.source_url,
            series_id = EXCLUDED.series_id,
            geography = EXCLUDED.geography,
            frequency = EXCLUDED.frequency,
            unit = EXCLUDED.unit,
            definition = EXCLUDED.definition,
            licence = EXCLUDED.licence,
            caveats = EXCLUDED.caveats,
            revision_notes = EXCLUDED.revision_notes,
            notion_registry_url = EXCLUDED.notion_registry_url,
            agent_owner = EXCLUDED.agent_owner,
            update_cadence = EXCLUDED.update_cadence,
            status_note = EXCLUDED.status_note,
            updated_at = NOW()
        """,
        {
            "indicator_id": manifest.indicator_id,
            "title": manifest.title,
            "sector": manifest.sector,
            "publisher": manifest.publisher,
            "source_url": manifest.source_url,
            "series_id": manifest.series_id,
            "geography": manifest.geography,
            "frequency": manifest.frequency,
            "unit": manifest.unit,
            "definition": manifest.definition,
            "licence": manifest.licence,
            "caveats": manifest.caveats,
            "revision_notes": manifest.revision_notes,
            "notion_registry_url": manifest.notion_registry_url,
            "agent_owner": manifest.agent_owner,
            "update_cadence": manifest.update_cadence,
            "status_note": manifest.status_note,
        },
    )


METADATA_FIELDS = (
    "title", "publisher", "source_url", "series_id", "geography", "frequency", "unit",
    "definition", "licence", "caveats", "revision_notes", "update_cadence", "status_note",
    "notion_registry_url", "agent_owner",
)


def load_metadata(*, only: set[str] | None = None, dry_run: bool = False) -> None:
    """Refresh indicator metadata from every manifest.yaml, without touching releases or observations.

    Curated CSVs live in Storage, so this reads manifests only. It UPDATEs indicators that are
    already in Postgres (never inserts): a manifest without loaded observations must not appear
    in the catalogue.
    """
    from britain_exchange.manifest import load_manifest
    from britain_exchange.paths import DATA_ROOT

    manifests = {}
    for path in sorted(DATA_ROOT.glob("*/*/manifest.yaml")):
        try:
            m = load_manifest(path)
        except Exception as exc:  # a broken manifest must not stop the rest
            print(f"skip {path}: {exc}", flush=True)
            continue
        if only and m.indicator_id not in only:
            continue
        manifests[m.indicator_id] = m
    with connect() as conn:
        applied = apply_migrations(conn)
        print(f"migrations: {', '.join(applied) or 'none'}", flush=True)
        existing = {r["indicator_id"] for r in conn.execute("SELECT indicator_id FROM indicator").fetchall()}
        updated = 0
        for indicator_id, m in manifests.items():
            if indicator_id not in existing:
                continue
            values = {f: getattr(m, f) for f in METADATA_FIELDS}
            if not dry_run:
                conn.execute(
                    "UPDATE indicator SET "
                    + ", ".join(f"{f} = %({f})s" for f in METADATA_FIELDS)
                    + ", updated_at = NOW() WHERE indicator_id = %(indicator_id)s",
                    {**values, "indicator_id": indicator_id},
                )
            updated += 1
        if dry_run:
            conn.rollback()
        else:
            conn.commit()
    missing = sorted(existing - set(manifests)) if not only else []
    print(
        f"{'would update' if dry_run else 'updated'} {updated} indicators from manifests;"
        f" {len(missing)} in Postgres without a local manifest",
        flush=True,
    )


def upsert_release(conn, package: IndicatorPackage) -> int:
    """Insert or reuse a release row; mark it current; leave prior releases intact."""
    manifest = package.manifest
    evidence = manifest.raw_evidence[0] if manifest.raw_evidence else None
    source_version = ""
    with package.curated_csv.open(newline="", encoding="utf-8") as handle:
        first = next(csv.DictReader(handle), None)
        if first:
            source_version = first.get("source_version") or ""
    if not source_version and evidence:
        source_version = Path(evidence.path).name
    if not source_version:
        source_version = "unknown"

    row = conn.execute(
        """
        INSERT INTO data_release (
            indicator_id, source_version, official_release_date,
            retrieved_at, checksum_sha256, raw_path, is_current
        ) VALUES (
            %(indicator_id)s, %(source_version)s, %(official_release_date)s,
            %(retrieved_at)s, %(checksum_sha256)s, %(raw_path)s, TRUE
        )
        ON CONFLICT (indicator_id, source_version, checksum_sha256) DO UPDATE SET
            official_release_date = EXCLUDED.official_release_date,
            retrieved_at = EXCLUDED.retrieved_at,
            raw_path = EXCLUDED.raw_path,
            is_current = TRUE
        RETURNING release_id
        """,
        {
            "indicator_id": manifest.indicator_id,
            "source_version": source_version,
            "official_release_date": (
                _parse_date(evidence.official_release_date) if evidence else None
            ),
            "retrieved_at": (
                _parse_timestamptz(evidence.retrieved_at) if evidence else None
            ),
            "checksum_sha256": (evidence.checksum_sha256 if evidence else "") or "",
            "raw_path": evidence.path if evidence else None,
        },
    ).fetchone()
    assert row is not None
    release_id = int(row["release_id"])

    conn.execute(
        """
        UPDATE data_release
        SET is_current = FALSE
        WHERE indicator_id = %s AND release_id <> %s
        """,
        (manifest.indicator_id, release_id),
    )
    return release_id


_OBS_INSERT_SQL = """
    INSERT INTO observation (
        indicator_id, release_id, period_start, period_end,
        geography_code, geography_label, value, unit,
        observation_status, source_version,
        dim_fuel, dim_water_company, dim_water_company_name,
        dim_demographic, dim_series, dim_category,
        note_id, identity_hash
    ) VALUES (
        %(indicator_id)s, %(release_id)s, %(period_start)s, %(period_end)s,
        %(geography_code)s, %(geography_label)s, %(value)s, %(unit)s,
        %(observation_status)s, %(source_version)s,
        %(dim_fuel)s, %(dim_water_company)s, %(dim_water_company_name)s,
        %(dim_demographic)s, %(dim_series)s, %(dim_category)s,
        %(note_id)s, %(identity_hash)s
    )
"""

# Remote Postgres (Supabase) is far faster with batched inserts than one round-trip per row.
_OBS_BATCH_SIZE = 2_000


def _ensure_note_ids(conn, notes: set[str]) -> dict[str, int]:
    """Upsert note texts into observation_note; return note_text → note_id."""
    if not notes:
        return {}
    rows = [{"note_text": text} for text in notes]
    with conn.cursor() as cur:
        cur.executemany(
            """
            INSERT INTO observation_note (note_text)
            VALUES (%(note_text)s)
            ON CONFLICT (note_text) DO NOTHING
            """,
            rows,
        )
        cur.execute(
            "SELECT note_id, note_text FROM observation_note WHERE note_text = ANY(%s)",
            (list(notes),),
        )
        return {row["note_text"]: int(row["note_id"]) for row in cur.fetchall()}


def replace_release_observations(
    conn, package: IndicatorPackage, release_id: int
) -> int:
    """Replace observations for one release only — never wipe other releases."""
    manifest = package.manifest
    conn.execute(
        "DELETE FROM observation WHERE release_id = %s",
        (release_id,),
    )
    count = 0
    batch: list[dict] = []

    def flush() -> None:
        nonlocal batch
        if not batch:
            return
        note_map = _ensure_note_ids(conn, {row["notes"] for row in batch})
        for row in batch:
            row["note_id"] = note_map[row["notes"]]
            row["identity_hash"] = observation_identity_hash(
                release_id=release_id,
                period_start=row["period_start"],
                period_end=row["period_end"],
                geography_code=row["geography_code"],
                dim_fuel=row["dim_fuel"],
                dim_water_company=row["dim_water_company"],
                dim_demographic=row["dim_demographic"],
                dim_series=row["dim_series"],
                dim_category=row["dim_category"],
                notes=row["notes"],
            )
        # psycopg3: executemany lives on the cursor, not Connection.
        with conn.cursor() as cur:
            cur.executemany(_OBS_INSERT_SQL, batch)
        batch = []

    with package.curated_csv.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            raw_value = row.get("value")
            value = None if raw_value in (None, "") else float(raw_value)
            notes = row.get("notes") or ""
            dims = dimensions_from_notes(notes)
            dim_fields = dimensions_to_db_fields(dims)
            batch.append(
                {
                    "indicator_id": row["indicator_id"],
                    "release_id": release_id,
                    "period_start": date.fromisoformat(row["period_start"]),
                    "period_end": date.fromisoformat(row["period_end"]),
                    "geography_code": row["geography_code"],
                    "geography_label": row["geography_label"],
                    "value": value,
                    "unit": row["unit"],
                    "observation_status": row["observation_status"],
                    "source_version": row["source_version"],
                    "notes": notes,
                    **dim_fields,
                }
            )
            count += 1
            if len(batch) >= _OBS_BATCH_SIZE:
                flush()
                if count % 50_000 == 0:
                    print(f"  … {count} rows", flush=True)
    flush()
    # Guard: Ofwat extract must stay company-level (no fabricated industry total).
    if manifest.indicator_id == "water-supply-interruptions":
        bad = conn.execute(
            """
            SELECT COUNT(*) AS n
            FROM observation o
            LEFT JOIN observation_note n ON n.note_id = o.note_id
            WHERE o.release_id = %s
              AND (
                lower(o.dim_water_company) IN ('industry', 'total', 'all', 'aggregate')
                OR lower(COALESCE(n.note_text, '')) LIKE '%%industry aggregate%%'
              )
            """,
            (release_id,),
        ).fetchone()
        if bad and int(bad["n"]) > 0:
            raise RuntimeError(
                "water-supply-interruptions must not contain industry aggregate rows"
            )
    return count


def _is_observation_package(package: IndicatorPackage) -> bool:
    """Skip transaction-layer packages (e.g. Price Paid) that are not Observation CSVs."""
    path = package.curated_csv
    if not path.is_file():
        return False
    with path.open(newline="", encoding="utf-8") as handle:
        header = next(csv.reader(handle), [])
    return "observation_status" in header and "period_start" in header


def _select_packages(only: set[str] | None) -> list[IndicatorPackage]:
    packages = iter_indicator_packages()
    if only:
        packages = [p for p in packages if p.manifest.indicator_id in only]
        missing = only - {p.manifest.indicator_id for p in packages}
        if missing:
            raise SystemExit(
                "No local package(s) for: "
                + ", ".join(sorted(missing))
                + ". Pull curated CSV from the archive first."
            )
    if not packages:
        raise SystemExit("No local indicator packages found under data/")
    return packages


def load_all(*, only: set[str] | None = None) -> None:
    packages = _select_packages(only)

    with connect() as conn:
        applied = apply_migrations(conn)
        print(f"migrations: {', '.join(applied) or 'none'}", flush=True)
        for package in packages:
            if not _is_observation_package(package):
                print(
                    f"skip {package.manifest.indicator_id}: "
                    "not an observation curated CSV (transaction layer)",
                    flush=True,
                )
                continue
            print(f"loading {package.manifest.indicator_id} …", flush=True)
            upsert_indicator(conn, package.manifest)
            release_id = upsert_release(conn, package)
            n = replace_release_observations(conn, package, release_id)
            conn.commit()
            print(
                f"loaded {package.manifest.indicator_id}: "
                f"{n} observations (release_id={release_id}, current)",
                flush=True,
            )


def _rest_config() -> tuple[str, str]:
    load_repo_env()
    url = (os.environ.get("SUPABASE_URL") or "").rstrip("/")
    # Writing needs the service-role key. The anon key is public, and RLS
    # (migration 011) correctly refuses its writes, so never fall back to it.
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or ""
    if not url or not key:
        raise SystemExit(
            " --via-rest needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env "
            "(Project Settings → API → service_role). Keep it server-side only."
        )
    return url, key


def _rest_headers(key: str) -> dict[str, str]:
    return {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }


def _rest_upsert_indicator(client: httpx.Client, base: str, key: str, manifest: Manifest) -> None:
    row = {
        "indicator_id": manifest.indicator_id,
        "title": manifest.title,
        "sector": manifest.sector,
        "publisher": manifest.publisher,
        "source_url": manifest.source_url,
        "series_id": manifest.series_id,
        "geography": manifest.geography,
        "frequency": manifest.frequency,
        "unit": manifest.unit,
        "definition": manifest.definition,
        "licence": manifest.licence,
        "caveats": manifest.caveats,
        "revision_notes": manifest.revision_notes,
        "notion_registry_url": manifest.notion_registry_url,
        "agent_owner": manifest.agent_owner,
    }
    response = client.post(
        f"{base}/rest/v1/indicator",
        headers={
            **_rest_headers(key),
            "Prefer": "resolution=merge-duplicates,return=minimal",
        },
        params={"on_conflict": "indicator_id"},
        json=row,
        timeout=60,
    )
    if response.status_code >= 400:
        raise RuntimeError(f"indicator upsert failed: {response.status_code} {response.text[:400]}")


def _rest_upsert_release(client: httpx.Client, base: str, key: str, package: IndicatorPackage) -> int:
    manifest = package.manifest
    evidence = manifest.raw_evidence[0] if manifest.raw_evidence else None
    source_version = ""
    with package.curated_csv.open(newline="", encoding="utf-8") as handle:
        first = next(csv.DictReader(handle), None)
        if first:
            source_version = first.get("source_version") or ""
    if not source_version and evidence:
        source_version = Path(evidence.path).name
    if not source_version:
        source_version = "unknown"

    checksum = (evidence.checksum_sha256 if evidence else "") or ""
    # Look for an existing matching release first.
    existing = client.get(
        f"{base}/rest/v1/data_release",
        headers=_rest_headers(key),
        params={
            "select": "release_id",
            "indicator_id": f"eq.{manifest.indicator_id}",
            "source_version": f"eq.{source_version}",
            "checksum_sha256": f"eq.{checksum}",
            "limit": "1",
        },
        timeout=60,
    )
    if existing.status_code >= 400:
        raise RuntimeError(f"release lookup failed: {existing.status_code} {existing.text[:400]}")
    rows = existing.json()
    if rows:
        release_id = int(rows[0]["release_id"])
    else:
        payload = {
            "indicator_id": manifest.indicator_id,
            "source_version": source_version,
            "official_release_date": (
                _parse_date(evidence.official_release_date).isoformat()
                if evidence and _parse_date(evidence.official_release_date)
                else None
            ),
            "retrieved_at": (
                _parse_timestamptz(evidence.retrieved_at).isoformat()
                if evidence and _parse_timestamptz(evidence.retrieved_at)
                else None
            ),
            "checksum_sha256": checksum,
            "raw_path": evidence.path if evidence else None,
            "is_current": True,
        }
        created = client.post(
            f"{base}/rest/v1/data_release",
            headers={
                **_rest_headers(key),
                "Prefer": "return=representation",
            },
            json=payload,
            timeout=60,
        )
        if created.status_code >= 400:
            raise RuntimeError(f"release insert failed: {created.status_code} {created.text[:400]}")
        release_id = int(created.json()[0]["release_id"])

    # Mark this release current; clear siblings.
    client.patch(
        f"{base}/rest/v1/data_release",
        headers=_rest_headers(key),
        params={"release_id": f"eq.{release_id}"},
        json={"is_current": True},
        timeout=60,
    )
    client.patch(
        f"{base}/rest/v1/data_release",
        headers=_rest_headers(key),
        params={
            "indicator_id": f"eq.{manifest.indicator_id}",
            "release_id": f"neq.{release_id}",
        },
        json={"is_current": False},
        timeout=60,
    )
    return release_id


def _rest_ensure_note_ids(
    client: httpx.Client, base: str, key: str, notes: set[str]
) -> dict[str, int]:
    """Upsert note texts through PostgREST; return note_text → note_id."""
    if not notes:
        return {}
    payload = [{"note_text": text} for text in notes]
    upserted = client.post(
        f"{base}/rest/v1/observation_note",
        headers={
            **_rest_headers(key),
            "Prefer": "resolution=merge-duplicates,return=representation",
        },
        params={"on_conflict": "note_text"},
        json=payload,
        timeout=120,
    )
    if upserted.status_code >= 400:
        raise RuntimeError(
            f"observation_note upsert failed: {upserted.status_code} {upserted.text[:400]}"
        )
    mapping = {row["note_text"]: int(row["note_id"]) for row in upserted.json()}
    missing = notes - mapping.keys()
    for text in missing:
        # eq. filter avoids fragile in.() quoting when notes contain commas/semicolons.
        fetched = client.get(
            f"{base}/rest/v1/observation_note",
            headers=_rest_headers(key),
            params={"select": "note_id,note_text", "note_text": f"eq.{text}", "limit": "1"},
            timeout=60,
        )
        if fetched.status_code >= 400:
            raise RuntimeError(
                f"observation_note lookup failed: {fetched.status_code} {fetched.text[:400]}"
            )
        rows = fetched.json()
        if not rows:
            raise RuntimeError(f"observation_note id missing for note {text!r}")
        mapping[rows[0]["note_text"]] = int(rows[0]["note_id"])
    return mapping


def _rest_replace_observations(
    client: httpx.Client, base: str, key: str, package: IndicatorPackage, release_id: int
) -> int:
    manifest = package.manifest
    deleted = client.delete(
        f"{base}/rest/v1/observation",
        headers=_rest_headers(key),
        # indicator_id leads observation_indicator_period_idx; release_id alone is unindexed
        # and times out as a full scan on the hosted table.
        params={"indicator_id": f"eq.{manifest.indicator_id}", "release_id": f"eq.{release_id}"},
        timeout=120,
    )
    if deleted.status_code >= 400:
        raise RuntimeError(f"observation delete failed: {deleted.status_code} {deleted.text[:400]}")

    batch: list[dict] = []
    count = 0
    batch_size = 500

    def flush() -> None:
        nonlocal batch, count
        if not batch:
            return
        note_map = _rest_ensure_note_ids(client, base, key, {row["notes"] for row in batch})
        payload = []
        for row in batch:
            note_id = note_map[row["notes"]]
            identity = observation_identity_hash(
                release_id=release_id,
                period_start=row["period_start"],
                period_end=row["period_end"],
                geography_code=row["geography_code"],
                dim_fuel=row["dim_fuel"],
                dim_water_company=row["dim_water_company"],
                dim_demographic=row["dim_demographic"],
                dim_series=row["dim_series"],
                dim_category=row["dim_category"],
                notes=row["notes"],
            )
            rest_row = {
                key: value
                for key, value in row.items()
                if key != "notes"
            }
            payload.append(
                {
                    **rest_row,
                    "note_id": note_id,
                    "identity_hash": "\\x" + identity.hex(),
                }
            )
        response = client.post(
            f"{base}/rest/v1/observation",
            headers={
                **_rest_headers(key),
                "Prefer": "return=minimal",
            },
            json=payload,
            timeout=120,
        )
        if response.status_code >= 400:
            raise RuntimeError(
                f"observation insert failed ({manifest.indicator_id}): "
                f"{response.status_code} {response.text[:500]}"
            )
        count += len(batch)
        batch = []

    with package.curated_csv.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            raw_value = row.get("value")
            value = None if raw_value in (None, "") else float(raw_value)
            notes = row.get("notes") or ""
            dims = dimensions_from_notes(notes)
            dim_fields = dimensions_to_db_fields(dims)
            batch.append(
                {
                    "indicator_id": row["indicator_id"],
                    "release_id": release_id,
                    "period_start": row["period_start"],
                    "period_end": row["period_end"],
                    "geography_code": row["geography_code"],
                    "geography_label": row["geography_label"],
                    "value": value,
                    "unit": row["unit"],
                    "observation_status": row["observation_status"],
                    "source_version": row["source_version"],
                    "notes": notes,
                    **dim_fields,
                }
            )
            if len(batch) >= batch_size:
                flush()
    flush()
    return count


def load_all_via_rest(
    *, max_bytes: int | None = None, only: set[str] | None = None
) -> None:
    """Load Ready packages through Supabase PostgREST (no direct DB password needed)."""
    base, key = _rest_config()
    packages = _select_packages(only)

    with httpx.Client() as client:
        for package in packages:
            if not _is_observation_package(package):
                print(f"skip {package.manifest.indicator_id}: not observation CSV")
                continue
            size = package.curated_csv.stat().st_size
            if max_bytes is not None and size > max_bytes:
                print(
                    f"skip {package.manifest.indicator_id}: "
                    f"{size // 1024} KiB over --max-kb limit"
                )
                continue
            print(f"rest  {package.manifest.indicator_id} ({size // 1024} KiB) …")
            _rest_upsert_indicator(client, base, key, package.manifest)
            release_id = _rest_upsert_release(client, base, key, package)
            n = _rest_replace_observations(client, base, key, package, release_id)
            print(f"loaded {package.manifest.indicator_id}: {n} observations (release_id={release_id})")


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--via-rest",
        action="store_true",
        help="Load through Supabase PostgREST using SUPABASE_URL + API key",
    )
    parser.add_argument(
        "--max-kb",
        type=int,
        default=None,
        help="With --via-rest, skip curated CSVs larger than this many KiB",
    )
    parser.add_argument(
        "--only",
        action="append",
        default=[],
        metavar="INDICATOR_ID",
        help="Load only this indicator_id (repeatable). Needs the curated CSV on disk.",
    )
    parser.add_argument(
        "--metadata",
        action="store_true",
        help="Only refresh indicator metadata from manifests (no releases, no observations)",
    )
    parser.add_argument("--dry-run", action="store_true", help="With --metadata, report without writing")
    args = parser.parse_args(argv)
    only = set(args.only) or None
    if args.metadata:
        load_metadata(only=only, dry_run=args.dry_run)
        return
    if args.via_rest:
        max_bytes = None if args.max_kb is None else args.max_kb * 1024
        load_all_via_rest(max_bytes=max_bytes, only=only)
    else:
        load_all(only=only)


if __name__ == "__main__":
    main()
