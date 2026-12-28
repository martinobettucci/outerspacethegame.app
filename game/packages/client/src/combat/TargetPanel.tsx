/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DESIGN_SYSTEM_APP.md §14.135 | docs/MANUAL_PLAN.md §10.118 */
import { landingRisk } from './descent';
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-12 | docs/COMBAT.md §§4–5/14/23 | docs/DAT.md §14.52 | docs/DESIGN_SYSTEM_APP.md §14.72 | docs/MANUAL_PLAN.md §10.51 */
/** @spec docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { Switch } from '../components/Hardware';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { useAppState } from '../state'
import {useLanguage} from '../i18n/session'
import { stamp } from '../watch/expeditionReadings'
import {ShieldAlert} from 'lucide-react'
import {useStrikeWing} from './WingCommands'
import { useEffect, useRef, useState } from 'react';
import { Crosshair, Globe2, Info, Orbit, Radar, Shield, Swords, Target } from 'lucide-react';
import {
  COMBAT, combatDistance, type CombatBoard, type CombatShip, type RaidWorld, type ShipContact,
} from '@atg/shared';
import { ResourceInline } from '../components/InventoryVisuals';
import { ShipHail } from '../diplomacy/EntryPoints.js';
import { approachBriefing } from './approachBriefing';
import { useCombatText } from './copy';

import { HullArt, Inactive, Meter, Readout, State, UnitArt, UnitName } from './Instruments';
import { GearLabel, gearKeys } from './Refit';
import { commandLock, contactLocks, planetLocks, strikeCandidates, raidChoice } from './tactics';
import type { Controls } from './useDefense';

export function ContactManifest({ contact }: { contact: ShipContact }) {
  const {copy, format}=useCombatText();
  const cargo = contact.manifest;
  const items = cargo && [...cargo.items, ...cargo.accessories, ...gearKeys(cargo.upgrades)];
  const stock = cargo && Object.entries(cargo.cargo).filter(([,n]) => n > 0);
  return <div className="def-stack">
    <div className="def-stats def-dual">
      <Readout label={copy.contactIntel}>{format.stationGrade(contact.tier)}</Readout>
      <Readout label={copy.telemetry}>{format.position(contact)}</Readout>
      {contact.heading !== undefined && <Readout label={copy.flight}>
        {contact.heading ? format.degree(contact.heading) : copy.noHeading}
      </Readout>}
      {contact.destination && <Readout label={copy.destination}>
        {format.position(contact.destination)}
      </Readout>}
    </div>
    {cargo && items && stock ? <>
      <Readout label={copy.integrity} tone={cargo.hp < cargo.maxHp / 3 ? 'risk' : 'cold'}>
        {format.integrity(cargo.hp, cargo.maxHp)}
      </Readout>
      <Meter label={copy.integrity} current={cargo.hp} max={cargo.maxHp} />
      {cargo.harvesting && <p className="def-hint">{copy.harvesting}</p>}
      <details className="def-fold">
        <summary>{copy.manifest}</summary>
        <div className="def-stack">
          {!items.length && !stock.length && !cargo.units.length && !cargo.hulls?.length && <p className="def-hint">{copy.emptyHold}</p>}
          {stock.map(([resource, amount]) =>
            <ResourceInline key={resource} resource={resource} amount={amount} suffix=" T" size={30} />)}
          {cargo.units.map(({ key, level }, i) => <div key={i} className="def-token">
            <UnitArt kind={key} level={level} size={44} /><UnitName kind={key} level={level} />
          </div>)}
          {cargo.hulls?.map((hull, i) => <div key={i} className="def-token">
            <HullArt ship={hull} size={44} />{format.hull(hull)}
          </div>)}
          {cargo.items.map((key,i) => <GearLabel key={i} itemKey={key} />)}
          {(cargo.accessories.length > 0 || !!gearKeys(cargo.upgrades).length) && <h4>{copy.shipFit}</h4>}
          {[...cargo.accessories,...gearKeys(cargo.upgrades)].map((key,i) => <GearLabel key={key+i} itemKey={key} installed />)}
        </div>
      </details>
    </> : <p className="def-hint"><Info size={15} aria-hidden />{copy.manifestUnknown}</p>}
  </div>;
}

function Group({ lead, others, included, setIncluded }: {
  lead: CombatShip; others: CombatShip[]; included: Set<string>; setIncluded: (ids: Set<string>) => void;
}) {
  const {copy, format}=useCombatText();
  if (!others.length) return null;
  const size = others.filter((s) => included.has(s.id)).length + 1;
  return <details className="def-fold">
    <summary>{copy.group} · {format.selected(size)}</summary>
    <div className="def-stack">
      <small>{format.lead(lead.name)}</small>
      {others.map((s) => <label key={s.id} className="def-check">
        <Switch checked={included.has(s.id)} onChange={(e) => {
          const next = new Set(included);
          if (e.target.checked) next.add(s.id);
          else next.delete(s.id);
          setIncluded(next);
        }} />
        <HullArt ship={s} size={42} />{s.name}
      </label>)}
    </div>
  </details>;
}

function useGroup(board: CombatBoard, ship: CombatShip, target: RaidWorld | ShipContact, reason?:string|null) {
  const fleet=board.ships;
  const wing=useStrikeWing(board,ship,target);
  const [included, setIncluded] = useState(new Set<string>());
  const others = strikeCandidates(fleet, ship, target);
  const ships = [ship, ...others.filter((s) => included.has(s.id))];
  return {
    shipIds: wing?.selected ? wing.shipIds : ships.map((s) => s.id),
    names: wing?.selected ? wing.names : ships.map((s) => s.name).join(', '),
    group:wing?.selected,
    blocked:wing?.selected?wing.unavailable:!!reason,
    menu:<>{wing?.menu}{!wing?.selected&&(!reason
      ? <Group lead={ship} others={others} included={included} setIncluded={setIncluded} />
      : <Inactive reason={reason}/>)}</>,
  };
}

function EngageContact({ board, ship, contact, controls }: {
  board: CombatBoard; ship: CombatShip; contact: ShipContact; controls: Controls;
}) {
  const {copy, format}=useCombatText();
  const { fire, board: lock } = contactLocks(ship, contact,{copy,format});
  const { shipIds, names, menu, group, blocked } = useGroup(board, ship, contact, fire);
  const target = contact.name + ' · ' + contact.ownerName;
  return <div className="def-stack">
    {menu}
    <div className="def-actions">
      <button type="button" className="def-btn def-danger" disabled={controls.busy || blocked}
        onClick={() => controls.confirm({ heading: copy.engage, target: names + ' → ' + target,
          detail: copy.attackCost + ' ' + format.pulse(board.timeScale), order: { action: 'attack', shipIds, ...(group && {group}), targetId: contact.id } })}>
        <Crosshair size={17} aria-hidden />{copy.engage}
      </button>
      <button type="button" className="def-btn" disabled={controls.busy || !!lock}
        onClick={() => controls.confirm({ heading: copy.board, target: ship.name + ' → ' + target,
          detail: copy.boardCost + ' ' + format.physical(COMBAT.boardingHours,board.timeScale),
          order: { action: 'board', shipId: ship.id, targetId: contact.id } })}>
        <Orbit size={17} aria-hidden />{copy.board}
      </button>
    </div>
    {!fire && <Inactive reason={lock} />}
  </div>;
}

function Approach({text:t}:{text:ReturnType<typeof approachBriefing>}){
  return <details className="def-approach">
    <summary><Radar size={15} aria-hidden />{t.summary}</summary>
    <dl>
      <dt><Orbit size={14} aria-hidden />{t.orbit}</dt>
      <dd>{t.duel}</dd>
      <dt><Shield size={14} aria-hidden />{t.overflight}</dt>
      <dd>{t.first}</dd>
      <dt><Crosshair size={14} aria-hidden />{t.volley}</dt>
      <dd>{t.reply}</dd>
    </dl>
  </details>;
}

function SiegeOrders({ planet, board, ship, controls }: {
  planet: RaidWorld; board: CombatBoard; ship: CombatShip; controls: Controls;
}) {
  const {copy, format}=useCombatText();
  const [focus, setFocus] = useState('');
  const {chosen,lost}=raidChoice(planet,focus);
  const fr=useLanguage()==='fr';
  const brief = approachBriefing(fr,!!chosen);
  const locks = planetLocks(planet, fr ? 'fr' : 'en');
  const reason = commandLock(ship,{copy,format}) ?? locks.raid;
  const { shipIds, names, menu, group, blocked } = useGroup(board,ship,planet,reason);
  const lock = reason ?? locks.occupy ?? (ship.size !== 'm' ? copy.mediumOnly
    : !board.militaryAuthority ? copy.authority : null);
  const risk = landingRisk(fr, ship);
  const target = planet.name + ' · ' + planet.ownerName;
  return <div className="def-stack">
    <div className="def-subject">
      <Globe2 size={37} aria-hidden />
      <div><h3>{planet.name}</h3><span>{planet.ownerName}</span></div>
    </div>
    <div className="def-card">
      <h3 className="def-kicker"><Target size={17} aria-hidden />{copy.raid}</h3>
      <Approach text={brief} />
      {!lost&&<p className="def-hint" aria-live="polite">{brief.objective}</p>}
      {(!!planet.buildings?.length||lost) && <label className="def-field">
        {copy.selectBuilding}
        <select value={focus} onChange={(e) => setFocus(e.target.value)}>
          {lost&&<option disabled value={focus}>{fr?'Cible perdue':'Target lost'}</option>}
          <option value="">{copy.noBuildingFocus}</option>
          {planet.buildings?.map((b, n) => <option value={b.id} key={b.id}>
            {format.ordinal(n + 1)} · {format.grade(format.titleCase(b.key), b.level)}
          </option>)}
        </select>
      </label>}
      {lost&&<Inactive reason={fr?'La cible a disparu. Confirmez un nouveau choix.':'Target lost. Choose an objective again.'}/>}
      {menu}
      <button type="button" className="def-btn def-danger" disabled={lost || blocked || controls.busy}
        onClick={() => controls.confirm({ heading: copy.raid, target: names + ' → ' + target
          + (chosen ? ' · ' + format.grade(format.titleCase(chosen.key),chosen.level) : ''),
          detail: brief.objective + ' ' + brief.commitment + ' ' + copy.startsWar + ' ' + format.pulse(board.timeScale),
          order: { action: 'raid', shipIds, ...(group && {group}), bodyId: planet.id, ...(chosen && { buildingId: chosen.id }) } })}>
        <Crosshair size={17} aria-hidden />{copy.raid}
      </button>
    </div>
    <div className="def-card">
      <h3 className="def-kicker"><Globe2 size={17} aria-hidden />{copy.occupy}</h3>
      <p className="def-hint">{copy.conquestRule}</p>
      {risk && <p className="def-hint" aria-live="polite">{risk}</p>}
      <button type="button" className="def-btn def-danger" disabled={!!lock || controls.busy}
        onClick={() => controls.confirm({ heading: copy.occupy, target: ship.name + ' → ' + target,
          detail: risk + ' ' + copy.occupationCost + ' ' + copy.startsWar + ' ' + format.physical(COMBAT.occupationHours,board.timeScale),
          order: { action: 'occupy', shipId: ship.id, bodyId: planet.id } })}>
        <Swords size={17} aria-hidden />{copy.occupy}
      </button>
      <Inactive reason={lock} />
    </div>
  </div>;
}

function HostileOrder({target,shipId}:{target:ShipContact;shipId?:string}){
 const {setView}=useAppState()
 const lang=useLanguage()
 const fr=lang==='fr'
 const evidence=target.hostile!
 return <div className="wing-hostile">
   <strong><ShieldAlert size={17}/> Hostile · {evidence.victim}</strong>
   <small>{fr?'Attaque observée le ':'Attack observed '}{stamp(evidence.observedAt,lang)}</small>
   <button type="button" disabled={target.protected} onClick={()=>setView({kind:'galaxy',fleet:true,formations:true,shipId,vengeance:evidence.sightingId})}>
    <Crosshair size={15}/> Vengeance
   </button>
 </div>
}

// The disclosure can sit at the foot of the scrollable contact column.
function revealAttribution({ currentTarget }: { currentTarget: HTMLDetailsElement }) {
  if (currentTarget.open) currentTarget.querySelector('.def-readout')?.scrollIntoView({ block: 'nearest' });
}

export function TargetPanel({ board, ship, contacts, selected, select, ground, openGround, controls, jump }: {
  jump?: string;
  board: CombatBoard; ship?: CombatShip; contacts: ShipContact[]; selected?: ShipContact;
  select: (id: string) => void; ground: boolean; openGround: (value: boolean) => void; controls: Controls;
}) {
  const {copy, format}=useCombatText();
  const planet = ship?.status === 'hovering' && board.targets.find((p) => p.id === ship?.bodyId);
  const lane = useRef<HTMLElement>(null);
  const subject = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (jump) (subject.current ?? lane.current)?.focus();
  }, [jump]);
  return <section ref={lane} tabIndex={-1} className="def-lane def-right" aria-label={copy.signal}>
    <div className="def-pills def-toggle" role="group" aria-label={copy.signal}>
      <button type="button" className="def-btn" aria-pressed={!ground} onClick={() => openGround(false)}>
        <Radar size={17} aria-hidden />{copy.ships} <b>{contacts.length}</b>
      </button>
      <button type="button" className="def-btn" aria-pressed={ground} onClick={() => openGround(true)}>
        <Globe2 size={17} aria-hidden />{copy.ground}{planet && <b>1</b>}
      </button>
    </div>
    {ground ? ship && planet
      ? <SiegeOrders key={ship.id + planet.id} board={board} ship={ship} planet={planet} controls={controls} />
      : <State title={copy.noPlanet} icon={Globe2}>{copy.noPlanetHint}</State>
      : <>
        {contacts.length ? <div className="def-index" role="group" aria-label={copy.detected}>
          {contacts.map((c) => <button key={c.id} type="button" className="def-choice"
            aria-pressed={selected?.id === c.id} onClick={() => select(c.id)}>
            <HullArt ship={c} size={52} />
            <span className="def-ident"><strong>{c.name}</strong>
              <small>{c.ownerName}</small>{c.hostile&&<small className="wing-mark"><ShieldAlert size={13}/> Hostile</small>}</span>
            <span className="def-end">{c.protected && <Shield size={15} aria-label={copy.protected} />}
              {ship && format.distance(combatDistance(ship,c))}</span>
          </button>)}
        </div> : <State title={copy.noContacts} icon={Radar}>{copy.noContactsHint}</State>}
        {selected ? <>
          <div ref={subject} tabIndex={-1} className="def-subject">
            <HullArt ship={selected} size={74} />
            <div><h3>{selected.name}</h3><span>{selected.ownerName}</span>
              <small>{format.hull(selected)} · {format.titleCase(selected.status)}</small></div>
          </div>
          {selected.hostile&&<HostileOrder target={selected} shipId={ship?.id}/>}
          <ShipHail shipId={selected.id} />
          {ship && <EngageContact key={selected.id + ship.id} board={board} ship={ship}
            contact={selected} controls={controls} />}
          <ContactManifest contact={selected} />
        </> : !!contacts.length && <State title={copy.noTarget} icon={Target}>{copy.sightLost}</State>}
      </>}
    {board.harvesting.length > 0 && <details className="def-fold" onToggle={revealAttribution}>
      <summary>{copy.harvest} · {board.harvesting.length}</summary>
      {board.harvesting.map((site, i) => (
        <Readout key={i} label={site.shipName + ' · ' + site.ownerName}>
          {site.starName} · {format.position(site)}
        </Readout>
      ))}
    </details>}
    {board.dumping.length > 0 && <details className="def-fold" onToggle={revealAttribution}>
      <summary>{copy.dump} · {board.dumping.length}</summary>
      {board.dumping.map((field,i) => <Readout key={i} label={field.ownerName}>{format.position(field)}</Readout>)}
    </details>}
  </section>;
}
