/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { useState, type FormEvent } from 'react';
import { Anchor, Building, LockKeyhole, Orbit, Warehouse, Wrench } from 'lucide-react';
import {
  DOCK_DWELL_HOURS_MAX, DOCK_DWELL_HOURS_MIN, DOCK_RESERVED_SELF_MAX,
  LANDING_MODES, NEIGHBOUR_PC, WORKSHOP_MODES, spaceportDocks,
  type AccessDossier, type LandingMode, type WorkshopMode,
} from '@atg/shared';
import { useAppState } from '../state.tsx';
import { useCouncil } from './orders.js';
import { Empty, Switch } from './Pieces.js';

type Port = AccessDossier['ports'][number];
type Storage = AccessDossier['warehouses'][number];
type Gate = AccessDossier['gates'][number];

const policies: Record<LandingMode, string> = {
  self: 'Owner only', friends: 'Friends · allies only',
  neighbours: `Neighbours · direct flight up to ${NEIGHBOUR_PC} pc`, everyone: 'Everyone',
};
const repairs: Record<WorkshopMode, string> = {
  self: 'My ships only', friends: 'My ships and allies', everyone: 'All eligible ships',
};

function PortEditor({ port, bodyId }: { port: Port; bodyId: string }) {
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
    }, 'Landing policy saved. Existing stays keep their deadlines.');
  }
  return (
    <form className="dip-stack dip-block" onSubmit={submit}>
      <div className="dip-receipt">
        <h3 className="dip-eyebrow"><Anchor size={15} aria-hidden /> Spaceport L{port.level}
          {port.tile !== null && ` · Tile ${port.tile + 1}`}</h3>
        <span className="dip-mono">{docks.s} S · {docks.m} M · {docks.l} L</span>
      </div>
      <label className="dip-field">
        <span>Landing policy</span>
        <select value={mode} onChange={(e) => setMode(e.target.value as LandingMode)}>
          {LANDING_MODES.map((key) => <option key={key} value={key}>{policies[key]}</option>)}
        </select>
      </label>
      <div className="dip-fields dip-fields--port">
        <label className="dip-field">
          <span>Owner reserve</span>
          <select value={own} onChange={(e) => setOwn(Number(e.target.value))}>
            {Array.from({ length: DOCK_RESERVED_SELF_MAX + 1 }, (_v, n) =>
              <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="dip-field">
          <span>Ally reserve</span>
          <select value={allies} onChange={(e) => setAllies(Number(e.target.value))}>
            {Array.from({ length: DOCK_RESERVED_SELF_MAX + 1 }, (_v, n) =>
              <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="dip-field">
          <span>Stay in game hours</span>
          <input type="number" step={1} min={DOCK_DWELL_HOURS_MIN} max={DOCK_DWELL_HOURS_MAX}
            value={stay} required onChange={(e) => setStay(e.target.value)} />
        </label>
      </div>
      {free < 0 ? <p className="dip-warning">The two reserves exceed this port’s {port.level * 2} docks.</p> :
        <p>{free} unreserved · Smallest docks are held first. Owners can use every available berth.
          Guests with docking clamps can stay longer.</p>}
      <div className="dip-actions">
        <button type="submit" className="dip-button" data-tone="primary"
          disabled={!valid || !changed || busy}>Save port</button>
      </div>
    </form>
  );
}

function WarehouseEditor({ room, bodyId, parking }: { room: Storage; bodyId: string; parking: boolean }) {
  const { busy, issue } = useCouncil();
  return (
    <div className="dip-receipt">
      <span className="dip-line"><Warehouse size={16} aria-hidden />
        <span className="dip-contact">
          <strong>Warehouse L{room.level}{room.tile !== null && ` · Tile ${room.tile + 1}`}</strong>
          <span>{room.accepts ? parking ? 'Accepts allied vehicles' : 'Ready when guest parking opens' :
            'Owner storage only'}</span>
        </span>
      </span>
      <button type="button" className="dip-button" aria-pressed={room.accepts} disabled={busy}
        onClick={() => void issue({ kind: 'access', bodyId,
          order: { kind: 'warehouse', id: room.id, accepts: !room.accepts } },
          room.accepts ? 'Warehouse closed to new guests.' : 'Warehouse opted in to guest parking.')}>
        {room.accepts ? 'Stop accepting' : 'Accept guests'}
      </button>
    </div>
  );
}

function PolicyEditor({ world }: { world: AccessDossier }) {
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
      'Guest services updated.', world.garrison && !garrison ? {
        title: 'Suspend allied deployments?',
        detail: 'Existing allied field units will be impounded and stop taking orders. Reserve space is still required.',
        accept: 'Suspend deployments', danger: true,
      } : undefined);
  }
  return (
    <form className="dip-stack dip-block" onSubmit={save}>
      <h3 className="dip-eyebrow"><Wrench size={15} aria-hidden /> Guest services</h3>
      <Switch label="Allied parking" checked={parking} onChange={setParking}
        detail="Enable this and at least one warehouse. Guests can retrieve only their own vehicles." />
      <Switch label="Allied garrison" checked={garrison} onChange={setGarrison}
        detail="Allies can deploy units here. You supply upkeep and slots. They retain command." />
      <label className="dip-field">
        <span>Workshop repairs{world.workshop > 0 && ` · L${world.workshop}`}</span>
        <select value={repair} onChange={(e) => setRepair(e.target.value as WorkshopMode)}>
          {WORKSHOP_MODES.map((key) => <option key={key} value={key}>{repairs[key]}</option>)}
        </select>
        <small>{world.workshop ? 'Your stock funds repairs for eligible docked ships.' :
          'An active workshop is needed before repairs begin.'}</small>
      </label>
      <div className="dip-actions">
        <button type="submit" disabled={busy || !changed}
          className="dip-button" data-tone="primary">Save guest services</button>
      </div>
    </form>
  );
}

export function Facilities({ world }: { world: AccessDossier }) {
  const { setView } = useAppState();
  return (
    <>
      {world.sanctuary && <p className="dip-warning">
        Sanctuary active. Every visiting combat ship needs individual clearance to land.
        Hovering ships are outside the truce.
      </p>}
      {world.archetypes.includes('diplomatic') && <p>
        Neutral ground admits cargo and civil ships without prior contact at an active port.
        Individual bans and wars still apply.
      </p>}
      {world.ports.map((p) =>
        <PortEditor key={JSON.stringify(p)} port={p} bodyId={world.id} />)}
      {!world.ports.length && <div className="dip-receipt">
        <p>No active spaceport. Build one to receive ordinary visitors.</p>
        <button type="button" className="dip-button" onClick={() => setView({ kind: 'planet', planetId: world.id })}>
          <Building size={15} aria-hidden /> View colony
        </button>
      </div>}
      {world.ports.length > 1 && <p className="dip-note">
        The most permissive rule and longest stay across active ports apply.
      </p>}
      <PolicyEditor key={[world.id, world.parking, world.garrison, world.repairs].join('/')} world={world} />
      <section className="dip-stack">
        <h3 className="dip-eyebrow"><Warehouse size={16} aria-hidden /> Guest storage</h3>
        <p>Enable each warehouse separately. Guest vehicles need an exact size match
          and never occupy the free planetary buffer.</p>
        {world.warehouses.map((w) =>
          <WarehouseEditor key={w.id} room={w} parking={world.parking} bodyId={world.id} />)}
        {!world.warehouses.length && <p className="dip-note">No active warehouses at this colony.</p>}
      </section>
    </>
  );
}

function GateEditor({ gate, bodyId }: { gate: Gate; bodyId: string }) {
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
    }, 'Route permissions saved.', {
      title: privateRoute ? 'Make this route private?' : 'Open the route?',
      detail: privateRoute
        ? `Access will be limited to both endpoint owners and ${selected.length} named contacts. Existing tolls still apply.`
        : 'Private passes will be released. Eligible travellers may cross if they can pay the toll.',
      accept: 'Save route',
    });
  }
  return (
    <form className="dip-stack dip-block" onSubmit={save}>
      <h3 className="dip-eyebrow"><Orbit size={16} aria-hidden /> Route to {gate.name}</h3>
      <Switch label="Private route" checked={privateRoute} onChange={setPrivate}
        detail="Both endpoint owners keep access. Private passes do not waive tolls." />
      {privateRoute && <>
        <h4>Named passes · {selected.length}</h4>
        {!selected.length && <p className="dip-warning">With no passes, only the two endpoint owners can cross.</p>}
        {channels.length > 8 &&
          <input type="search" aria-label="Filter contacts" value={query} placeholder="Filter contacts"
            onChange={(e) => setQuery(e.target.value)} />}
        <div className="dip-checks">
          {channels.filter((c) => c.withName.toLowerCase().includes(query.toLowerCase().trim())).map((c) => (
            <Switch key={c.withId} label={c.withName} checked={selected.includes(c.withId)}
              onChange={(checked) => setSelected((prev) => checked
                ? [...prev, c.withId] : prev.filter((id) => id !== c.withId))} />
          ))}
        </div>
        {!channels.length && <p>Open a channel with a contact to grant a pass.</p>}
        <p className={full ? 'dip-warning' : 'dip-note'}>
          {after}/{allowance.maxShares} standing grant slots after saving.
          {full && ' Free slots before adding more contacts.'}
        </p>
      </>}
      <div className="dip-actions">
        <button type="submit" className="dip-button" data-tone="primary" disabled={busy || !changed || full}>
          Save route
        </button>
      </div>
    </form>
  );
}

export function Gates({ world }: { world: AccessDossier }) {
  const { setView } = useAppState();
  if (!world.gates.length) return (
    <Empty icon={LockKeyhole} title="No routes to manage" action="Visit colony"
      onAction={() => setView({ kind: 'planet', planetId: world.id })}>
      Build at a stargate yard to connect two worlds. The route owner controls passes and tolls.
    </Empty>
  );
  return (
    <>
      <p>Each private pass uses one standing grant slot. Blacklists and wars still close access for visiting ships.
        Change tolls at the gate yard.</p>
      {world.gates.map((gate) => <GateEditor key={JSON.stringify(gate)} gate={gate} bodyId={world.id} />)}
    </>
  );
}
