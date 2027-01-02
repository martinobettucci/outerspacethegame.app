/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
import { PortKey } from '../port/PortServices';
import { GearAbout } from '../components/About';
import { useState } from 'react';
import { ArrowDownUp, Boxes, ListChecks, ChevronRight, CircleDot, Crosshair, Orbit, RefreshCw, Ship, Warehouse } from 'lucide-react';
import { GEAR, ALL_RESOURCE_IDS, validExchangeQuantity, type ExchangeParcel, type ExchangeShip,
  type ResourceId } from '@atg/shared';
import { api } from '../api';
import { ItemIcon, ResourceIcon } from '../components/InventoryVisuals';
import { QuayWait } from '../components/QuayWait';
import { VesselStage, hullPortrait } from '../scenes/three/VesselStage';
import { useAppState } from '../state';
import { AutoOrders } from './AutoOrders';
import { Balance, Details, Flow, Form, Parcel, Quantity } from './controls';
import { usePortText } from './portText';
import { exchangeCraft, placeTitle } from '../scenes/whereabouts';
import { useLanguage } from '../i18n/session';
import { HelpMark } from '../codex/help';
import {packAfter,useDesk} from './desk';


function CargoManifest({ ship }: { ship: ExchangeShip }) {
  const {exchangeText: t, resourceName, tonnes, pretty}=usePortText();
  const cargo = ALL_RESOURCE_IDS.filter((r) => (ship.cargo[r] ?? 0) > 0);
  return <div className="ex-manifest">
    <Balance label={t.containers} used={ship.occupied} max={ship.capacity} />
    {!ship.occupied && <p>{t.empty}</p>}
    {cargo.map((id) => <div key={id} className="ex-line">
      <span aria-hidden><ResourceIcon resource={id} size={27} /></span>
      <span>{resourceName(id)}</span><strong>{tonnes(ship.cargo[id]!)}</strong>
    </div>)}
    {[...new Set(ship.items)].map((key) => <div key={key} className="ex-line">
      <span aria-hidden><ItemIcon itemKey={key} size={29} /></span>
      <span>{pretty(key)}</span><strong>×{ship.items.filter((item) => item === key).length}</strong>
    </div>)}
  </div>;
}

export function HoldTransfer({ ship }: { ship: ExchangeShip }) {
  const {exchangeText: t, cargoProblem, resourceName, tonnes, pretty}=usePortText();
  const { local, port, review } = useDesk();
  const [unload, setUnload] = useState(ship.occupied >= ship.capacity);
  const [selection, setSelection] = useState('');
  const [amount, setAmount] = useState('1');
  const source = unload ? ship.cargo : local.stock;
  const items = unload ? ship.items : local.assets.filter((a) => a.kind === 'item').map((a) => a.key);
  const resources = ALL_RESOURCE_IDS.filter((key) => (source[key] ?? 0) > 0);
  const fallback = resources[0] ?? (items[0] ? `item/${items[0]}` : '');
  const active = selection || fallback;
  const gear = active.startsWith('item/');
  const key = gear ? active.slice(5) : active;
  const available = gear ? items.filter((k) => k === key).length : source[key as ResourceId] ?? 0;
  const parcel: ExchangeParcel = gear ? { kind: 'item', key } : { kind: 'resource', key, tons: Number(amount) };
  const giver = unload ? parcel : undefined, recipient = unload ? undefined : parcel;
  const reason = !active ? t.noCargo
    : !gear && (!validExchangeQuantity(Number(amount)) || Number(amount) > available) ? t.tooSmall
      : cargoProblem(ship, giver, recipient);
  const from = unload ? ship.name : port.name;
  const to = unload ? port.name : ship.name;
  const direction = unload ? 'unload' : 'load';
  const after = packAfter(ship, giver, recipient);
  return <Form label={t.review} reason={reason} onSubmit={() => review({
    title: t.freight,
    rows: [[t.from, from], [t.to, to], [t.cargo, <Parcel value={parcel} />], [t.capacity, `${after} / ${ship.capacity}`]],
    confirm: unload ? t.unload : t.load,
    ore: !unload && key === 'ore' ? { worldId: port.id, tons: Number(amount), loadingShipId: ship.id } : undefined,
    execute: async () => gear ? api.itemCargoMove(ship.id, key, direction)
      : api.transferCargo(ship.id, { resource: key, tons: Number(amount), direction }),
    done: 'cargoDone',
  })}>
    <QuayWait at={ship.quayOpensAt} />
    <div className="ex-choice" role="group" aria-label={t.action}>
      {[false, true].map((flag) => <button key={String(flag)} type="button" aria-pressed={unload === flag}
        onClick={() => { setUnload(flag); setSelection(''); setAmount('1'); }}>{flag ? t.unload : t.load}</button>)}
    </div>
    <Flow origin={t.from} destination={t.to} from={<strong>{from}</strong>} to={<strong>{to}</strong>} />
    {active && <div className="ex-fields">
      <label className="ex-field">
        <span>{t.cargo}</span>
        <span className="ex-select">
          <span aria-hidden>{gear ? <ItemIcon itemKey={key} size={31} /> : <ResourceIcon resource={key} size={29} />}</span>
          <select value={active} onChange={(e) => setSelection(e.target.value)}>
            {resources.map((r) => <option key={r} value={r}>{resourceName(r)} · {tonnes(source[r]!)}</option>)}
            {[...new Set(items)].map((item) =>
              <option key={item} value={`item/${item}`}>{pretty(item)} · {GEAR[item]?.design?t.buildingPlan:t.gear}</option>)}
          </select>
        </span>
      </label>
      {!gear && <Quantity value={amount} onChange={setAmount} max={available}
        fill={Math.min(available, unload ? available : Math.max(0,
          ship.capacity - ship.occupied + Math.ceil(ship.cargo[key as ResourceId] ?? 0) - (ship.cargo[key as ResourceId] ?? 0)))} />}
    </div>}
    {gear && <GearAbout itemKey={key} worldId={port.own ? port.id : null} />}
    <Balance label={t.capacity} used={after} max={ship.capacity} />
  </Form>;
}

function Inspection({ ship }: { ship: ExchangeShip }) {
  const {exchangeText: t, pretty}=usePortText();
  const { port } = useDesk();
  return <div className="ex-stack">
    <div className="ex-turntable ex-large"><VesselStage compact ship={{ ...ship.hull, name: ship.name }} /></div>
    <h3>{ship.name}</h3>
    <Details rows={[[t.port, port.name], [t.equipment, ship.hull.accessories.map(pretty).join(', ') || t.none]]} />
    <CargoManifest ship={ship} />
  </div>;
}

export function Port({ chooseShip, refresh, refreshing }: {
  chooseShip: (id: string) => void; refresh: () => void; refreshing: boolean;
}) {
  const {exchangeText: t, date}=usePortText();
  const lang = useLanguage();
  const { board, port, ship, local, visit, open, review } = useDesk();
  const { setView } = useAppState();
  const marker = port.own ? t.home : port.ships.length ? t.visitor : t.pickup;
  return <aside className="ex-port" aria-label={t.exchangeLocation}>
    <div className="ex-port__heading">
      <span className="ex-kicker"><CircleDot size={13} aria-hidden />{marker}</span>
      <button type="button" className="ex-icon" aria-label={t.refresh} title={t.refresh} disabled={refreshing} onClick={refresh}>
        <RefreshCw size={17} aria-hidden className={refreshing ? 'ex-spin' : undefined} />
      </button>
    </div>
    <label className="ex-field">
      <span>{t.port}</span>
      <select value={port.id} onChange={(e) => visit(e.target.value)}>
        {board.ports.map((p) => <option key={p.id} value={p.id}>
          {p.name} · {p.own ? t.home : p.ships.length ? t.visitor : t.pickup}
        </option>)}
      </select>
    </label>
    {(port.own || ship) && <PortKey key={port.id} bodyId={port.id}
      shipId={port.own ? undefined : ship?.id} refresh={async () => refresh()} />}
    <button type="button" className="ex-route-link" onClick={() =>
      setView(port.own ? { kind: 'planet', planetId: port.id } : { kind: 'galaxy', bodyId: port.id })}>
      {port.own ? <Warehouse size={16} aria-hidden /> : <Crosshair size={16} aria-hidden />}
      {port.own ? t.colony : t.course}<ChevronRight aria-hidden size={16} />
    </button>
    {ship ? <>
      <button type="button" aria-label={t.inspection} className="ex-port__vessel"
        onClick={() => open(t.inspection, <Inspection ship={ship} />)}>
        <img src={hullPortrait(ship.hull)} alt="" />
        <span className="ex-kicker">
          {ship.docked ? <Ship size={14} aria-hidden /> : <Orbit size={14} aria-hidden />}
          {placeTitle(exchangeCraft(ship), lang)}
        </span>
      </button>
      <label className="ex-field">
        <span>{t.vessel}</span>
        <select value={ship.id} onChange={(e) => chooseShip(e.target.value)}>
          {port.ships.map((s) => <option key={s.id} value={s.id}>
            {s.name} · {placeTitle(exchangeCraft(s), lang)}
          </option>)}
        </select>
      </label>
      {ship.capacity ? <CargoManifest ship={ship} /> : <p>{t.shipOnly}</p>}
      {port.own && ship.docked && !!ship.capacity && <button type="button" className="ex-action"
        onClick={() => open(t.freight, <HoldTransfer ship={ship} />)}>
        <ArrowDownUp size={16} aria-hidden />{t.move}
      </button>}
      {!!ship.capacity && <div className="ls-help-row"><button type="button" className="ex-action" aria-label={t.orders}
        onClick={() => open(t.orders, <AutoOrders ship={ship} review={review} />)}>
        <ListChecks size={17} aria-hidden />{t.orders}
        {!!ship.autoTrade.length && <span className="ex-count">{ship.autoTrade.length}</span>}
      </button><HelpMark topic="orders" /></div>}
      <button type="button" className="ex-route-link" onClick={() => setView({ kind: 'galaxy', fleet: true, shipId: ship.id })}>
        <Boxes size={16} aria-hidden />{t.fleet}<ChevronRight aria-hidden size={16} />
      </button>
      {!port.own && !local.canTrade && <p>{ship.docked ? t.restricted : t.orbitHelp}</p>}
    </> : <div className="ex-port__absent">
      <Ship size={27} aria-hidden /><strong>{t.shipAbsent}</strong>
      <p>{port.own ? t.ownHelp : t.shipHelp}</p>
    </div>}
    <p className="ex-telemetry">{refreshing ? t.syncing : `${t.updated} · ${date(board.serverTime)}`}</p>
  </aside>;
}
