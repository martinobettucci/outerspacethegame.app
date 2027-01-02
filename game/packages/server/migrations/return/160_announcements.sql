-- @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/SCHEMA.md §160 | docs/DIPLOMACY.md §1
-- Run in a transaction with writers stopped. Plain quotes stay readable.
DELETE FROM pings WHERE target_kind = 'announcement';
ALTER TABLE pings
  DROP CONSTRAINT ping_announcement,
  DROP COLUMN announcement,
  DROP CONSTRAINT pings_target_kind_check,
  ADD CONSTRAINT pings_target_kind_check CHECK (target_kind IN ('planet', 'ship', 'faction'));
ALTER TABLE messages DROP COLUMN announcement;
DROP TABLE announcement_reach, market_announcements;
DELETE FROM schema_migrations WHERE name = '160_announcements.sql';
