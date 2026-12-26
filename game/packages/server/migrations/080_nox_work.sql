-- @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15
-- Each queued wake contains the run and its due date. A revoked run cannot pay.
ALTER TABLE ships ADD COLUMN nox_work jsonb,
  ADD CONSTRAINT nox_operation CHECK (
    nox_work IS NULL OR (
      jsonb_typeof(nox_work)='object' AND
      nox_work ?& ARRAY['id','world','owner','started','due','target','delivered'] AND
      nox_work->>'owner' IS NOT DISTINCT FROM owner_id::text AND
      nox_work->>'world' IS NOT DISTINCT FROM hover_body_id::text AND
      owner_id IS NOT NULL AND hover_body_id IS NOT NULL AND
      follow_ship_id IS NULL AND status='hovering' AND harvest_rig AND
      (nox_work->>'target')::numeric > (nox_work->>'delivered')::numeric AND
      (nox_work->>'delivered')::numeric >= 0 AND
      (nox_work->>'due')::bigint > (nox_work->>'started')::bigint
    )
  );

-- Never resume a previous command after a force landing or capture.
-- The exposure is evaluated separately from the ambient field, so
-- clearing the order cannot leave a permanent toxic wear rate.
CREATE FUNCTION revoke_nox_work() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.status<>'hovering' OR NEW.follow_ship_id IS NOT NULL OR NOT NEW.harvest_rig OR
    NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.hover_body_id IS DISTINCT FROM OLD.hover_body_id
 THEN NEW.nox_work:=NULL;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER nox_custody BEFORE UPDATE OF status,owner_id,follow_ship_id,hover_body_id,harvest_rig ON ships
FOR EACH ROW WHEN (OLD.nox_work IS NOT NULL)
EXECUTE FUNCTION revoke_nox_work();
