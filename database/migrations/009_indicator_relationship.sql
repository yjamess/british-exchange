-- Indicator relationship registry: typed edges between canonical indicators.
-- Complements Follow (page navigation). Does not duplicate observations or the
-- Dataset & Indicator Registry. Seed: data/relationships/relationships.yaml
-- (connector pin; Postgres is the cloud source of truth).
CREATE TABLE IF NOT EXISTS indicator_relationship (
    relationship_id          TEXT PRIMARY KEY,
    source_indicator_id      TEXT NOT NULL,
    target_indicator_id      TEXT NOT NULL,
    relationship_type        TEXT NOT NULL,
    direction                TEXT NOT NULL DEFAULT 'directed',
    explanation              TEXT NOT NULL,
    geo_compatibility        TEXT NOT NULL DEFAULT 'national_only',
    temporal_compatibility   TEXT NOT NULL DEFAULT 'overlap',
    dimension_compatibility  TEXT NOT NULL DEFAULT 'none',
    limitations              TEXT NOT NULL DEFAULT '',
    preferred_visualisation  TEXT NOT NULL DEFAULT 'line',
    editorial_priority       INTEGER NOT NULL DEFAULT 100,
    status                   TEXT NOT NULL DEFAULT 'candidate',
    destination_pathname     TEXT NOT NULL DEFAULT '',
    destination_domain       TEXT NOT NULL DEFAULT '',
    destination_view         TEXT NOT NULL DEFAULT '',
    retain                   TEXT[] NOT NULL DEFAULT '{}',
    observation_params       JSONB NOT NULL DEFAULT '{}'::jsonb,
    sector_label             TEXT NOT NULL DEFAULT '',
    question                 TEXT NOT NULL DEFAULT '',
    unit_label               TEXT NOT NULL DEFAULT '',
    owner_agent              TEXT NOT NULL DEFAULT 'orchestrator',
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT indicator_relationship_type_chk CHECK (
        relationship_type IN (
            'denominator', 'derived', 'component', 'comparative',
            'contextual', 'geographic', 'historical'
        )
    ),
    CONSTRAINT indicator_relationship_direction_chk CHECK (
        direction IN ('directed', 'symmetric')
    ),
    CONSTRAINT indicator_relationship_status_chk CHECK (
        status IN ('candidate', 'validation', 'ready', 'deferred', 'withdrawn')
    ),
    CONSTRAINT indicator_relationship_viz_chk CHECK (
        preferred_visualisation IN (
            'line', 'pair', 'bands', 'map', 'bars', 'open-explorer-only'
        )
    ),
    CONSTRAINT indicator_relationship_geo_chk CHECK (
        geo_compatibility IN (
            'exact', 'england_only', 'gb_only', 'national_only', 'nearest_region'
        )
    ),
    CONSTRAINT indicator_relationship_distinct_chk CHECK (
        source_indicator_id <> target_indicator_id
    )
);

CREATE INDEX IF NOT EXISTS indicator_relationship_source_idx
    ON indicator_relationship (source_indicator_id, status, editorial_priority);

CREATE INDEX IF NOT EXISTS indicator_relationship_target_idx
    ON indicator_relationship (target_indicator_id, status);
