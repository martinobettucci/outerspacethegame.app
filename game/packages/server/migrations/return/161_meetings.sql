-- @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161
-- Back up, stop writers and finish all passages before removing their clock.
SELECT pg_advisory_xact_lock(727002);
DO $$
BEGIN
  IF EXISTS (SELECT FROM ships WHERE meeting_id IS NOT NULL AND hull_category='personal')
     OR EXISTS (SELECT FROM meeting_sides WHERE passage IN ('away','returning')) THEN
    RAISE EXCEPTION 'Bring the commanders home before removing meetings';
  END IF;
END $$;
DELETE FROM events WHERE kind='meeting';
DROP INDEX meeting_deadlines;
DROP TRIGGER meeting_custody ON ships;
DROP FUNCTION clear_meeting_passage();
DROP TRIGGER meeting_quiet ON radar_tracks;
DROP FUNCTION meeting_quiet();
ALTER TABLE ships DROP COLUMN meeting_arrived_at, DROP COLUMN meeting_id;
DROP TABLE meeting_history, meeting_sides, meetings;
