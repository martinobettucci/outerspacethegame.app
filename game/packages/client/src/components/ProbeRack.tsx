/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Radar, Satellite } from 'lucide-react';
import { probeBuildCost, totalFuelUnits, type ProbeLevel } from '@atg/shared';
import { api, type ApiError, type PlanetDetail, type ShipView } from '../api';
import { hullPortrait } from '../scenes/three/VesselStage';
import { OperationTimer } from './OperationTimer';
import { t } from '../i18n/en';

type Updates = { refresh: () => Promise<unknown>; feedback: (message: string) => void };
export function FuelSelector({ ship, refresh, feedback }: Updates & { ship: ShipView }) {
  const [order, setOrder] = useState(ship.fuelOrder);
  const [saving, setSaving] = useState(false);
  const stored = ship.fuelOrder.join(',');
  useEffect(() => {
    setOrder(stored.split(','));
  }, [stored, ship.id]);
  function swap(i: number, j: number) {
    const changed = order.slice();
    [changed[i], changed[j]] = [order[j]!, order[i]!];
    setOrder(changed);
  }
  async function apply() {
    setSaving(true);
    try {
      await api.probeFuelOrder(ship.id, order);
      await refresh();
      feedback('Probe fuel order saved.');
    } catch (error) {
      feedback((error as ApiError).message || t.errors.generic);
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="reserve-order" aria-label="Probe fuel order">
      <strong>Draw order</strong>
      {order.map((type, i) => (
        <div key={type} className="fuel-bank" data-lit={type === ship.fuelType}>
          <span>
            {i + 1} {type}
          </span>
          <output>{(ship.fuel[type] ?? 0).toFixed(2)} u</output>
          <button
            type="button"
            aria-label={'Use ' + type + ' earlier'}
            disabled={!i || saving}
            onClick={() => swap(i, i - 1)}
          >
            <ArrowUp size={15} />
          </button>
          <button
            type="button"
            aria-label={'Use ' + type + ' later'}
            disabled={i === order.length - 1 || saving}
            onClick={() => swap(i, i + 1)}
          >
            <ArrowDown size={15} />
          </button>
        </div>
      ))}
      <button
        className="chart-key"
        type="button"
        disabled={saving || stored === order.join(',') || !!ship.transfer}
        onClick={apply}
      >
        <Check size={16} /> Save fuel order
      </button>
      {ship.transfer && <small>Disconnect the fuel line to change tanks.</small>}
    </section>
  );
}

export function ProbeRack({
  bodyId,
  ships,
  send,
  refresh,
  feedback,
}: Updates & {
  bodyId: string;
  ships: ShipView[];
  send: (id: string) => void;
}) {
  const [planet, setPlanet] = useState<PlanetDetail>();
  const [reload, setReload] = useState(0);
  const [error, setError] = useState(false);
  const [level, setLevel] = useState<ProbeLevel>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    const read = () =>
      api
        .planet(bodyId)
        .then((d) => {
          if (!live) return;
          setPlanet(d);
          setError(false);
          setLevel((prev) => (prev && prev <= d.probes.maxLevel ? prev : d.probes.maxLevel || undefined));
        })
        .catch(() => {
          if (live) setError(true);
        });
    void read();
    const timer = setInterval(read, 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [bodyId, reload]);
  const quota = planet?.probes;
  const waiting = ships.filter(
    (s) => s.hullCategory === 'probe' && s.status === 'hovering' && s.hoverBodyId === bodyId,
  );
  const [picked, pick] = useState<string>();
  const available = waiting.filter((s) => !s.transfer && !s.anchoredProbeId && !s.followShipId);
  const ready = available.find((s) => s.id === picked) ?? (!picked ? available[0] : undefined);
  const bill = Object.entries(probeBuildCost(level ?? 1));
  const priceOk = bill.every(([resource, amount]) => (planet?.stock[resource]?.amount ?? 0) >= amount);
  const slot = !!quota && quota.built < quota.capacity;
  async function build() {
    if (!level || busy) return;
    setBusy(true);
    try {
      const built = await api.buildProbe(bodyId, level);
      pick(built.probeId);
      feedback(t.galaxy.probeBuilt);
      await refresh();
    } catch (error) {
      const err = error as ApiError;
      feedback(t.galaxy.probeBuildFailed + ' — ' + (err.message ?? err.error));
    } finally {
      setBusy(false);
      setReload((n) => n + 1);
    }
  }
  return (
    <section aria-label="Survey operations" className="probe-rack">
      <header>
        <Radar size={17} aria-hidden /> Survey rack
        {quota && quota.capacity > 0 && (
          <b>
            {Math.max(0, quota.capacity - quota.built)} / {quota.capacity} slots
          </b>
        )}
      </header>
      {error ? (
        <button type="button" className="chart-key" onClick={() => setReload((n) => n + 1)}>
          Retry survey signal
        </button>
      ) : !quota ? (
        <p>Checking pad…</p>
      ) : !quota.maxLevel ? (
        <p>Activate a probe pad on the surface to assemble scouts.</p>
      ) : (
        <>
          <div className="probe-grade" role="group" aria-label="Build level">
            {([1, 2, 3] as const).map((mark) => (
              <button
                key={mark}
                type="button"
                disabled={busy || quota.maxLevel < mark}
                onClick={() => setLevel(mark)}
                aria-pressed={mark === level}
                aria-label={'Probe level ' + mark}
              >
                <img
                  width="58"
                  height="41"
                  alt=""
                  src={hullPortrait({ hullCategory: 'probe', hullSize: null, probeLevel: mark })}
                />
                <span>L{mark}</span>
              </button>
            ))}
          </div>
          <small>
            {level === 1 ? 'Scout' : level === 2 ? 'Orbital telescope' : 'Telescope & fuel line'}
          </small>
          <div className="probe-cost">
            {bill.map(([resource, amount]) => (
              <span key={resource} data-low={(planet?.stock[resource]?.amount ?? 0) < amount}>
                {amount} T {resource.replaceAll('_', ' ')}
              </span>
            ))}
          </div>
          {!!quota.nextAt && <OperationTimer label="Next pad slot" completesAt={quota.nextAt} />}
          <button
            className="chart-key"
            type="button"
            disabled={busy || !slot || !priceOk || !level}
            onClick={build}
          >
            <Satellite size={16} /> {t.galaxy.buildProbe}
          </button>
          {!priceOk && <small>Restock the highlighted materials first.</small>}
        </>
      )}
      {waiting.length > 0 && (
        <p>
          {waiting.length} hovering · {available.length ? available.length + ' ready' : 'All lines busy'}
        </p>
      )}
      {available.length > 0 && (
        <label className="service-target">
          Ready probe
          <select aria-label="Ready probe" value={ready?.id ?? ''} onChange={(e) => pick(e.target.value)}>
            {!ready && <option value="">Select a ready probe…</option>}
            {available.map((s) => (
              <option key={s.id} value={s.id}>
                L{s.probeLevel} ·{' '}
                {s.probeLevel === 1 ? 'Scout' : s.probeLevel === 2 ? 'Telescope' : 'Tanker'} ·{' '}
                {s.id.slice(0, 6)} · {totalFuelUnits(s.fuel).toFixed(2)} u
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        type="button"
        className="chart-key"
        disabled={!ready || busy}
        onClick={() => ready && send(ready.id)}
      >
        <Radar size={16} /> {t.galaxy.launchProbe}
      </button>
    </section>
  );
}
