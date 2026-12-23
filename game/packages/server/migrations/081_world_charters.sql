-- @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17
-- Dockets use wall time. The planet and its residents have a separate game clock.
CREATE TABLE world_charters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES players(id),
  universe uuid NOT NULL REFERENCES observation_origin(universe),
  request_id uuid NOT NULL,
  worlds smallint NOT NULL CHECK (worlds IN (1,5)),
  minimum_grade text CHECK (minimum_grade IN ('C','D','E')),
  currency text NOT NULL CHECK (currency = 'EUR'),
  total_cents integer NOT NULL CHECK (total_cents > 0),
  terms jsonb NOT NULL CHECK (jsonb_typeof(terms)='object'),
  phase text NOT NULL DEFAULT 'pending' CHECK (phase IN ('pending','expired','cancelled','awarded')),
  created_ms bigint NOT NULL CHECK (created_ms >= 0),
  expires_ms bigint NOT NULL CHECK (expires_ms > created_ms),
  ended_ms bigint CHECK (ended_ms >= created_ms),
  event_id uuid UNIQUE,
  centroid jsonb CHECK (jsonb_typeof(centroid)='object'),
  results jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(results)='array'),
  UNIQUE(owner_id,universe,request_id),
  CHECK ((phase='pending')=(ended_ms IS NULL)),
  CHECK ((phase IN ('cancelled','awarded'))=(event_id IS NOT NULL)),
  CHECK (phase='pending' OR (phase='expired')=(ended_ms >= expires_ms)),
  CHECK ((phase='awarded')=(centroid IS NOT NULL)),
  CHECK (jsonb_array_length(results)=CASE WHEN phase='awarded' THEN worlds ELSE 0 END)
);
CREATE UNIQUE INDEX one_open_world_charter ON world_charters(owner_id,universe) WHERE phase='pending';
CREATE INDEX charter_archive ON world_charters(owner_id,universe,created_ms DESC,id DESC);

ALTER TABLE bodies ADD COLUMN charter_id uuid REFERENCES world_charters(id),
  ADD COLUMN awaiting_founders boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT charter_planet_only CHECK (charter_id IS NULL OR (body_type='planet' AND NOT is_starter)),
  ADD CONSTRAINT founders_before_residency CHECK (NOT awaiting_founders OR
    (charter_id IS NOT NULL AND COALESCE(population,0)=0));
CREATE INDEX registered_worlds ON bodies(charter_id) WHERE charter_id IS NOT NULL;
