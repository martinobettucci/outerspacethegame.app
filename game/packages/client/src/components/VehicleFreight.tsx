/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM.md §6/8/9 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §10.99 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
import { usePortDesk } from '../port/PortServices';
import { PurposeLine } from './About';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Box, LockKeyhole, RefreshCw } from 'lucide-react';
import {
  freightRefusal, VEHICLE_CARGO_CONTAINERS,
  type FreightDeck, type FreightOrder, type FreightVehicle,
} from '@atg/shared';
import { call } from '../api';
import { HullArt, UnitArt } from '../combat/Instruments';
import { combatText } from '../combat/copy';
import { freightLabels } from '../i18n/freightLabels';
import { localFleet, localHull } from '../i18n/issuedNames';
import { problemText } from '../i18n/problems';
import { useDefenseFeed } from '../combat/useDefense';
import '../styles/vehicle-freight.css';

type Lang = 'en' | 'fr';

export function vehicleName(v: FreightVehicle, lang: Lang) {
  return v.kind === 'ship' ? v.name : combatText(lang).format.variant(v.key, v.level);
}
function vehicleState(v: FreightVehicle, lang: Lang) {
  const t = freightLabels[lang];
  return v.carrierId ? t.aboard : v.kind === 'unit' && v.escrow ? t.collection : t.stored;
}

export function vehicleKey(v: FreightVehicle) {
  return [v.kind, v.id, v.carrierId ?? (v.kind === 'unit' && v.escrow ? 'collection' : 'stored')].join(':');
}

/** Slots held by a deployment or by a guest. Unknown until the manifest
 * arrives. Until then a stored vehicle must not be called reserved. */
export function reservedPlaces(deck: FreightDeck | null, stored: number, shown: number) {
  return deck ? Math.max(0, stored - shown) : 0;
}

/** O1.48 names of the starting pair follow the bridge language here too.
 * Keep the feed itself unchanged and never use a label as an identifier. */
export function localDeck(deck: FreightDeck, lang: Lang): FreightDeck {
  return {
    ...deck, carriers: localFleet(deck.carriers, lang),
    vehicles: deck.vehicles.map(v => v.kind === 'ship' ? localHull(v, lang) : v),
  };
}

/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65
 * Keep the fact, never the finished sentence. It is worded when it is shown. */
type Receipt = { moved: FreightVehicle; direction: FreightOrder['direction'] } | { refused: unknown };
function receiptText(receipt: Receipt, lang: Lang) {
  if ('refused' in receipt) return problemText(receipt.refused, lang, true);
  const t = freightLabels[lang], v = receipt.moved;
  const name = vehicleName(v.kind === 'ship' ? localHull(v, lang) : v, lang);
  return (receipt.direction === 'load' ? t.loaded : t.unloaded) + ' · ' + name + ' · #' + v.id.slice(0, 6);
}

export function useVehicleFreight(path: string | null, lang: Lang, refresh: () => Promise<unknown>) {
  const [revision, revise] = useState(0);
  const desk = usePortDesk();
  const { value: feed, stale, error } = useDefenseFeed<FreightDeck>(path, revision, 4000);
  const value = useMemo(() => feed && localDeck(feed, lang), [feed, lang]);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const message = receipt ? receiptText(receipt, lang) : '';
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const vehicles = value?.vehicles ?? [];
  const stored = vehicles.filter(v => !v.carrierId);
  const aboard = vehicles.filter(v => v.carrierId);
  const retry = () => revise(n => n + 1);
  async function send(ship: string, vehicle: FreightVehicle, order: FreightOrder) {
    if (sending.current || stale) return;
    sending.current = true;
    setBusy(true);
    setReceipt(null);
    try {
      await call('POST', '/ships/' + ship + '/vehicle-freight', order);
      // The feed keeps the issued name. The projected one cannot return to the other language.
      const source = feed?.vehicles.find(v => v.kind === vehicle.kind && v.id === vehicle.id) ?? vehicle;
      setReceipt({ moved: source, direction: order.direction });
    } catch (e) {
      setReceipt({ refused: e });
    } finally {
      retry();
      await refresh().catch(() => undefined);
      sending.current = false;
      setBusy(false);
    }
  }
  function move(ship: string, vehicle: FreightVehicle, order: FreightOrder) {
    if (vehicle.kind === 'ship' && order.direction === 'unload' && order.bodyId && value?.port && !value.port.own) {
      desk.open({ bodyId: order.bodyId, shipId: ship, shortcut: 'parking', freight: vehicle,
        free: () => send(ship, vehicle, order), refresh: () => { retry(); return refresh(); } });
    } else void send(ship, vehicle, order);
  }
  return { value, vehicles, stored, aboard, stale, error, busy, message, send: move, retry, lang, panel: desk.panel };
}

type Freight = ReturnType<typeof useVehicleFreight>;

export function FreightNotice({ freight }: { freight: Freight }) {
  if (freight.panel) return freight.panel;
  if (freight.error) return <button className="ls-button" type="button" onClick={freight.retry}>
    <RefreshCw size={16} aria-hidden />{freightLabels[freight.lang].retry}
  </button>;
  return freight.message ? <p className="vf-receipt" role="status">{freight.message}</p> : null;
}

function Portrait({ v, size }: { v: FreightVehicle; size: number }) {
  return v.kind === 'unit' ? <UnitArt kind={v.key} level={v.level} size={size} /> : <HullArt ship={v} size={size} />;
}

/** One cell per physical vehicle. The badge counts its occupied containers. */
export function FreightCells({ vehicles, selected, select, lang }: {
  vehicles: FreightVehicle[]; selected?: string | null; select: (key: string) => void; lang: Lang;
}) {
  return <>{vehicles.map(v => {
    const key = vehicleKey(v), title = vehicleName(v, lang), serial = '#' + v.id.slice(0, 6);
    const cost = VEHICLE_CARGO_CONTAINERS[v.size];
    const state = vehicleState(v, lang);
    const label = [state, title, v.size.toUpperCase(), serial, freightLabels[lang].containerCount(cost)].join(' · ');
    return <button type="button" key={key} className="cmd-cargo-cell vf-cell"
      aria-label={label} title={label} aria-pressed={selected === key} data-selected={selected === key}
      onClick={() => select(key)}>
      <Portrait v={v} size={52} />
      {v.blocked && <LockKeyhole className="vf-lock" size={14} aria-hidden />}
      <strong>{title}</strong>
      <small><span>{v.size.toUpperCase()}</span><Box size={13} aria-hidden />{cost}<span>{serial}</span></small>
    </button>;
  })}</>;
}

export function FreightDossier({ freight, vehicle: v }: { freight: Freight; vehicle: FreightVehicle }) {
  const { value, lang, stale, busy } = freight;
  const t = freightLabels[lang], load = !v.carrierId;
  const carriers = value?.carriers.filter(c => load ? c.containers > 0 : c.id === v.carrierId) ?? [];
  // A refresh may remove a carrier. Never silently substitute the next one.
  const [choice, choose] = useState(() => carriers.length === 1 ? carriers[0]!.id : '');
  const carrier = carriers.find(c => c.id === choice);
  const port = value?.port ?? null, cost = VEHICLE_CARGO_CONTAINERS[v.size];
  const direction = load ? 'load' : 'unload';
  const reason = carrier ? freightRefusal(port, carrier, v, direction) : v.blocked;
  const colony = port?.site === 'carrier';
  const hint = reason === 'full' && colony ? t.colonyFull : reason === 'full' && port && !port.own ? t.guestFull : reason ? t.reasons[reason] : !carriers.length
    ? t.noCarrier
    : !carrier ? t.chooseCarrier : null;
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return <div className="vf-dossier">
    <div className="vf-portrait"><Portrait v={v} size={112} /></div>
    <h3 ref={heading} tabIndex={-1}>{vehicleName(v, lang)} · #{v.id.slice(0, 6)}</h3>
    {v.kind === 'unit' && <PurposeLine kind="unit" itemKey={v.key} />}
    <dl>
      <div><dt>{t.status}</dt><dd>{vehicleState(v, lang)}</dd></div>
      <div><dt>{t.size}</dt><dd>{v.size.toUpperCase()} · {Math.ceil(v.hp)} {combatText(lang).copy.hp}</dd></div>
      <div><dt>{t.containers}</dt><dd>{cost}</dd></div>
      {port && <div><dt>{t.port}</dt><dd>{port.name}</dd></div>}
    </dl>
    {carriers.length > 0 && <label>{t.carrier}
      <select className="ls-select" aria-label={t.carrier} value={carrier?.id ?? ''}
        disabled={busy || !load || (carriers.length === 1 && !!carrier)} onChange={e => choose(e.target.value)}>
        {!carrier && <option value="">{t.selectCarrier}</option>}
        {carriers.map(c => <option key={c.id} value={c.id}>{c.name} · #{c.id.slice(0, 6)} · {c.used}/{c.containers}</option>)}
      </select>
    </label>}
    {carrier && !hint && <p className="vf-effect">{t.hold} · {carrier.used} → {carrier.used + (load ? cost : -cost)} / {carrier.containers}</p>}
    <button className="ls-button ls-button--block vf-send" type="button"
      disabled={!carrier || !port || !!hint || stale || busy}
      onClick={() => {
        if (carrier && port && !hint) void freight.send(carrier.id, v, {
          ...(colony ? { carrierId: port.id } : { bodyId: port.id }), kind: v.kind, vehicleId: v.id, direction,
        });
      }}>
      {load ? <ArrowUpFromLine size={17} aria-hidden /> : <ArrowDownToLine size={17} aria-hidden />}
      {load ? t.load : t.unload}
    </button>
    {hint ? <p className="vf-stop">{hint}</p> : <p>{load ? t.risk : colony ? t.arrivalAboard : t.arrival}</p>}
  </div>;
}
