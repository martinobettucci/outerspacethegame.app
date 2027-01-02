/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
import { term } from '../i18n/catalogue';
import { tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { placeName } from '../scenes/whereabouts';
import { fleetLabels } from '../i18n/fleetLabels';
import { useState } from 'react';
import { Anchor, Boxes, Orbit } from 'lucide-react';
import { crusaderDocks, GEAR } from '@atg/shared';
import { api, type ApiError, type ShipView, type GalaxyBody } from '../api';
import { useText } from '../i18n/language';
import { ItemIcon } from './InventoryVisuals';
import { fittingAdvice, replacementNotice } from './fittingAdvice';
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/MANUAL_PLAN.md §10.121 */
import { InstallReview } from '../unlock/FittingReview';

export function CarrierBerth({
  ship,
  fleet,
  bodies,
  openHull,
  refresh,
  feedback,
  scale,
}: {
  ship: ShipView;
  fleet: ShipView[];
  bodies: GalaxyBody[];
  openHull: () => void;
  refresh: () => Promise<unknown>;
  feedback: (message: ChartNotice) => void;
  scale: number;
}) {
  const lang=usePanelLanguage();
  const legends = fleetLabels[lang];
  const t = useText();
  const [chosen, selectHost] = useState('');
  const [item, selectItem] = useState('');
  const [pending, setPending] = useState(false);
  const [fitting, setFitting] = useState<string | null>(null);
  if (ship.crusader || ['probe', 'personal'].includes(ship.hullCategory) || !ship.hullSize) return null;
  const aboard = !!ship.followShipId;
  const docked = aboard && ship.status === 'docked';
  const label = t.galaxy;
  const candidates = fleet.filter(
    (s) =>
      s.crusader &&
      (aboard
        ? s.id === ship.followShipId
        : ['idle', 'hovering'].includes(s.status) && Math.hypot(s.x - ship.x, s.y - ship.y) <= 1 + 1e-9),
  );
  const host = candidates.find((s) => s.id === chosen) ?? candidates[0];
  if (!host?.crusader) return null;
  const stopped = ['idle', 'hovering'].includes(host.status);
  const delivering = ship.settlers > 0 && host.status === 'transit';
  const orbit =
    host.status === 'hovering'
      ? bodies.find(
          (b) =>
            b.owned &&
            b.bodyType === 'planet' &&
            b.id === host.hoverBodyId &&
            b.x === host.x &&
            b.y === host.y,
        )
      : null;
  const size = ship.hullSize as 's' | 'm' | 'l';
  const places = crusaderDocks()[size];
  const used = host.crusader.docks[size];
  const items = host.crusader.items;
  const keys = Object.keys(items).filter((k) => items[k]! > 0 && GEAR[k]);
  const key = keys.includes(item) ? item : keys[0];
  const blocked = key ? fittingAdvice(ship, GEAR[key], lang) : null;
  const replacement = key && !blocked ? replacementNotice(ship, GEAR[key], lang) : null;
  const run = async (action: () => Promise<unknown>) => {
    if (pending) return;
    setPending(true);
    try {
      await action();
      feedback(tellChart('line', 'cruApplied'));
      await refresh();
    } catch (error) {
      feedback(tellChart('refused', 'cruRefused', error));
    } finally {
      setPending(false);
    }
  };
  return (
    <section className="mobile-port" aria-label={legends.carrierBerth}>
      <strong>
        <Anchor size={15} aria-hidden />
        {docked ? label.cruDockedAt : aboard ? label.cruEscorting : legends.flyingDock}
      </strong>
      {candidates.length > 1 && (
        <select
          className="service-target"
          aria-label={legends.chooseCarrier}
          value={host.id}
          onChange={(e) => {
            selectHost(e.target.value);
            selectItem('');
          }}
        >
          {candidates.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
      <div className="carrier-ledger">
        <div>
          <b>{host.name}</b> {size.toUpperCase()} · {used}/{places} {placeName('aboard', lang)}
        </div>
        <div>{orbit ? `${legends.orbit} ` + orbit.name : stopped ? legends.stationKeeping : legends.underWay}</div>
      </div>
      {aboard ? (
        <>
          {docked && (
            <button type="button" className="chart-key" aria-haspopup="dialog" onClick={openHull}>
              <Boxes size={16} /> {legends.openHull}
            </button>
          )}
          {orbit && (
            <button
              type="button"
              className="chart-key"
              disabled={pending || !!ship.installingItem}
              onClick={() =>
                void run(() => api.undockCrusader(ship.id, { crusaderId: host.id, orbitBodyId: orbit.id }))
              }
            >
              <Orbit size={16} aria-hidden /> {legends.returnToOrbit} {orbit.name}
            </button>
          )}
          <button
            type="button"
            disabled={pending || !!ship.installingItem || delivering}
            onClick={() => void run(() => api.undockCrusader(ship.id))}
          >
            {label.cruLeave}
          </button>
          {delivering ? (
            <small>{legends.stayAboardUntilThePassengers}</small>
          ) : (
            <small>
              {orbit ? `${legends.returnToOrbitToLand} ` : ''}{legends.leaveCrusaderReleasesTheShip}
            </small>
          )}
          {docked && key && (
            <>
              <label className="carrier-mount">
                <ItemIcon itemKey={key} size={36} />
                <span>
                  {label.cruInstallAboard}
                  <select
                    className="service-target"
                    aria-label={label.cruInstallAboard}
                    value={key}
                    onChange={(e) => selectItem(e.target.value)}
                  >
                    {keys.map((k) => (
                      <option key={k} value={k}>
                        {term(lang, k)} ×{items[k]}
                      </option>
                    ))}
                  </select>
                </span>
              </label>
              {blocked && <small>{blocked}</small>}
              {replacement && <small className="cmd-gear-unavailable">{replacement}</small>}
              <button
                type="button"
                disabled={pending || !!blocked}
                onClick={() => setFitting(key)}
              >
                {label.cruInstallDo}
              </button>
              {fitting && (
                <InstallReview itemKey={fitting} shipName={ship.name} where={host.name} store={host.aboard?.colony}
                  held={(resource) => host.crusader!.stock[resource] ?? 0}
                  note={replacementNotice(ship, GEAR[fitting], lang)} scale={scale}
                  pay={async () => {
                    await api.installItem(ship.id, fitting);
                    feedback(tellChart('line', 'cruApplied'));
                    await refresh();
                  }}
                  close={() => setFitting(null)} />
              )}
            </>
          )}
        </>
      ) : ['hovering', 'idle'].includes(ship.status) ? (
        <>
          <button
            type="button"
            disabled={pending || used >= places}
            onClick={() => void run(() => api.dockCrusader(ship.id, host.id))}
          >
            {label.cruDock}
          </button>
          {used >= places && <small>{legends.allDocksOfThisSize}</small>}
          <button
            type="button"
            disabled={pending}
            onClick={() => void run(() => api.hoverCrusader(ship.id, host.id))}
          >
            {label.cruEscort}
          </button>
        </>
      ) : (
        <small>
          {ship.dockedBodyId ? legends.undockToJoinThisCarrier : legends.stopWithinRangeToJoin}
        </small>
      )}
    </section>
  );
}
