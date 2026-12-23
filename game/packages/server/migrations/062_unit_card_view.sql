-- @spec docs/BACKLOG.md#O4 | docs/SCHEMA.md §062 | docs/COMBAT.md §4/§6 | docs/DESIGN_GUIDE.md §5/§10.1
-- A card unlock already lives in tech_unlocks with its prerequisites.
-- Refuse to replace any independent data. To revert, restore matching
-- binaries and the previous empty table definition. Unlocks are preserved.
LOCK TABLE unit_cards IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT FROM unit_cards) THEN
    RAISE EXCEPTION 'Independent unit cards exist. Reconcile with tech_unlocks before continuing.';
  END IF;
END $$;
DROP TABLE unit_cards;
CREATE VIEW unit_cards AS
  SELECT DISTINCT body_id, substr(node_key, 6) AS unit_key
    FROM tech_unlocks
   WHERE node_key IN ('unit_turret_light','unit_turret_heavy','unit_cannon',
                      'unit_tank_ground','unit_tank_antiair','unit_tank_combined');
