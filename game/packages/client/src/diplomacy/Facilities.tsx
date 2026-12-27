/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { PortKey } from '../port/PortServices';
import { levelMark } from '../i18n/catalogue';
import { tellCouncil } from './councilNotice.js';
import { askCouncil } from './councilDecision.js';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useState, type FormEvent } from 'react';
import { Anchor, Building, LockKeyhole, Orbit, Warehouse, Wrench } from 'lucide-react';
import {
  DOCK_DWELL_HOURS_MAX, DOCK_DWELL_HOURS_MIN, DOCK_RESERVED_SELF_MAX,
  LANDING_MODES,  WORKSHOP_MODES, spaceportDocks,
  type AccessDossier, type LandingMode, type WorkshopMode,
} from '@atg/shared';
import { useAppState } from '../state.tsx';
import { useCouncil } from './orders.js';
import { Empty, Switch } from './Pieces.js';

type Port = AccessDossier['ports'][number];
type Storage = AccessDossier['warehouses'][number];
type Gate = AccessDossier['gates'][number];

function PortEditor({ port, bodyId }: { port: Port; bodyId: string }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { busy, issue } = useCouncil();
  const [mode, setMode] = useState(port.mode);
  const [own, setOwn] = useState(port.selfReserved);
  const [allies, setAllies] = useState(port.allyReserved);
  const [stay, setStay] = useState(String(port.dwellHours));
  const free = 2 * port.level - own - allies;
  const docks = spaceportDocks(port.level);
  const valid = free >= 0 && Number.isInteger(Number(stay)) &&
    Number(stay) >= DOCK_DWELL_HOURS_MIN && Number(stay) <= DOCK_DWELL_HOURS_MAX;
  const changed = mode !== port.mode || own !== port.selfReserved || allies !== port.allyReserved ||
    Number(stay) !== port.dwellHours;
  function submit(e: FormEvent) {
    e.preventDefault();
    if (valid && changed) void issue({
      kind: 'access', bodyId, order: { kind: 'port', id: port.id, mode,
        selfReserved: own, allyReserved: allies, dwellHours: Number(stay) },
    }, tellCouncil('portSaved'));
  }
  return (
    <form className="dip-stack dip-block" onSubmit={submit}>
      <div className="dip-receipt">
        <h3 className="dip-eyebrow"><Anchor size={15} aria-hidden /> {legends.spaceportL}{port.level}
          {port.tile !== null && ` ${legends.tile} ${port.tile + 1}`}</h3>
        <span className="dip-mono">{docks.s} S · {docks.m} M · {docks.l} L</span>
      </div>
      <label className="dip-field">
        <span>{legends.landingPolicy}</span>
        <select value={mode} onChange={(e) => setMode(e.target.value as LandingMode)}>
          {LANDING_MODES.map((key) => <option key={key} value={key}>{legends.landingModes[key]}</option>)}
        </select>
      </label>
      <div className="dip-fields dip-fields--port">
        <label className="dip-field">
          <span>{legends.ownerReserve}</span>
          <select value={own} onChange={(e) => setOwn(Number(e.target.value))}>
            {Array.from({ length: DOCK_RESERVED_SELF_MAX + 1 }, (_v, n) =>
              <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="dip-field">
          <span>{legends.allyReserve}</span>
          <select value={allies} onChange={(e) => setAllies(Number(e.target.value))}>
            {Array.from({ length: DOCK_RESERVED_SELF_MAX + 1 }, (_v, n) =>
              <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="dip-field">
          <span>{legends.stayInGameHours}</span>
          <input type="number" step={1} min={DOCK_DWELL_HOURS_MIN} max={DOCK_DWELL_HOURS_MAX}
            value={stay} required onChange={(e) => setStay(e.target.value)} />
        </label>
      </div>
      {free < 0 ? <p className="dip-warning">{legends.theTwoReservesExceedThis} {port.level * 2} {legends.docks}</p> :
        <p>{free} {legends.unreservedSmallestDocksAreHeld}</p>}
      <div className="dip-actions">
        <button type="submit" className="dip-button" data-tone="primary"
          disabled={!valid || !changed || busy}>{legends.savePort}</button>
      </div>
    </form>
  );
}

/** A public room is a display. It takes no guest even with consent. */
export function parkingState(
  room: Pick<Storage, 'accepts' | 'public'>, parking: boolean, legends: typeof diplomacyLabels[keyof typeof diplomacyLabels],
) {
  if (!room.accepts) return legends.ownerStorageOnly;
  if (room.public) return legends.makeRoomPrivateForGuests;
  return parking ? legends.acceptsAlliedVehicles : legends.readyWhenGuestParkingOpens;
}

function WarehouseEditor({ room, bodyId, parking }: { room: Storage; bodyId: string; parking: boolean }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { busy, issue } = useCouncil();
  return (
    <div className="dip-receipt">
      <span className="dip-line"><Warehouse size={16} aria-hidden />
        <span className="dip-contact">
          <strong>{legends.warehouseL}{room.level}{room.tile !== null && ` ${legends.tile} ${room.tile + 1}`}</strong>
          <span>{parkingState(room, parking, legends)}</span>
        </span>
      </span>
      <button type="button" className="dip-button" aria-pressed={room.accepts} disabled={busy}
        onClick={() => void issue({ kind: 'access', bodyId,
          order: { kind: 'warehouse', id: room.id, accepts: !room.accepts } },
          tellCouncil(room.accepts ? 'warehouseClosed' : 'warehouseOpen'))}>
        {room.accepts ? legends.stopAccepting : legends.acceptGuests}
      </button>
    </div>
  );
}

function PolicyEditor({ world }: { world: AccessDossier }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { busy, issue } = useCouncil();
  const [parking, setParking] = useState(world.parking);
  const [garrison, setGarrison] = useState(world.garrison);
  const [repair, setRepair] = useState(world.repairs);
  const changed = parking !== world.parking || garrison !== world.garrison || repair !== world.repairs;
  function save(e: FormEvent) {
    e.preventDefault();
    if (!changed) return;
    void issue({ kind: 'access', bodyId: world.id,
      order: { kind: 'facilities', settings: { parking, garrison, repairs: repair } } },
      tellCouncil('servicesSaved'), world.garrison && !garrison ? {
        ask: askCouncil('suspendGarrison'), danger: true,
      } : undefined);
  }
  return (
    <form className="dip-stack dip-block" onSubmit={save}>
      <h3 className="dip-eyebrow"><Wrench size={15} aria-hidden /> {legends.guestServices}</h3>
      <Switch label={legends.alliedParking} checked={parking} onChange={setParking}
        detail={legends.alliedParkingDetail} />
      <Switch label={legends.alliedGarrison} checked={garrison} onChange={setGarrison}
        detail={legends.alliedGarrisonDetail} />
      <label className="dip-field">
        <span>{legends.workshopRepairs}{world.workshop > 0 && ` · ${levelMark(lang, world.workshop)}`}</span>
        <select value={repair} onChange={(e) => setRepair(e.target.value as WorkshopMode)}>
          {WORKSHOP_MODES.map((key) => <option key={key} value={key}>{legends.repairModes[key]}</option>)}
        </select>
        <small>{world.workshop ? legends.yourStockFundsRepairsFor :
          legends.anActiveWorkshopIsNeeded}</small>
      </label>
      <div className="dip-actions">
        <button type="submit" disabled={busy || !changed}
          className="dip-button" data-tone="primary">{legends.saveGuestServices}</button>
      </div>
    </form>
  );
}

export function Facilities({ world }: { world: AccessDossier }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { setView } = useAppState();
  return (
    <>
      <PortKey key={world.id} bodyId={world.id} />
      {world.sanctuary && <p className="dip-warning">
        {legends.sanctuaryActiveEveryVisitingCombat}
      </p>}
      {world.archetypes.includes('diplomatic') && <p>
        {legends.neutralGroundAdmitsCargoAnd}
      </p>}
      {world.ports.map((p) =>
        <PortEditor key={JSON.stringify(p)} port={p} bodyId={world.id} />)}
      {!world.ports.length && <div className="dip-receipt">
        <p>{legends.noActiveSpaceportBuildOne}</p>
        <button type="button" className="dip-button" onClick={() => setView({ kind: 'planet', planetId: world.id })}>
          <Building size={15} aria-hidden /> {legends.viewColony}
        </button>
      </div>}
      {world.ports.length > 1 && <p className="dip-note">
        {legends.theMostPermissiveRuleAnd}
      </p>}
      <PolicyEditor key={[world.id, world.parking, world.garrison, world.repairs].join('/')} world={world} />
      <section className="dip-stack">
        <h3 className="dip-eyebrow"><Warehouse size={16} aria-hidden /> {legends.guestStorage}</h3>
        <p>{legends.enableEachWarehouseSeparatelyGuest}</p>
        {world.warehouses.map((w) =>
          <WarehouseEditor key={w.id} room={w} parking={world.parking} bodyId={world.id} />)}
        {!world.warehouses.length && <p className="dip-note">{legends.noActiveWarehousesAtThis}</p>}
      </section>
    </>
  );
}

function GateEditor({ gate, bodyId }: { gate: Gate; bodyId: string }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { busy, issue, channels, allowance } = useCouncil();
  const [privateRoute, setPrivate] = useState(gate.private);
  const [selected, setSelected] = useState(gate.allowed);
  const after = allowance.shares - gate.allowed.length + (privateRoute ? selected.length : 0);
  const additions = selected.some((id) => !gate.allowed.includes(id));
  const full = privateRoute && additions && after > allowance.maxShares;
  const changed = gate.private !== privateRoute || (privateRoute &&
    (selected.length !== gate.allowed.length || additions));
  const [query, setQuery] = useState('');
  function save(e: FormEvent) {
    e.preventDefault();
    if (changed && !full) void issue({
      kind: 'access', bodyId, order: { kind: 'gate', id: gate.id, private: privateRoute,
        allowed: privateRoute ? selected : [] },
    }, tellCouncil('routeSaved'), {
      ask: privateRoute ? askCouncil('closeRoute', selected.length) : askCouncil('openRoute'),
    });
  }
  return (
    <form className="dip-stack dip-block" onSubmit={save}>
      <h3 className="dip-eyebrow"><Orbit size={16} aria-hidden /> {legends.routeTo} {gate.name}</h3>
      <Switch label={legends.privateRoute} checked={privateRoute} onChange={setPrivate}
        detail={legends.privateRouteDetail} />
      {privateRoute && <>
        <h4>{legends.namedPasses} {selected.length}</h4>
        {!selected.length && <p className="dip-warning">{legends.withNoPassesOnlyThe}</p>}
        {channels.length > 8 &&
          <input type="search" aria-label={legends.filterContacts} value={query} placeholder={legends.filterContacts}
            onChange={(e) => setQuery(e.target.value)} />}
        <div className="dip-checks">
          {channels.filter((c) => c.withName.toLowerCase().includes(query.toLowerCase().trim())).map((c) => (
            <Switch key={c.withId} label={c.withName} checked={selected.includes(c.withId)}
              onChange={(checked) => setSelected((prev) => checked
                ? [...prev, c.withId] : prev.filter((id) => id !== c.withId))} />
          ))}
        </div>
        {!channels.length && <p>{legends.openAChannelWithA}</p>}
        <p className={full ? 'dip-warning' : 'dip-note'}>
          {after}/{allowance.maxShares} {legends.standingGrantSlotsAfterSaving}
          {full && ` ${legends.freeSlotsBeforeAddingMore}`}
        </p>
      </>}
      <div className="dip-actions">
        <button type="submit" className="dip-button" data-tone="primary" disabled={busy || !changed || full}>
          {legends.saveRoute}
        </button>
      </div>
    </form>
  );
}

export function Gates({ world }: { world: AccessDossier }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { setView } = useAppState();
  if (!world.gates.length) return (
    <Empty icon={LockKeyhole} title={legends.noRoutesToManage} action={legends.visitColony}
      onAction={() => setView({ kind: 'planet', planetId: world.id })}>
      {legends.buildAtAStargateYard}
    </Empty>
  );
  return (
    <>
      <p>{legends.eachPrivatePassUsesOne}</p>
      {world.gates.map((gate) => <GateEditor key={JSON.stringify(gate)} gate={gate} bodyId={world.id} />)}
    </>
  );
}
