"""Build SQL upsert scripts for Education Wave A cloud load via Supabase MCP.

Plain approach:
1. Read local manifests + curated CSVs (same as load_ready).
2. Emit one SQL file per indicator: upsert indicator, upsert release,
   clear that release's observations, insert notes + observations.
3. Orchestrator runs each file through Supabase execute_sql.

Does not need DATABASE_URL or the service-role key in this process.
"""

from __future__ import annotations

import csv
import json
from datetime import date
from pathlib import Path

from britain_exchange.catalog import iter_indicator_packages
from britain_exchange.dimensions import (
    dimensions_from_notes,
    dimensions_to_db_fields,
    observation_identity_hash,
)
from britain_exchange.manifest import Manifest

WAVE_A = [
    "school-pupils-headcount-england",
    "school-fsm-eligibility-england",
    "pupil-absence-overall-england",
    "pupil-persistent-absence-england",
    "ks2-expected-standard-rwm-england",
    "gcse-grade-4-english-maths",
    "ks4-attainment-8-england",
    "ks4-sustained-destinations-england",
]

OUT_DIR = Path("data/qa/education-wave-a-load-sql")


def _sql_str(value: str | None) -> str:
    if value is None:
        return "NULL"
    return "'" + value.replace("'", "''") + "'"


def _sql_date(value: str | None) -> str:
    if not value:
        return "NULL"
    return f"DATE '{value[:10]}'"


def _sql_timestamptz(value: str | None) -> str:
    if not value:
        return "NULL"
    text = value.replace("Z", "+00:00")
    return f"TIMESTAMPTZ '{text}'"


def _sql_num(value: float | None) -> str:
    if value is None:
        return "NULL"
    return repr(float(value))


def _sql_dim_text(value: str | None) -> str:
    # observation.dim_* columns are NOT NULL; load_ready stores "".
    return _sql_str(value or "")


def _sql_bytea_hex(digest: bytes) -> str:
    return r"E'\\x" + digest.hex() + "'"


def indicator_sql(manifest: Manifest) -> str:
    return f"""
INSERT INTO indicator (
  indicator_id, title, sector, publisher, source_url, series_id,
  geography, frequency, unit, definition, licence, caveats,
  revision_notes, notion_registry_url, agent_owner, update_cadence,
  status_note, updated_at
) VALUES (
  {_sql_str(manifest.indicator_id)},
  {_sql_str(manifest.title)},
  {_sql_str(manifest.sector)},
  {_sql_str(manifest.publisher)},
  {_sql_str(manifest.source_url)},
  {_sql_str(manifest.series_id)},
  {_sql_str(manifest.geography)},
  {_sql_str(manifest.frequency)},
  {_sql_str(manifest.unit)},
  {_sql_str(manifest.definition)},
  {_sql_str(manifest.licence)},
  {_sql_str(manifest.caveats)},
  {_sql_str(manifest.revision_notes)},
  {_sql_str(manifest.notion_registry_url)},
  {_sql_str(manifest.agent_owner)},
  {_sql_str(manifest.update_cadence)},
  {_sql_str(manifest.status_note)},
  NOW()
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
  updated_at = NOW();
""".strip()


def package_sql(package) -> tuple[str, dict]:
    manifest = package.manifest
    evidence = manifest.raw_evidence[0] if manifest.raw_evidence else None

    with package.curated_csv.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    if not rows:
        raise SystemExit(f"{manifest.indicator_id}: empty curated CSV")

    source_version = rows[0].get("source_version") or (
        Path(evidence.path).name if evidence else "unknown"
    )
    checksum = (evidence.checksum_sha256 if evidence else "") or ""
    raw_path = evidence.path if evidence else None
    official = evidence.official_release_date if evidence else None
    retrieved = evidence.retrieved_at if evidence else None

    notes = sorted({(r.get("notes") or "") for r in rows})
    note_values = ",\n  ".join(f"({_sql_str(n)})" for n in notes)

    obs_values: list[str] = []
    for row in rows:
        raw_value = row.get("value")
        value = None if raw_value in (None, "") else float(raw_value)
        note_text = row.get("notes") or ""
        dims = dimensions_to_db_fields(dimensions_from_notes(note_text))
        # identity_hash needs release_id — filled in SQL with the CTE release.
        # We compute a placeholder token and replace in SQL using release_id.
        period_start = row["period_start"]
        period_end = row["period_end"]
        geo = row["geography_code"]
        # Hash computed in Python once we know we will substitute release_id
        # via a correlated expression is awkward; compute later in a second pass
        # after we know release_id is not available yet. Use a DO block instead.
        obs_values.append(
            json.dumps(
                {
                    "period_start": period_start,
                    "period_end": period_end,
                    "geography_code": geo,
                    "geography_label": row["geography_label"],
                    "value": value,
                    "unit": row["unit"],
                    "observation_status": row["observation_status"],
                    "source_version": row["source_version"],
                    "notes": note_text,
                    **dims,
                }
            )
        )

    # Build DO $$ … $$ so we can capture release_id and compute hashes in Python
    # before emit — simpler: compute hashes with release_id = 0 then... NO.
    # identity_hash includes release_id. So we need release_id first.
    # Approach: two-statement SQL using a temp table of staged rows without hash,
    # then insert with hash computed... but hash algorithm is Python-side.
    #
    # Practical approach: upsert release returning id via a SELECT after insert,
    # but execute_sql may not give RETURNING easily for multi-statement.
    # Use a DO block that raises NOTICE with release_id? Better: pre-query
    # existing release, or use fixed workflow of 3 MCP calls per indicator.
    #
    # Simplest reliable path for MCP: emit JSON payload file; orchestrator
    # first upserts indicator+release via SQL with RETURNING, then we generate
    # observation inserts with that release_id.

    meta = {
        "indicator_id": manifest.indicator_id,
        "source_version": source_version,
        "checksum_sha256": checksum,
        "raw_path": raw_path,
        "official_release_date": official,
        "retrieved_at": retrieved,
        "row_count": len(rows),
        "notes_count": len(notes),
    }

    stage = {
        "indicator_sql": indicator_sql(manifest),
        "release": {
            "indicator_id": manifest.indicator_id,
            "source_version": source_version,
            "checksum_sha256": checksum,
            "raw_path": raw_path,
            "official_release_date": official,
            "retrieved_at": retrieved,
        },
        "notes": notes,
        "observations": [json.loads(s) for s in obs_values],
        "meta": meta,
    }
    return json.dumps(stage, indent=2), meta


def observations_insert_sql(
    indicator_id: str, release_id: int, notes: list[str], observations: list[dict]
) -> str:
    parts: list[str] = []
    if notes:
        values = ",\n  ".join(f"({_sql_str(n)})" for n in notes)
        parts.append(
            f"INSERT INTO observation_note (note_text) VALUES\n  {values}\n"
            "ON CONFLICT (note_text) DO NOTHING;"
        )

    # Map note text → we join in INSERT via subquery
    obs_rows: list[str] = []
    for row in observations:
        digest = observation_identity_hash(
            release_id=release_id,
            period_start=date.fromisoformat(row["period_start"]),
            period_end=date.fromisoformat(row["period_end"]),
            geography_code=row["geography_code"],
            dim_fuel=row.get("dim_fuel") or "",
            dim_water_company=row.get("dim_water_company") or "",
            dim_demographic=row.get("dim_demographic") or "",
            dim_series=row.get("dim_series") or "",
            dim_category=row.get("dim_category") or "",
            notes=row.get("notes") or "",
        )
        obs_rows.append(
            "("
            + ", ".join(
                [
                    _sql_str(indicator_id),
                    str(release_id),
                    _sql_date(row["period_start"]),
                    _sql_date(row["period_end"]),
                    _sql_str(row["geography_code"]),
                    _sql_str(row["geography_label"]),
                    _sql_num(row["value"]),
                    _sql_str(row["unit"]),
                    _sql_str(row["observation_status"]),
                    _sql_str(row["source_version"]),
                    _sql_dim_text(row.get("dim_fuel")),
                    _sql_dim_text(row.get("dim_water_company")),
                    _sql_dim_text(row.get("dim_water_company_name")),
                    _sql_dim_text(row.get("dim_demographic")),
                    _sql_dim_text(row.get("dim_series")),
                    _sql_dim_text(row.get("dim_category")),
                    f"(SELECT note_id FROM observation_note WHERE note_text = {_sql_str(row.get('notes') or '')})",
                    _sql_bytea_hex(digest),
                ]
            )
            + ")"
        )

    parts.append(f"DELETE FROM observation WHERE release_id = {release_id};")
    parts.append(
        "INSERT INTO observation (\n"
        "  indicator_id, release_id, period_start, period_end,\n"
        "  geography_code, geography_label, value, unit,\n"
        "  observation_status, source_version,\n"
        "  dim_fuel, dim_water_company, dim_water_company_name,\n"
        "  dim_demographic, dim_series, dim_category,\n"
        "  note_id, identity_hash\n"
        ") VALUES\n  "
        + ",\n  ".join(obs_rows)
        + ";"
    )
    parts.append(
        f"SELECT {release_id} AS release_id, COUNT(*) AS n "
        f"FROM observation WHERE release_id = {release_id};"
    )
    return "\n\n".join(parts)


def release_upsert_sql(release: dict) -> str:
    return f"""
INSERT INTO data_release (
  indicator_id, source_version, official_release_date,
  retrieved_at, checksum_sha256, raw_path, is_current
) VALUES (
  {_sql_str(release['indicator_id'])},
  {_sql_str(release['source_version'])},
  {_sql_date(release.get('official_release_date'))},
  {_sql_timestamptz(release.get('retrieved_at'))},
  {_sql_str(release['checksum_sha256'])},
  {_sql_str(release.get('raw_path'))},
  TRUE
)
ON CONFLICT (indicator_id, source_version, checksum_sha256) DO UPDATE SET
  official_release_date = EXCLUDED.official_release_date,
  retrieved_at = EXCLUDED.retrieved_at,
  raw_path = EXCLUDED.raw_path,
  is_current = TRUE
RETURNING release_id;

UPDATE data_release
SET is_current = FALSE
WHERE indicator_id = {_sql_str(release['indicator_id'])}
  AND NOT (
    source_version = {_sql_str(release['source_version'])}
    AND checksum_sha256 = {_sql_str(release['checksum_sha256'])}
  );
""".strip()


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    wanted = set(WAVE_A)
    packages = [p for p in iter_indicator_packages() if p.manifest.indicator_id in wanted]
    missing = wanted - {p.manifest.indicator_id for p in packages}
    if missing:
        raise SystemExit(f"Missing packages: {sorted(missing)}")

    summary = []
    for package in packages:
        payload, meta = package_sql(package)
        path = OUT_DIR / f"{meta['indicator_id']}.json"
        path.write_text(payload, encoding="utf-8")
        # Also write indicator + release SQL (pre-obs)
        stage = json.loads(payload)
        pre = OUT_DIR / f"{meta['indicator_id']}.pre.sql"
        pre.write_text(
            stage["indicator_sql"] + "\n\n" + release_upsert_sql(stage["release"]) + "\n",
            encoding="utf-8",
        )
        summary.append(meta)
        print(f"wrote {path} ({meta['row_count']} rows)", flush=True)

    (OUT_DIR / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"summary → {OUT_DIR / 'summary.json'}", flush=True)


if __name__ == "__main__":
    main()
