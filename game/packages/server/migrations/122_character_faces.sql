-- @spec docs/BACKLOG.md#O1-68 | docs/SCHEMA.md §122 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102
-- A character is she, he or androgynous and has a face number, for life.
-- Those who exist receive theirs from their identifier, so the same base
-- always gives the same people. Three genders, three faces each.
-- Rollback, with the former server stopped: drop the trigger npcs_look_kept,
-- the function keep_npc_look() and both columns. What was added to the sale
-- cards and to the receipts may stay.
CREATE FUNCTION pg_temp.look(id uuid, OUT gender text, OUT face smallint)
LANGUAGE sql IMMUTABLE AS $$
  SELECT (ARRAY['she', 'he', 'androgynous'])[1 + n % 3], (1 + n / 3)::smallint
    FROM (SELECT (('x' || substr(md5(id::text), 1, 8))::bit(32)::bigint % 9)::int AS n) draw
$$;

ALTER TABLE npcs ADD COLUMN gender text, ADD COLUMN face smallint;
UPDATE npcs SET gender = (pg_temp.look(id)).gender, face = (pg_temp.look(id)).face;
-- No default: an insertion that forgets the look must fail.
ALTER TABLE npcs
  ALTER COLUMN gender SET NOT NULL,
  ALTER COLUMN face SET NOT NULL,
  ADD CONSTRAINT npcs_gender CHECK (gender IN ('she', 'he', 'androgynous')),
  ADD CONSTRAINT npcs_face CHECK (face >= 1);

-- The card of a sale and the label of a receipt are copies made at the time
-- of the act. The person may have died since: the identifier is enough.
UPDATE exchange_listings
   SET lot = jsonb_set(lot, '{npc}', lot -> 'npc' || to_jsonb(pg_temp.look(asset_id)))
 WHERE asset_kind = 'npc' AND lot ? 'npc';
UPDATE custody_receipts
   SET label = label || ' · ' || (pg_temp.look(subject_id)).gender
 WHERE kind = 'npc';
DROP FUNCTION pg_temp.look(uuid);

CREATE FUNCTION keep_npc_look() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The look of a character never changes.' USING ERRCODE = 'integrity_constraint_violation';
END $$;
CREATE TRIGGER npcs_look_kept BEFORE UPDATE ON npcs FOR EACH ROW
  WHEN (OLD.gender IS DISTINCT FROM NEW.gender OR OLD.face IS DISTINCT FROM NEW.face)
  EXECUTE FUNCTION keep_npc_look();
