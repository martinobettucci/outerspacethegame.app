-- @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156
-- @verifies docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156
-- On a freshly seeded proof database only. Give Demo a long banner and
-- bring the real, three-day request close to its end before login.
DO $$
DECLARE
  captain uuid;
  banner uuid;
  ending timestamptz := now() + interval '120 seconds';
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  UPDATE players SET display_name='Ariane des Confins de la Grande Couronne'
    WHERE email='demo@atg.local' RETURNING id INTO STRICT captain;
  INSERT INTO factions(owner_id,name,tag,crest,charter,minted_at)
    VALUES(captain,'Navigateurs des derniers soleils d’hiver','ORBIT','orbit','',now())
    RETURNING id INTO banner;
  INSERT INTO faction_members(faction_id,player_id,role) VALUES(banner,captain,'owner');
  UPDATE market_announcements SET created_at=ending-interval '72 hours', expires_at=ending
    WHERE author_id=captain AND good='fuel_cells' AND kind='looking';
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing seeded request'; END IF;
END $$;
