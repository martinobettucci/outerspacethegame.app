-- @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/SCHEMA.md §165
-- Stop writers first. Return in return/165_exchange_table.sql.
SELECT pg_advisory_xact_lock(727002);

-- Two lists and two signatures. Nothing here reserves or holds a good.
CREATE TABLE meeting_tables (
  meeting_id uuid PRIMARY KEY REFERENCES meetings(id) ON DELETE CASCADE,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  offer_a jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(offer_a) = 'array'),
  offer_b jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(offer_b) = 'array'),
  agreed_a boolean NOT NULL DEFAULT false,
  agreed_b boolean NOT NULL DEFAULT false,
  basis text,
  -- Real time: the presence of a person behind a screen, not a game delay.
  seen_a timestamptz,
  seen_b timestamptz,
  reason text CHECK (reason IN ('offer','cargo','ship','away')),
  reason_by uuid,
  record_id bigint,
  CHECK (NOT (agreed_a AND agreed_b)),
  CHECK ((basis IS NOT NULL) = (agreed_a OR agreed_b))
);

ALTER TABLE messages ADD COLUMN exchange jsonb CHECK (jsonb_typeof(exchange) = 'object');
CREATE INDEX messages_exchange ON messages(channel_id, id DESC) WHERE exchange IS NOT NULL;
