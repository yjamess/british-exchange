-- Presentation fields for Wider Context bands and readable readouts.
ALTER TABLE indicator_relationship
    ADD COLUMN IF NOT EXISTS presentation_band TEXT NOT NULL DEFAULT 'context',
    ADD COLUMN IF NOT EXISTS measure_title TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS value_reading TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS coverage_place TEXT NOT NULL DEFAULT '';

ALTER TABLE indicator_relationship
    DROP CONSTRAINT IF EXISTS indicator_relationship_band_chk;

ALTER TABLE indicator_relationship
    ADD CONSTRAINT indicator_relationship_band_chk CHECK (
        presentation_band IN ('comparison', 'derived', 'context')
    );
