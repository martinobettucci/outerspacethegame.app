-- @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93
SELECT pg_advisory_xact_lock(727002);

ALTER TABLE players
  ADD COLUMN rescue_at timestamptz,
  -- Historical place of purchase. Losing the world never resets the date.
  ADD COLUMN rescue_body_id uuid;

ALTER TABLE bodies
  ADD COLUMN rescue_loss boolean NOT NULL DEFAULT false,
  ADD COLUMN rescue_visit jsonb,
  ADD CONSTRAINT rescue_only_after_loss CHECK
    (rescue_visit IS NULL OR (rescue_loss AND jsonb_typeof(rescue_visit) = 'object'));

-- Only a local death can open a call. A former voyage can also appear
-- in the death totals. For old saves require a known living settlement,
-- no departure and no defenders away from the census.
UPDATE bodies b SET rescue_loss = true
 WHERE b.body_type = 'planet' AND b.owner_id IS NOT NULL AND NOT b.awaiting_founders
   AND b.population >= 1 - 1e-9
   AND abs(b.population - coalesce((b.peoples #>> '{forged,actives}')::float8,0)
                        - coalesce((b.peoples #>> '{forged,seniors}')::float8,0)) < 1e-9
   AND (b.is_starter AND b.colonized_at=b.created_at OR EXISTS (
     SELECT FROM news_events n WHERE n.kind='settled' AND n.body_id=b.id AND n.occurred_at=b.colonized_at
       AND (coalesce((n.settlers->>'human')::float8,0) + coalesce((n.settlers->>'vess')::float8,0)) > 0))
   AND NOT EXISTS (SELECT FROM ground_operations g WHERE g.body_id=b.id AND g.ended_at IS NULL)
   AND coalesce((b.demo_counters #>> '{exodus,children}')::float8,0) +
       coalesce((b.demo_counters #>> '{exodus,actives}')::float8,0) +
       coalesce((b.demo_counters #>> '{exodus,seniors}')::float8,0) = 0
   AND coalesce((b.demo_counters #>> '{deaths,children}')::float8,0) +
       coalesce((b.demo_counters #>> '{deaths,actives}')::float8,0) +
       coalesce((b.demo_counters #>> '{deaths,seniors}')::float8,0) > 0;

-- All arrivals, including an ordinary passenger transfer or the end of
-- a ground battle, retire the right. Even a transfer out and back retires
-- the visit. The captain's real date is independent of the title.
CREATE FUNCTION close_rescue_visit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    NEW.rescue_visit := NULL;
  END IF;
  IF NEW.owner_id IS NULL OR NEW.awaiting_founders OR NEW.population < 1 - 1e-9
     OR NEW.population > coalesce((NEW.peoples #>> '{forged,actives}')::float8,0)
                       + coalesce((NEW.peoples #>> '{forged,seniors}')::float8,0) + 1e-9 THEN
    NEW.rescue_loss := false;
    NEW.rescue_visit := NULL;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER rescue_arrival BEFORE UPDATE OF owner_id, population, peoples, awaiting_founders
  ON bodies FOR EACH ROW WHEN (OLD.rescue_loss) EXECUTE FUNCTION close_rescue_visit();

-- Return: migrations/return/174_people_rescue.sql.
