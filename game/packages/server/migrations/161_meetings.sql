-- @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161
-- Stop writers first. Return in return/161_meetings.sql.
SELECT pg_advisory_xact_lock(727002);

-- Retain the pair even if the channel goes away during a passage.
CREATE TABLE meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL,
  player_a uuid NOT NULL REFERENCES players(id),
  player_b uuid NOT NULL REFERENCES players(id),
  proposer uuid NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  phase text NOT NULL CHECK (phase IN ('offered','agreed','ended')),
  x float8 NOT NULL CHECK (x >= 0 AND x < 1000000),
  y float8 NOT NULL CHECK (y >= 0 AND y < 1000000),
  berths integer NOT NULL CHECK (berths BETWEEN 1 AND 64),
  due_at timestamptz NOT NULL,
  opens_at timestamptz NOT NULL,
  closes_at timestamptz NOT NULL,
  changed_at timestamptz NOT NULL,
  CHECK (opens_at < due_at AND due_at < closes_at),
  CHECK (player_a < player_b AND proposer IN (player_a,player_b))
);
CREATE UNIQUE INDEX meetings_pair ON meetings(player_a,player_b) WHERE phase <> 'ended';
CREATE INDEX meetings_a ON meetings(player_a,due_at) WHERE phase <> 'ended';
CREATE INDEX meetings_b ON meetings(player_b,due_at) WHERE phase <> 'ended';
CREATE INDEX meetings_channel ON meetings(channel_id,changed_at DESC,id DESC);

CREATE TABLE meeting_sides (
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES players(id),
  roster uuid[] NOT NULL CHECK (cardinality(roster) BETWEEN 1 AND 64),
  home_id uuid NOT NULL,
  home_name text NOT NULL,
  home_x float8 NOT NULL,
  home_y float8 NOT NULL,
  passage text NOT NULL DEFAULT 'ready' CHECK (passage IN ('ready','waiting','away','returning','home')),
  clearance jsonb,
  departed_at timestamptz,
  returned_at timestamptz,
  PRIMARY KEY (meeting_id,player_id)
);
CREATE UNIQUE INDEX meeting_passage ON meeting_sides(player_id)
  WHERE passage IN ('waiting','away','returning');
CREATE INDEX meeting_absence ON meeting_sides(home_id,player_id) WHERE passage IN ('away','returning');

-- Only terms and decisions. No launch, reserve or home data.
CREATE TABLE meeting_history (
  seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  channel_id uuid NOT NULL,
  actor uuid,
  kind text NOT NULL CHECK (kind IN ('propose','counter','accept','decline','withdraw','return','expire','end')),
  terms jsonb NOT NULL,
  at_time timestamptz NOT NULL
);
CREATE INDEX meeting_transcript ON meeting_history(channel_id,seq DESC);

ALTER TABLE ships ADD COLUMN meeting_id uuid REFERENCES meetings(id),
  ADD COLUMN meeting_arrived_at timestamptz;
CREATE INDEX meeting_ships ON ships(meeting_id,owner_id) WHERE meeting_id IS NOT NULL;
CREATE INDEX meeting_deadlines ON events((payload->>'meeting'),due_at)
  WHERE kind='meeting' AND processed_at IS NULL;

-- The probe writer already closes the old interval on a course change.
-- Do not open or revive a passive watch on a commander during the trip.
-- Its chosen switch stays intact and works again on returning home.
CREATE FUNCTION meeting_quiet() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.family='hull' AND NEW.end_ms IS NULL AND NOT NEW.target AND EXISTS (
    SELECT FROM ships WHERE id=NEW.subject AND hull_category='personal' AND meeting_id IS NOT NULL
  ) THEN RETURN NULL; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER meeting_quiet BEFORE INSERT OR UPDATE OF end_ms ON radar_tracks
  FOR EACH ROW EXECUTE FUNCTION meeting_quiet();

-- Never transfer a signed route with a wreck or a prize.
CREATE FUNCTION clear_meeting_passage() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.meeting_id := NULL;
  NEW.meeting_arrived_at := NULL;
  RETURN NEW;
END $$;
CREATE TRIGGER meeting_custody BEFORE UPDATE OF owner_id, status ON ships FOR EACH ROW
  WHEN (NEW.meeting_id IS NOT NULL AND NEW.hull_category <> 'personal' AND
    (NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.status IN ('derelict','warehoused','cargo')))
  EXECUTE FUNCTION clear_meeting_passage();
