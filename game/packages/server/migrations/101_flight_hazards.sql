-- @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101
-- Combat also writes hull_as_of. A leg needs an independent paid-through
-- instant. Only debris can take the last hull point while stationary.
ALTER TABLE ships
  ADD COLUMN hazard_as_of timestamptz,
  ADD COLUMN hull_kinetic_hp_per_day double precision NOT NULL DEFAULT 0,
  ADD COLUMN hull_repair_hp_per_day double precision NOT NULL DEFAULT 0;

-- A repair already under way must survive the first change in exposure.
-- Its served rate was only known as the positive net.
UPDATE ships SET hull_repair_hp_per_day=hull_wear_hp_per_day
  WHERE status='docked' AND hull_wear_hp_per_day > 0;

-- Private onset, retained when a flaring star's draw rate changes.
ALTER TABLE bodies ADD COLUMN star_flare_at timestamptz;

-- Test a newly occupied cell against swept paths, including flights with
-- both endpoints far away. The exact segment/cell test follows in shared.
CREATE INDEX ships_hazard_routes ON ships USING gist
  (box(point(origin_x,origin_y),point(dest_x,dest_y)))
  WHERE status='transit' AND owner_id IS NOT NULL AND hull_category<>'personal';

CREATE INDEX hazard_crossing_field ON events ((payload->>'field'),due_at)
  WHERE processed_at IS NULL AND kind='combat_crossing';
CREATE INDEX hazard_crossing_ship ON events ((payload->>'ship'),due_at)
  WHERE kind='combat_crossing';
CREATE INDEX hazard_loss_ship ON events ((payload->>'shipId'))
  WHERE processed_at IS NULL AND kind='debris_loss';
CREATE INDEX hazard_flare_star ON events ((payload->>'bodyId'))
  WHERE processed_at IS NULL AND kind='star_flare';

-- The worker owns the clock and its time scale. Revisit only active
-- draws and occupied cells in saves that predate these two thresholds.
INSERT INTO events(kind,due_at,payload)
  SELECT DISTINCT 'hazard_rebase',now(),jsonb_build_object('bodyId',payload->>'bodyId')
    FROM events WHERE kind='star_supernova' AND processed_at IS NULL;
INSERT INTO events(kind,due_at,payload)
  SELECT 'hazard_rebase',now(),jsonb_build_object('shipId',s.id)
    FROM ships s CROSS JOIN LATERAL (
      SELECT 1 FROM junk_fields f
        WHERE f.cell_x=floor(s.x/0.5)::int AND f.cell_y=floor(s.y/0.5)::int LIMIT 1
    ) occupied
    WHERE s.owner_id IS NOT NULL AND s.hull_category<>'personal'
      AND s.status IN ('idle','stranded','hovering','docked');
