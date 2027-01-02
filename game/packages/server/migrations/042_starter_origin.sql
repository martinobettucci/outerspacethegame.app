-- @spec docs/BACKLOG.md#O4 | docs/SCHEMA.md §042 | docs/COMBAT.md §1/§3/§6 | docs/DESIGN_GUIDE.md §2.2/§18
-- Remember the original account independently of present planetary title.
-- Restore 041 + backup to roll back. Dropping this ledger loses protection.
ALTER TABLE players ADD COLUMN shield_voided_at timestamptz;
ALTER TABLE bodies
  ADD COLUMN starter_owner_id uuid REFERENCES players(id),
  ADD COLUMN starter_primary boolean NOT NULL DEFAULT false;

-- Spawn's original suffix is unique. This also covers pre-042 extinction,
-- provided both the immutable seed and the founding account still exist.
WITH origins AS (
  SELECT b.id, p.id AS founder, p.created_at,
         split_part(b.seed, ':starter:', 2) = lower(p.email) AS is_primary
    FROM bodies b JOIN players p
      ON split_part(b.seed, ':starter:', 2) IN
         (lower(p.email), lower(p.email) || ':1', lower(p.email) || ':2')
   WHERE b.body_type = 'planet' AND strpos(b.seed, ':starter:') > 0
)
UPDATE bodies b
   SET is_starter = true, starter_owner_id = o.founder,
       starter_primary = o.is_primary,
       account_bound_until = COALESCE(b.account_bound_until, o.created_at + interval '1080 hours')
  FROM origins o WHERE o.id = b.id;

-- Explicitly flagged historical starters without the current seed convention.
UPDATE bodies SET starter_owner_id = owner_id
 WHERE is_starter AND starter_owner_id IS NULL;
WITH fallback AS (
  SELECT DISTINCT ON (b.starter_owner_id) b.id
    FROM bodies b
   WHERE b.starter_owner_id IS NOT NULL AND NOT EXISTS
         (SELECT FROM bodies s
           WHERE s.starter_owner_id = b.starter_owner_id AND s.starter_primary)
   ORDER BY b.starter_owner_id, b.created_at, b.id
)
UPDATE bodies b SET starter_primary = true FROM fallback f WHERE f.id = b.id;

CREATE INDEX bodies_starter_origin ON bodies(starter_owner_id, starter_primary)
  WHERE starter_owner_id IS NOT NULL;

CREATE FUNCTION remember_starter_origin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.is_starter THEN
    NEW.is_starter := true;
    NEW.starter_owner_id := OLD.starter_owner_id;
    NEW.starter_primary := OLD.starter_primary;
    NEW.account_bound_until := COALESCE(NEW.account_bound_until, OLD.account_bound_until);
  ELSIF NEW.is_starter THEN
    NEW.starter_owner_id := NEW.owner_id;
    NEW.starter_primary := NOT EXISTS (
      SELECT FROM bodies WHERE starter_owner_id = NEW.owner_id AND starter_primary
    );
    NEW.account_bound_until := COALESCE(NEW.account_bound_until,
      NEW.created_at + interval '1080 hours');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER remember_starter_origin BEFORE INSERT OR UPDATE OF
  is_starter, starter_owner_id, starter_primary, account_bound_until ON bodies
  FOR EACH ROW EXECUTE FUNCTION remember_starter_origin();

CREATE TABLE combat_receipts (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  utc_day date NOT NULL,
  tons double precision NOT NULL CHECK (tons >= 0),
  PRIMARY KEY (player_id, utc_day)
);

-- A pod invoice remains a price signal after its recruit dies in service.
ALTER TABLE pod_openings DROP CONSTRAINT pod_openings_npc_id_fkey;
ALTER TABLE pod_openings ADD CONSTRAINT pod_openings_npc_id_fkey
  FOREIGN KEY (npc_id) REFERENCES npcs(id) ON DELETE SET NULL;
