/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 | docs/MANUAL_PLAN.md §10.131 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-56 | docs/FLIGHT.md §27.1 | docs/GAME_BOOK.md §21 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/DESIGN_GUIDE.md §9.1 | docs/DESIGN_SYSTEM_APP.md §14.3/14.4/14.5 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–10 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { lineWords } from '../i18n/lineStops';
import { JournalKey, JournalList, type JournalPanel } from './ProbeJournal';
import { HelpMark } from '../codex/help';
import { bankHeadings,bankKeys,establishing,lampNotes,type Bank } from '../i18n/banks';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { helmLabels } from '../i18n/helmLabels';
import { DeckKey } from '../crusader/DeckKey';
import { meetingWords } from '../i18n/meetings';
import { grounded } from './courseReach';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { holdsSomething } from './bankContents';
import { shipLamps } from './shipLamps';
import { LocateFixed, Anchor, Boxes, Crosshair, Hammer, Send, Users, X, ArrowLeftRight } from 'lucide-react';
import {jointFlight} from '../watch/fleetIndex'
import {placeWord} from '../scenes/whereabouts'
import {aircraft} from '../watch/expeditionReadings'
import type { GalaxyBody, ShipView } from '../api';
import { useText } from '../i18n/language';
import { hullPortrait } from '../scenes/three/VesselStage';
import { Indicator } from './Hardware';
import { OperationTimer } from './OperationTimer';

const stations = {Flight:Crosshair,Berth:Anchor,Hold:Boxes,Cabin:Users,Trade:ArrowLeftRight,Systems:Hammer} satisfies Record<Bank,typeof Crosshair>;
const entries=Object.keys(stations) as Bank[];
const Panel=createContext<{open:Bank;tabs:boolean}>({open:'Flight',tabs:false});
/** Every family stays mounted, so typed values, timers and lamps keep working. A
 * closed one is hidden from sight, from the keyboard and from screen readers. */
export function ShipBank({bank:title,children}:{bank:Bank;children:ReactNode}){
  const Icon=stations[title];
  const {open,tabs}=useContext(Panel);
  const label=bankHeadings[usePanelLanguage()][title];
  return <div data-bank={title} className="helm-bank" id={'helm-'+title} role={tabs?'tabpanel':'group'}
    aria-label={label} tabIndex={-1} hidden={open!==title}>
    <h3><Icon size={15} aria-hidden />{label}</h3>
    {children}
  </div>;
}

/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147
 * The key says what the chart does with the craft: the word of its state beside
 * the icon. The spoken name begins with that word, so that voice control finds the key. */
export function FollowKey({tracking,toggle}:{tracking:boolean;toggle:()=>void}){
  const legends = fleetLabels[usePanelLanguage()];
  return <button type="button" className="chart-close helm-follow" aria-label={tracking?legends.followingShip:legends.followShip} aria-pressed={tracking}
    onClick={toggle} title={tracking?legends.trackingDragTheChartTo:legends.centreMapAndFollowShip}>
    <LocateFixed size={18} aria-hidden/><span className="helm-follow__word">{tracking?legends.following:legends.follow}</span><Indicator on={tracking}/>
  </button>
}

interface Props{
  ship:ShipView;
  contacts: GalaxyBody[];
  fleet:ShipView[];
  hidden:boolean;
  openDeck?: () => void;
  returning?: boolean;
  enterFromDeck?: (shown: Bank) => boolean;
  /** The family the commander chose. It outlives this ship. */
  bank:Bank;
  journal?:JournalPanel;
  chooseBank:(bank:Bank)=>void;
  programme?:{blocked?:unknown};
  tracking:boolean;
  toggleTracking:()=>void;
  launch:()=>void;
  close:()=>void;
  children:ReactNode;
}
/** One family of orders at a time, under real tabs. The tabs are read from the
 * mounted families themselves, so a tab never opens on nothing. */
export function ShipInstrument({ship,contacts,fleet,hidden,openDeck,returning,enterFromDeck,journal,bank:chosen,chooseBank,programme,tracking,toggleTracking,launch,close,children}:Props){
  const lang=usePanelLanguage();
  const legends = fleetLabels[lang];
  const t = useText();
  const body=contacts.find(b=>b.id===(ship.mission?.destBodyId??ship.dockedBodyId??ship.hoverBodyId));
  const host=fleet.find(s=>s.id===ship.followShipId);
  const scope=useRef<HTMLDivElement>(null);
  const aiming=useRef<HTMLButtonElement>(null);
  const keys=useRef<Partial<Record<Bank,HTMLButtonElement|null>>>({});
  const offsets=useRef<Partial<Record<Bank,number>>>({});
  const held=useRef<HTMLElement|null>(null);
  const priorAim=useRef(hidden);
  const [available,setAvailable]=useState<Bank[]>(['Flight']);
  // A family can come and go while its data loads. The choice waits for it.
  const shown=available.includes(chosen)?chosen:available[0]??'Flight';
  const tabs=available.length>1;
  const lamps=shipLamps(ship,programme);
  const sync=()=>{
    const pane=scope.current;
    if(!pane)return;
    const list=entries.filter(key=>{
      const family=pane.querySelector('[data-bank="'+key+'"]');
      return !!family&&Array.from(family.children).some(holdsSomething);
    });
    setAvailable(prev=>prev.join('.')===list.join('.')?prev:list);
    // An order can remove the control that was pressed, or its whole family.
    const last=held.current;
    if(last&&(!last.isConnected||last.closest('[hidden]'))&&[document.body,last].includes(document.activeElement as HTMLElement)){
      held.current=null;
      pane.querySelector<HTMLElement>('[data-bank]:not([hidden])')?.focus({preventScroll:true});
    }
  };
  useLayoutEffect(()=>{
    const contents=new MutationObserver(sync);
    contents.observe(scope.current!,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','hidden']});
    sync();
    return ()=>contents.disconnect();
    // The families keep their DOM nodes until another ship is selected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  useLayoutEffect(()=>{scope.current!.scrollTop=offsets.current[shown]??0},[shown]);
  useLayoutEffect(()=>{
    if(!hidden&&priorAim.current)aiming.current?.focus({preventScroll:true});
    priorAim.current=hidden;
  },[hidden]);
  // Give the requested bank focus after its controls have appeared and
  // the dialog has released focus. Further polls leave the operator alone.
  useEffect(()=>{
    if(!hidden && enterFromDeck?.(shown)) {
      scope.current!.scrollTop=0;
      scope.current!.querySelector<HTMLElement>('[data-bank="'+shown+'"]')?.focus({preventScroll:true});
    }
  },[enterFromDeck,shown,hidden]);
  /** Using a family while the chosen one is away makes it the choice. */
  const settle=()=>{if(shown!==chosen)chooseBank(shown)};
  const steer=(e:KeyboardEvent)=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const at=available.indexOf(shown), count=available.length;
    const to=e.key==='Home'?0:e.key==='End'?count-1:e.key==='ArrowRight'?(at+1)%count:e.key==='ArrowLeft'?(at+count-1)%count:-1;
    const next=available[to];
    if(!next)return;
    e.preventDefault();e.stopPropagation();
    chooseBank(next);
    keys.current[next]?.focus({preventScroll:true});
  };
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
        e.preventDefault();e.stopPropagation();
        if(journal?.open)journal.toggle();else close();
      }
    }}>
    <header className="helm-plate">
      <img src={hullPortrait(ship)} width={87} height={59} alt="" draggable={false}/>
      <div>
        {/* Beside the class of the craft: the plate keeps its two keys on one row. */}
        {ship.hullCategory==='personal'
          ?<div className="ls-help-title"><small>{aircraft(ship,lang)}</small><HelpMark topic="sovereign"/></div>
          :<small>{aircraft(ship,lang)}</small>}
        <h2>{ship.name}</h2>
      </div>
      <FollowKey tracking={tracking} toggle={toggleTracking}/>
      <button type="button" className="chart-close" aria-label={legends.closeShip} onClick={close}><X size={16}/></button>
    </header>
    <div className="helm-signal" data-alert={alert}>
      <strong title={alert?t.galaxy.strandedHint:undefined}><Indicator on={!alert}/>{alert?t.galaxy.stranded:ship.line?.held?lineWords[lang].hold:placeWord(ship,lang,fleet)}</strong>
      <span>{position}</span>
    </div>
    {ship.mission&&<OperationTimer completesAt={ship.mission.arrivesAt} label={t.galaxy.eta} tone="violet"/>}
    {!ship.mission&&ship.establishesAt&&<OperationTimer completesAt={ship.establishesAt} label={establishing[lang]} tone="warning"/>}
    {journal&&<JournalKey lang={lang} panel={journal}/>}
    {journal?.open&&<JournalList lang={lang} {...journal}/>}
    {tabs&&!journal?.open&&<div className="helm-index" role="tablist" aria-label={legends.shipInstruments} onKeyDown={steer}>
      {available.map(name=>{
        const Icon=stations[name];
        const lamp=lamps[name];
        const note=lamp&&lampNotes[lang][lamp];
        return <button key={name} ref={node=>{keys.current[name]=node}} type="button" role="tab" id={'helm-tab-'+name}
          aria-controls={'helm-'+name} aria-selected={shown===name} tabIndex={shown===name?0:-1} data-lamp={lamp}
          title={bankHeadings[lang][name]+(note?' · '+note:'')} onClick={()=>chooseBank(name)}>
          <Icon aria-hidden size={16}/>{bankKeys[lang][name]}{lamp&&<Indicator on/>}
        </button>
      })}
    </div>}
    <div className="helm-scroll" hidden={journal?.open} ref={scope} onScroll={e=>{offsets.current[shown]=e.currentTarget.scrollTop}}
      onPointerDown={settle} onFocus={e=>{held.current=e.target;if(!e.target.matches('[data-bank]'))settle()}}
      onBlur={e=>{if(e.target.isConnected&&!e.target.closest('[hidden]'))held.current=null}}>
      {openDeck && !journal?.open && <DeckKey open={openDeck} returning={returning} />}
      <Panel.Provider value={{open:shown,tabs}}>{children}</Panel.Provider>
    </div>
    {!journal?.open&&(ship.meetingAway ?
      <small>{meetingWords[lang].absence}</small> : ship.line?.held?
      <button type="button" className="chart-key chart-key--hot chart-launch line-orders-key"
        onClick={()=>{
          flushSync(()=>chooseBank('Flight'));
          scope.current?.querySelector<HTMLElement>('.line-panel')?.focus();
        }}>
        <Send size={16} aria-hidden/> {lineWords[lang].orders}
      </button>:ship.noxWork?
      <button type="button" className="chart-key chart-key--hot chart-launch"
        onClick={()=>{
          flushSync(()=>chooseBank('Systems'));
          scope.current?.querySelector<HTMLButtonElement>('.nox-handle')?.focus();
        }}>
        <Hammer size={16} aria-hidden/> {legends.showActiveWinch}
      </button>:flying&&(!!wing||!ship.mission?.payment)?
      <small>{legends.waitForArrivalCourse}</small>
      :(flying||['docked','hovering','idle'].includes(ship.status))&&<>
      {stay&&<small id="helm-stay">{helmLabels[lang].noDestination}</small>}
      <button type="button" ref={aiming} className={'chart-key chart-launch'+(stay?'':' chart-key--hot')}
        disabled={stay} aria-describedby={stay?'helm-stay':undefined} onClick={launch}>
        <Send size={16} aria-hidden /> {wing?<>{fr?'Commander':'Command'} <b className="helm-formation">{wing.name}</b> · {wing.size}</>:flying?legends.changeCourse:t.galaxy.sendShip}
      </button></>)}
  </aside>
}
