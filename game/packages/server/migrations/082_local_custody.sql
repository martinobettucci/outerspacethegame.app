-- @spec docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21
-- A receipt can outlive its physical subject. Ownership and use rights
-- always come from the game, including after destruction or conquest.
CREATE TABLE custody_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  universe uuid NOT NULL REFERENCES observation_origin(universe),
  owner_id uuid NOT NULL REFERENCES players(id),
  request_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('world','ship','unit','npc','article','card')),
  subject_id uuid NOT NULL,
  host_id uuid NOT NULL,
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 160),
  phase text NOT NULL CHECK (phase IN ('packing','sealed','released','interrupted','lost','conquered')),
  revision integer NOT NULL DEFAULT 0 CHECK (revision BETWEEN 0 AND 2),
  ordered_ms bigint NOT NULL CHECK (ordered_ms BETWEEN 0 AND 8640000000000000),
  due_ms bigint NOT NULL CHECK (due_ms > ordered_ms AND due_ms <= 8640000000000000),
  sealed_ms bigint,
  unlock_ms bigint,
  ended_ms bigint,
  recipient_id uuid REFERENCES players(id),
  reason text CHECK (length(btrim(reason)) BETWEEN 1 AND 256),
  UNIQUE (owner_id,request_id),
  CHECK ((kind='world') = (host_id=subject_id)),
  CHECK ((sealed_ms IS NULL) = (unlock_ms IS NULL)),
  CHECK (sealed_ms IS NULL OR (sealed_ms=due_ms AND unlock_ms=sealed_ms+5184000000
    AND unlock_ms<=8640000000000000)),
  CHECK ((ended_ms IS NULL) = (phase IN ('packing','sealed'))),
  CHECK (ended_ms IS NULL OR ended_ms BETWEEN COALESCE(sealed_ms,ordered_ms) AND 8640000000000000),
  CHECK ((recipient_id IS NOT NULL) = (phase='released')),
  CHECK (recipient_id IS NULL OR recipient_id=owner_id OR ended_ms>=unlock_ms),
  CHECK ((reason IS NOT NULL) = (phase IN ('lost','conquered','interrupted'))),
  CHECK (CASE phase
    WHEN 'packing' THEN revision=0 AND sealed_ms IS NULL
    WHEN 'interrupted' THEN revision=1 AND sealed_ms IS NULL
    WHEN 'sealed' THEN revision=1 AND sealed_ms IS NOT NULL
    WHEN 'released' THEN revision=2 AND sealed_ms IS NOT NULL
    ELSE revision=CASE WHEN sealed_ms IS NULL THEN 1 ELSE 2 END END)
);
CREATE UNIQUE INDEX custody_current ON custody_receipts(kind,subject_id)
  WHERE phase IN ('packing','sealed');
-- Cards and ordinary articles share the same inventory identity domain.
CREATE UNIQUE INDEX custody_item_current ON custody_receipts(subject_id)
  WHERE phase IN ('packing','sealed') AND kind IN ('article','card');
CREATE INDEX custody_host ON custody_receipts(host_id,id)
  WHERE phase IN ('packing','sealed');
CREATE INDEX custody_archive ON custody_receipts(owner_id,universe,ordered_ms DESC,id DESC);

CREATE TABLE custody_events (
  receipt_id uuid NOT NULL REFERENCES custody_receipts(id),
  revision integer NOT NULL CHECK (revision BETWEEN 0 AND 2),
  phase text NOT NULL CHECK (phase IN ('packing','sealed','released','interrupted','lost','conquered')),
  at_ms bigint NOT NULL CHECK (at_ms BETWEEN 0 AND 8640000000000000),
  reason text CHECK (length(btrim(reason)) BETWEEN 1 AND 256),
  PRIMARY KEY(receipt_id,revision),
  CHECK ((phase='packing')=(revision=0)),
  CHECK ((reason IS NOT NULL) = (phase IN ('lost','conquered','interrupted')))
);

CREATE TABLE custody_paused (
  receipt_id uuid NOT NULL REFERENCES custody_receipts(id),
  event_id bigint PRIMARY KEY,
  due_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  kind text NOT NULL,
  payload jsonb NOT NULL,
  frozen_ms bigint NOT NULL CHECK (frozen_ms BETWEEN 0 AND 8640000000000000),
  CHECK (extract(epoch FROM due_at)*1000 > frozen_ms)
);
CREATE INDEX custody_deferred ON custody_paused(receipt_id,due_at,event_id);
