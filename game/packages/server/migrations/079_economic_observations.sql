-- @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15
-- Each isolated database owns its history. No subject FK, no deletion by cascade.
CREATE TABLE observation_origin (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  universe uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  installed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO observation_origin (singleton) VALUES (true);

CREATE TABLE economic_observations (
  sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stream text NOT NULL CHECK (stream ~ '^[a-z][a-z0-9_]{0,39}$'),
  source_key text NOT NULL CHECK (length(source_key) BETWEEN 1 AND 260),
  effective_ms bigint NOT NULL CHECK (effective_ms BETWEEN 0 AND 8640000000000000),
  time_scale double precision NOT NULL CHECK (time_scale > 0 AND time_scale < 'Infinity'),
  evidence jsonb NOT NULL CHECK (jsonb_typeof(evidence)='object'),
  UNIQUE (stream,source_key)
);
CREATE INDEX observation_clock ON economic_observations(effective_ms,sequence);
CREATE INDEX observation_window ON economic_observations(stream,effective_ms);

-- Always replace this cache and append its transition in the same transaction.
CREATE TABLE observation_intervals (
  stream text NOT NULL CHECK (stream IN ('storage','empire','refinery','escrow','assembly')),
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 160),
  revision integer NOT NULL CHECK (revision>0),
  changed_ms bigint NOT NULL CHECK (changed_ms BETWEEN 0 AND 8640000000000000),
  current_state jsonb NOT NULL CHECK (jsonb_typeof(current_state)='object'),
  PRIMARY KEY (stream,subject)
);
