/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §14.152 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { useEffect,useState } from 'react';
import { ArrowUpRight, Boxes, Factory, Globe2, Landmark, Orbit, Shield, ShieldAlert, Warehouse } from 'lucide-react';
import {
  BUILDING_HP_BY_LEVEL, GENERIC_MINE, UNIT_INSTALL_CONCURRENCY, UNIT_UPKEEP_CELLS_PER_DAY, unitStats,
  type CombatBoard, type CombatShip, type DefenseWorld, type GroundVehicle, type GroundWorld,
} from '@atg/shared';
import { sitePicture } from '../scenes/three/siteActivity';
import { useAudio } from '../audio/useAudio';
import { useAppState } from '../state';
import { useCombatText } from './copy';

import { Deadline, HullArt, Inactive, Meter, Readout, State, UnitArt, UnitName } from './Instruments';
import { ProductionGrid, ProductionOrder, type Variant } from './Production';
import { VehicleCommands } from './VehicleCommands';
import { AmmoTag } from './Ammo';
import { useDefenseFeed, type Controls } from './useDefense';

const stations = ['reserves','production','carried'] as const;
type GroundStation = (typeof stations)[number];

function WorldRoster({ entries, selected, choose }: {
  entries: DefenseWorld[]; selected?: string; choose: (bodyId: string) => void;
}) {
  const {copy, format}=useCombatText();
  return <section className="def-lane def-roster" aria-label={copy.worlds}>
    <h2 className="def-kicker"><Globe2 size={17} aria-hidden />{copy.worlds} <b>{entries.length}</b></h2>
    {entries.map((world) => {
      const Icon = world.siege ? ShieldAlert : world.own ? Globe2 : Orbit;
      return <button type="button" className="def-choice" key={world.id} aria-pressed={selected === world.id}
        data-risk={world.siege || undefined} onClick={() => choose(world.id)}>
        <Icon size={28} aria-hidden />
        <span className="def-ident">
          <strong>{world.name}</strong>
          <small>{format.position(world)}</small>
          <em>{world.siege ? copy.siege : world.own ? copy.home : copy.host}</em>
        </span>
      </button>;
    })}
  </section>;
}

export function GroundLedger({ world }: { world: GroundWorld }) {
  const {copy, format}=useCombatText();
  const served = world.units.filter((u) => ['installed','impounded','returning'].includes(u.status)).length;
  return <section aria-label={copy.ledger} className="def-stack">
    <h3 className="def-kicker"><Warehouse size={16} aria-hidden />{copy.holdings}</h3>
    {(world.own || world.canInstall || world.capacity.m > 0) ? <>
      <div className="def-stats def-triple">
        {(['s','m','l'] as const).map((size) =>
          <Readout key={size} label={format.size(size)}>{format.count(world.stored[size],world.capacity[size])}</Readout>)}
      </div>
      {world.own && <div className="def-stats def-dual">
        <Readout label={copy.debts}>{format.cells(served * UNIT_UPKEEP_CELLS_PER_DAY)}</Readout>
        <Readout label={copy.avail}>{format.cells(world.supplies.fuel_cells ?? 0)}</Readout>
      </div>}
      <p className="def-hint">{copy.upkeep}</p>
    </> : <p className="def-hint">{copy.noAvailable}</p>}
    {!!world.structures.length && <details className="def-fold">
      <summary>{copy.buildings} · {world.structures.length}</summary>
      {world.structures.map((b,i) => <div key={i} className="def-token">
        <img className="def-art" src={sitePicture({ key: b.name, level: b.level, recipe: b.genericMine ? GENERIC_MINE.recipe : null })}
          alt="" width={54} height={54} loading="lazy" decoding="async" />
        <Readout label={format.grade(format.titleCase(b.genericMine ? GENERIC_MINE.recipe : b.name),b.level)}>
          {format.integrity(b.hp,BUILDING_HP_BY_LEVEL[b.level-1]!)}
        </Readout>
      </div>)}
    </details>}
  </section>;
}

function GroundHeader({ world, area, change }: {
  world: GroundWorld; area: GroundStation; change: (station: GroundStation) => void;
}) {
  const {copy, format}=useCombatText();
  const { setView } = useAppState();
  return <>
    <div className="def-head">
      <div className="def-subject">
        <Globe2 size={35} aria-hidden />
        <div><h2>{world.name}</h2>
          <small>{world.own ? copy.home : copy.host} · {format.position(world)}</small>
        </div>
      </div>
      {world.own && <button className="def-btn" type="button"
        onClick={() => setView({ kind: 'planet', planetId: world.id })}>
        {copy.colony}<ArrowUpRight size={17} aria-hidden />
      </button>}
    </div>
    <div className="def-inline">
      {world.siege && <span className="def-chip" data-risk>{copy.siege}</span>}
      {world.sanctuary && <span className="def-chip">{copy.sanctuary}</span>}
      {world.bindUntil && world.bindUntil > world.nowMs && <Deadline label={copy.bind} at={world.bindUntil} />}
      {world.graceUntil && world.graceUntil > world.nowMs && <Deadline label={copy.grace} at={world.graceUntil} />}
    </div>
    {world.siege && <Inactive reason={copy.siegeHint} />}
    {world.canInstall && <div className="def-stats def-dual">
      <Readout label={copy.slots} icon={Shield} tone="cold">{format.count(world.occupied,world.slots)}</Readout>
      <Readout label={copy.teams} icon={Landmark}>{format.count(world.transitions,UNIT_INSTALL_CONCURRENCY)}</Readout>
    </div>}
    <div className="def-pills def-toggle" role="group" aria-label={copy.watchFloor}>
      {stations.filter((s) => s !== 'production' || world.own).map((station) => {
        const Icon = station === 'reserves' ? Boxes : station === 'production' ? Factory : Orbit;
        return <button key={station} type="button" className="def-btn" aria-pressed={station === area}
          onClick={() => change(station)}>
          <Icon size={16} aria-hidden />{copy[station]}
        </button>;
      })}
    </div>
  </>;
}

function ReserveButton({ unit, selected, choose }: {
  unit: GroundVehicle; selected: boolean; choose: (unit: GroundVehicle) => void;
}) {
  const {deployment, copy}=useCombatText();
  const stats = unitStats(unit.key,unit.level);
  const installed = unit.status === 'installed';
  const dry = installed && unit.ammo?.power === 0;
  const warning = (installed && !unit.powered) || dry || unit.status === 'impounded';
  return <button type="button" className="def-choice" aria-pressed={selected}
    data-use-target={selected ? 'garrison' : undefined} data-use-key={selected || undefined}
    onClick={() => choose(unit)} data-risk={warning || undefined}>
    <UnitArt kind={unit.key} level={unit.level} size={65} />
    <span className="def-ident">
      <strong><UnitName kind={unit.key} level={unit.level} /></strong>
      <small>{deployment[unit.status]}{!unit.own && ' · ' + unit.name}</small>
      <Meter label={copy.health} current={unit.hp} max={stats.hp} />
    </span>
    <span className="def-end">{installed ? unit.powered ? copy.online : copy.offline : unit.size.toUpperCase()}
      {installed && <AmmoTag ammo={unit.ammo} />}</span>
  </button>;
}

function Reserves({ world, selected, choose }: {
  world: GroundWorld; selected?: string; choose: (unit: GroundVehicle) => void;
}) {
  const {copy}=useCombatText();
  const field = world.units.filter((u) => !['stored','escrow'].includes(u.status));
  const parked = world.units.filter((u) => ['stored','escrow'].includes(u.status));
  return <div className="def-stack">
    {!world.units.length && <State icon={Boxes} title={copy.emptyUnits}>{world.own ? copy.emptyGround : copy.guestHint}</State>}
    {[field, parked].map((units,i) => !!units.length && <div key={i} className="def-stack">
      <h3 className="def-kicker">{i ? copy.parked : copy.field} <b>{units.length}</b></h3>
      {units.map((unit) => <ReserveButton key={unit.id} unit={unit} selected={unit.id === selected} choose={choose} />)}
    </div>)}
  </div>;
}

function Carriers({ carriers, selected, choose }: {
  carriers: CombatShip[]; selected?: string; choose: (unit: GroundVehicle) => void;
}) {
  const {copy, format}=useCombatText();
  return <div className="def-stack">
    {!carriers.length && <State icon={Orbit} title={copy.noCarriers} />}
    {carriers.map((carrier) => <div key={carrier.id} className="def-card">
      <div className="def-subject">
        <HullArt ship={carrier} size={58} />
        <div><h3>{carrier.name}</h3>
          <small>{copy.containers} · {format.count(carrier.used,carrier.containers)}</small>
        </div>
      </div>
      {!carrier.freight.length && <p className="def-hint">{copy.emptyHold}</p>}
      {carrier.freight.map((vehicle) => <ReserveButton key={vehicle.id} unit={vehicle}
        selected={vehicle.id === selected} choose={choose} />)}
    </div>)}
    <p className="def-hint">{copy.carriedHint}</p>
  </div>;
}

function GroundStationView({ world, ships, controls, latest }: {
  world: GroundWorld; ships: CombatShip[]; controls: Controls; latest?: CombatBoard['latestSalvo'];
}) {
  const {copy}=useCombatText();
  const { manager } = useAudio();
  const carriers = ships.filter((s) => s.bodyId === world.id && s.status === 'docked'
    && s.containers > 0 && s.category !== 'probe' && s.category !== 'personal');
  const freight = carriers.flatMap((s) => s.freight);
  const {view}=useAppState();
  // What the chart or a stock asked to see on this world.
  const asked=view.kind==='combat'&&view.bodyId===world.id?view:undefined;
  const [area, change] = useState<GroundStation>(asked?.make&&world.own ? 'production'
    : world.units.length ? 'reserves' : world.own ? 'production'
    : freight.length ? 'carried' : 'reserves');
  const [picked, setPicked] = useState<string|undefined>(asked?.unitId);
  const [lineId, selectLine] = useState('');
  const [variant, setVariant] = useState<Variant>(asked?.make ?? {
    key: world.cards.find((c) => c.unlocked)?.key ?? world.cards.find((c) => c.available)?.key ?? 'turret_light', level: 1,
  });
  useEffect(()=>{
    const key={}
    manager.listener.register(key,new Map([...world.units,...freight].map(v=>[v.id,{actor:v.key,voice:v.voice}])))
    return ()=>manager.listener.clear(key)
  },[world,ships,manager])
  const units = area === 'carried' ? freight : world.units;
  const unit = units.find((u) => u.id === picked) ?? units[0];
  const district = world.lines.find((line) => line.id === lineId) ?? world.lines[0];
  const production = world.own && area === 'production';
  function choose(candidate: Variant) {
    setVariant(candidate);
    manager.playSelection(candidate.key);
  }
  function select(vehicle: GroundVehicle) {
    setPicked(vehicle.id);
    manager.playSelection(vehicle.key, vehicle.voice);
  }
  return <>
    <section className="def-lane def-cockpit" aria-label={copy.watchFloor}>
      <GroundHeader world={world} area={area} change={change} />
      {production ? <ProductionGrid world={world} reload={controls.reload} variant={variant} district={district}
        choose={choose} selectLine={selectLine} />
        : area === 'carried' ? <Carriers carriers={carriers} selected={unit?.id} choose={select} />
          : <Reserves world={world} selected={unit?.id} choose={select} />}
      <GroundLedger world={world} />
    </section>
    {production ? <ProductionOrder world={world} variant={variant} district={district} choose={choose} controls={controls} />
      : <VehicleCommands latest={latest} unit={unit} world={world} carriers={carriers} controls={controls} />}
  </>;
}

export function Garrison({ board, bodyId, revision, controls, retry }: {
  board: CombatBoard; bodyId?: string; revision: number; controls: Controls; retry: () => void;
}) {
  const {copy}=useCombatText();
  const { view, setView } = useAppState();
  const entry = board.worlds.find((w) => w.id === bodyId) ?? board.worlds[0];
  const feed = useDefenseFeed<GroundWorld>(entry ? '/combat/world/' + entry.id : null, revision, 4500);
  return <div className="def-grid def-ground">
    <WorldRoster entries={board.worlds} selected={entry?.id}
      choose={(id) => { if (view.kind === 'combat') setView({ ...view, bodyId: id, unitId:undefined }); }} />
    {feed.error ? <div className="def-lane def-center-error" role="alert">
      <State title={feed.error} icon={ShieldAlert} />
      <button className="def-btn" onClick={retry} type="button">{copy.retry}</button>
    </div> : feed.value ? <GroundStationView key={feed.value.id + String(feed.value.own)}
      world={feed.value} ships={board.ships} latest={board.latestSalvo} controls={{ ...controls, busy: controls.busy || feed.stale }} />
      : <div className="def-lane def-center-error" role="status">
        <State title={entry ? copy.loading : copy.noWorld} />
      </div>}
  </div>;
}
