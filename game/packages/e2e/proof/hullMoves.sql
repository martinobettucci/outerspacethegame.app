-- @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21
-- @verifies docs/BACKLOG.md#O1-92
-- The issued craft, fitted engine and real pilot belong to the starter.
-- Only a fresh development proof world may receive the working quay.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id;
  IF EXISTS (SELECT FROM buildings WHERE body_id = home) OR
     (SELECT count(*) FROM ships WHERE docked_body_id = home AND status = 'docked'
        AND issued_name IN ('anchor', 'hauler')) <> 2 THEN
    RAISE EXCEPTION 'Start with bare ground, the anchor and the first freighter';
  END IF;

  UPDATE bodies SET tiles = greatest(tiles, 2) WHERE id = home;
  INSERT INTO tech_unlocks(body_id, node_key) VALUES (home, 'spaceport'), (home, 'depot')
    ON CONFLICT DO NOTHING;
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, staffed_at)
    VALUES (home, 'spaceport', 3, 0, 'active', 35, 100, now() - interval '400 days'),
           (home, 'depot', 3, 1, 'active', 10, 100, now() - interval '400 days');
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'ore', 20, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  -- Leave enough in the matching tank for a complete leg at either speed.
  UPDATE ships SET fuel = jsonb_build_object(engine_type, 60), fuel_as_of = now(),
                   docked_at = now() - interval '1 day'
    WHERE docked_body_id = home AND issued_name = 'hauler' AND hull_category = 'cargo' AND hull_size = 's';
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing starter cargo ship'; END IF;
END $$;
