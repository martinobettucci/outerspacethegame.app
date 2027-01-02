-- @spec docs/BACKLOG.md#O1-48 | docs/SCHEMA.md §097 | docs/DAT.md §14.64
-- Only the owner's roster uses this marker. Preserve stored names and receipts.
ALTER TABLE ships ADD COLUMN IF NOT EXISTS issued_name text
  CHECK (issued_name IN ('anchor', 'hauler'));

UPDATE ships SET issued_name = 'anchor'
 WHERE hull_category = 'personal' AND name = 'Sovereign anchor'
   AND issued_name IS NULL;

-- Only an unambiguous original pair is identifiable in older saves. Match the
-- exact creation instant of the personal craft, not the current cargo class
-- (the starter carries a metamorphic hull). Do not guess for transferred ships.
WITH pairs AS (
  SELECT a.id AS anchor, s.id AS vessel, count(*) OVER (PARTITION BY a.owner_id, a.created_at) AS candidates
    FROM ships a JOIN ships s ON s.owner_id = a.owner_id AND s.created_at = a.created_at
   WHERE a.hull_category = 'personal' AND a.issued_name = 'anchor'
     AND s.hull_category <> 'personal' AND s.name = 'First hauler'
)
UPDATE ships s SET issued_name = 'hauler'
  FROM pairs p WHERE p.vessel = s.id AND p.candidates = 1 AND s.issued_name IS NULL;
