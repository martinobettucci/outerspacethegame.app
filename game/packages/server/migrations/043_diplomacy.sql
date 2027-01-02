-- @spec docs/BACKLOG.md#O3 | docs/SCHEMA.md §043_diplomacy | docs/DIPLOMACY.md §1–§3 | docs/DESIGN_GUIDE.md §15
-- Extend the Silence protocol without rebuilding any original pair channels.
-- Preserve these records across binary rollback. Recovery uses the pre-upgrade backup.
ALTER TABLE pings
  ALTER COLUMN body_id DROP NOT NULL,
  ADD COLUMN target_kind text NOT NULL DEFAULT 'planet'
    CHECK (target_kind IN ('planet','ship','faction')),
  ADD COLUMN target_label text,
  ADD CONSTRAINT hail_has_target CHECK (body_id IS NOT NULL OR target_label IS NOT NULL);
CREATE INDEX pings_pending_pair ON pings(from_player,to_player) WHERE status = 'sent';

CREATE TABLE factions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES players(id),
  seat_id uuid REFERENCES bodies(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 40),
  tag text NOT NULL CHECK (tag ~ '^[A-Z0-9]{2,5}$'),
  crest text NOT NULL CHECK (crest IN ('dawn','orbit','spire','wing','comet','eclipse')),
  charter text NOT NULL CHECK (char_length(charter) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  minted_at timestamptz
);
-- A draft cannot squat on the name or insignia of a real charter.
CREATE UNIQUE INDEX factions_name ON factions(lower(name)) WHERE minted_at IS NOT NULL;
CREATE UNIQUE INDEX factions_tag ON factions(tag) WHERE minted_at IS NOT NULL;

CREATE TABLE faction_members (
  faction_id uuid NOT NULL REFERENCES factions(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES players(id),
  role text NOT NULL CHECK (role IN
    ('invited','founder','owner','moderator','member','banned','retired')),
  changed_at timestamptz NOT NULL DEFAULT now(),
  retired_until timestamptz,
  PRIMARY KEY (faction_id, player_id)
);
CREATE UNIQUE INDEX one_live_banner ON faction_members(player_id)
  WHERE role IN ('owner','moderator','member');
CREATE INDEX faction_roster ON faction_members(player_id,role);
CREATE VIEW faction_banners AS
  SELECT DISTINCT ON (m.player_id) m.player_id, f.id, f.name, f.tag, f.crest,
         CASE WHEN m.role IN ('owner','moderator','member') THEN NULL
              ELSE m.retired_until END AS retired_until
    FROM faction_members m JOIN factions f ON f.id = m.faction_id
   WHERE f.minted_at IS NOT NULL
     AND (m.role IN ('owner','moderator','member') OR m.retired_until > now())
   ORDER BY m.player_id, (m.role IN ('owner','moderator','member')) DESC,
            m.changed_at DESC, f.id;

-- Membership of a faction room is derived from the current roster. A local
-- mediation table has its own guest list. Neither alters pairwise contact.
CREATE TABLE diplomatic_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id uuid NOT NULL REFERENCES players(id),
  body_id uuid REFERENCES bodies(id) ON DELETE CASCADE,
  faction_id uuid UNIQUE REFERENCES factions(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 48),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  CHECK ((body_id IS NULL) <> (faction_id IS NULL))
);
CREATE INDEX diplomatic_rooms_hosts ON diplomatic_rooms(host_id, body_id)
  WHERE closed_at IS NULL;
CREATE INDEX diplomatic_rooms_local ON diplomatic_rooms(body_id)
  WHERE closed_at IS NULL;
CREATE TABLE diplomatic_guests (
  room_id uuid NOT NULL REFERENCES diplomatic_rooms(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES players(id),
  state text NOT NULL CHECK (state IN ('invited','joined','removed')),
  PRIMARY KEY (room_id,player_id)
);
CREATE INDEX diplomatic_guests_player ON diplomatic_guests(player_id,room_id);
CREATE TABLE diplomatic_messages (
  id bigserial PRIMARY KEY,
  room_id uuid NOT NULL REFERENCES diplomatic_rooms(id) ON DELETE CASCADE,
  author uuid NOT NULL REFERENCES players(id),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX diplomatic_messages_room ON diplomatic_messages(room_id,id);

CREATE TABLE planet_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  giver_id uuid NOT NULL REFERENCES players(id),
  guest_id uuid NOT NULL REFERENCES players(id),
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  telescope_id uuid REFERENCES buildings(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('planet','telescope')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (giver_id <> guest_id),
  CHECK ((kind = 'telescope') = (telescope_id IS NOT NULL)),
  UNIQUE (giver_id,guest_id,body_id,kind)
);
CREATE INDEX guest_shared_worlds ON planet_shares(guest_id,body_id,kind);

-- The delivery is the immutable projection taken when the offer was made.
-- A pending buyer sees only its name, date, charge and physical port.
CREATE TABLE scan_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  giver_id uuid NOT NULL REFERENCES players(id),
  guest_id uuid NOT NULL REFERENCES players(id),
  port_id uuid REFERENCES bodies(id) ON DELETE SET NULL,
  target_name text NOT NULL,
  report jsonb NOT NULL CHECK (jsonb_typeof(report) = 'object' AND report->>'tier' = '4'),
  resource text,
  tons double precision NOT NULL DEFAULT 0 CHECK (tons >= 0 AND tons < 'Infinity'::float8),
  status text NOT NULL CHECK (status IN ('offered','delivered','declined','withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  CHECK (giver_id <> guest_id),
  CHECK ((tons = 0 AND resource IS NULL AND status = 'delivered')
      OR (tons > 0 AND resource IS NOT NULL)),
  CHECK (status <> 'offered' OR port_id IS NOT NULL)
);
CREATE INDEX scan_outbox ON scan_reports(giver_id,created_at DESC);
CREATE INDEX scan_inbox ON scan_reports(guest_id,created_at DESC);
CREATE INDEX scan_port ON scan_reports(port_id) WHERE status = 'offered';
