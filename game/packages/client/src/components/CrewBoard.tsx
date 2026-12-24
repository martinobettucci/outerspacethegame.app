/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, ChevronRight, Radio, UserPlus, Users, X } from 'lucide-react';
import {
  CLAIM_RADIUS_PC, MIN_CREW, isGovernorGrade, settlerTripRisk, type HullSize, type Rarity,
} from '@atg/shared';
import { api, type ShipView } from '../api';
import { useAppState } from '../state';
import { CrewPortrait } from './CrewPortrait';
import { displayKey } from './InventoryVisuals';
import { useDialogFocus } from './useDialogFocus';
import { Indicator } from './Hardware';

type Person = Awaited<ReturnType<typeof api.npcs>>['npcs'][number];

export function duty(ship: ShipView) {
  return !ship.hullSize || ['personal','probe'].includes(ship.hullCategory)
    ? 0 : MIN_CREW[ship.hullSize as HullSize] ?? 0;
}

function clearForRelief(ship: ShipView) {
  return !ship.dockedBodyId && !ship.followShipId && !ship.transfer && !ship.anchoredProbeId &&
    !ship.claimingTargetId && !ship.installingItem && !ship.harvestingStarId && !ship.morphingShield;
}

export function reliefEscorts(ship: ShipView, fleet: ShipView[]) {
  if (!clearForRelief(ship) || !['idle','hovering','stranded'].includes(ship.status)) return [];
  return fleet.flatMap(other => {
    if (other.id === ship.id || other.hullCategory === 'probe' || !clearForRelief(other) ||
      !['idle','hovering'].includes(other.status) || duty(other) > other.crewCount) return [];
    const distance = Math.hypot(ship.x-other.x, ship.y-other.y);
    return distance <= CLAIM_RADIUS_PC ? [{ship:other, distance}] : [];
  }).sort((a,b) => a.distance - b.distance || a.ship.id.localeCompare(b.ship.id));
}
const tag = (id: string) => id.slice(0,6).toUpperCase();
const riskRoll = (n: Person) => n.role === 'pilot' ? n.statRolls.settler_risk_reduction ?? 0 : 0;
const percent = (x:number) => Number((100*x).toFixed(2))+'%';

function Identity({ person }: { person: Person }) {
  return <>
    <CrewPortrait {...person} size={67}/>
    <span className="crew-profile">
      <strong>{displayKey(person.role)} <small>#{tag(person.id)}</small></strong>
      <span>{displayKey(person.people)} · {displayKey(person.rarity)}</span>
      {Object.keys(person.statRolls).length > 0 && <span className="crew-bonus">
        {Object.entries(person.statRolls).map(([key,v]) =>
          key === 'settler_risk_reduction' ? 'Trip risk −'+percent(v) :
            displayKey(key)+' +'+percent(v)).join(' · ')}
      </span>}
    </span>
  </>;
}

type Team = { ship: ShipView; fleet: ShipView[]; refresh: () => void };
function Roster({ship, fleet, refresh, close}: Team & {close: () => void}) {
  const {me,setView} = useAppState();
  const [roster,setRoster] = useState<Person[] | null>(null);
  const [pick,setPick] = useState('');
  const [escortId,setEscort] = useState('');
  const [updating,setUpdating] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const focus = useDialogFocus(close);
  useEffect(()=>{
    let active=true;
    void api.npcs().then(({npcs})=>{
      if (active) setRoster(npcs);
    }).catch(()=>{
      if (active) setError('No roster signal. Reconnect to check who is available.');
    });
    return ()=>{active=false};
  },[attempt,ship.crewCount]);

  const complement=duty(ship);
  const support=reliefEscorts(ship,fleet);
  const home=me?.planets.find(p=>p.id===ship.hoverBodyId);
  const host=fleet.find(s=>s.id===ship.followShipId && s.crusader);
  const aboardCarrier=!!host && ['idle','hovering'].includes(host.status) &&
    ['docked','hovering'].includes(ship.status);
  const port=aboardCarrier || Boolean(ship.dockedBodyId && ['docked','warehoused'].includes(ship.status)) ||
    Boolean(ship.crusader && ship.status==='hovering' && home);
  const escort=port?undefined:support.find(s=>s.ship.id===escortId)??support[0];
  const aboard=roster?.filter(n=>n.boundHostType==='ship' && n.boundHostId===ship.id)??[];
  const free=roster?.filter(n=>!n.boundHostId)??[];
  const selected=free.find(n=>n.id===pick);
  const occupied=roster?aboard.length:ship.crewCount;
  const full=occupied>=complement;
  const risk=settlerTripRisk(aboard.map(riskRoll));
  const prospective=selected?settlerTripRisk([...aboard,selected].map(riskRoll)):risk;
  const blocked=ship.anchoredProbeId || ship.transfer ? 'Disconnect the fuel line first.' :
    ship.installingItem || ship.morphingShield ? 'Wait for the refit to finish.' :
    ship.followShipId && !aboardCarrier ? 'Wait for the carrier to stop and resume service.' :
    host && (host.transfer || host.anchoredProbeId || host.installingItem || host.morphingShield ||
      host.claimingTargetId || host.harvestingStarId) ? 'Carrier busy. Finish the current operation before assigning crew.' :
    ship.status==='transit' ? 'Wait for arrival to send relief.' :
    ship.status==='colonizing' ? 'The settlement team is already at work.' :
    ship.claimingTargetId || ship.harvestingStarId ? 'End the current operation before sending relief.' :
    !port && !escort ? 'Dock or bring a crewed ship within '+CLAIM_RADIUS_PC+' pc. Both must be stationary and independent.' : '';

  async function assign() {
    if (!selected || full || blocked || updating) return;
    setUpdating(true);
    setError(''); setMessage('');
    try {
      await api.assignCrew(ship.id,selected.id,escort?.ship.id);
      setMessage(displayKey(selected.role)+' #'+tag(selected.id)+' is aboard '+ship.name+'.');
      setRoster(people=>people?.map(p=>p.id===selected.id
        ? {...p,boundHostType:'ship',boundHostId:ship.id} : p)??null);
      setPick('');
      setAttempt(n=>n+1);
      refresh();
      focus.current?.querySelector('button')?.focus();
    } catch (e) {
      setError((e as Error).message || 'Unable to transfer crew.');
      refresh();
    } finally {setUpdating(false)}
  }

  return createPortal(<div className="crew-overlay" onMouseDown={e=>{if(e.target===e.currentTarget) close()}}>
    <div className="crew-board" role="dialog" aria-modal="true" tabIndex={-1}
      aria-label={'Crew manifest for '+ship.name} ref={focus}>
      <header>
        <div><Users size={24}/><div>
          <small>Personnel · {displayKey(ship.status)}{host && ' · '+host.name}</small>
          <h2>{ship.name}</h2>
        </div></div>
        <div className="crew-signal" data-ok={full}>
          <Indicator on={full}/> {occupied} / {complement} aboard
        </div>
        <button type="button" aria-label="Close crew manifest" onClick={close}><X size={20}/></button>
      </header>
      <div className="crew-columns">
        <section>
          <h3>On duty <span>{ship.hullCategory} {ship.hullSize?.toUpperCase()}</span></h3>
          {!roster && !error && <p>Requesting manifest…</p>}
          {roster && <div className="crew-list">
            {aboard.map(person=><div key={person.id} className="crew-ticket"><Identity person={person}/></div>)}
            {Array.from({ length: Math.max(0,complement-occupied) },(_,i)=>
              <div key={i} className="crew-vacancy"><Users size={20}/> Seat {occupied+i+1} vacant</div>)}
          </div>}
          {ship.hullCategory==='civil'&&<p className="crew-estimate">
            Settler risk per journey <b>{percent(risk)}{prospective!==risk?' → '+percent(prospective):''}</b>
            <small>Before local modifiers and previous losses on this route.</small>
          </p>}
          <p>Any profession can fill a seat. Store the ship in a warehouse to release its crew.</p>
        </section>
        <section>
          <h3>Available <span>{roster?free.length:'—'}</span></h3>
          {roster && !full && !blocked && !port && escort && <label>Relief escort
            <select value={escort.ship.id} onChange={e=>setEscort(e.target.value)}>
              {support.map(({ship:s,distance})=><option key={s.id} value={s.id}>
                {s.name} · {distance.toFixed(2)} pc
              </option>)}
            </select>
          </label>}
          {full && <p className="crew-issue"><Radio size={21}/> All stations staffed</p>}
          {!full && blocked && <p className="crew-issue" data-alert>{blocked}</p>}
          {roster && free.length>0 && <div className="crew-list">
            {free.map(person=><button type="button" key={person.id} aria-pressed={pick===person.id}
              className="crew-ticket" disabled={updating || !!blocked || full} onClick={()=>{
                setPick(person.id);setError('');setMessage('');
              }}>
              <Identity person={person}/><ChevronRight size={17}/>
            </button>)}
          </div>}
          {roster && !full && !free.length && <p>No unassigned crew. Check Recruitment for pod prices and eligibility.</p>}
          {selected && !full && !blocked && <p className="crew-confirm">
            Assign {displayKey(selected.role)} #{tag(selected.id)} to {ship.name}?
            {isGovernorGrade(selected.rarity as Rarity) && ' This officer also qualifies to govern a colony.'}
            {' '}The assignment lasts until storage or settlement.
          </p>}
        </section>
      </div>
      {(error || message) && <div className="crew-response" role={error?'alert':'status'}>{error||message}
        {error && <button type="button" onClick={()=>{setError('');setAttempt(x=>x+1);refresh()}}>Reconnect</button>}
      </div>}
      <footer>
        <button type="button" disabled={updating} onClick={()=>{
          setView({kind:'market',tab:'recruit',returnShipId:ship.id});
        }}><UserPlus size={18}/> Recruitment</button>
        {!full && <button type="button" className="crew-send" disabled={!selected || !!blocked || updating}
          onClick={()=>void assign()}><ArrowLeftRight size={18}/>
          {updating?'Assigning…':escort?'Send relief':'Assign crew'}</button>}
        {full && <button type="button" className="crew-send" onClick={close}>Return to ship</button>}
      </footer>
    </div>
  </div>,document.body);
}

export function CrewBoard(props:Team) {
  const [open,setOpen]=useState(false);
  const required=duty(props.ship);
  if (!required || props.ship.custody) return null;
  return <>
    <button type="button" className="crew-trigger" aria-haspopup="dialog" data-short={props.ship.crewCount<required}
      onClick={()=>setOpen(true)}>
      <Users size={17}/> Crew manifest <span>{props.ship.crewCount}/{required}</span>
    </button>
    {open && <Roster {...props} close={()=>setOpen(false)}/>}
  </>;
}
