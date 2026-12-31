-- @spec docs/BACKLOG.md#O4-27 | docs/SCHEMA.md §173 | docs/DAT.md §14.224 | docs/COMBAT.md §32
-- Stop writers and run in a transaction. As for §169, first set
-- atg.return_ms to the saved instant in ms and atg.return_scale to TIME_SCALE.
-- Refuse to discard goods that can still be taken at that instant.
SELECT pg_advisory_xact_lock(727091);
SELECT pg_advisory_xact_lock(727002);
DO $$
DECLARE
  at_ms double precision := NULLIF(current_setting('atg.return_ms', true), '')::double precision;
  speed double precision := NULLIF(current_setting('atg.return_scale', true), '')::double precision;
BEGIN
  IF EXISTS (SELECT FROM junk_fields WHERE floating <> '{}'::jsonb) THEN
    IF at_ms IS NULL OR NOT (at_ms > 0 AND at_ms < 'Infinity'::float8)
        OR speed IS NULL OR NOT (speed > 0 AND speed < 'Infinity'::float8) THEN
      RAISE EXCEPTION '173: set atg.return_ms and atg.return_scale first';
    END IF;
    -- The rates at migration 173, frozen for its return. Compare the
    -- elapsed loss in log space so old fields cannot underflow at ×3600.
    IF EXISTS (
      SELECT FROM junk_fields j CROSS JOIN LATERAL jsonb_each_text(j.floating) f
      WHERE ln(greatest(1, f.value::float8 / 0.1)) >
        -ln(0.985::float8) * greatest(0, at_ms - floor(extract(epoch FROM j.as_of)*1000)) * speed / 86400000
    ) THEN RAISE EXCEPTION '173: intact cargo is still available'; END IF;
    PERFORM set_config('atg.probe_ms', at_ms::bigint::text, true);
  END IF;
END $$;
DELETE FROM junk_fields WHERE amount_t = 0;
ALTER TABLE junk_fields DROP COLUMN floating;
DELETE FROM schema_migrations WHERE name = '173_battle_cargo.sql';
