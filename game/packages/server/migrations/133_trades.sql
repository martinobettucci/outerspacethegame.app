-- @spec docs/BACKLOG.md#O2-48 | docs/SCHEMA.md §133
-- Empty rolls: every eligible resident is a civilian, no order in force.
CREATE FUNCTION trade_size(r jsonb) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN bool_and(key IN ('engineer','medic','official','soldier')
      AND jsonb_typeof(value)='number' AND value::text ~ '^[0-9]+$') IS FALSE
    THEN 'Infinity'::numeric ELSE coalesce(sum(value::text::numeric),0) END FROM jsonb_each(r)
$$;
CREATE FUNCTION trades_fit(t jsonb, a numeric, s numeric) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT jsonb_typeof(t)='object' AND t - ARRAY['active','senior','training','target']='{}'::jsonb
   AND trade_size(t->'active')+trade_size(t->'training')<=round(a,0)
   AND trade_size(t->'senior')<=round(s,0)
   AND (NOT t ? 'target' OR ((t->'target') ?& ARRAY['civilian','engineer','medic','official','soldier']
     AND jsonb_typeof(t->'target'->'civilian')='number' AND (t->'target'->>'civilian') ~ '^[0-9]+$'
     AND trade_size((t->'target')-'civilian')+(t->'target'->>'civilian')::numeric=100))
$$;
ALTER TABLE bodies ADD COLUMN trades jsonb NOT NULL DEFAULT '{}'
  CHECK (trades='{}' OR trades_fit(trades, (population-pop_children-pop_seniors)::numeric,pop_seniors::numeric));
ALTER TABLE ships ADD COLUMN settlers_trades jsonb NOT NULL DEFAULT '{}'
  CHECK (settlers_trades='{}' OR trades_fit(settlers_trades,settlers_actives,settlers_seniors)),
  ADD CONSTRAINT mobile_trades CHECK (NOT crusader_pop ? 'trades' OR trades_fit(crusader_pop->'trades',
    (crusader_pop->>'actives')::numeric,(crusader_pop->>'seniors')::numeric));
CREATE FUNCTION cancel_school() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.trades := NEW.trades - 'training' - 'target';
  RETURN NEW;
END $$;
CREATE TRIGGER cancel_school BEFORE UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id) EXECUTE FUNCTION cancel_school();
-- Rollback after stopping writes (skills lost):
-- DROP TRIGGER cancel_school ON bodies; DROP FUNCTION cancel_school();
-- ALTER TABLE ships DROP COLUMN settlers_trades, DROP CONSTRAINT mobile_trades;
-- UPDATE ships SET crusader_pop=crusader_pop-'trades' WHERE crusader_pop ? 'trades';
-- ALTER TABLE bodies DROP COLUMN trades;
-- DROP FUNCTION trades_fit(jsonb,numeric,numeric); DROP FUNCTION trade_size(jsonb);
