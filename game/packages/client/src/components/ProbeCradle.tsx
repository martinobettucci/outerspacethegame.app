/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
/** @spec docs/BACKLOG.md#O2-50 | docs/DESIGN_SYSTEM_APP.md §14.136 | docs/DAT.md §14.139 | docs/MANUAL_PLAN.md §10.119 */
import { useState } from 'react';
import { cradleCapacity, cradleStopped, PROBE, probeAtPad, sameProbeSite, totalFuelUnits } from '@atg/shared';
import { api, type ShipView } from '../api';
import { journalLabels } from '../i18n/probeJournal';
import { cradleLabels } from '../i18n/cradleLabels';
import { routeValue } from '../i18n/issuedNames';
import { useLanguage } from '../i18n/session';
import './probeCradle.css';

/** The chart reviews the craft which will fly. Never add it to the fleet
 * (in particular it cannot be chosen as a rendezvous or sight source). */
export function launchSubject(ship: ShipView, id: string): ShipView | undefined {
  const p = ship.cradledProbes?.find(probe => probe.id === id);
  if (!p || !cradleStopped(ship.status, ship.followShipId)) return;
  return {
    ...ship, id, name: p.name, hullCategory: 'probe', hullSize: null, probeLevel: p.level,
    status: 'idle', mission: null, dockedBodyId: null, hoverBodyId: null, followShipId: null,
    hull: { hp: p.hp, maxHp: PROBE.maxHp, wearPerDay: 0 }, engineType: null,
    tankU: PROBE.tankU, fuel: { reserve: p.fuelUnits }, fuelRatePerDay: 0, fuelAsOf: null,
    cargo: {}, itemCargo: [], vehicleContainers: 0, containers: 0, accessories: [], upgrades: {}, conversions: {},
    crewCount: 0, crewPeople: { human: 0, forged: 0, vess: 0 }, settlers: 0, settlersPax: 0,
    transfer: null, anchoredProbeId: null, crusader: null, harvestRig: false, harvestingStarId: null,
    formation: undefined, cradledProbes: undefined, autoTrade: [], fleeArmed: false,
    morphingShield: null, morphCompletesAt: null, noxWork: null, noxSource: null,
  };
}

interface Props {
  ship: ShipView;
  fleet: ShipView[];
  refresh: () => Promise<void>;
  failed: (error: unknown) => void;
  send: (id: string) => void;
  journal?: (id: string, key: HTMLButtonElement) => void;
}

export function ProbeCradle({ ship, fleet, refresh, failed, send, journal }: Props) {
  const lang = useLanguage();
  const t = cradleLabels[lang];
  const [loading, chooseLoad] = useState('');
  const [selected, chooseProbe] = useState('');
  const [busy, setBusy] = useState(false);
  const places = cradleCapacity(ship.accessories);
  if (!places) return null;
  const aboard = ship.cradledProbes ?? [];
  const current = aboard.find(p => p.id === selected) ?? aboard[0];
  const stopped = cradleStopped(ship.status, ship.followShipId) && !ship.installingItem && !ship.custody;
  const carrier = fleet.find(s => s.crusader && !s.followShipId && ['idle', 'hovering'].includes(s.status)
    && sameProbeSite(ship, s));
  const body = ship.dockedBodyId ?? ship.hoverBodyId;
  const ready = fleet.filter(p => !p.followShipId && !p.transfer && !p.formation
    && ((ship.atProbePad && body && probeAtPad(p, ship, body)) || (carrier && probeAtPad(p, ship, null))));
  const waiting = ready.find(p => p.id === loading) ?? ready[0];
  const site = ship.atProbePad || carrier;
  async function transfer(action: 'load' | 'unload', probeId: string) {
    if (busy) return;
    setBusy(true);
    try {
      const aboardCarrier = action === 'load' ? waiting?.status === 'idle' : !ship.atProbePad;
      await api.transferProbe(ship.id, action, probeId, aboardCarrier ? carrier?.id : undefined);
      await refresh();
    } catch (error) {
      failed(error);
    } finally {
      setBusy(false);
    }
  }
  return <section className="probe-cradle" aria-label={t.title} aria-busy={busy}>
    <strong className="gx-title" role="status">{t.title} · {aboard.length}/{places}</strong>
    {current && <label className="service-target">{t.aboard}
      <select value={current.id} onChange={e => chooseProbe(e.target.value)}>
        {aboard.map((p, i) => <option key={p.id} value={p.id}>
          {i + 1} · {p.name} L{p.level} · {routeValue(p.fuelUnits, lang, 1)} u
        </option>)}
      </select>
    </label>}
    {current && journal && <button type="button" className="chart-key" disabled={busy}
      onClick={e => journal(current.id, e.currentTarget)}>{journalLabels[lang].title}</button>}
    {!stopped ? <small>{t.stop}</small> : <>
      {current && <button type="button" className="chart-key gx-start" disabled={busy}
        onClick={() => send(current.id)}>{t.send}</button>}
      {!site ? <small>{t.site}</small> : <>
        {current && <button type="button" className="chart-key" disabled={busy}
          onClick={() => void transfer('unload', current.id)}>{t.unload}</button>}
        {aboard.length < places && (waiting ? <>
          <label className="service-target">{t.ready}
            <select value={waiting.id} onChange={e => chooseLoad(e.target.value)}>
              {ready.map((p, i) => <option key={p.id} value={p.id}>
                {i + 1} · {p.name} L{p.probeLevel} · {routeValue(totalFuelUnits(p.fuel), lang, 1)} u
              </option>)}
            </select>
          </label>
          <button type="button" className="chart-key" disabled={busy}
            onClick={() => void transfer('load', waiting.id)}>{t.load}</button>
        </> : <small>{t.none}</small>)}
      </>}
    </>}
  </section>;
}
