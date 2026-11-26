"""Indicator relationship registry: typed edges between canonical indicators.

Source of truth is Postgres (``indicator_relationship``).
``data/relationships/relationships.yaml`` is the connector pin this module
validates and upserts.

Usage:
  uv run python -m britain_exchange.relationships            # validate + load
  uv run python -m britain_exchange.relationships --check    # validate only

Complements Follow (page navigation). Does not duplicate observations.
Contextual edges never imply causation.
"""

from __future__ import annotations

import argparse
import json
import re
import threading
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Literal

import yaml

from britain_exchange.db import REPO_ROOT, apply_migrations, close_pool, connect
from britain_exchange.store import using_postgres

RELATIONSHIPS_PATH = REPO_ROOT / "data" / "relationships" / "relationships.yaml"
# Connection-style ids, e.g. housing.price->cpi (ASCII "->" only).
_ID = re.compile(r"^[a-z0-9][a-z0-9./\-]*(?:->[a-z0-9][a-z0-9./\-]*)*$")

RelationshipType = Literal[
    "denominator",
    "derived",
    "component",
    "comparative",
    "contextual",
    "geographic",
    "historical",
]
Direction = Literal["directed", "symmetric"]
Status = Literal["candidate", "validation", "ready", "deferred", "withdrawn"]
Visualisation = Literal["line", "pair", "bands", "map", "bars", "open-explorer-only"]
GeoCompatibility = Literal[
    "exact", "england_only", "gb_only", "national_only", "nearest_region"
]

_TYPES: frozenset[str] = frozenset(
    {
        "denominator",
        "derived",
        "component",
        "comparative",
        "contextual",
        "geographic",
        "historical",
    }
)
_DIRECTIONS: frozenset[str] = frozenset({"directed", "symmetric"})
_STATUSES: frozenset[str] = frozenset(
    {"candidate", "validation", "ready", "deferred", "withdrawn"}
)
_VIZ: frozenset[str] = frozenset(
    {"line", "pair", "bands", "map", "bars", "open-explorer-only"}
)
_GEO: frozenset[str] = frozenset(
    {"exact", "england_only", "gb_only", "national_only", "nearest_region"}
)
_BANDS: frozenset[str] = frozenset({"comparison", "derived", "context"})


@dataclass(frozen=True)
class Relationship:
    relationship_id: str
    source_indicator_id: str
    target_indicator_id: str
    relationship_type: str
    explanation: str
    direction: str = "directed"
    geo_compatibility: str = "national_only"
    temporal_compatibility: str = "overlap"
    dimension_compatibility: str = "none"
    limitations: str = ""
    preferred_visualisation: str = "line"
    editorial_priority: int = 100
    status: str = "candidate"
    destination_pathname: str = ""
    destination_domain: str = ""
    destination_view: str = ""
    retain: list[str] = field(default_factory=list)
    observation_params: dict[str, str] = field(default_factory=dict)
    sector_label: str = ""
    question: str = ""
    unit_label: str = ""
    presentation_band: str = "context"
    measure_title: str = ""
    value_reading: str = ""
    coverage_place: str = ""
    owner_agent: str = "orchestrator"

    def as_dict(self) -> dict[str, Any]:
        return asdict(self)

    def as_row(self) -> dict[str, Any]:
        """Flat row for Postgres upsert (JSONB as text for psycopg)."""
        row = self.as_dict()
        row["observation_params"] = json.dumps(self.observation_params)
        return row


def _known_indicator_ids() -> set[str]:
    """Indicator ids from local package manifests (dev validation).

    Scans ``data/<sector>/<package>/manifest.yaml`` only — not deep archive trees.
    """
    ids: set[str] = set()
    data = REPO_ROOT / "data"
    if not data.is_dir():
        return ids
    for sector in data.iterdir():
        if not sector.is_dir() or sector.name.startswith(("_", ".")):
            continue
        for package in sector.iterdir():
            path = package / "manifest.yaml"
            if not path.is_file():
                continue
            try:
                # Only the first lines matter; avoid parsing huge files.
                text = path.read_text(encoding="utf-8")
                match = re.search(r"(?m)^indicator_id:\s*[\"']?([^\s\"'#]+)", text)
                if match:
                    ids.add(match.group(1).strip())
            except OSError:
                continue
    return ids


def load_relationships_yaml(path: Path = RELATIONSHIPS_PATH) -> list[Relationship]:
    """Read and validate the pinned YAML. Raises ValueError on the first bad row."""
    raw = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    rows = raw.get("relationships") or []
    out: list[Relationship] = []
    seen: set[str] = set()
    known = _known_indicator_ids()
    for i, row in enumerate(rows):
        rid = str(row.get("relationship_id") or "").strip()
        if not _ID.match(rid):
            raise ValueError(f"relationships[{i}]: bad relationship_id {rid!r}")
        if rid in seen:
            raise ValueError(f"relationships[{i}]: duplicate relationship_id {rid!r}")
        seen.add(rid)

        source = str(row.get("source_indicator_id") or "").strip()
        target = str(row.get("target_indicator_id") or "").strip()
        if not source or not target:
            raise ValueError(f"relationships[{i}] ({rid}): source and target required")
        if source == target:
            raise ValueError(f"relationships[{i}] ({rid}): source and target must differ")
        if known and source not in known:
            raise ValueError(f"relationships[{i}] ({rid}): unknown source {source!r}")
        if known and target not in known:
            raise ValueError(f"relationships[{i}] ({rid}): unknown target {target!r}")

        rtype = str(row.get("relationship_type") or "").strip()
        if rtype not in _TYPES:
            raise ValueError(f"relationships[{i}] ({rid}): bad relationship_type {rtype!r}")

        direction = str(row.get("direction") or "directed").strip()
        if direction not in _DIRECTIONS:
            raise ValueError(f"relationships[{i}] ({rid}): bad direction {direction!r}")

        status = str(row.get("status") or "candidate").strip()
        if status not in _STATUSES:
            raise ValueError(f"relationships[{i}] ({rid}): bad status {status!r}")

        viz = str(row.get("preferred_visualisation") or "line").strip()
        if viz not in _VIZ:
            raise ValueError(f"relationships[{i}] ({rid}): bad preferred_visualisation {viz!r}")

        geo = str(row.get("geo_compatibility") or "national_only").strip()
        if geo not in _GEO:
            raise ValueError(f"relationships[{i}] ({rid}): bad geo_compatibility {geo!r}")

        band = str(row.get("presentation_band") or "context").strip()
        if band not in _BANDS:
            raise ValueError(f"relationships[{i}] ({rid}): bad presentation_band {band!r}")

        explanation = str(row.get("explanation") or "").strip()
        if not explanation:
            raise ValueError(f"relationships[{i}] ({rid}): explanation is required")
        # Block affirmative causal wording on contextual / context-band edges.
        if (rtype == "contextual" or band == "context") and re.search(
            r"(?<!\bnot\s)(?<!\bnever\s)\b(causes|causing|caused by|because of|due to)\b",
            explanation,
            re.I,
        ):
            raise ValueError(
                f"relationships[{i}] ({rid}): context explanation must not imply causation"
            )

        params_raw = row.get("observation_params") or {}
        if not isinstance(params_raw, dict):
            raise ValueError(f"relationships[{i}] ({rid}): observation_params must be a map")
        observation_params = {str(k): str(v) for k, v in params_raw.items()}

        retain = [str(x) for x in (row.get("retain") or [])]

        try:
            priority = int(row.get("editorial_priority", 100))
        except (TypeError, ValueError) as exc:
            raise ValueError(
                f"relationships[{i}] ({rid}): editorial_priority must be an int"
            ) from exc

        out.append(
            Relationship(
                relationship_id=rid,
                source_indicator_id=source,
                target_indicator_id=target,
                relationship_type=rtype,
                direction=direction,
                explanation=explanation,
                geo_compatibility=geo,
                temporal_compatibility=str(
                    row.get("temporal_compatibility") or "overlap"
                ).strip(),
                dimension_compatibility=str(
                    row.get("dimension_compatibility") or "none"
                ).strip(),
                limitations=str(row.get("limitations") or "").strip(),
                preferred_visualisation=viz,
                editorial_priority=priority,
                status=status,
                destination_pathname=str(row.get("destination_pathname") or "").strip(),
                destination_domain=str(row.get("destination_domain") or "").strip(),
                destination_view=str(row.get("destination_view") or "").strip(),
                retain=retain,
                observation_params=observation_params,
                sector_label=str(row.get("sector_label") or "").strip(),
                question=str(row.get("question") or "").strip(),
                unit_label=str(row.get("unit_label") or "").strip(),
                presentation_band=band,
                measure_title=str(row.get("measure_title") or "").strip(),
                value_reading=str(row.get("value_reading") or "").strip(),
                coverage_place=str(row.get("coverage_place") or "").strip(),
                owner_agent=str(row.get("owner_agent") or "orchestrator").strip(),
            )
        )
    out.sort(key=lambda r: (r.editorial_priority, r.relationship_id))
    return out


def upsert_relationships(conn, rows: list[Relationship]) -> None:
    """Replace the registry with the pinned set (removed ids are deleted)."""
    conn.execute(
        "DELETE FROM indicator_relationship WHERE relationship_id <> ALL(%s)",
        ([r.relationship_id for r in rows],),
    )
    for r in rows:
        conn.execute(
            """
            INSERT INTO indicator_relationship (
                relationship_id, source_indicator_id, target_indicator_id,
                relationship_type, direction, explanation,
                geo_compatibility, temporal_compatibility, dimension_compatibility,
                limitations, preferred_visualisation, editorial_priority, status,
                destination_pathname, destination_domain, destination_view,
                retain, observation_params, sector_label, question, unit_label,
                presentation_band, measure_title, value_reading, coverage_place,
                owner_agent, updated_at
            ) VALUES (
                %(relationship_id)s, %(source_indicator_id)s, %(target_indicator_id)s,
                %(relationship_type)s, %(direction)s, %(explanation)s,
                %(geo_compatibility)s, %(temporal_compatibility)s, %(dimension_compatibility)s,
                %(limitations)s, %(preferred_visualisation)s, %(editorial_priority)s, %(status)s,
                %(destination_pathname)s, %(destination_domain)s, %(destination_view)s,
                %(retain)s, %(observation_params)s::jsonb, %(sector_label)s, %(question)s,
                %(unit_label)s, %(presentation_band)s, %(measure_title)s, %(value_reading)s,
                %(coverage_place)s, %(owner_agent)s, now()
            )
            ON CONFLICT (relationship_id) DO UPDATE SET
                source_indicator_id = EXCLUDED.source_indicator_id,
                target_indicator_id = EXCLUDED.target_indicator_id,
                relationship_type = EXCLUDED.relationship_type,
                direction = EXCLUDED.direction,
                explanation = EXCLUDED.explanation,
                geo_compatibility = EXCLUDED.geo_compatibility,
                temporal_compatibility = EXCLUDED.temporal_compatibility,
                dimension_compatibility = EXCLUDED.dimension_compatibility,
                limitations = EXCLUDED.limitations,
                preferred_visualisation = EXCLUDED.preferred_visualisation,
                editorial_priority = EXCLUDED.editorial_priority,
                status = EXCLUDED.status,
                destination_pathname = EXCLUDED.destination_pathname,
                destination_domain = EXCLUDED.destination_domain,
                destination_view = EXCLUDED.destination_view,
                retain = EXCLUDED.retain,
                observation_params = EXCLUDED.observation_params,
                sector_label = EXCLUDED.sector_label,
                question = EXCLUDED.question,
                unit_label = EXCLUDED.unit_label,
                presentation_band = EXCLUDED.presentation_band,
                measure_title = EXCLUDED.measure_title,
                value_reading = EXCLUDED.value_reading,
                coverage_place = EXCLUDED.coverage_place,
                owner_agent = EXCLUDED.owner_agent,
                updated_at = now()
            """,
            r.as_row(),
        )


# ——— Read side (API) ———
_CACHE: dict[str, Any] = {"key": None, "rows": None}
_LOCK = threading.Lock()


def _normalise_row(row: dict[str, Any]) -> dict[str, Any]:
    out = dict(row)
    params = out.get("observation_params")
    if isinstance(params, str):
        out["observation_params"] = json.loads(params) if params else {}
    elif params is None:
        out["observation_params"] = {}
    retain = out.get("retain")
    if retain is None:
        out["retain"] = []
    else:
        out["retain"] = list(retain)
    return out


def _rows_from_db() -> list[dict[str, Any]]:
    with connect() as conn:
        key = conn.execute(
            "SELECT COUNT(*) AS n, COALESCE(MAX(updated_at)::text, '') AS u "
            "FROM indicator_relationship"
        ).fetchone()
        key = (key["n"], key["u"])
        if _CACHE["key"] == key and _CACHE["rows"] is not None:
            return _CACHE["rows"]
        rows = conn.execute(
            """
            SELECT relationship_id, source_indicator_id, target_indicator_id,
                   relationship_type, direction, explanation,
                   geo_compatibility, temporal_compatibility, dimension_compatibility,
                   limitations, preferred_visualisation, editorial_priority, status,
                   destination_pathname, destination_domain, destination_view,
                   retain, observation_params, sector_label, question, unit_label,
                   presentation_band, measure_title, value_reading, coverage_place,
                   owner_agent
            FROM indicator_relationship
            ORDER BY editorial_priority, relationship_id
            """
        ).fetchall()
    rows = [_normalise_row(dict(r)) for r in rows]
    with _LOCK:
        _CACHE.update(key=key, rows=rows)
    return rows


def list_relationships(
    *,
    source_indicator_id: str | None = None,
    target_indicator_id: str | None = None,
    status: str | None = "ready",
    limit: int = 24,
) -> list[dict[str, Any]]:
    """Relationships from Postgres when configured, else the pinned YAML (dev)."""
    if using_postgres():
        rows = _rows_from_db()
    else:
        rows = [r.as_dict() for r in load_relationships_yaml()]

    if source_indicator_id:
        rows = [r for r in rows if r["source_indicator_id"] == source_indicator_id]
    if target_indicator_id:
        rows = [r for r in rows if r["target_indicator_id"] == target_indicator_id]
    if status:
        rows = [r for r in rows if r["status"] == status]
    return rows[: max(1, min(limit, 100))]


def get_relationship(relationship_id: str) -> dict[str, Any] | None:
    for row in list_relationships(status=None, limit=1000):
        if row["relationship_id"] == relationship_id:
            return row
    return None


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate the YAML only")
    args = parser.parse_args()
    rows = load_relationships_yaml()
    print(f"{len(rows)} relationships valid in {RELATIONSHIPS_PATH.relative_to(REPO_ROOT)}")
    if args.check:
        return
    with connect() as conn:
        applied = apply_migrations(conn)
        if applied:
            print("applied migrations:", ", ".join(applied))
        upsert_relationships(conn, rows)
        conn.commit()
        n = conn.execute("SELECT COUNT(*) AS n FROM indicator_relationship").fetchone()["n"]
    close_pool()
    print(f"indicator_relationship now holds {n} rows")


if __name__ == "__main__":
    main()
