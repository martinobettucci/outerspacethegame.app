/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–10 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { LocateFixed, Anchor, Boxes, Crosshair, Hammer, Send, Users, X, ArrowLeftRight } from 'lucide-react';
import type { GalaxyBody, ShipView } from '../api';
import { t } from '../i18n/en';
import { hullPortrait } from '../scenes/three/VesselStage';
import { Indicator } from './Hardware';
import { OperationTimer } from './OperationTimer';

const stations = {
  Flight: [Crosshair,'Flight instruments'],
  Berth: [Anchor, 'Port & resupply'],
  Hold: [Boxes, 'Cargo & equipment'],
  Cabin: [Users, 'Passengers & settlement'],
  Trade: [ArrowLeftRight, 'Trade & standing orders'],
  Systems: [Hammer, 'Machinery & field work'],
} as const;
type Bank=keyof typeof stations;
const entries=Object.keys(stations) as Bank[];
export function ShipBank({title,children}:{title:Bank;children:ReactNode}){
  const [Icon,label]=stations[title];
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
  const position=host?.name??body?.name??(ship.mission?'Free flight':'Deep space');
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
        <small>{ship.hullCategory} {ship.hullSize?.toUpperCase()}{ship.hullCategory==='probe'?' L'+ship.probeLevel:''}</small>
        <h2>{ship.name}</h2>
      </div>
      <button type="button" className="chart-close helm-follow" aria-label="Track ship" aria-pressed={tracking}
        onClick={toggleTracking} title={tracking?'Tracking · drag the chart to release':'Centre map and follow ship'}>
        <LocateFixed size={18}/><Indicator on={tracking}/>
      </button>
      <button type="button" className="chart-close" aria-label="Close ship" onClick={close}><X size={16}/></button>
    </header>
    <div className="helm-signal" data-alert={alert}>
      <strong title={alert?t.galaxy.strandedHint:undefined}><Indicator on={!alert}/>{alert?t.galaxy.stranded:ship.status}</strong>
      <span>{position}</span>
    </div>
    {ship.mission&&<OperationTimer completesAt={ship.mission.arrivesAt} label={t.galaxy.eta+' · '+ship.name} tone="violet"/>}
    {!ship.mission&&ship.establishesAt&&<OperationTimer completesAt={ship.establishesAt} label={'Colony establishment · '+ship.name} tone="warning"/>}
    {available.length>1&&<div className="helm-index" role="group" aria-label="Ship instruments">
      {available.map(name=>{
        const [Icon,label]=stations[name];
        return <button key={name} type="button" aria-controls={'helm-'+name} title={label} aria-current={current===name?'location':undefined} onClick={()=>jump(name)}>
          <Icon aria-hidden size={16}/>{name}
        </button>
      })}
    </div>}
    <div className="helm-scroll" ref={scope} onScroll={sync}>{children}</div>
    {ship.noxWork?
      <button type="button" className="chart-key chart-key--hot chart-launch"
        onClick={()=>{jump('Systems');scope.current?.querySelector<HTMLButtonElement>('.nox-handle')?.focus()}}>
        <Hammer size={16} aria-hidden/> Show active winch
      </button>:['docked','hovering','idle'].includes(ship.status)&&
      <button type="button" ref={aiming} className="chart-key chart-key--hot chart-launch" onClick={launch}>
        <Send size={16} aria-hidden /> {t.galaxy.sendShip}
      </button>}
  </aside>
}
