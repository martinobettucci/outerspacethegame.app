/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §14.152 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
import {useAppState} from '../state';
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Ban, Boxes, Crosshair, MoveDown, MoveUp, Shield } from 'lucide-react';
import {
  COMBAT, UNIT_DEPLOY_MINUTES, UNIT_INSTALL_CONCURRENCY, UNIT_INSTALL_HOURS,
  unitStats, type CombatReport, type CombatShip, type GroundVehicle, type GroundWorld,
} from '@atg/shared';
import { useCombatText, english } from './copy';

import { Deadline, HullArt, Inactive, State } from './Instruments';
import { AmmoReadout } from './Ammo';
import { StandingOrders } from './StandingOrders';
import { UnitProfile } from './UnitProfile';
import { firingBand } from './tactics';
import type { Controls } from './useDefense';
import { contactCraft, placeTitle } from '../scenes/whereabouts';

type CommandProps = { unit: GroundVehicle; world: GroundWorld; controls: Controls };

function storageReason(world: GroundWorld, size: GroundVehicle['size'], copy: typeof english.copy) {
  if (world.privateFree) return world.privateFree[size] === 0 ? copy.privateFull : null;
  return world.capacity[size] <= world.stored[size] ? copy.noSpace : null;
}

export function deploymentReason(world: GroundWorld, unit: GroundVehicle, copy=english.copy) {
  if (world.siege) return copy.siegeHint;
  if (!unit.own) return world.own && unit.status === 'installed' ? null : copy.guestOnly;
  if (!world.canInstall) return copy.noRights;
  if (world.transitions >= UNIT_INSTALL_CONCURRENCY) return copy.noTeam;
  if (unit.status === 'stored' && world.occupied + unitStats(unit.key,unit.level).slots > world.slots) {
    return copy.needSlots;
  }
  if (unit.status === 'installed') return storageReason(world, unit.size, copy);
  return null;
}

function Deployment({ unit, world, controls }: CommandProps) {
  const {copy, format}=useCombatText();
  const reason = deploymentReason(world, unit, copy);
  const direction = !unit.own ? 'evict' : unit.status === 'stored' ? 'install' : 'withdraw';
  const hours = unit.warehouse && direction === 'install' ? UNIT_DEPLOY_MINUTES[unit.size] / 60 / (unit.retrievalRate ?? 1) : UNIT_INSTALL_HOURS;
  const action = direction === 'evict' ? copy.dismissGuest : direction === 'install' ? copy.deploy : copy.withdraw;
  const Icon = direction === 'evict' ? Ban : direction === 'install' ? MoveDown : MoveUp;
  function submit() {
    const order = { action: 'unit_change' as const, bodyId: world.id, unitId: unit.id, direction } as const;
    if (direction === 'install') return controls.send(order);
    controls.confirm({ heading: action,
      target: format.localOrder(format.selectedUnit(unit.key, unit.level), world.name) + (unit.own ? '' : ' · ' + unit.name),
      detail: direction === 'evict' ? copy.forcedHold + ' ' + format.physical(COMBAT.impoundHours,world.timeScale)
        : copy.withdrawWarning + ' ' + format.duration(hours,world.timeScale), order });
  }
  return <div className="def-stack">
    <button type="button" className={'def-btn ' + (direction === 'evict' ? 'def-danger' : 'def-gold')}
      disabled={controls.busy || !!reason} onClick={submit}>
      <Icon aria-hidden size={16} />{action}{direction !== 'evict' && ' · ' + format.orderTime(hours,world.timeScale)}
    </button>
    <Inactive reason={reason} />
  </div>;
}

export function freightReason(world: GroundWorld, unit: GroundVehicle, ship?: CombatShip, copy=english.copy) {
  if (!ship) return copy.noCarriers;
  if (world.siege) return copy.siegeHint;
  if (ship.engagement || ship.occupied) return copy.fitLock;
  if (unit.status !== 'cargo') {
    if (world.freight?.pickupPaused) return copy.portPaused;
    return unitStats(unit.key,unit.level).containers + ship.used > ship.containers ? copy.noContainers : null;
  }
  if (world.freight) {
    const stop = world.freight.delivery[unit.size];
    if (stop === 'full') return world.own ? copy.privateFull : copy.noSpace;
    return stop === 'paused' ? copy.portPaused : stop && copy.landDenied;
  }
  if (!world.own && !world.canInstall && !world.capacity.l && !world.capacity.m) return copy.landDenied;
  return storageReason(world, unit.size, copy);
}

function Freight({ unit, world, carriers, controls }: CommandProps & { carriers: CombatShip[] }) {
  const {copy, format}=useCombatText();
  const [picked, setPicked] = useState('');
  const load = unit.status !== 'cargo';
  const carrier = load ? carriers.find((s) => s.id === picked)
    ?? carriers.find((s) => !freightReason(world,unit,s,copy)) ?? carriers[0]
    : carriers.find((s) => s.id === unit.carrierId);
  const reason = freightReason(world,unit,carrier,copy);
  return <div className="def-card">
    <h3 className="def-kicker"><Boxes size={17} aria-hidden />{copy.loadDetails}</h3>
    {carrier && (load ? <label className="def-field">{copy.carrier}
      <select value={carrier.id} onChange={(e) => setPicked(e.target.value)}>
        {carriers.map((s) => <option value={s.id} key={s.id}>{format.transport(s.name,s.used,s.containers)}</option>)}
      </select>
    </label> : <div className="def-token">
      <HullArt ship={carrier} size={49} />{format.transport(carrier.name,carrier.used,carrier.containers)}
    </div>)}
    <button type="button" className="def-btn" disabled={controls.busy || !!reason} onClick={() => {
      if (!carrier) return;
      controls.send({ action: 'unit_transfer', bodyId: world.id, unitId: unit.id,
        shipId: carrier.id, direction: load ? 'load' : 'unload' });
    }}>
      {load ? <ArrowUpFromLine size={16} aria-hidden /> : <ArrowDownToLine size={16} aria-hidden />}
      {load ? copy.load : copy.unload}
    </button>
    <Inactive reason={reason} />
  </div>;
}

function GroundFire({ unit, world, controls }: CommandProps) {
  const {copy, format}=useCombatText();
  const lang=usePanelLanguage();
  const [picked, setPicked] = useState('');
  const candidates = firingBand(world,unit);
  const selected = picked ? candidates.find((s) => s.id === picked) : candidates.find((s) => !s.protected) ?? candidates[0];
  const reason = !unit.powered ? copy.noPower : unit.ammo?.power === 0 ? copy.noOre : world.sanctuary ? copy.safeWorld
    : !candidates.length ? copy.noVisitors : !selected ? copy.selectToFire : selected.protected ? copy.protectedTarget : null;
  return <div className="def-card">
    <h3 className="def-kicker"><Crosshair size={17} aria-hidden />{copy.unitFire}</h3>
    {!!candidates.length && <>
      <label className="def-field">{copy.deployedTarget}
        <select value={selected?.id ?? ''} onChange={(e) => setPicked(e.target.value)}>
          {!selected && <option value="">{copy.selectToFire}</option>}
          {candidates.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.ownerName}</option>)}
        </select>
      </label>
      {selected && <div className="def-token"><HullArt ship={selected} size={54} />
        {format.hull(selected)} · {placeTitle(contactCraft(selected), lang)}
      </div>}
    </>}
    <button type="button" className="def-btn def-danger" disabled={!!reason || controls.busy}
      onClick={() => {
        if (!selected) return;
        controls.confirm({ heading: copy.unitFire, detail: copy.attackCost,
          target: format.selectedUnit(unit.key, unit.level) + ' → ' + selected.name + ' · ' + selected.ownerName,
          order: { action: 'unit_fire', bodyId: world.id, unitId: unit.id, targetId: selected.id } });
      }}>
      <Crosshair size={17} aria-hidden />{copy.unitFire}
    </button>
    <Inactive reason={reason} />
  </div>;
}

export function VehicleCommands({ unit, world, carriers, controls, latest }: {
  unit?: GroundVehicle; world: GroundWorld; carriers: CombatShip[]; controls: Controls; latest?: CombatReport;
}) {
  const {copy, deployment}=useCombatText();
  const legends = bridgeLabels[usePanelLanguage()];
  const {setView}=useAppState();
  if (!unit) return <section className="def-lane def-right" aria-label={copy.detail}>
    <State title={copy.chooseUnit} icon={Shield}>{world.own ? copy.emptyGround : copy.guestHint}</State>
  </section>;
  const active = unit.status === 'installed';
  const holding = unit.status === 'impounded';
  return <section className="def-lane def-right" aria-label={copy.detail}>
    <UnitProfile kind={unit.key} level={unit.level} unit={unit} latest={latest} location={['installed','installing','returning','impounded'].includes(unit.status)?{id:world.id,terrain:world.terrain,posts:[unit.id],rate:world.timeScale}:undefined} />
    <div className="def-head">
      <strong>{deployment[unit.status]}</strong>
      {!unit.own ? <span>{unit.name}</span> : unit.status === 'stored' && <span>{unit.warehouse ? copy.warehouse : copy.groundBuffer}</span>}
      {active && <span className="def-chip" data-risk={!unit.powered || undefined}>
        {unit.powered ? copy.online : copy.offline}
      </span>}
    </div>
    {unit.transitionAt && <Deadline label={copy.transition} at={unit.transitionAt} />}
    {unit.serviceAt && <Deadline label={copy.serviceClock} at={unit.serviceAt} tone="violet" />}
    {unit.ammo && <AmmoReadout kind={unit.key} level={unit.level} ammo={unit.ammo} />}
    {holding && <Inactive reason={world.siege ? copy.timerPaused : copy.impounded} />}
    {!unit.own && <p className="def-hint">{copy.guestOnly}</p>}
    {unit.own&&unit.custody&&<button type="button" className="def-btn" onClick={()=>setView({kind:'registry',custody:true,drawer:'unit',subject:unit.id,world:world.id})}>
      {unit.custody==='sealed'?legends.sealed:legends.packing} {legends.inspectSeal}
    </button>}
    {!unit.custody&&(active || (unit.status === 'stored' && unit.own)) && <Deployment unit={unit} world={world} controls={controls} />}
    {!unit.custody && unit.own && ['cargo','stored','escrow'].includes(unit.status)
      && <Freight key={unit.id} unit={unit} world={world} controls={controls} carriers={carriers} />}
    {active && unit.own && world.canInstall && <>
      <GroundFire key={'fire-'+unit.id} unit={unit} world={world} controls={controls} />
      <StandingOrders key={'orders-'+unit.id} subject={{ unit, bodyId: world.id }} controls={controls} />
    </>}
  </section>;
}
