-- @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3
CREATE TABLE orbital_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body_id uuid UNIQUE NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  revision integer NOT NULL CHECK (revision > 0),
  paid_steel integer NOT NULL CHECK (paid_steel BETWEEN 0 AND 15000),
  paid_cells integer NOT NULL CHECK (paid_cells BETWEEN 0 AND 8000),
  paid_crystal integer NOT NULL CHECK (paid_crystal BETWEEN 0 AND 2000),
  paid_cores integer NOT NULL CHECK (paid_cores BETWEEN 0 AND 10),
  started_at timestamptz,
  ready_at timestamptz,
  CHECK (paid_steel + paid_cells + paid_crystal + paid_cores > 0),
  CHECK ((paid_steel=15000 AND paid_cells=8000 AND paid_crystal=2000 AND paid_cores=10)
        = (started_at IS NOT NULL)),
  CHECK ((started_at IS NULL) = (ready_at IS NULL)),
  CHECK (ready_at > started_at)
);

CREATE TABLE orbital_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body_id uuid UNIQUE NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES players(id),
  from_x double precision NOT NULL,
  from_y double precision NOT NULL,
  to_x double precision NOT NULL,
  to_y double precision NOT NULL,
  cells numeric(12,6) NOT NULL CHECK (cells > 0 AND cells <= 4000),
  step_count integer NOT NULL CHECK (step_count BETWEEN 1 AND 200),
  done integer NOT NULL DEFAULT 0 CHECK (done >= 0 AND done < step_count),
  started_at timestamptz NOT NULL,
  due_at timestamptz NOT NULL CHECK (due_at > started_at),
  interrupted boolean NOT NULL DEFAULT false
);

-- A temporary change of hands also breaks the command. The worker
-- releases the unburned balance when it processes the next segment.
CREATE FUNCTION atg_break_course() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE orbital_courses SET interrupted=true WHERE body_id=OLD.id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER atg_break_course_on_transfer AFTER UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id)
  EXECUTE FUNCTION atg_break_course();
