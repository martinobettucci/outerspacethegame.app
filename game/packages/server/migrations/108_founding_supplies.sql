-- @spec docs/BACKLOG.md#O2-37 | docs/SCHEMA.md §108 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/12 | docs/DAT.md §14.88
-- Food, water and oxygen loaded with the settlers of a founding expedition.
-- They use no container and no player command can sell or eat them.
-- Rollback: DROP TRIGGER founding_supplies_owner ON ships; DROP FUNCTION
-- founding_supplies_owner(); ALTER TABLE ships DROP COLUMN founding_supplies;
-- Supplies still aboard at that time are lost with the column.
ALTER TABLE ships
  ADD COLUMN founding_supplies jsonb,
  ADD CONSTRAINT founding_supplies_shape CHECK (founding_supplies IS NULL OR
    (jsonb_typeof(founding_supplies) = 'object' AND settlers > 0));

-- The supplies share the fate of the settlers, whatever ends their voyage.
CREATE FUNCTION founding_supplies_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.settlers <= 0 THEN NEW.founding_supplies := NULL; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER founding_supplies_owner BEFORE UPDATE ON ships
  FOR EACH ROW WHEN (NEW.founding_supplies IS NOT NULL AND NEW.settlers <= 0)
  EXECUTE FUNCTION founding_supplies_owner();

-- Expeditions already away from their owner's worlds left under the former
-- rule, which provided this stock on arrival. Keep that promise once. A hull
-- over its owner's world, or bound for one, pays at its next departure.
UPDATE ships s SET founding_supplies = '{"food_1":30,"water":30,"oxygen":20}'
  FROM ships place
  WHERE place.id = COALESCE(s.follow_ship_id, s.id)
    AND s.owner_id IS NOT NULL AND s.hull_category = 'civil' AND s.hull_size IN ('m','l')
    AND s.settlers >= 200 AND s.item_cargo ? 'colonizer'
    AND NOT EXISTS (SELECT 1 FROM bodies b WHERE b.owner_id = s.owner_id
      AND b.id = COALESCE(place.docked_body_id, place.hover_body_id,
        CASE WHEN place.status = 'transit' THEN place.dest_body_id END));
