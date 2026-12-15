-- Nationality crosswalk: published nationality names -> ISO3 country codes.
--
-- Reference data for People & Society (migration by nationality). One row per
-- (source, source_name). A nationality is the citizenship a person holds; the
-- crosswalk only attaches a country name and code so a view can label and join
-- series. It never turns a nationality into a place of origin, and
-- same_name_different_measure is always true for that reason.
--
-- Seed: data/people/reference/nationality_crosswalk.csv (People agent's pin;
-- Postgres is the cloud source of truth). Loaded by
-- `uv run python -m britain_exchange.nationality_crosswalk`.
--
-- RLS is enabled with no policies, as in 011: only the FastAPI service (table
-- owner) reads this table; the Supabase Data API roles see nothing.
CREATE TABLE IF NOT EXISTS nationality_crosswalk (
    source                       TEXT NOT NULL,
    source_name                  TEXT NOT NULL,
    country_name                 TEXT NOT NULL,
    -- NULL, not '', for nationalities with no country (stateless, unspecified).
    iso3                         TEXT,
    -- NULL when the Census 2021 TS012 table has no row of that name.
    census_ts012_label           TEXT,
    same_name_different_measure  BOOLEAN NOT NULL DEFAULT TRUE,
    note                         TEXT NOT NULL DEFAULT '',
    updated_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (source, source_name),
    CONSTRAINT nationality_crosswalk_source_chk CHECK (
        source IN ('ltim', 'home_office')
    ),
    CONSTRAINT nationality_crosswalk_iso3_chk CHECK (
        iso3 IS NULL OR iso3 ~ '^[A-Z]{3}$'
    )
);

CREATE INDEX IF NOT EXISTS nationality_crosswalk_iso3_idx
    ON nationality_crosswalk (iso3);

ALTER TABLE nationality_crosswalk ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE nationality_crosswalk FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE nationality_crosswalk FROM authenticated;
    END IF;
END
$$;
