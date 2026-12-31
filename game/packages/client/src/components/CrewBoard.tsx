/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109, §14.106 | docs/DAT.md §14.93 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { placeWord } from '../scenes/whereabouts';
import { term } from '../i18n/catalogue';
import { readCrew, tellCrew, type CrewNotice } from './crewNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, ChevronRight, Radio, UserPlus, Users, X } from 'lucide-react';
import {
  CLAIM_RADIUS_PC, MIN_CREW, characterTerm, characterTitle, isGovernorGrade, percentSign, settlerTripRisk, type HullSize, type Rarity,
} from '@atg/shared';
import { api, type ShipView } from '../api';
import { useAppState } from '../state';
import { CrewPortrait } from './CrewPortrait';
import { useAudio } from '../audio/useAudio';
import { useDialogFocus } from './useDialogFocus';
import { readyCrew } from '../watch/crewReserves';
import { Indicator } from './Hardware';
import { SpecialityLines } from './SpecialityLines';
import { routeValue } from '../i18n/issuedNames';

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
      !['idle','hovering'].includes(other.status) || duty(other) > readyCrew(other)) return [];
    const distance = Math.hypot(ship.x-other.x, ship.y-other.y);
    return distance <= CLAIM_RADIUS_PC ? [{ship:other, distance}] : [];
  }).sort((a,b) => a.distance - b.distance || a.ship.id.localeCompare(b.ship.id));
}
const tag = (id: string) => id.slice(0,6).toUpperCase();
// A forged pilot asleep counts for nothing, as at the arrival.
const riskRoll = (ship: ShipView) => (n: Person) => n.role === 'pilot' && !(n.people === 'forged' && ship.survival.standby)
  ? n.statRolls.settler_risk_reduction ?? 0 : 0;
const percent = (x:number, lang:'en'|'fr') => routeValue(Number((100*x).toFixed(2)), lang)+percentSign(lang);

function Identity({ person, asleep }: { person: Person; asleep?: string }) {
  const lang = usePanelLanguage();
  return <>
    <CrewPortrait {...person} size={67}/>
    <span className="crew-profile">
      <strong>{characterTitle(lang, person.gender, person.role)} <small>#{tag(person.id)}</small></strong>
      <span>{characterTitle(lang, person.gender, person.people)} · {characterTerm(lang, person.gender, person.rarity)}{asleep && <b className="crew-asleep"> · {asleep}</b>}</span>
      <SpecialityLines person={person} />
    </span>
  </>;
}

type Team = { ship: ShipView; fleet: ShipView[]; refresh: () => void };
function Roster({ship, fleet, refresh, close}: Team & {close: () => void}) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const {me,setView} = useAppState();
  const {manager} = useAudio();
  const [roster,setRoster] = useState<Person[] | null>(null);
  const [pick,setPick] = useState('');
  const [escortId,setEscort] = useState('');
  const [updating,setUpdating] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [error,setError] = useState<CrewNotice | null>(null);
  const [message,setMessage] = useState<CrewNotice | null>(null);
  const answer = error ?? message;
  const focus = useDialogFocus(close);
  useEffect(()=>{
    let active=true;
    void api.npcs().then(({npcs})=>{
      if (active) setRoster(npcs);
    }).catch(()=>{
      if (active) setError(tellCrew('offline'));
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
  const risk=settlerTripRisk(aboard.map(riskRoll(ship)));
  const prospective=selected?settlerTripRisk([...aboard,selected].map(riskRoll(ship))):risk;
  const blockage: CrewNotice | null=ship.anchoredProbeId || ship.transfer ? tellCrew('fuelLine') :
    ship.installingItem || ship.morphingShield ? tellCrew('refit') :
    ship.followShipId && !aboardCarrier ? tellCrew('carrierMoving') :
    host && (host.transfer || host.anchoredProbeId || host.installingItem || host.morphingShield ||
      host.claimingTargetId || host.harvestingStarId) ? tellCrew('carrierBusy') :
    ship.status==='transit' ? tellCrew('inFlight') :
    ship.status==='colonizing' ? tellCrew('settling') :
    ship.claimingTargetId || ship.harvestingStarId ? tellCrew('working') :
    !port && !escort ? tellCrew('tooFar',CLAIM_RADIUS_PC) : null;
  const blocked=blockage && readCrew(lang,blockage);

  async function assign() {
    if (!selected || full || blocked || updating) return;
    setUpdating(true);
    setError(null); setMessage(null);
    try {
      await api.assignCrew(ship.id,selected.id,escort?.ship.id);
      setMessage(tellCrew('aboard',selected.role,selected.gender,tag(selected.id),ship.name));
      setRoster(people=>people?.map(p=>p.id===selected.id
        ? {...p,boundHostType:'ship',boundHostId:ship.id} : p)??null);
      setPick('');
      setAttempt(n=>n+1);
      refresh();
      focus.current?.querySelector('button')?.focus();
    } catch (e) {
      setError(tellCrew('refused',e));
      refresh();
    } finally {setUpdating(false)}
  }

  return createPortal(<div className="crew-overlay" onMouseDown={e=>{if(e.target===e.currentTarget) close()}}>
    <div className="crew-board" role="dialog" aria-modal="true" tabIndex={-1}
      aria-label={`${legends.crewManifestFor} `+ship.name} ref={focus}>
      <header>
        <div><Users size={24}/><div>
          <small>Personnel · {placeWord(ship, lang, fleet)}{host && ' · '+host.name}</small>
          <h2>{ship.name}</h2>
        </div></div>
        <div className="crew-signal" data-ok={full}>
          <Indicator on={full}/> {occupied} / {complement} {legends.aboard}
        </div>
        <button type="button" aria-label={legends.closeCrewManifest} onClick={close}><X size={20}/></button>
      </header>
      <div className="crew-columns">
        <section>
          <h3>{legends.onDuty} <span>{term(lang, ship.hullCategory)} {ship.hullSize?.toUpperCase()}</span></h3>
          {!roster && !error && <p>{legends.requestingManifest}</p>}
          {roster && <div className="crew-list">
            {aboard.map(person=><div key={person.id} className="crew-ticket"><Identity person={person}
              asleep={person.people==='forged' && ship.survival.standby ? legends.onStandby : undefined}/></div>)}
            {Array.from({ length: Math.max(0,complement-occupied) },(_,i)=>
              <div key={i} className="crew-vacancy"><Users size={20}/> {legends.seat} {occupied+i+1} {legends.vacant}</div>)}
          </div>}
          {ship.hullCategory==='civil'&&<p className="crew-estimate">
            {legends.settlerRiskPerJourney} <b>{percent(risk, lang)}{prospective!==risk?' → '+percent(prospective, lang):''}</b>
            <small>{legends.beforeLocalModifiersAndPrevious}</small>
          </p>}
          <p>{legends.anyProfessionCanFillA}</p>
        </section>
        <section>
          <h3>{legends.available} <span>{roster?free.length:'—'}</span></h3>
          {roster && !full && !blocked && !port && escort && <label>{legends.reliefEscort}
            <select value={escort.ship.id} onChange={e=>setEscort(e.target.value)}>
              {support.map(({ship:s,distance})=><option key={s.id} value={s.id}>
                {s.name} · {routeValue(distance, lang, 2)} pc
              </option>)}
            </select>
          </label>}
          {full && <p className="crew-issue"><Radio size={21}/> {legends.allStationsStaffed}</p>}
          {!full && blocked && <p className="crew-issue" data-alert>{blocked}</p>}
          {roster && free.length>0 && <div className="crew-list">
            {free.map(person=><button type="button" key={person.id} aria-pressed={pick===person.id}
              className="crew-ticket" disabled={updating || !!blocked || full} onClick={()=>{
                setPick(person.id);setError(null);setMessage(null);manager.hail(person);
              }}>
              <Identity person={person}/><ChevronRight size={17}/>
            </button>)}
          </div>}
          {roster && !full && !free.length && <p>{legends.noUnassignedCrewCheckRecruitment}</p>}
          {selected && !full && !blocked && <p className="crew-confirm">
            {legends.assign} {characterTerm(lang, selected.gender, selected.role)} #{tag(selected.id)} {legends.to} {ship.name}?
            {isGovernorGrade(selected.rarity as Rarity) && ` ${legends.thisOfficerAlsoQualifiesTo}`}
            {' '}{legends.theAssignmentLastsUntilStorage}
          </p>}
        </section>
      </div>
      {answer && <div className="crew-response" role={error?'alert':'status'}>{readCrew(lang,answer)}
        {error && <button type="button" onClick={()=>{setError(null);setAttempt(x=>x+1);refresh()}}>{legends.reconnect}</button>}
      </div>}
      <footer>
        <button type="button" disabled={updating} onClick={()=>{
          setView({kind:'market',tab:'recruit',returnShipId:ship.id});
        }}><UserPlus size={18}/> {legends.recruitment}</button>
        {!full && <button type="button" className="crew-send" disabled={!selected || !!blocked || updating}
          onClick={()=>void assign()}><ArrowLeftRight size={18}/>
          {updating?legends.assigning:escort?legends.sendRelief:legends.assignCrew}</button>}
        {full && <button type="button" className="crew-send" onClick={close}>{legends.returnToShip}</button>}
      </footer>
    </div>
  </div>,document.body);
}

export function CrewBoard({counted=true,...props}:Team&{
  /** False where the screen already reads the crew beside this key. */
  counted?:boolean;
}) {
  const legends = fleetLabels[usePanelLanguage()];
  const [open,setOpen]=useState(false);
  const required=duty(props.ship);
  if (!required || props.ship.custody) return null;
  return <>
    <button type="button" className="crew-trigger" aria-haspopup="dialog" data-short={readyCrew(props.ship)<required}
      onClick={()=>setOpen(true)}>
      <Users size={17}/> {legends.crewManifest}{counted && <> <span>{props.ship.crewCount}/{required}</span></>}
    </button>
    {open && <Roster {...props} close={()=>setOpen(false)}/>}
  </>;
}
