-- @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9
-- A cell can host successive, unrelated fields. Attribute the field itself.
CREATE TABLE junk_contributors (
  field_id uuid NOT NULL REFERENCES junk_fields(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES players(id),
  PRIMARY KEY (field_id, player_id)
);

-- Earlier versions recorded only one origin. Never infer additional names
-- from victims, combat reports or the ships currently occupying the cell.
INSERT INTO junk_contributors (field_id, player_id)
SELECT id, created_by FROM junk_fields WHERE created_by IS NOT NULL;
