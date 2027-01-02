-- @spec docs/BACKLOG.md#O5 | docs/SCHEMA.md §076 | docs/CIVIL_ENGINEERING.md §1–2 | docs/DAT.md §14.8
-- These are consumed materials in an unfinished protocol, never ready stock.
CREATE TABLE research_funds (
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  node_key text NOT NULL CHECK (node_key IN ('terraformer','artificial_planet_yard')),
  revision integer NOT NULL CHECK (revision > 0),
  steel integer NOT NULL CHECK (steel > 0),
  cells integer NOT NULL CHECK (cells > 0),
  crystal integer NOT NULL CHECK (crystal > 0),
  cores integer NOT NULL CHECK (cores = CASE node_key WHEN 'terraformer' THEN 5 ELSE 0 END),
  paid_steel integer NOT NULL CHECK (paid_steel BETWEEN 0 AND steel),
  paid_cells integer NOT NULL CHECK (paid_cells BETWEEN 0 AND cells),
  paid_crystal integer NOT NULL CHECK (paid_crystal BETWEEN 0 AND crystal),
  paid_cores integer NOT NULL CHECK (paid_cores BETWEEN 0 AND cores),
  PRIMARY KEY (body_id,node_key),
  CHECK (paid_steel + paid_cells + paid_crystal + paid_cores > 0),
  CHECK (paid_steel < steel OR paid_cells < cells OR paid_crystal < crystal OR paid_cores < cores)
);

ALTER TABLE bodies ADD COLUMN terraformed_at timestamptz;
CREATE TABLE terraform_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body_id uuid UNIQUE NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  building_id uuid UNIQUE NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  grade text NOT NULL CHECK (grade IN ('F','E','D','C','B')),
  started_at timestamptz NOT NULL,
  due_at timestamptz NOT NULL CHECK (due_at > started_at)
);

-- A temporary change of hands also invalidates the corresponding receipt.
CREATE FUNCTION atg_cancel_terraform() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'bodies' THEN
    DELETE FROM terraform_cycles WHERE body_id=OLD.id;
  ELSE
    DELETE FROM terraform_cycles WHERE building_id=OLD.id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER atg_interrupt_terraform_on_transfer AFTER UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id)
  EXECUTE FUNCTION atg_cancel_terraform();
CREATE TRIGGER atg_interrupt_terraform_on_standdown
  AFTER UPDATE OF status,body_id,key,level ON buildings
  FOR EACH ROW WHEN (OLD.key='terraformer' AND
    (NEW.status<>'active' OR OLD.level<>NEW.level OR OLD.key<>NEW.key OR OLD.body_id<>NEW.body_id))
  EXECUTE FUNCTION atg_cancel_terraform();
