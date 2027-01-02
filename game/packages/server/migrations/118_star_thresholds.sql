-- @spec docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §2.1 | docs/SCHEMA.md §118
-- Each star keeps its own secret flare threshold, a share of its original
-- reserve. SQL does not hold the secret of the draw: the worker draws once for
-- every older star. Until then a star follows the former 5 %.
-- Roll back with the former server stopped: delete the pending star_threshold
-- events, drop the column, set star_flare_at to NULL where it is in the future,
-- delete those pending star_flare events, then queue one hazard_rebase per star
-- with a pending star_supernova, as migration 101 does. A flare already seen
-- above 5 % goes dark, and the hull wear already paid stays paid.
ALTER TABLE bodies ADD COLUMN star_flare_fraction double precision
  CHECK (star_flare_fraction BETWEEN 0.01 AND 0.2);

INSERT INTO events(kind,due_at,payload)
  SELECT 'star_threshold',now(),jsonb_build_object('bodyId',id)
    FROM bodies WHERE body_type='star';
