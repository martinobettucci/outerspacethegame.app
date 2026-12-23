-- @spec docs/BACKLOG.md#O3 | docs/SCHEMA.md §075 | docs/BROADCAST.md §7.3 | docs/DAT.md §14.6
-- Old appointment rows cannot be reliably associated with occupants.
-- Keep unprovable rows private and enforce a subject on subsequent writes.
ALTER TABLE news_events ADD COLUMN official_id uuid REFERENCES npcs(id) ON DELETE CASCADE;
CREATE INDEX news_official ON news_events(official_id) WHERE official_id IS NOT NULL;
ALTER TABLE news_events ADD CONSTRAINT news_official_subject
  CHECK ((kind='governor') = (official_id IS NOT NULL)) NOT VALID;
