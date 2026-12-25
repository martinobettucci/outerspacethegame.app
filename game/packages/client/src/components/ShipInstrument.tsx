/** @spec docs/BACKLOG.md#O1-56 | docs/FLIGHT.md §27.1 | docs/GAME_BOOK.md §21 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/DESIGN_GUIDE.md §9.1 | docs/DESIGN_SYSTEM_APP.md §14.3/14.4/14.5 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–10 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { bankHeadings,bankKeys,establishing,type Bank } from '../i18n/banks';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { helmLabels } from '../i18n/helmLabels';
import { grounded } from './courseReach';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { LocateFixed, Anchor, Boxes, Crosshair, Hammer, Send, Users, X, ArrowLeftRight } from 'lucide-react';
import {jointFlight,stageLabel} from '../watch/fleetIndex'
import {aircraft} from '../watch/expeditionReadings'
import type { GalaxyBody, ShipView } from '../api';
import { useText } from '../i18n/language';
import { hullPortrait } from '../scenes/three/VesselStage';
import { Indicator } from './Hardware';
import { OperationTimer } from './OperationTimer';

const stations = {Flight:Crosshair,Berth:Anchor,Hold:Boxes,Cabin:Users,Trade:ArrowLeftRight,Systems:Hammer} satisfies Record<Bank,typeof Crosshair>;
const entries=Object.keys(stations) as Bank[];
export function ShipBank({bank:title,children}:{bank:Bank;children:ReactNode}){
  const Icon=stations[title];
  const label=bankHeadings[usePanelLanguage()][title];
  return <div data-bank={title} className="helm-bank" id={'helm-'+title} role="group" aria-label={label} tabIndex={-1}>
    <h3><Icon size={15} aria-hidden />{label}</h3>
    {children}
  </div>;
}

interface Props{
  ship:ShipView;
  contacts: GalaxyBody[];
  fleet:ShipView[];
  hidden:boolean;
  tracking:boolean;
  toggleTracking:()=>void;
  launch:()=>void;
  close:()=>void;
  children:ReactNode;
}
/** Index a single scrollable column. Rebuilding the index on actual
 * availability keeps the traversal order and any live form values. */
export function ShipInstrument({ship,contacts,fleet,hidden,tracking,toggleTracking,launch,close,children}:Props){
  const lang=usePanelLanguage();
  const legends = fleetLabels[lang];
  const t = useText();
  const body=contacts.find(b=>b.id===(ship.mission?.destBodyId??ship.dockedBodyId??ship.hoverBodyId));
  const host=fleet.find(s=>s.id===ship.followShipId);
  const scope=useRef<HTMLDivElement>(null);
  const aiming=useRef<HTMLButtonElement>(null);
  const selected=useRef<Bank|null>(null);
  const priorAim=useRef(hidden);
  const [available,setAvailable]=useState<Bank[]>([]);
  const [current,activate]=useState<Bank>('Flight');
  const scroller=()=>scope.current!;
  const bank=(name:Bank)=>scroller().querySelector<HTMLElement>('[data-bank="'+name+'"]')!;
  const origin=(node:HTMLElement)=>node.getBoundingClientRect().top-scroller().getBoundingClientRect().top;
  const sync=()=>{
    if(!scope.current||!scope.current.clientHeight)return;
    const container=scroller();
    const list=entries.filter(key=>bank(key).clientHeight>1);
    setAvailable(prev=>prev.join('.')===list.join('.')?prev:list);
    const pressed=selected.current;
    const atEnd=container.scrollTop+container.clientHeight>=container.scrollHeight-2;
    if(pressed&&list.includes(pressed)&&origin(bank(pressed))>=-2&&
       (origin(bank(pressed))<=2||atEnd)) { activate(pressed);return; }
    selected.current=null;
    const visible=list.filter(key=>origin(bank(key))<(atEnd?container.clientHeight-5:35));
    activate((atEnd&&container.scrollTop<1?list[0]:visible[visible.length-1])??'Flight');
  };
  useLayoutEffect(()=>{
    if(hidden)return;
    const geometry=new ResizeObserver(sync);
    geometry.observe(scroller());
    for(const key of entries) geometry.observe(bank(key));
    sync();
    if(priorAim.current)aiming.current?.focus({preventScroll:true});
    return ()=>geometry.disconnect();
    // Geometry is read from the same keyed DOM bank until a ship switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[hidden]);
  useLayoutEffect(()=>{priorAim.current=hidden},[hidden]);
  function jump(key:Bank){
    const target=bank(key), pane=scroller();
    selected.current=key;
    pane.scrollTop+=origin(target);
    target.focus({preventScroll:true});
    sync();
  }
  const alert=ship.status==='stranded';
  const fr=lang==='fr'
  const wing=jointFlight(ship)
  const flying=ship.status==='transit';
  const stay=!wing&&grounded(ship,contacts);
  const position=host?.name??body?.name??(ship.mission?(fr?'Vol libre':'Free flight'):(fr?'Espace profond':'Deep space'));
  return <aside
    aria-label={ship.name}
    className="galaxy-panel galaxy-panel--ship helm"
    hidden={hidden}
    onKeyDown={e=>{
      if(e.key==='Escape'&&!e.defaultPrevented&&!(e.target as HTMLElement).closest('dialog,[aria-modal=true],select')){
        e.preventDefault();e.stopPropagation();close();
      }
    }}>
    <header className="helm-plate">
      <img src={hullPortrait(ship)} width={87} height={59} alt="" draggable={false}/>
      <div>
        <small>{aircraft(ship,lang)}</small>
        <h2>{ship.name}</h2>
      </div>
      <button type="button" className="chart-close helm-follow" aria-label={legends.trackShip} aria-pressed={tracking}
        onClick={toggleTracking} title={tracking?legends.trackingDragTheChartTo:legends.centreMapAndFollowShip}>
        <LocateFixed size={18}/><Indicator on={tracking}/>
      </button>
      <button type="button" className="chart-close" aria-label={legends.closeShip} onClick={close}><X size={16}/></button>
    </header>
    <div className="helm-signal" data-alert={alert}>
      <strong title={alert?t.galaxy.strandedHint:undefined}><Indicator on={!alert}/>{alert?t.galaxy.stranded:stageLabel(ship.status,lang)}</strong>
      <span>{position}</span>
    </div>
    {ship.mission&&<OperationTimer completesAt={ship.mission.arrivesAt} label={t.galaxy.eta+' · '+ship.name} tone="violet"/>}
    {!ship.mission&&ship.establishesAt&&<OperationTimer completesAt={ship.establishesAt} label={establishing[lang]+' · '+ship.name} tone="warning"/>}
    {available.length>1&&<div className="helm-index" role="group" aria-label={legends.shipInstruments}>
      {available.map(name=>{
        const Icon=stations[name];
        const label=bankHeadings[lang][name];
        return <button key={name} type="button" aria-controls={'helm-'+name} title={label} aria-current={current===name?'location':undefined} onClick={()=>jump(name)}>
          <Icon aria-hidden size={16}/>{bankKeys[lang][name]}
        </button>
      })}
    </div>}
    <div className="helm-scroll" ref={scope} onScroll={sync}>{children}</div>
    {ship.noxWork?
      <button type="button" className="chart-key chart-key--hot chart-launch"
        onClick={()=>{jump('Systems');scope.current?.querySelector<HTMLButtonElement>('.nox-handle')?.focus()}}>
        <Hammer size={16} aria-hidden/> {legends.showActiveWinch}
      </button>:flying&&(!!wing||!ship.mission?.payment)?
      <small>{legends.waitForArrivalCourse}</small>
      :(flying||['docked','hovering','idle'].includes(ship.status))&&<>
      {stay&&<small id="helm-stay">{helmLabels[lang].noDestination}</small>}
      <button type="button" ref={aiming} className={'chart-key chart-launch'+(stay?'':' chart-key--hot')}
        disabled={stay} aria-describedby={stay?'helm-stay':undefined} onClick={launch}>
        <Send size={16} aria-hidden /> {wing?<>{fr?'Commander':'Command'} <b className="helm-formation">{wing.name}</b> · {wing.size}</>:flying?legends.changeCourse:t.galaxy.sendShip}
      </button></>}
  </aside>
}
