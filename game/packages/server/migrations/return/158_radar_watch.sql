-- @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158
-- With writers stopped. Plain reports remain readable by the former client.
BEGIN;
SELECT pg_advisory_xact_lock(727002);
DROP TRIGGER radar_reset ON channels;
DROP TRIGGER radar_reset ON faction_members;
DROP TRIGGER radar_relation ON channels;
DROP TRIGGER radar_relation ON faction_members;
DROP FUNCTION radar_relation();
DROP TRIGGER radar_reset ON bodies;
DROP TRIGGER radar_reset ON ships;
DROP FUNCTION radar_reset();
DROP TRIGGER radar_formation ON fleet_members;
DROP TRIGGER radar_setting ON probe_books;
DROP TRIGGER radar_setting ON ships;
DROP TRIGGER radar_setting ON bodies;
DROP TRIGGER radar_course ON probe_tracks;
DROP TRIGGER radar_new_owner ON ships;
DROP TRIGGER radar_new_owner ON bodies;
DROP FUNCTION radar_setting(), radar_course(), radar_new_owner(), radar_read(probe_tracks,float8);
DELETE FROM events WHERE kind='combat_contact' AND payload ? 'radar' AND processed_at IS NULL;
DROP INDEX radar_commands, radar_due, radar_observer, radar_subject, radar_bell;
DROP TABLE radar_quiet, radar_tracks, radar_links;
ALTER TABLE combat_reports DROP COLUMN radar;
ALTER TABLE probe_books DROP COLUMN radar_warn;
ALTER TABLE ships DROP COLUMN radar_warn;
ALTER TABLE bodies DROP COLUMN radar_warn;
DELETE FROM schema_migrations WHERE name='158_radar_watch.sql';
COMMIT;
