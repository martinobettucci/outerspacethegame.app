-- @spec docs/BACKLOG.md#O5-24 | docs/SCHEMA.md §123 | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DAT.md §14.103
-- Who made each article, and what a custody receipt says of it.
-- Rollback: stop the server, then DROP INDEX custody_maker, drop the three
-- columns of custody_receipts and the table asset_makers. Receipts and
-- articles are untouched. The makers recorded meanwhile are lost.

-- The identity of an article outlives its rows: planet_items is deleted and
-- written again at each move, and a claim can outlive its subject.
CREATE TABLE asset_makers (
  subject_id uuid PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('world','ship','unit','item')),
  -- NULL: the game gave it, nobody made it. No row: not recorded.
  maker_id uuid REFERENCES players(id),
  made_at timestamptz NOT NULL DEFAULT now()
);

-- A delivered ground unit reported to the account that built it, in the same
-- transaction. One recipient only: anything else proves nothing.
INSERT INTO asset_makers(subject_id,kind,maker_id,made_at)
SELECT u.id,'unit',(array_agg(r.player_id))[1],u.created_at
  FROM ground_units u JOIN combat_reports r ON r.incident_id=u.id
   AND r.kind='ground' AND r.title LIKE 'Reserve ready · %'
 GROUP BY u.id,u.created_at HAVING count(DISTINCT r.player_id)=1;

-- An artificial world and its founding were written with the same date.
INSERT INTO asset_makers(subject_id,kind,maker_id,made_at)
SELECT b.id,'world',(array_agg(n.actor_id))[1],b.created_at
  FROM bodies b JOIN news_events n ON n.body_id=b.id
   AND n.kind='settled' AND n.occurred_at=b.created_at AND n.actor_id IS NOT NULL
 WHERE b.config->>'artificial'='true'
 GROUP BY b.id,b.created_at HAVING count(DISTINCT n.actor_id)=1;

-- An event of delivery names who ordered a hull or an article, not who held
-- the yard on that day. No maker is written for them.

ALTER TABLE custody_receipts
  ADD COLUMN maker_state text NOT NULL DEFAULT 'unrecorded'
    CHECK (maker_state IN ('account','none','unrecorded')),
  ADD COLUMN maker_id uuid REFERENCES players(id),
  ADD COLUMN share_bp integer NOT NULL DEFAULT 0 CHECK (share_bp BETWEEN 0 AND 10000),
  ADD CONSTRAINT custody_maker_named CHECK ((maker_state='account') = (maker_id IS NOT NULL)),
  ADD CONSTRAINT custody_share_owed CHECK (maker_state='account' OR share_bp=0);
UPDATE custody_receipts r SET maker_state='none'
 WHERE r.kind='npc' OR (r.kind='world' AND EXISTS (
   SELECT 1 FROM bodies b WHERE b.id=r.subject_id AND b.config->>'artificial' IS DISTINCT FROM 'true'));
CREATE INDEX custody_maker ON custody_receipts(maker_id,universe) WHERE phase='sealed';
