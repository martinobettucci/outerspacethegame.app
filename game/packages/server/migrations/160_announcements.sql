-- @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/SCHEMA.md §160 | docs/DIPLOMACY.md §1
-- The sequence keeps paging stable even when the last row is withdrawn.
-- Return in return/160_announcements.sql, outside the forward migration list.
CREATE TABLE market_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  author_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('looking', 'offering')),
  family text NOT NULL CHECK (family IN ('resource', 'item', 'accessory', 'part', 'schema', 'vehicle')),
  good text NOT NULL CHECK (char_length(good) BETWEEN 1 AND 64),
  amount double precision NOT NULL CHECK (amount BETWEEN 0.000001 AND 1000000),
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  CHECK (family = 'resource' OR amount = trunc(amount)),
  CHECK (expires_at - created_at IN (interval '24 hours', interval '72 hours', interval '168 hours'))
);
CREATE INDEX announcements_author ON market_announcements (author_id, expires_at);
CREATE INDEX announcements_good ON market_announcements (good, seq DESC);
CREATE INDEX announcements_family ON market_announcements (family, seq DESC);

-- The claiming transaction finishes the answer before anyone can read it.
CREATE TABLE announcement_reach (
  player_a uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  player_b uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  game_day bigint NOT NULL,
  reachable boolean NOT NULL,
  PRIMARY KEY (player_a, player_b),
  CHECK (player_a < player_b)
);

ALTER TABLE pings
  DROP CONSTRAINT pings_target_kind_check,
  ADD CONSTRAINT pings_target_kind_check CHECK (target_kind IN ('planet', 'ship', 'faction', 'announcement')),
  ADD COLUMN announcement jsonb,
  ADD CONSTRAINT ping_announcement CHECK (
    (target_kind = 'announcement') = (announcement IS NOT NULL)
    AND (announcement IS NULL OR (body_id IS NULL AND jsonb_typeof(announcement) = 'object'))
  );
ALTER TABLE messages ADD COLUMN announcement jsonb CHECK (jsonb_typeof(announcement) = 'object');
