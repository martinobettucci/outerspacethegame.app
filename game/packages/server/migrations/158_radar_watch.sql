-- @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158
-- Stop writers first. The return is in return/158_radar_watch.sql.
SELECT pg_advisory_xact_lock(727002);

ALTER TABLE bodies ADD COLUMN radar_warn boolean NOT NULL DEFAULT true;
ALTER TABLE ships ADD COLUMN radar_warn boolean NOT NULL DEFAULT false;
-- The bearer changes twice on a trip in a cradle. The book keeps the choice.
ALTER TABLE probe_books ADD COLUMN radar_warn boolean NOT NULL DEFAULT false;
ALTER TABLE combat_reports ADD COLUMN radar jsonb;
CREATE INDEX radar_bell ON combat_reports(player_id,event_at DESC,id DESC)
  INCLUDE (incident_id) WHERE radar IS NOT NULL;

CREATE FUNCTION radar_new_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.radar_warn := TG_TABLE_NAME='bodies';
  IF TG_TABLE_NAME='ships' THEN
    UPDATE probe_books SET radar_warn=false WHERE bearer_id=NEW.id AND radar_warn;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER radar_new_owner BEFORE UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id) EXECUTE FUNCTION radar_new_owner();
CREATE TRIGGER radar_new_owner BEFORE UPDATE OF owner_id ON ships
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id) EXECUTE FUNCTION radar_new_owner();

-- A course may finish, turn again or disappear between two worker wakes.
-- Keep just the inputs to passive contact, independent of changes of load,
-- HP and population in the much richer probe pictures.
CREATE TABLE radar_tracks (
  seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  family text NOT NULL,
  subject uuid NOT NULL,
  owner_id uuid NOT NULL,
  name text NOT NULL,
  captain text NOT NULL,
  formation uuid,
  scope jsonb,
  target boolean NOT NULL,
  path jsonb NOT NULL,
  bounds box NOT NULL,
  start_ms float8 NOT NULL,
  end_ms float8,
  pending boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX radar_live ON radar_tracks(family,subject) WHERE end_ms IS NULL;
CREATE INDEX radar_previous ON radar_tracks(family,subject,end_ms);
CREATE INDEX radar_changes ON radar_tracks(start_ms,seq) WHERE pending;
CREATE INDEX radar_retired ON radar_tracks(end_ms) WHERE end_ms IS NOT NULL;
CREATE INDEX radar_scopes ON radar_tracks USING gist(bounds) WHERE scope IS NOT NULL;
CREATE INDEX radar_hulls ON radar_tracks USING gist(bounds) WHERE target;
CREATE INDEX radar_reader ON radar_tracks(owner_id) WHERE scope IS NOT NULL;
-- Avoid walking the pending passive entries again before every command.
CREATE INDEX radar_commands ON events(due_at,id)
  WHERE processed_at IS NULL AND NOT (kind='combat_contact' AND payload ? 'radar');
CREATE INDEX radar_due ON events(due_at,id)
  WHERE processed_at IS NULL AND kind='combat_contact' AND payload ? 'radar';
CREATE INDEX radar_observer ON events((payload->>'radar'))
  WHERE processed_at IS NULL AND kind='combat_contact' AND payload ? 'radar';
CREATE INDEX radar_subject ON events((payload->>'contact'))
  WHERE processed_at IS NULL AND kind='combat_contact' AND payload ? 'radar';
CREATE TABLE radar_quiet (
  viewer uuid NOT NULL REFERENCES players ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  ship uuid NOT NULL,
  last_ms float8 NOT NULL,
  PRIMARY KEY(viewer,owner_id,ship)
);
CREATE INDEX radar_expiry ON radar_quiet(last_ms);

-- A channel stores its canonical pair. A faction needs one interval per
-- active member, never a table of every pair of members. A late worker
-- judges the relationship when the rim was crossed.
CREATE TABLE radar_links (
  family text NOT NULL,
  captain uuid NOT NULL,
  link uuid NOT NULL,
  start_ms float8 NOT NULL,
  end_ms float8
);
CREATE UNIQUE INDEX radar_link_live ON radar_links(family,captain,link) WHERE end_ms IS NULL;
CREATE INDEX radar_link_history ON radar_links(family,captain,link,start_ms);
CREATE INDEX radar_link_end ON radar_links(end_ms) WHERE end_ms IS NOT NULL;
INSERT INTO radar_links(family,captain,link,start_ms)
  SELECT 'friend',player_a,player_b,probe_ms() FROM channels
  UNION ALL SELECT 'faction',player_id,faction_id,probe_ms() FROM faction_members
    WHERE role IN ('owner','moderator','member');

CREATE FUNCTION radar_relation() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  ms float8 := probe_ms();
BEGIN
  IF TG_TABLE_NAME='channels' THEN
    IF TG_OP<>'INSERT' THEN
      UPDATE radar_links SET end_ms=ms WHERE family='friend' AND captain=OLD.player_a
        AND link=OLD.player_b AND end_ms IS NULL;
    END IF;
    IF TG_OP<>'DELETE' THEN
      INSERT INTO radar_links(family,captain,link,start_ms) VALUES('friend',NEW.player_a,NEW.player_b,ms);
    END IF;
  ELSE
    IF TG_OP<>'INSERT' THEN
      UPDATE radar_links SET end_ms=ms WHERE family='faction' AND captain=OLD.player_id
        AND link=OLD.faction_id AND end_ms IS NULL;
    END IF;
    IF TG_OP<>'DELETE' AND NEW.role IN ('owner','moderator','member') THEN
      INSERT INTO radar_links(family,captain,link,start_ms) VALUES('faction',NEW.player_id,NEW.faction_id,ms);
    END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER radar_relation AFTER INSERT OR DELETE OR UPDATE OF player_a,player_b ON channels
  FOR EACH ROW EXECUTE FUNCTION radar_relation();
CREATE TRIGGER radar_relation AFTER INSERT OR DELETE OR UPDATE OF role,player_id,faction_id ON faction_members
  FOR EACH ROW EXECUTE FUNCTION radar_relation();

-- The writer of probe_tracks has already resolved leaders, passengers,
-- working telescopes, exact flight dates and speed changes. Never copy a
-- list of telescope guests, a manifest or a player's orders into the watch.
CREATE FUNCTION radar_read(p probe_tracks, ms float8) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  scope_input jsonb;
  is_target boolean := false;
  wing uuid;
  previous radar_tracks;
  category text := p.facts->>'hull_category';
  watch boolean;
BEGIN
  IF p.owner_id IS NULL THEN RETURN; END IF;
  IF p.family='body' AND p.facts->>'body_type'='planet' THEN
    IF (SELECT radar_warn FROM bodies WHERE id=p.subject) THEN
      scope_input := jsonb_build_object('telescope',p.facts->'telescope',
        'rates',jsonb_strip_nulls(jsonb_build_object('telescope',p.facts#>'{service_rates,telescope}',
          'posts',jsonb_build_object('sight',p.facts#>'{service_rates,posts,sight}'))));
    END IF;
  ELSIF p.family='hull' THEN
    is_target := category<>'personal' AND p.facts->>'status'<>'derelict';
    SELECT CASE WHEN category='probe' THEN b.radar_warn ELSE s.radar_warn END, f.formation_id
      INTO watch,wing FROM ships s LEFT JOIN probe_books b ON b.probe_id=s.id
        LEFT JOIN fleet_members f ON f.ship_id=s.id WHERE s.id=p.subject;
    IF watch AND p.facts->>'status' IN ('hovering','idle','docked','stranded','transit') THEN
      scope_input := jsonb_build_object('hullCategory',category,'probeLevel',p.facts->'probe_level',
                                        'accessories',ARRAY(SELECT item FROM
                jsonb_array_elements_text(p.facts->'accessories') item
                WHERE item IN ('signal_mirror','signal_mirror_enhanced') ORDER BY item));
    END IF;
  ELSE
    RETURN;
  END IF;

  -- A replacement at the same instant can re-open an unchanged interval.
  -- Equipment unrelated to the watch never puts old entries back in the queue.
  SELECT * INTO previous FROM radar_tracks
    WHERE family=p.family AND subject=p.subject AND (end_ms IS NULL OR end_ms=ms)
    ORDER BY end_ms NULLS FIRST,seq DESC LIMIT 1 FOR UPDATE;
  IF FOUND THEN
    IF previous.owner_id=p.owner_id AND previous.path=p.path
       AND previous.scope IS NOT DISTINCT FROM scope_input AND previous.target=is_target
       AND previous.name=p.facts->>'name' AND previous.captain=p.facts->>'owner_name'
       AND previous.formation IS NOT DISTINCT FROM wing THEN
      IF previous.end_ms IS NOT NULL THEN
        UPDATE radar_tracks SET end_ms=NULL WHERE seq=previous.seq;
      END IF;
      RETURN;
    END IF;
    IF previous.end_ms IS NULL THEN
      UPDATE radar_tracks SET end_ms=greatest(ms,start_ms) WHERE seq=previous.seq;
    END IF;
  END IF;
  IF is_target OR scope_input IS NOT NULL THEN
    INSERT INTO radar_tracks(family,subject,owner_id,name,captain,formation,scope,target,path,bounds,start_ms)
      VALUES(p.family,p.subject,p.owner_id,p.facts->>'name',p.facts->>'owner_name',wing,
        scope_input,is_target,p.path,p.bounds,ms);
  END IF;
END $$;

CREATE FUNCTION radar_course() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    PERFORM radar_read(NEW,NEW.start_ms);
  ELSIF OLD.end_ms IS NULL THEN
    -- Deletion of a pending version collapses several writes at one date.
    UPDATE radar_tracks SET end_ms=greatest(start_ms,COALESCE(NEW.end_ms,OLD.start_ms))
      WHERE family=OLD.family AND subject=OLD.subject AND end_ms IS NULL;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER radar_course AFTER INSERT OR UPDATE OF end_ms OR DELETE ON probe_tracks
  FOR EACH ROW EXECUTE FUNCTION radar_course();

-- A switch and a formation change neither the course nor the probe book.
CREATE FUNCTION radar_setting() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  subject_id uuid;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'probe_books' THEN subject_id := NEW.probe_id;
    WHEN 'fleet_members' THEN subject_id := COALESCE(NEW.ship_id,OLD.ship_id);
    ELSE subject_id := NEW.id;
  END CASE;
  PERFORM radar_read(p,probe_ms()) FROM probe_tracks p
    WHERE family=TG_ARGV[0] AND subject=subject_id AND end_ms IS NULL;
  RETURN NULL;
END $$;
CREATE TRIGGER radar_setting AFTER UPDATE OF radar_warn ON bodies
  FOR EACH ROW WHEN (OLD.radar_warn<>NEW.radar_warn) EXECUTE FUNCTION radar_setting('body');
CREATE TRIGGER radar_setting AFTER UPDATE OF radar_warn ON ships
  FOR EACH ROW WHEN (OLD.radar_warn<>NEW.radar_warn) EXECUTE FUNCTION radar_setting('hull');
CREATE TRIGGER radar_setting AFTER UPDATE OF radar_warn ON probe_books
  FOR EACH ROW WHEN (OLD.radar_warn<>NEW.radar_warn) EXECUTE FUNCTION radar_setting('hull');
CREATE TRIGGER radar_formation AFTER INSERT OR DELETE OR UPDATE OF formation_id ON fleet_members
  FOR EACH ROW EXECUTE FUNCTION radar_setting('hull');

-- A universe reset goes through TRUNCATE, outside row lifetimes.
CREATE FUNCTION radar_reset() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_ARGV[0] IN ('friend','faction') THEN
    DELETE FROM radar_links WHERE family=TG_ARGV[0];
  ELSE
    DELETE FROM radar_tracks WHERE family=TG_ARGV[0];
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER radar_reset AFTER TRUNCATE ON channels FOR EACH STATEMENT EXECUTE FUNCTION radar_reset('friend');
CREATE TRIGGER radar_reset AFTER TRUNCATE ON faction_members FOR EACH STATEMENT EXECUTE FUNCTION radar_reset('faction');
CREATE TRIGGER radar_reset AFTER TRUNCATE ON ships FOR EACH STATEMENT EXECUTE FUNCTION radar_reset('hull');
CREATE TRIGGER radar_reset AFTER TRUNCATE ON bodies FOR EACH STATEMENT EXECUTE FUNCTION radar_reset('body');

-- Populate the index once. Only courses still in motion can enter a circle.
-- Discard the past, including all crossings of an earlier part of a live leg.
DO $$
DECLARE
  installed float8 := probe_ms();
BEGIN
  PERFORM radar_read(p,greatest(installed,p.start_ms)) FROM probe_tracks p
    WHERE p.end_ms IS NULL AND p.owner_id IS NOT NULL AND p.family IN ('body','hull');
  UPDATE radar_tracks SET pending=false WHERE NOT (path ? 'flight');
END $$;
