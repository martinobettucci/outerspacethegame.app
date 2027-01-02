-- @spec docs/BACKLOG.md#O3 | docs/SCHEMA.md §074 | docs/BROADCAST.md §3–§5
-- No arbitrary messages or private world snapshots in this journal. The ID
-- is opaque. Deleting any required source removes the corresponding edition.
CREATE TABLE news_events(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL,
  kind text NOT NULL CHECK(kind IN ('settled','governor','charter','gate_planned','gate_online','toll')),
  actor_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  body_id uuid REFERENCES bodies(id) ON DELETE CASCADE,
  peer_body_id uuid REFERENCES bodies(id) ON DELETE CASCADE,
  gate_id uuid REFERENCES stargates(id) ON DELETE CASCADE,
  faction_id uuid REFERENCES factions(id) ON DELETE CASCADE,
  official_role text,
  official_people text CHECK(official_people IN ('human','forged','vess')),
  toll_resource text,
  toll_amount double precision,
  previous_amount double precision,
  scheduled_at timestamptz,
  CHECK ((kind='charter') = (faction_id IS NOT NULL)),
  CHECK ((kind='charter') = (body_id IS NULL)),
  CHECK ((kind IN ('gate_planned','gate_online','toll')) = (gate_id IS NOT NULL)),
  CHECK ((gate_id IS NULL) = (peer_body_id IS NULL)),
  CHECK ((kind='governor') = (official_role IS NOT NULL AND official_people IS NOT NULL)),
  CHECK ((kind='gate_planned') = (scheduled_at IS NOT NULL)),
  CHECK ((kind='toll') = (previous_amount IS NOT NULL))
);
CREATE INDEX news_world_time ON news_events(body_id,occurred_at DESC,id DESC);
CREATE INDEX news_faction_time ON news_events(faction_id,occurred_at DESC,id DESC)
  WHERE faction_id IS NOT NULL;
CREATE INDEX news_gate_time ON news_events(gate_id,occurred_at DESC,id DESC)
  WHERE gate_id IS NOT NULL;
CREATE UNIQUE INDEX news_unique_phase ON news_events(gate_id,kind)
  WHERE kind IN ('gate_planned','gate_online');
CREATE UNIQUE INDEX news_unique_charter ON news_events(faction_id) WHERE kind='charter';
