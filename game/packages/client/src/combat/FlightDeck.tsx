/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import {hullSound} from '../audio/locations'
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { useEffect, useRef, useState } from 'react';
import {
  Anchor, ArrowUpRight, Camera, ChevronRight, Crosshair, Fuel, Gauge, Navigation, Radar,
  Search, Shield, ShieldAlert, SkipBack, SlidersHorizontal, Swords, Users, Wrench, X,
} from 'lucide-react';
import { combatDistance, type CombatBoard, type CombatShip, type ShipContact } from '@atg/shared';
import { useAudio } from '../audio/useAudio';
import type { Actor } from '../audio/listeningDesk';
import { useAppState } from '../state';
import { useCombatText } from './copy';

import { EncounterStage } from './EncounterStage';
import { liveEncounter,orbitalEncounter } from './encounter';
import { Deadline, HullArt, Inactive, Meter, Readout, State } from './Instruments';
import { Refit } from './Refit';
import { Scope } from './Scope';
import { StandingOrders } from './StandingOrders';
import { TargetPanel } from './TargetPanel';
import { combatCraft, placeTitle } from '../scenes/whereabouts';
import { useLanguage } from '../i18n/session';
import type { Controls } from './useDefense';

export function ShipRoster({ ships, selected, choose }: {
  ships: CombatShip[]; selected?: CombatShip; choose: (ship: CombatShip) => void;
}) {
  const {format, copy}=useCombatText();
  const [query, setQuery] = useState('');
  const lang = useLanguage();
  const fleet = ships.map(combatCraft);
  const place = (ship: CombatShip) => placeTitle(combatCraft(ship), lang, fleet);
  const matching = ships.filter((ship) => (ship.name + ' ' + format.hull(ship) + ' ' + place(ship))
    .toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="def-lane def-roster" aria-label={copy.fleet}>
    <h2 className="def-kicker"><Navigation size={17} aria-hidden />{copy.fleet} <b>{ships.length}</b></h2>
    {(ships.length > 5 || query) && <div className="def-search">
      <Search size={16} aria-hidden />
      <input type="text" aria-label={copy.search} placeholder={copy.search}
        value={query} onChange={(e) => setQuery(e.target.value)} />
      {query && <button aria-label={copy.clearSearch} className="def-btn def-icon" type="button" onClick={() => setQuery('')}>
        <X aria-hidden size={16} />
      </button>}
    </div>}
    {!matching.length && <State title={ships.length ? copy.noShip : copy.noFleet} icon={Navigation} />}
    {matching.map((ship) => <button type="button" key={ship.id} className="def-choice"
      aria-pressed={selected?.id === ship.id} onClick={() => choose(ship)}>
      <HullArt ship={ship} size={65} />
      <span className="def-ident">
        <strong>{ship.name}</strong>
        <small>{format.hull(ship)}</small>
        <Meter current={ship.hp} max={ship.maxHp} label={copy.integrity} />
        {ship.engagement ? <em data-risk>{copy.active} · {format.ordinal(ship.engagement.round)}</em>
          : <em>{place(ship)}</em>}
      </span>
      {ship.anchored ? <Anchor size={15} aria-label={copy.anchored} />
        : ship.protected ? <Shield size={15} aria-label={copy.protected} />
          : <ChevronRight size={15} aria-hidden />}
    </button>)}
  </section>;
}

export function Engagement({ ship, controls, scale }: { ship:CombatShip; controls:Controls; scale:number }) {
  const {copy, format}=useCombatText();
  const battle = ship.engagement;
  if (!battle) return null;
  return <div className="def-card" data-engaged>
    <div className="def-head">
      <h3 className="def-kicker"><Swords size={16} aria-hidden />{copy.round} {format.ordinal(battle.round)}</h3>
      <strong>{battle.target}</strong>
      <Deadline at={battle.nextAt} label={copy.nextRound} tone="danger" />
    </div>
    {battle.mode === 'duel' ? <>
      <p className="def-hint">{copy.lock} {format.pulse(scale)}</p>
      <button type="button" className="def-btn" disabled={controls.busy || battle.retreating}
        onClick={() => controls.send({ action: 'retreat', shipId: ship.id })}>
        <SkipBack size={16} aria-hidden />{battle.retreating ? copy.retreatSet : copy.retreat}
      </button>
    </> : <p className="def-hint">{copy.siegeLock}</p>}
  </div>;
}

export function ShipReadings({ ship }: { ship: CombatShip }) {
  const {copy, format}=useCombatText();
  const armed = ship.category === 'combat';
  return <div className="def-stack">
    <div className="def-stats def-triple">
      <Readout label={copy.fuel} icon={Fuel} tone={ship.fuel > 0 ? undefined : 'risk'}>{format.fuel(ship.fuel)}</Readout>
      <Readout label={copy.crew} icon={Users}>{format.minimumCrew(ship)}</Readout>
      <Readout label={copy.speed} icon={Gauge}>{format.speed(ship.stats.speed)}</Readout>
      {armed && <>
        <Readout label={copy.air} icon={Crosshair} tone="warm">{format.numeric(ship.stats.air)}</Readout>
        <Readout label={copy.groundFire} icon={Swords} tone="warm">{format.numeric(ship.stats.ground)}</Readout>
        <Readout label={copy.armor} icon={Shield}>{format.pct(ship.stats.mitigation)}</Readout>
      </>}
    </div>
    {armed && ship.size === 's' && <p className="def-hint" data-risk={!ship.stats.externalObs || undefined}>
      <Radar size={16} aria-hidden />{ship.stats.externalObs ? copy.supported : copy.fighterPenalty}
    </p>}
    <Inactive reason={ship.anchored ? copy.anchored : null} />
  </div>;
}

function FlightProfile({ board, ship, contacts, selected, select, controls,ground }: {
  ground:boolean;
  board: CombatBoard; ship: CombatShip; contacts: ShipContact[]; selected?: ShipContact;
  select: (id: string) => void; controls: Controls;
}) {
  const {copy, format, postures}=useCombatText();
  const [mode, setPanel] = useState<'encounter' | 'scope' | 'orders' | 'fit'>();
  const world = ground ? board.targets.find(p=>p.id===ship.bodyId) : undefined
  const panel = mode ?? (selected||ground ? 'encounter' : 'scope');
  const { setView } = useAppState();
  const ShieldIcon = ship.protected ? Shield : ShieldAlert;
  return <section className="def-lane def-cockpit" aria-label={copy.selection}>
    <div className="def-head">
      <div className="def-subject">
        <HullArt ship={ship} size={76} />
        <div>
          <h2>{ship.name}</h2>
          <small>{format.position(ship)}</small>
          <span className="def-pulse">
            <ShieldIcon size={15} aria-hidden />{ship.protected ? copy.protected : copy.unprotected}
          </span>
        </div>
      </div>
      <button type="button" className="def-btn" onClick={() => setView({ kind: 'galaxy', fleet: true, shipId: ship.id })}>
        {copy.inspect}<ArrowUpRight size={17} aria-hidden />
      </button>
    </div>
    <div className="def-hull">
      <span>{format.integrity(ship.hp, ship.maxHp)}</span>
      <Meter current={ship.hp} max={ship.maxHp} label={copy.integrity} />
    </div>
    <Engagement ship={ship} controls={controls} scale={board.timeScale} />
    <div className="def-pills def-toggle" role="group" aria-label={copy.armament}>
      <button type="button" className="def-btn" aria-pressed={panel === 'encounter'} onClick={() => setPanel('encounter')}>
        <Camera size={16} aria-hidden />{copy.encounter}
      </button>
      <button type="button" className="def-btn" aria-pressed={panel === 'scope'} onClick={() => setPanel('scope')}>
        <Radar size={16} aria-hidden />{copy.scope}
      </button>
      <button type="button" className="def-btn" aria-pressed={panel === 'orders'} onClick={() => setPanel('orders')}>
        <SlidersHorizontal size={16} aria-hidden />{copy.watch}
      </button>
      <button type="button" className="def-btn" aria-pressed={panel === 'fit'} onClick={() => setPanel('fit')}>
        <Wrench size={16} aria-hidden />{ship.refit ? copy.refit : copy.setup}
      </button>
    </div>
    {panel === 'orders' ? <StandingOrders subject={{ ship }} controls={controls} />
      : panel === 'fit' ? <Refit ship={ship} controls={controls} scale={board.timeScale}
        siege={board.worlds.some((w) => w.id === ship.bodyId && w.siege)} />
      : <>
        {panel === 'scope' ? <Scope ship={ship} contacts={contacts} selected={selected} select={select} />
          : <EncounterStage shot={ground?orbitalEncounter(ship,world,board.timeScale):liveEncounter(ship,selected,board.latestSalvo,contacts)} />}
        <div className="def-head">
          <span className="def-pulse"><Radar size={16} aria-hidden />{format.hull(ship)}</span>
          <span className="def-mono">{ship.category === 'combat' ? postures[ship.posture]
            : ship.evade ? copy.automatic : postures.hold}</span>
        </div>
        <ShipReadings ship={ship} />
        {panel === 'scope' && !!contacts.length && <p className="def-hint">{copy.radarHint}</p>}
      </>}
  </section>;
}

export function FlightDeck({ board, shipId, controls }: {
  board: CombatBoard; shipId?: string; controls: Controls;
}) {
  const {copy}=useCombatText();
  const { manager } = useAudio();
  const { view, setView } = useAppState();
  const heard=useRef(board.latestSalvo?.id)
  useEffect(()=>{
    const salvo=board.latestSalvo
    if(!salvo||salvo.id===heard.current)return
    heard.current=salvo.id
    if(!document.hidden&&Date.now()-salvo.eventAt<25000)manager.action.pulse('battle')
  },[manager,board.latestSalvo])
  useEffect(()=>{
    const key={}
    const cast=new Map<string,Actor>()
    for(const s of board.ships){
      const actor=hullSound({hullCategory:s.category,hullSize:s.size})
      if(actor)cast.set(s.id,{actor,voice:s.voice})
    }
    manager.listener.register(key,cast)
    return ()=>manager.listener.clear(key)
  },[board.ships,manager])
  const ship = board.ships.find((s) => s.id === shipId) ?? board.ships[0];
  const jump = view.kind === 'combat' ? view.contactId : undefined;
  const [id, setId] = useState<string | undefined>(jump);
  const [ground, openGround] = useState(false);
  const contacts = [...board.contacts].sort((a,b) => (ship ? combatDistance(ship, a) - combatDistance(ship, b) : 0)
    || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const selected = id ? contacts.find((s) => s.id === id) : contacts[0];
  function select(contactId: string) {
    openGround(false);
    setId(contactId);
  }
  function choose(candidate: CombatShip) {
    if (candidate.size && candidate.category !== 'personal' && candidate.category !== 'probe') {
      manager.playSelection(`${candidate.category}_${candidate.size}`, candidate.voice);
    }else if(candidate.category==='personal'||candidate.category==='probe')manager.respond(candidate.category,'select')
    if (view.kind === 'combat') setView({ ...view, shipId: candidate.id });
  }
  return <div className="def-grid">
    <ShipRoster ships={board.ships} selected={ship} choose={choose} />
    {ship ? <FlightProfile key={ground?'orbit':'fleet'} ground={ground} board={board} ship={ship} contacts={contacts}
      selected={selected} select={select} controls={controls} />
      : <section className="def-lane def-cockpit"><State title={copy.chooseShip}>{copy.noFleet}</State></section>}
    <TargetPanel jump={jump} board={board} ship={ship} contacts={contacts} selected={selected}
      select={select} ground={ground} openGround={openGround} controls={controls} />
  </div>;
}
