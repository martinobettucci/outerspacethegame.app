-- @spec docs/BACKLOG.md#O5-25 | docs/SCHEMA.md §137
-- @verifies docs/BACKLOG.md#O5-25 | docs/GAME_BOOK.md §18
-- State for onePad.play.ts, on a local atg_dev_proof_ database only, right after
-- `prepareCareer.ts flight` and before migration 137 is run again: the home of
-- the pilot gets the three pads the former rule allowed, two of them paid for.
DROP INDEX IF EXISTS buildings_one_probe_pad_per_body;
INSERT INTO buildings(body_id, key, level, status, workforce, config, created_at)
SELECT b.id, 'probe_pad', v.level, 'active', 0, v.config::jsonb, now() - v.age
  FROM bodies b JOIN players p ON p.id = b.owner_id,
       (VALUES (3, '{"investedPaid":{"ore":80,"carbon":50}}', interval '3 days'),
               (2, '{"investedPaid":{"ore":32,"carbon":20}}', interval '2 days'),
               (1, '{"investedPaid":{"ore":8,"carbon":5}}', interval '1 day')) AS v(level, config, age)
 WHERE p.email = 'flight-2628@atg.local' AND b.body_type = 'planet'
   AND current_database() LIKE 'atg\_dev\_proof\_%';
