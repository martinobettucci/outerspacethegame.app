/** @spec docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
import {callSigns} from '../components/callSigns';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Box, Fuel, Orbit, Users, Shield, Focus, RadioTower } from 'lucide-react';
import { PortWatch } from '../components/PortWatch';
import { CrewBoard, duty } from '../components/CrewBoard';
import { containersUsedTotal, totalFuelUnits } from '@atg/shared';
import { api, type ShipView } from '../api';
import { useAppState } from '../state';
import { hullPortrait, VesselStage } from '../scenes/three/VesselStage';
import { useAudio } from '../audio/useAudio';
import { displayKey } from '../components/InventoryVisuals';

const title=(ship:ShipView)=>ship.hullCategory==='personal'?'Sovereign':
  ship.hullCategory==='probe'?'Survey probe '+ship.probeLevel:ship.hullCategory+' · '+ship.hullSize?.toUpperCase();
function Meter({value,limit}:{value:number;limit:number}){
  if(limit<=0)return null;
  return <i className="fleet-meter"><b style={{width:Math.max(0,Math.min(100,value/Math.max(1,limit)*100))+'%'}}/></i>;
}

export function FleetScreen({lang='en'}:{lang?:'en'|'fr'}={}) {
  const {me,setView,view}=useAppState();
  const {manager}=useAudio();
  function inspect(s:ShipView) {
    setPicked(s.id);
    if (s.hullCategory==='personal') manager.playEffect('sovereign');
    else if (s.hullCategory==='probe') manager.playEffect('survey');
    else if (s.hullSize) manager.playSelection(`${s.hullCategory}_${s.hullSize}` as import('@atg/shared').SelectableKey);
  }
  const [roster,setRoster]=useState<ShipView[]|null>(null);
  const [picked,setPicked]=useState<string|undefined>(view.kind==='galaxy'?view.shipId:undefined);
  const [error,setError]=useState(false);
  const [query,setQuery]=useState('');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    const fetchShips=async()=>{
      try{
        const {ships}=await api.fleet();
        if(active){setRoster(ships);setError(false);}
      }catch{if(active)setError(true);}
    };
    void fetchShips();
    const timer=setInterval(fetchShips,5000);
    return ()=>{active=false;clearInterval(timer);};
  },[attempt]);
  const codes=useMemo(()=>callSigns((roster??[]).map(s=>s.id)),[roster]);
  const manifest=(s:ShipView)=>title(s)+(roster?.some(other=>other.id!==s.id&&other.name===s.name)?' · '+codes.get(s.id):'');
  const hits=(roster??[]).filter(s=>[s.name,s.status,title(s),s.id.replaceAll('-','')].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  const current=hits.find(s=>s.id===picked)??hits.find(s=>s.hullCategory!=='personal')??hits[0];
  const home=me?.planets.find(p=>p.id===(current?.dockedBodyId??current?.hoverBodyId));
  const crew=current?duty(current):0;
  const fuel=current?totalFuelUnits(current.fuel):0;
  const usage=current?containersUsedTotal(current.cargo,current.itemCargo,current.vehicleContainers):0;
  const fit=current?[...current.accessories,...Object.entries(current.upgrades).map(([k,v])=>k+'_l'+v)]:[];
  return <div className="atg-fleet">
    <aside className="atg-roster" aria-label="Fleet roster">
      <header>
        <span className="atg-kicker">Orbital command</span>
        <h1>Fleet <small>{roster?.length??'–'}</small></h1>
      </header>
      <input type="search" aria-label="Filter fleet" placeholder="Find a ship or status" value={query} onChange={e=>setQuery(e.target.value)}/>
      <div className="atg-fleet-list">
        {error&&<p role="alert">Telemetry interrupted. <button onClick={()=>setAttempt(a=>a+1)}>Retry</button></p>}
        {roster===null&&!error&&<p>Locating ships…</p>}
        {roster&&!hits.length&&<p>No ships match this search.</p>}
        {hits.map(s=><button type="button" className="fleet-choice" key={s.id}
          title={s.name} aria-pressed={s.id===current?.id} onClick={()=>inspect(s)}>
          <img alt="" src={hullPortrait(s)} />
          <span>
            <strong>{s.name}</strong>
            <small>{manifest(s)}</small>
            <em data-warning={s.status==='stranded'||duty(s)>s.crewCount}>{displayKey(s.custody??s.status)}</em>
          </span>
        </button>)}
      </div>
      <button type="button" className="atg-fleet-link" onClick={()=>setView({kind:'galaxy'})}><Orbit size={17}/> Galaxy chart</button>
    </aside>
    {current&&<section className="atg-vessel" aria-label="Fleet telemetry">
      <header className="atg-fleet-heading">
        <div>
          <span className="atg-kicker">{manifest(current)}  /  {current.status}</span>
          <h2>{current.name}</h2>
        </div>
        <div className="atg-signal-position">
          <RadioTower size={18}/>{current.berthName??home?.name??'Deep space'}<br/>
          <small>{current.x.toFixed(1)}  ·  {current.y.toFixed(1)} pc</small>
          {current.visitCheckAt && <PortWatch at={current.visitCheckAt} lang={lang}/>}
        </div>
      </header>
      <div className="bridge-eyepiece"><VesselStage ship={current} leader={roster?.find(h=>h.id===current.followShipId)}/></div>
      <div className="atg-fleet-details">
        <div className="atg-flight-readout">
          <div>
            <span><Shield/> Integrity</span><strong>{current.hull.maxHp>0?<>{Math.ceil(current.hull.hp)} <small>/ {current.hull.maxHp} HP</small></>:current.hullCategory==='personal'?'Protected':'No plating'}</strong>
            <Meter value={current.hull.hp} limit={current.hull.maxHp}/>
          </div>
          <div>
            <span><Fuel/> Fuel</span><strong>{current.tankU>0?<>{fuel.toFixed(1)} <small>/ {current.tankU} u</small></>:'Not required'}</strong>
            <Meter value={fuel} limit={current.tankU}/>
          </div>
          <div>
            <span><Box/> Hold</span>
            <strong>{current.containers>0?<>{usage} <small>/ {current.containers} boxes</small></>:'No hold'}</strong>
            <Meter value={usage} limit={current.containers}/>
          </div>
          <div data-warning={crew>current.crewCount}>
            <span><Users/> Crew</span>
            <strong>{!crew?(current.hullCategory==='probe'?'Automated':'Sovereign'):<>{current.crewCount} <small>/ {crew} aboard</small></>}</strong>
            <Meter value={crew?current.crewCount:1} limit={crew||1}/>
          </div>
        </div>
        <div className="fleet-voyage">
          {current.hullCategory==='probe'?<span>Draw order · {current.fuelOrder.map(grade=>grade+' '+(current.fuel[grade]??0).toFixed(2)+' u').join(' → ')}</span>:
          !!crew&&<span>Food {current.survival.food.toFixed(2)} T · Water {current.survival.water.toFixed(2)} T · {current.survival.oxygen==null?'Legacy air':'O₂ '+Number(current.survival.oxygen.toPrecision(4))+' T'}</span>}
          {current.mission&&<span>ETA · {new Date(current.mission.arrivesAt).toLocaleString('en-US')}</span>}
        </div>
        <footer className="atg-fleet-actions">
          <div>
            <span className="atg-kicker">{fit.length?'Installed equipment':'Drive'}</span>
            <p>{fit.length?fit.map(displayKey).join(' · '):current.engineType?current.engineType+' engine':current.hullCategory==='probe'&&current.probeLevel===1?'Solar sail':'Integrated drive'}</p>
          </div>
          {current.custody?<button type="button" className="ls-button ls-button--accent"
          onClick={()=>setView({kind:'registry',custody:true,drawer:'ship',world:current.dockedBodyId??undefined,subject:current.id})}>
          {displayKey(current.custody)} · Inspect seal <ArrowRight size={17}/></button>:<><CrewBoard key={current.id} ship={current} fleet={roster??[]} refresh={()=>setAttempt(a=>a+1)}/>
          <button type="button" className="ls-button ls-button--accent" onClick={()=>setView({kind:'galaxy',shipId:current.id})}>
            <Focus size={17}/> Command ship <ArrowRight size={17}/>
          </button></>}
        </footer>
      </div>
    </section>}
    {!current&&roster&&<div className="scene-state">{query?'Try a different search.':'Launch your first craft from the colony.'}</div>}
  </div>;
}
