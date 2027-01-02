-- @spec docs/BACKLOG.md#O2-47 | docs/SCHEMA.md §153 | docs/DAT.md §14.163 | docs/FLIGHT.md §29
-- Existing legs have no survey and keep their original clock and receipt.
ALTER TABLE ships ADD COLUMN line_course jsonb CHECK (line_course IS NULL OR
  (jsonb_typeof(line_course)='object' AND line_course ?& ARRAY['wave','from','to','known','served','share']));
CREATE INDEX ships_line_wave ON ships ((line_course->>'wave')) WHERE line_course IS NOT NULL;
ALTER TABLE bodies ADD COLUMN line_toll jsonb CHECK (line_toll IS NULL OR
  (body_type='planet' AND owner_id IS NOT NULL AND jsonb_typeof(line_toll)='object'
    AND line_toll ?& ARRAY['resource','tons'] AND jsonb_typeof(line_toll->'resource')='string'
    AND jsonb_typeof(line_toll->'tons')='number' AND (line_toll->>'tons')::numeric>0));

-- A captured hull cannot pass on a private destination. A new ruler posts a new price.
CREATE FUNCTION clear_line_course() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.line_course := NULL;
  RETURN NEW;
END;
$$;
CREATE TRIGGER line_custody BEFORE UPDATE OF owner_id, status ON ships FOR EACH ROW
  WHEN (NEW.line_course IS NOT NULL AND (NEW.owner_id IS DISTINCT FROM OLD.owner_id
    OR NEW.status IN ('derelict','warehoused','cargo')))
  EXECUTE FUNCTION clear_line_course();
CREATE FUNCTION clear_line_toll() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.config->>'annihilated' IS NOT NULL THEN
    NEW.line_toll := NULL;
  END IF;
  -- Withdrawing the price, losing the world or flying it out from under
  -- a visitor ends the claim. Its return cannot restore an old bill.
  -- A moving world keeps its posted price for later visitors.
  IF OLD.line_toll IS NOT NULL AND (NEW.line_toll IS NULL
      OR NEW.x IS DISTINCT FROM OLD.x OR NEW.y IS DISTINCT FROM OLD.y) THEN
    UPDATE ships SET line_course=line_course #- '{held,creditor}'
      WHERE line_course IS NOT NULL AND line_course->'held'->>'paid'='false'
        AND line_course->'held'->'world'->>'id'=OLD.id::text;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER line_title BEFORE UPDATE OF owner_id, config, line_toll, x, y ON bodies FOR EACH ROW
  WHEN (NEW.line_toll IS NOT NULL OR OLD.line_toll IS NOT NULL)
  EXECUTE FUNCTION clear_line_toll();
-- A new settlement or an orbital step may enter a line that was empty.
-- Use the same chart instant as the probe journal and the swept-box index
-- of 101. This square only finds candidates. The worker applies the exact
-- one-parsec test and the radar clock, including for a world moving away.
CREATE INDEX line_watches ON events ((payload->>'wave'), due_at)
  WHERE processed_at IS NULL AND kind='line_watch';
CREATE FUNCTION wake_line_watch() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  instant timestamptz := to_timestamp(probe_ms()/1000);
BEGIN
  IF TG_OP='UPDATE' AND NEW.x=OLD.x AND NEW.y=OLD.y THEN RETURN NULL; END IF;
  INSERT INTO events (kind,due_at,payload)
    SELECT DISTINCT 'line_watch',instant,jsonb_build_object('wave',s.line_course->>'wave','changed',true)
      FROM ships s
     WHERE s.status='transit' AND s.hull_category<>'personal' AND s.owner_id IS NOT NULL
       AND s.line_course IS NOT NULL AND s.departed_at<=instant AND s.arrives_at>instant
       AND box(point(s.origin_x,s.origin_y),point(s.dest_x,s.dest_y)) &&
           box(point(NEW.x-1,NEW.y-1),point(NEW.x+1,NEW.y+1))
       AND NOT EXISTS (SELECT FROM events e WHERE e.kind='line_watch' AND e.processed_at IS NULL
           AND e.due_at=instant AND e.payload->>'wave'=s.line_course->>'wave');
  RETURN NULL;
END;
$$;
CREATE TRIGGER line_arrival AFTER INSERT OR UPDATE OF x,y ON bodies FOR EACH ROW
  WHEN (NEW.body_type='planet') EXECUTE FUNCTION wake_line_watch();
-- Rollback after draining suspended journeys: see PROD_MIGRATIONS §153.
