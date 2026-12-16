"""FastAPI surface over Ready observations and curated packs.

Prefers PostgreSQL when DATABASE_URL is set; otherwise falls back to local
curated CSV packages under data/ (dev only). Production / Railway require
Postgres — see ``BX_REQUIRE_POSTGRES`` and ``britain_exchange.runtime``.

Curated explorer packs (atlas, stations, geography) are served from
``GET /packs/{pack_id}`` — local disk when present, else Supabase Storage.

Run:
  export DATABASE_URL=postgresql://britain@127.0.0.1:5432/britain_exchange
  uv run uvicorn britain_exchange.api:app --reload
"""

from __future__ import annotations

import csv
import gzip
import io
import json
import logging
import threading
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import asdict
from functools import lru_cache
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.middleware.cors import CORSMiddleware

from britain_exchange.aggregation import (
    ENERGY_AGGREGATE_FUELS,
    energy_aggregation_role,
    is_chart_safe_energy_row,
)
from britain_exchange.catalog import coverage, get_package, iter_indicator_packages, read_observations
from britain_exchange.chart_contract import (
    assert_compatible_series,
    chart_meta_for_indicator,
    infer_chart_kind,
)
from britain_exchange.dimensions import merge_row_dimensions
from britain_exchange.glossary import get_term, list_terms
from britain_exchange.nationality_crosswalk import list_crosswalk
from britain_exchange.relationships import get_relationship, list_relationships
from britain_exchange.packs import PACK_REGISTRY, PackBlob, get_pack, get_pack_rel, list_packs
from britain_exchange.storage_objects import (
    SIGNED_URL_TTL_SECONDS,
    StorageUnavailable,
    create_signed_url,
    describe_output_areas,
)
from britain_exchange.tiles import TILESETS, get_tiles
from britain_exchange.db import close_pool
from britain_exchange.runtime import postgres_required_but_missing, require_postgres
from britain_exchange.store import (
    get_indicator_db,
    list_indicators_db,
    list_observations_db,
    using_postgres,
)

logger = logging.getLogger(__name__)


def _warm_catalogue() -> None:
    try:
        list_indicators_db()
    except Exception:  # warming is best effort; the first request builds it instead
        logger.exception("catalogue warm-up failed")


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    # Pool opens lazily on first query; close on shutdown so session-mode
    # clients are returned to Supabase (see britain_exchange.db).
    if using_postgres():
        # Warm the catalogue cache off the request path (the aggregate takes ~20s).
        threading.Thread(target=_warm_catalogue, name="catalogue-warm", daemon=True).start()
    yield
    close_pool()


app = FastAPI(
    title="Britain Exchange API",
    version="0.3.0",
    lifespan=lifespan,
    description=(
        "Serve verified indicator observations with typed dimensions and "
        "current-release selection. Uses PostgreSQL when DATABASE_URL is set; "
        "else local curated files (dev only). Curated packs come from disk or "
        "Supabase Storage via /packs. Energy fuel totals are excluded from "
        "default observation queries. Water interruptions stay company-level only."
    ),
)


def _refuse_files_store() -> None:
    """Block Ready series from the laptop when production requires Postgres."""
    if postgres_required_but_missing(using_postgres=using_postgres()):
        raise HTTPException(
            status_code=503,
            detail=(
                "Ready series require PostgreSQL in this environment. "
                "Set DATABASE_URL to the Supabase Database URI and restart. "
                "GET /health reports store and require_postgres."
            ),
        )

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://british-exchange.vercel.app",
        "https://british.exchange",
        "https://www.british.exchange",
    ],
    # Local Next often hops ports when 3000 is busy (3001, 3002, …).
    # Preview deploys: https://british-exchange-….vercel.app
    # Starlette CORS: https://www.starlette.io/middleware/#corsmiddleware
    allow_origin_regex=(
        r"https://british-exchange.*\.vercel\.app"
        r"|http://(localhost|127\.0\.0\.1):\d+"
    ),
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
    # PMTiles reads byte ranges; the browser must see these on the cross-origin response.
    expose_headers=["Content-Range", "Content-Length", "Accept-Ranges", "ETag"],
)

ENERGY_FUEL_SERIES = frozenset(
    {
        "electricity-generation-by-source",
        "electricity-capacity-by-technology",
        "primary-energy-production",
    }
)


def _enrich_observation_rows(
    indicator_id: str,
    rows: list[dict[str, Any]],
    *,
    fuel: str | None,
    water_company: str | None,
    demographic: str | None,
    geography_code: str | None,
    series: str | None,
    category: str | None,
    include_aggregates: bool,
) -> tuple[list[dict[str, Any]], int, dict[str, list[str]]]:
    excluded_aggregates = 0
    working = list(rows)
    energy_fuel_series = indicator_id in ENERGY_FUEL_SERIES

    # Attach dimensions early so filters and facets use typed fields.
    normalized: list[dict[str, Any]] = []
    for row in working:
        item = dict(row)
        dims = merge_row_dimensions(item)
        item["dimensions"] = dims.as_api_dict()
        if item.get("value") == "":
            item["value"] = None
        elif item.get("value") is not None:
            item["value"] = float(item["value"])
        normalized.append(item)
    working = normalized

    if energy_fuel_series and not include_aggregates:
        kept: list[dict[str, Any]] = []
        for row in working:
            fuel_label = (row.get("dimensions") or {}).get("fuel") or ""
            notes = str(row.get("notes") or "")
            safe = (
                is_chart_safe_energy_row(f"fuel={fuel_label}")
                if fuel_label
                else is_chart_safe_energy_row(notes)
            )
            if safe:
                kept.append(row)
            else:
                excluded_aggregates += 1
        working = kept

    # Water: never invent or keep an industry aggregate.
    if indicator_id == "water-supply-interruptions":
        working = [
            row
            for row in working
            if (row.get("dimensions") or {}).get("water_company")
            and (row.get("dimensions") or {}).get("water_company").lower()
            not in {"industry", "total", "all", "aggregate"}
        ]

    if fuel is not None:
        working = [
            row
            for row in working
            if (row.get("dimensions") or {}).get("fuel") == fuel
        ]
    if water_company is not None:
        working = [
            row
            for row in working
            if (row.get("dimensions") or {}).get("water_company") == water_company
        ]
    if demographic is not None:
        working = [
            row
            for row in working
            if (row.get("dimensions") or {}).get("demographic") == demographic
        ]
    if geography_code is not None:
        working = [row for row in working if row.get("geography_code") == geography_code]
    if series is not None:
        working = [
            row
            for row in working
            if (row.get("dimensions") or {}).get("series") == series
        ]
    if category is not None:
        working = [
            row
            for row in working
            if (row.get("dimensions") or {}).get("category") == category
        ]

    enriched: list[dict[str, Any]] = []
    for row in working:
        item = dict(row)
        if energy_fuel_series:
            fuel_label = (item.get("dimensions") or {}).get("fuel") or ""
            item["aggregation_role"] = energy_aggregation_role(
                f"fuel={fuel_label}" if fuel_label else str(item.get("notes") or "")
            )
        elif indicator_id == "water-supply-interruptions":
            item["aggregation_role"] = "component"
        enriched.append(item)

    facets = {
        "fuels": sorted(
            {
                (r.get("dimensions") or {}).get("fuel") or ""
                for r in enriched
                if (r.get("dimensions") or {}).get("fuel")
            }
        ),
        "water_companies": sorted(
            {
                (r.get("dimensions") or {}).get("water_company") or ""
                for r in enriched
                if (r.get("dimensions") or {}).get("water_company")
            }
        ),
        "demographics": sorted(
            {
                (r.get("dimensions") or {}).get("demographic") or ""
                for r in enriched
                if (r.get("dimensions") or {}).get("demographic")
            }
        ),
        "geography_codes": sorted(
            {str(r.get("geography_code") or "") for r in enriched if r.get("geography_code")}
        ),
        "series": sorted(
            {
                (r.get("dimensions") or {}).get("series") or ""
                for r in enriched
                if (r.get("dimensions") or {}).get("series")
            }
        ),
        "categories": sorted(
            {
                (r.get("dimensions") or {}).get("category") or ""
                for r in enriched
                if (r.get("dimensions") or {}).get("category")
            }
        ),
    }
    return enriched, excluded_aggregates, facets


@app.get("/health")
def health() -> Response:
    # Never return the URL itself — only whether the process can see it.
    from britain_exchange.db import database_url

    url = database_url()
    store = "postgres" if using_postgres() else "files"
    required = require_postgres()
    ok = not postgres_required_but_missing(using_postgres=using_postgres())
    payload = {
        "status": "ok" if ok else "unavailable",
        "store": store,
        "require_postgres": required,
        "database_url_set": url is not None,
        "database_url_scheme": (url.split(":", 1)[0] if url else None),
    }
    # Railway healthcheckPath=/health — 503 fails the deploy when Postgres is missing.
    return Response(
        content=json.dumps(payload),
        media_type="application/json",
        status_code=200 if ok else 503,
    )


@app.get("/packs")
def packs_index() -> dict[str, Any]:
    """Allowlisted curated blobs (atlas, stations, geography) for explorers."""
    return {"packs": list_packs()}


# Pack JSON can be tens of MB and compresses several-fold. Tiny bodies are not worth the CPU.
PACK_GZIP_MIN_BYTES = 64 * 1024


@lru_cache(maxsize=4)
def _gzip_pack(body: bytes) -> bytes:
    """Compress a pack once. Keyed by the bytes themselves, so a changed file is never served stale."""
    return gzip.compress(body, compresslevel=6)


def _pack_response(blob: PackBlob, request: Request) -> Response:
    """Send a pack body, gzipped when the client accepts it.

    Browsers and Node's fetch decompress `Content-Encoding: gzip` on their own, so callers
    read the same JSON either way. `Vary` tells caches the reply depends on Accept-Encoding.
    """
    body = blob.body
    headers = {
        "X-BX-Pack-Source": blob.source,
        "X-BX-Pack-Path": f"data/{blob.rel_path}",
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
        "Vary": "Accept-Encoding",
    }
    accepts_gzip = "gzip" in request.headers.get("accept-encoding", "")
    if accepts_gzip and len(body) >= PACK_GZIP_MIN_BYTES:
        body = _gzip_pack(body)
        headers["Content-Encoding"] = "gzip"
    return Response(content=body, media_type=blob.media_type, headers=headers)


@app.get("/packs/rel/{rel_path:path}")
def pack_by_rel(rel_path: str, request: Request) -> Response:
    """Allowlisted curated path under data/ (e.g. planning-layers district plates)."""
    try:
        blob = get_pack_rel(rel_path)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except FileNotFoundError:
        raise HTTPException(
            status_code=503,
            detail=(
                f"Pack path {rel_path} is not on disk and not reachable in Supabase Storage. "
                f"Push it with: uv run python -m britain_exchange.archive_data push data/{rel_path}"
            ),
        ) from None
    return _pack_response(blob, request)


@app.get("/packs/{pack_id}")
def pack_body(pack_id: str, request: Request) -> Response:
    try:
        blob = get_pack(pack_id)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown pack: {pack_id}") from None
    except FileNotFoundError:
        rel = PACK_REGISTRY.get(pack_id, pack_id)
        raise HTTPException(
            status_code=503,
            detail=(
                f"Pack {pack_id} is not on disk and not reachable in Supabase Storage. "
                f"Push it with: uv run python -m britain_exchange.archive_data push data/{rel}"
            ),
        ) from None
    return _pack_response(blob, request)


@app.get("/tiles/{name}.pmtiles")
def tiles(name: str, request: Request) -> Response:
    """Shared map tiles (boundaries, basemap) by byte range — see britain_exchange.tiles."""
    try:
        part = get_tiles(name, request.headers.get("range"))
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown tileset: {name}. Known: {sorted(TILESETS)}") from None
    except ValueError as exc:
        raise HTTPException(status_code=416, detail=str(exc)) from exc
    except FileNotFoundError:
        raise HTTPException(
            status_code=503,
            detail=(
                f"Tileset {name} is not on disk and not reachable in Supabase Storage. "
                f"Push it with: uv run python -m britain_exchange.archive_data push data/{TILESETS[name]}"
            ),
        ) from None
    return Response(
        content=part.body,
        status_code=part.status,
        media_type="application/octet-stream",
        headers={
            **part.headers,
            "Accept-Ranges": "bytes",
            "X-BX-Tiles-Source": part.source,
            "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        },
    )


@app.get("/storage/{indicator_id}/output-areas")
def storage_output_areas(indicator_id: str) -> Response:
    """A short-lived signed link to an indicator's output-area file in private Storage.

    The file is too big to send inline and the browser must not hold the service key,
    so the API signs a link and the browser downloads straight from Storage.
    """
    try:
        stored = describe_output_areas(indicator_id)
        url = create_signed_url(stored.storage_key, expires_in=SIGNED_URL_TTL_SECONDS)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"No output-area file for: {indicator_id}") from None
    except StorageUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None
    # The URL carries a secret token: never let a browser or shared cache keep it.
    return JSONResponse(
        {
            "url": url,
            "expires_in": SIGNED_URL_TTL_SECONDS,
            "sha256": stored.sha256,
            "bytes": stored.bytes,
            "compression": stored.compression,
            "columns": list(stored.columns),
        },
        headers={"Cache-Control": "no-store"},
    )


@app.get("/glossary")
def glossary_index(
    sector: str | None = Query(default=None, description="Sector slug, e.g. housing-land; shared terms are always included."),
) -> list[dict[str, Any]]:
    """Shared terms registry: the plain definitions behind the Term marker."""
    _refuse_files_store()
    return list_terms(sector)


@app.get("/glossary/{slug}")
def glossary_term(slug: str) -> dict[str, Any]:
    _refuse_files_store()
    row = get_term(slug)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Unknown term: {slug}")
    return row


@app.get("/reference/nationality-crosswalk")
def nationality_crosswalk_index(
    source: Literal["ltim", "home_office"] | None = Query(
        default=None,
        description="Only rows for one publisher's nationality names.",
    ),
) -> list[dict[str, Any]]:
    """Published nationality names with ISO3 codes (People & Society).

    A nationality is the citizenship a person holds, not a place of origin. The
    crosswalk only labels and joins series.
    """
    _refuse_files_store()
    return list_crosswalk(source)


@app.get("/relationships")
def relationships_index(
    source_indicator_id: str | None = Query(
        default=None,
        description="Canonical source indicator id (e.g. uk-average-house-price).",
    ),
    target_indicator_id: str | None = Query(
        default=None,
        description="Canonical target indicator id.",
    ),
    status: str | None = Query(
        default="ready",
        description="Publication status filter. Pass empty string for all statuses.",
    ),
    limit: int = Query(default=24, ge=1, le=100),
) -> list[dict[str, Any]]:
    """Typed indicator relationships for Wider Context, search and future AI."""
    _refuse_files_store()
    status_filter = None if status == "" else status
    return list_relationships(
        source_indicator_id=source_indicator_id,
        target_indicator_id=target_indicator_id,
        status=status_filter,
        limit=limit,
    )


@app.get("/relationships/{relationship_id}")
def relationship_detail(relationship_id: str) -> dict[str, Any]:
    _refuse_files_store()
    row = get_relationship(relationship_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Unknown relationship: {relationship_id}")
    return row


@app.get("/indicators")
def list_indicators() -> list[dict[str, Any]]:
    _refuse_files_store()
    if using_postgres():
        return list_indicators_db()
    items: list[dict[str, Any]] = []
    for package in iter_indicator_packages():
        m = package.manifest
        cov = coverage(package)
        releases = [e.official_release_date for e in m.raw_evidence if e.official_release_date]
        retrieved = [e.retrieved_at for e in m.raw_evidence if e.retrieved_at]
        items.append(
            {
                "indicator_id": m.indicator_id,
                "title": m.title,
                "sector": m.sector,
                "publisher": m.publisher,
                "unit": m.unit,
                "frequency": m.frequency,
                "geography": m.geography,
                "series_id": m.series_id,
                "caveats": m.caveats,
                "source_url": m.source_url,
                "notion_registry_url": m.notion_registry_url,
                "agent_owner": m.agent_owner,
                # Catalogue fields (additive): licence, span, size, latest release.
                "licence": m.licence,
                "definition": m.definition,
                "coverage_start": cov.start,
                "coverage_end": cov.end,
                "observation_count": cov.count,
                "series_count": 0,  # Postgres computes series; the files store is dev-only
                "update_cadence": m.update_cadence,
                "status_note": m.status_note,
                "csv_bytes": package.curated_csv.stat().st_size,
                "release_date": max(releases, default=""),
                "retrieved_at": max(retrieved, default=""),
            }
        )
    return items


@app.get("/indicators/{indicator_id}")
def get_indicator(indicator_id: str) -> dict[str, Any]:
    _refuse_files_store()
    if using_postgres():
        payload = get_indicator_db(indicator_id)
        if payload is None:
            raise HTTPException(status_code=404, detail=f"Unknown indicator: {indicator_id}")
        payload["chart"] = chart_meta_for_indicator(
            indicator_id,
            title=str(payload["title"]),
            geography=str(payload["geography"]),
            frequency=str(payload["frequency"]),
            unit=str(payload["unit"]),
            publisher=str(payload["publisher"]),
            source_url=str(payload["source_url"]),
            caveats=str(payload.get("caveats") or ""),
            series_id=str(payload["series_id"]),
            definition=str(payload.get("definition") or ""),
        )
        return payload
    try:
        package = get_package(indicator_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=f"Unknown indicator: {indicator_id}") from exc
    m = package.manifest
    return {
        "indicator_id": m.indicator_id,
        "title": m.title,
        "sector": m.sector,
        "publisher": m.publisher,
        "source_url": m.source_url,
        "series_id": m.series_id,
        "geography": m.geography,
        "frequency": m.frequency,
        "unit": m.unit,
        "definition": m.definition,
        "licence": m.licence,
        "caveats": m.caveats,
        "revision_notes": m.revision_notes,
        "notion_registry_url": m.notion_registry_url,
        "status_note": m.status_note,
        "raw_evidence": [asdict(e) for e in m.raw_evidence],
        "chart": chart_meta_for_indicator(
            m.indicator_id,
            title=m.title,
            geography=m.geography,
            frequency=m.frequency,
            unit=m.unit,
            publisher=m.publisher,
            source_url=m.source_url,
            caveats=m.caveats,
            series_id=m.series_id,
            definition=m.definition,
        ),
    }


CSV_COLUMNS = (
    "indicator_id",
    "period_start",
    "period_end",
    "geography_code",
    "geography_label",
    "value",
    "unit",
    "observation_status",
    "source_version",
    "notes",
)


def _csv_filename(indicator_id: str, release_date: str) -> str:
    return f"{indicator_id}_{release_date}.csv" if release_date else f"{indicator_id}.csv"


@app.get("/indicators/{indicator_id}/observations.csv")
def get_observations_csv(indicator_id: str) -> Response:
    """The whole curated series as CSV — one file per series, the same for every download link.

    Files store: the curated CSV as written by the connector (suppressed cells kept, values empty).
    Postgres: the current release, in the same columns.
    """
    _refuse_files_store()
    if using_postgres():
        meta = get_indicator_db(indicator_id)
        if meta is None:
            raise HTTPException(status_code=404, detail=f"Unknown indicator: {indicator_id}")
        rows, _ = list_observations_db(indicator_id)
        buffer = io.StringIO()
        writer = csv.writer(buffer, lineterminator="\n")
        writer.writerow(CSV_COLUMNS)
        for row in rows:
            writer.writerow(["" if row.get(c) is None else row.get(c) for c in CSV_COLUMNS])
        releases = [e.get("official_release_date") or "" for e in meta.get("raw_evidence", [])]
        name = _csv_filename(indicator_id, max(releases, default=""))
        return Response(
            buffer.getvalue(),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{name}"'},
        )
    try:
        package = get_package(indicator_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=f"Unknown indicator: {indicator_id}") from exc
    releases = [e.official_release_date for e in package.manifest.raw_evidence if e.official_release_date]
    return FileResponse(
        package.curated_csv,
        media_type="text/csv; charset=utf-8",
        filename=_csv_filename(indicator_id, max(releases, default="")),
    )


# One request never returns more than this many rows; callers page with `offset`.
MAX_PAGE_SIZE = 10_000


def _page(rows: list[dict[str, Any]], *, limit: int | None, offset: int) -> list[dict[str, Any]]:
    """One page of an already-ordered list. No limit means "from offset to the end"."""
    end = None if limit is None else offset + limit
    return rows[offset:end]


@app.get("/indicators/{indicator_id}/observations")
def get_observations(
    indicator_id: str,
    fuel: str | None = Query(
        default=None,
        description="Filter by typed fuel dimension (e.g. Gas).",
    ),
    water_company: str | None = Query(
        default=None,
        description="Filter by Ofwat company code (e.g. TMS).",
    ),
    demographic: str | None = Query(
        default=None,
        description="Filter by demographic dimension (e.g. female).",
    ),
    geography_code: str | None = Query(
        default=None,
        description="Filter by geography_code (e.g. E92000001).",
    ),
    series: str | None = Query(
        default=None,
        description="Filter by dim_series when an indicator carries multiple series.",
    ),
    category: str | None = Query(
        default=None,
        description="Filter by category dimension (e.g. industrial price band).",
    ),
    period_start: str | None = Query(
        default=None,
        description="Exact period_start (ISO date), e.g. 2026-07-01 for one quarter.",
    ),
    release_id: int | None = Query(
        default=None,
        description="Select a specific data_release; default is the current release.",
    ),
    current_only: bool = Query(
        default=True,
        description="When true (default) and release_id omitted, use is_current release.",
    ),
    include_aggregates: bool = Query(
        default=False,
        description=(
            "Energy only: when false (default), drop Total* aggregate fuels so "
            "stacked charts do not double-count. Set true for QA/totals."
        ),
    ),
    # Default equals the cap so a caller that omits `limit` still gets one page, not every
    # matching row (Households audit N-05, 2026-12-02). Page with offset for the rest.
    limit: int = Query(
        default=MAX_PAGE_SIZE,
        ge=1,
        le=MAX_PAGE_SIZE,
        description=(
            f"Maximum rows in this page (default and maximum {MAX_PAGE_SIZE}). "
            "Page with offset=0, 10000, 20000, … until offset >= count."
        ),
    ),
    offset: int = Query(
        default=0,
        ge=0,
        description=(
            "Rows to skip before this page. Page with limit=10000 and offset=0, 10000, 20000, "
            "… until offset >= count."
        ),
    ),
) -> dict[str, Any]:
    _refuse_files_store()
    available_dimensions: dict[str, Any] = {}
    if using_postgres():
        meta = get_indicator_db(indicator_id)
        if meta is None:
            raise HTTPException(status_code=404, detail=f"Unknown indicator: {indicator_id}")
        rows, available_dimensions = list_observations_db(
            indicator_id,
            release_id=release_id,
            current_only=current_only,
            fuel=fuel,
            water_company=water_company,
            demographic=demographic,
            geography_code=geography_code,
            series=series,
            category=category,
            period_start=period_start,
        )
        # DB path already filtered; still enrich aggregation_role / chart fields.
        enriched, excluded_aggregates, facets = _enrich_observation_rows(
            indicator_id,
            rows,
            fuel=None,
            water_company=None,
            demographic=None,
            geography_code=None,
            series=None,
            category=None,
            include_aggregates=include_aggregates,
        )
        # Prefer DB facets (pre-filter) merged with post-filter facet lists.
        available_dimensions = {**available_dimensions, **facets}
        source_url = str(meta["source_url"])
        unit = str(meta["unit"])
        frequency = str(meta["frequency"])
        geography = str(meta["geography"])
        title = str(meta["title"])
        publisher = str(meta["publisher"])
        caveats = str(meta.get("caveats") or "")
        series_id = str(meta["series_id"])
        definition = str(meta.get("definition") or "")
    else:
        try:
            package = get_package(indicator_id)
        except KeyError as exc:
            raise HTTPException(
                status_code=404, detail=f"Unknown indicator: {indicator_id}"
            ) from exc
        # Filter during the read. Otherwise one request copies every row of a
        # large curated file (private rents are ~540k rows; the page needs one geography).
        rows = read_observations(
            package,
            fuel=fuel,
            water_company=water_company,
            demographic=demographic,
            geography_code=geography_code,
            series=series,
            category=category,
        )
        enriched, excluded_aggregates, available_dimensions = _enrich_observation_rows(
            indicator_id,
            rows,
            fuel=fuel,
            water_company=water_company,
            demographic=demographic,
            geography_code=geography_code,
            series=series,
            category=category,
            include_aggregates=include_aggregates,
        )
        source_url = package.manifest.source_url
        unit = package.manifest.unit
        frequency = package.manifest.frequency
        geography = package.manifest.geography
        title = package.manifest.title
        publisher = package.manifest.publisher
        caveats = package.manifest.caveats
        series_id = package.manifest.series_id
        definition = package.manifest.definition

    chart_kind = infer_chart_kind(
        frequency=frequency,
        geography_codes={str(r.get("geography_code") or "") for r in enriched},
        fuels={
            (r.get("dimensions") or {}).get("fuel") or ""
            for r in enriched
        },
        water_companies={
            (r.get("dimensions") or {}).get("water_company") or ""
            for r in enriched
        },
        demographics={
            (r.get("dimensions") or {}).get("demographic") or ""
            for r in enriched
        },
        period_starts={str(r.get("period_start") or "") for r in enriched},
    )
    compatibility_warnings = assert_compatible_series(
        {str(r.get("unit") or "") for r in enriched},
        {str(r.get("geography_label") or "") for r in enriched},
    )
    if indicator_id == "water-supply-interruptions":
        compatibility_warnings.append(
            "Company-level only — no industry aggregate is published in this extract."
        )

    # `count` is the whole match, so a caller can tell when it has read every page.
    total = len(enriched)
    enriched = _page(enriched, limit=limit, offset=offset)

    chart = chart_meta_for_indicator(
        indicator_id,
        title=title,
        geography=geography,
        frequency=frequency,
        unit=unit,
        publisher=publisher,
        source_url=source_url,
        caveats=caveats,
        series_id=series_id,
        definition=definition,
    )
    chart["chart_kind"] = chart_kind
    chart["compatibility_warnings"] = compatibility_warnings

    return {
        "indicator_id": indicator_id,
        "source_url": source_url,
        "unit": unit,
        "frequency": frequency,
        "store": "postgres" if using_postgres() else "files",
        "count": total,
        "offset": offset,
        "returned": len(enriched),
        "excluded_aggregate_rows": excluded_aggregates,
        "aggregate_fuels": sorted(ENERGY_AGGREGATE_FUELS)
        if indicator_id in ENERGY_FUEL_SERIES
        else [],
        "available_dimensions": available_dimensions,
        "chart": chart,
        "observations": enriched,
    }


@app.get("/housing/price-paid/meta")
def housing_price_paid_meta() -> dict[str, Any]:
    """Row count and attribution for the 2025 Price Paid slice."""
    from housing.connectors.price_paid_2025 import (
        ATTRIBUTION,
        SOURCE_YEAR,
        count_price_paid,
        public_source,
    )

    # Same source identity whether or not search can run. The page prints it.
    identity = public_source()
    if not using_postgres():
        return {
            "year": SOURCE_YEAR,
            "count": 0,
            "attribution": ATTRIBUTION,
            "available": False,
            **identity,
        }
    # An empty table is not a search: the page shows its unavailable state instead.
    count = count_price_paid()
    return {
        "year": SOURCE_YEAR,
        "count": count,
        "attribution": ATTRIBUTION,
        "available": count > 0,
        **identity,
    }


@app.get("/housing/price-paid")
def housing_price_paid(
    q: str = Query(..., min_length=2, description="Postcode prefix or street / town"),
    limit: int = Query(50, ge=1, le=100),
) -> dict[str, Any]:
    """Search the 2025 Price Paid slice (England & Wales registered sales)."""
    from housing.connectors.price_paid_2025 import (
        ATTRIBUTION,
        SOURCE_YEAR,
        count_price_paid,
        search_price_paid,
    )

    if not using_postgres():
        # Operators: the visitor response stays non-technical. Diagnostics stay in the log.
        # GET /health reports store=files until DATABASE_URL points at PostgreSQL.
        logger.warning(
            "Price Paid search unavailable: PostgreSQL is not the active store. "
            "Set DATABASE_URL and restart uvicorn. GET /health reports the store."
        )
        raise HTTPException(
            status_code=503,
            detail="Recorded sales search is temporarily unavailable.",
        )
    results = search_price_paid(q, limit=limit)
    return {
        "query": q,
        "year": SOURCE_YEAR,
        "count": count_price_paid(),
        "returned": len(results),
        "attribution": ATTRIBUTION,
        "caveat": (
            "England and Wales only. Calendar year 2025 lodged sales; "
            "recent months can revise as registrations arrive."
        ),
        "results": results,
    }


@app.get("/housing/rent/places")
def housing_rent_places() -> list[dict[str, str]]:
    """PIPR place menu for Housing › Renting (no local CSV required)."""
    from britain_exchange.rent_packs import list_rent_places

    try:
        return list_rent_places()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/housing/rent/areas/{code}")
def housing_rent_area(code: str) -> dict[str, Any]:
    """One place's aligned PIPR series pack (months × series keys)."""
    from britain_exchange.rent_packs import rent_area_pack

    try:
        pack = rent_area_pack(code)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if pack is None:
        raise HTTPException(status_code=404, detail="That place is not in the private rent file.")
    return pack


@app.get("/housing/rent/map")
def housing_rent_map(
    measure: str = Query("average-rent"),
    category: str = Query("all"),
) -> dict[str, Any]:
    """One PIPR measure for every place — atlas shape for the rent map."""
    from britain_exchange.rent_packs import rent_map_pack

    try:
        return rent_map_pack(category, measure)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


def _district_code(code: str) -> bool:
    return len(code) == 9 and code[:3] in {"E06", "E07", "E08", "E09"}


@app.get("/housing/land-layers/{code}")
def housing_land_layers(code: str, request: Request) -> Response:
    """One English council's Land Explorer plate.

    Prefer a pinned or live-cache pack (disk / Storage). On a miss, build from
    publisher FeatureServers (including EA flood) plus Storage CSV dumps via
    the housing connector. Next.js never spawns Python — this is the live path.
    """
    if not _district_code(code):
        raise HTTPException(status_code=404, detail="Not an English local authority district code.")

    for rel in (
        f"housing/planning-layers/curated/{code}.json",
        f"housing/planning-layers/curated/live/{code}.json",
    ):
        try:
            return _pack_response(get_pack_rel(rel), request)
        except (FileNotFoundError, ValueError):
            pass

    from housing.connectors.planning_layers import query_place

    try:
        place = query_place(code)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001 — publisher / geometry failures surface as 502
        logger.exception("Live land-layer query failed for %s", code)
        detail = (
            f"Land layers for {code} could not be built from ONS / MHCLG / EA / Natural England / "
            f"Historic England open data ({exc.__class__.__name__}). "
            "The Exchange does not invent geometry."
        )
        raise HTTPException(status_code=502, detail=detail) from exc

    body = json.dumps(place, separators=(",", ":")).encode("utf-8")
    return Response(
        content=body,
        media_type="application/json",
        headers={
            "X-BX-Pack-Source": "live-query",
            "Cache-Control": "public, max-age=3600",
        },
    )
