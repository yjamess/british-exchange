-- Lock the public schema away from the Supabase Data API (PostgREST).
--
-- All reads and writes go through the FastAPI service, which connects with
-- DATABASE_URL as the table owner (postgres) and therefore bypasses RLS.
-- With RLS enabled and no policies, the `anon` and `authenticated` roles can
-- see nothing and change nothing. Loaders that use the REST API must use the
-- service-role key, which also bypasses RLS.
-- Docs: https://supabase.com/docs/guides/database/postgres/row-level-security

ALTER TABLE indicator              ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_release           ENABLE ROW LEVEL SECURITY;
ALTER TABLE observation            ENABLE ROW LEVEL SECURITY;
ALTER TABLE observation_note       ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_paid_transaction ENABLE ROW LEVEL SECURITY;
ALTER TABLE glossary_term          ENABLE ROW LEVEL SECURITY;
ALTER TABLE indicator_relationship ENABLE ROW LEVEL SECURITY;
ALTER TABLE schema_migration       ENABLE ROW LEVEL SECURITY;

-- Defence in depth: also drop the table grants, so these tables are not even
-- reachable by the API roles. The roles only exist on Supabase, so guard for
-- plain local Postgres (docker-compose).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE
            indicator, data_release, observation, observation_note,
            price_paid_transaction, glossary_term, indicator_relationship,
            schema_migration
        FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE
            indicator, data_release, observation, observation_note,
            price_paid_transaction, glossary_term, indicator_relationship,
            schema_migration
        FROM authenticated;
    END IF;
END
$$;
