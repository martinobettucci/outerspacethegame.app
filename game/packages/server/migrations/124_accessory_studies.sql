-- @spec docs/BACKLOG.md#O2-41 | docs/SCHEMA.md §124 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DAT.md §14.112
-- A world studies an accessory before making it. Each world keeps the
-- accessories that it has made or is making: they become known technologies.
-- The draw itself is a function of the seed and is never stored.
-- Rollback: stop the server, then DELETE FROM tech_unlocks WHERE node_key LIKE
-- 'gear\_%'. The former code ignores these rows. Studies already paid are lost.

-- Finished deliveries stay in the event log. Pending ones and staged orders
-- name the same world and the same item. An article held in store proves
-- nothing: it may have been bought. Work aboard a Crusader has no world.
INSERT INTO tech_unlocks (body_id, node_key)
SELECT DISTINCT b.id, 'gear_' || made.item
  FROM (
    SELECT payload->>'bodyId' AS body, regexp_replace(payload->>'itemKey', '_enhanced$', '') AS item
      FROM events WHERE kind = 'item_fabricated'
    UNION
    SELECT payload->>'bodyId', regexp_replace(payload->>'itemKey', '_enhanced$', '')
      FROM work_orders WHERE kind = 'item'
  ) made
  JOIN bodies b ON b.id::text = made.body
 WHERE made.item = ANY (ARRAY[
    'advanced_refueling_system', 'junk_collector', 'claim_rig', 'electrolyzer', 'electrolyzer_l2',
    'cell_decompressor', 'vivarium', 'heat_recycler', 'cryo_larder', 'docking_clamps', 'signal_mirror',
    'survey_suite', 'ballast_shielding', 'flare_dampers', 'trim_vanes', 'berth_module', 'course_optimizer',
    'cargo_netting', 'mooring_winch', 'bilge_purifier', 'stargate_caller', 'salvage_grapnel', 'haggler_matrix',
    'ore_hopper', 'solar_sails', 'escape_thrusters', 'gyro_stabilizers', 'cell_cracker', 'arc_furnace',
    'med_synth', 'fab_bay', 'electrolysis_vat', 'hydroponic_run', 'smelting_run', 'apothecary_still',
    'salvo_router', 'repair_cassette', 'hull_patch_kit', 'ram_scoop', 'gravity_sling', 'jump_primer',
    'kedge_winch', 'deep_scan_pulse', 'cryo_stasis_pod'])
ON CONFLICT DO NOTHING;
