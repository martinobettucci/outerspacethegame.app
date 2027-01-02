/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/MANUAL_PLAN.md §10.81 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
/** @spec docs/BACKLOG.md#O6-31 | docs/DAT.md §14.30 | docs/DESIGN_SYSTEM_APP.md §5/§8 */
/** @spec docs/BACKLOG.md §P1 “Monorepo/app scaffolding” | docs/DAT.md §2/§14 | docs/DESIGN_SYSTEM_APP.md §5/§8 | CLAUDE.md §21/22 */
import '../styles/bridgeCascade';
import { useClockSetting } from '../hooks/devClock';
import { ReceiptClock } from '../hooks/useGameClock';
import { bridgeStations } from '../stations/bridgeStations';
import { StationGate } from '../stations/StationGate';
import { warmUp } from '../stations/station';
export { bridgeStations };
/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { useAccess } from '../access/useAccess';
import { bridgeKey, keyCap, routes, type Route } from '../access/bridgeKeys';
import { instrument, bridgeNav } from '../access/instrument';
import { Settings2 } from 'lucide-react';
/** @spec docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import {Relay} from '../broadcast/Relay';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import {useAudio} from '../audio/useAudio'
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */

/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Monorepo/app scaffolding” and §P2.codex; docs/DAT.md §2/§4; docs/DESIGN_SYSTEM_APP.md §5. */
/**
 * Coquille HUD (DESIGN_SYSTEM_APP §5) : barre supérieure (joueur, politique),
 * rail gauche (navigation compacte, sections futures désactivées AVEC
 * l'explication), zone de scène.
 */
import {BookKey,Satellite,MapPin,Orbit} from 'lucide-react'
import {useMemo} from 'react'
import {railTags} from '../directory/railTags'
import {worldCopy} from '../directory/worldCopy'
import {
  ChevronRight,
  CircleUserRound,
  Map as MapIcon,
  Globe2,
  LockKeyhole,
  Rocket,
  ShieldCheck,
  BellRing,
  Store,
  MessagesSquare,
  Flag,
  LogOut,
  GraduationCap,
  BookOpen,
  ChartNoAxesCombined,
} from 'lucide-react';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FullScreenKey } from '../fullScreen/ScreenKeys';
import { BridgeLanguage, textFor } from '../i18n/language';
import { radarBell } from '../i18n/radarGuide';
import { useSkyFeed } from '../scenes/useSkyFeed';
import { useAppState } from '../state.tsx';
import { defaultSectionFor } from '../codex/route';
import { HelpContext, targetFor, type CodexTarget, type HelpTopic } from '../codex/help';
import { sound } from '../audio/effects';
import { DurationProvider } from '../hooks/durations';
import { SimulationClock } from '../components/SimulationClock';
import { HailIndicator } from '../diplomacy/EntryPoints';
import { PictureControl } from '../components/PictureControl';
import { AudioControls } from '../components/AudioControls.tsx';

function RailButton({
  icon,
  label,
  active,
  disabledReason,
  smallName,
  hotkey,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  active?: boolean;
  disabledReason?: string;
  smallName?: string;
  hotkey?: string;
  onClick?: () => void;
}) {
  return (
    <button
      className={`ls-rail-button${active ? ' is-active' : ''}${disabledReason ? ' is-disabled' : ''}`}
      type="button"
      onClick={onClick}
      disabled={!!disabledReason}
      title={disabledReason ?? (hotkey ? `${label}  [${hotkey}]` : label)}
      aria-keyshortcuts={hotkey}
      aria-label={disabledReason ? `${label} — ${disabledReason}` : label}
      aria-current={active ? 'page' : undefined}
    >
      <span className="ls-rail-button__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="ls-rail-button__label">{label}</span>
      {smallName&&<b aria-hidden="true" dir="auto" className="world-mark">{smallName}</b>}
      {disabledReason ? (
        <LockKeyhole className="ls-rail-button__lock" size={12} aria-hidden="true" />
      ) : hotkey ? (
        <kbd aria-hidden="true">{hotkey}</kbd>
      ) : (
        <span className="ls-rail-button__signal" aria-hidden="true" />
      )}
    </button>
  );
}

import type { Me } from '../api.js';
import {Reports, useFlightSchool} from '../school/schoolBridge.tsx';

export function GameShell() {
  const {me}=useAppState();
  return me?<CrewedBridge key={me.player.id} me={me}/>:null;
}

function CrewedBridge({me}:{me:Me}) {
  const {manager:audio,snapshot:{mood,prefs}}=useAudio()
  const { view, setView, logout, refreshMe } = useAppState();
  const dial = useClockSetting();
  useSkyFeed(view, me.player.id, dial?.speed ?? me.timeScale);
  const openWorld=(p:Me['planets'][number])=>setView(p.awaitingFounders&&me.localRegistry?{kind:'registry',world:p.id}:p.orbital?{kind:'galaxy',bodyId:p.id}:{kind:'planet',planetId:p.id})
  const school=useFlightSchool(me,setView);
  const [directory, showDirectory]=useState(false)
  useEffect(() => { if (directory) void refreshMe(); }, [directory, refreshMe]);
  const tags=useMemo(()=>railTags(me.planets),[me.planets])
  const activeWorld=view.kind==='planet'?view.planetId:view.kind==='registry'?view.world:view.kind==='galaxy'&&!view.fleet?view.bodyId:undefined
  const [codex, openCodex] = useState<CodexTarget | null>(null);
  const station = useRef<HelpTopic | null>(null);
  const help = useMemo(() => ({ open: openCodex, station }), []);
  /** The tab in use decides the page. A screen without tabs keeps its chapter. */
  const openManual = () =>
    openCodex(station.current ? targetFor(station.current) : { section: defaultSectionFor(view.kind) });
  const device=useAccess();
  const [settings,adjust]=useState(false);
  const allow={hotkeys:device.profile.hotkeys,hasWorld:!!me.planets.length,localRegistry:!!me.localRegistry};
  const lang=school.locale;
  const t=textFor(lang);
  // Spoken lines follow the interface. A layout effect runs before a station retunes.
  useLayoutEffect(()=>audio.setLanguage(lang),[audio,lang]);
  // The chart is on screen first. The other stations follow while the bridge is idle.
  useEffect(()=>{
    const {chart,registry,custody,...open}=bridgeStations;
    return warmUp([chart,...Object.values(open),...(me.localRegistry?[registry,custody]:[])]);
  },[me.localRegistry]);
  const labels=bridgeNav[lang];
  const deskRoutes=routes(allow,lang,me.planets[0]?.name);
  const bridgeHotkey=(route:Route)=>allow.hotkeys?keyCap(route):undefined;
  const activeStation:Route|null=view.kind==='galaxy'?(view.fleet?'fleet':'galaxy'):view.kind==='comms'?(view.tab==='charters'?'factions':'comms'):view.kind==='combat'?'defense':view.kind==='market'?'market':view.kind==='bourse'?'bourse':view.kind==='registry'?'registry':view.kind==='planet'&&me.planets[0]?.id===view.planetId?'planet':null;
  function travel(route:Route){
    adjust(false);
    switch(route){
     case 'access':adjust(true);break;
     case 'directory':showDirectory(true);break;
     case 'watch':school.toggle();break;
     case 'codex':openManual();break;
     case 'galaxy':setView({kind:'galaxy'});break;
     case 'fleet':setView({kind:'galaxy',fleet:true});break;
     case 'market':setView({kind:'market'});break;
     case 'bourse':setView({kind:'bourse'});break;
     case 'comms':setView({kind:'comms'});break;
     case 'factions':setView({kind:'comms',tab:'charters'});break;
     case 'registry':if(me.localRegistry)setView({kind:'registry'});break;
     case 'defense':setView({kind:'combat'});break;
     case 'planet':if(me.planets[0])openWorld(me.planets[0]);break;
    }
  }
  useLayoutEffect(()=>{
    function navigate(e:KeyboardEvent){
      const route=bridgeKey(e,{
        ...allow,
        typing:e.target instanceof Element && !!e.target.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=dialog],dialog'),
        modal:directory||settings||!!document.querySelector('[aria-modal=true],dialog[open]')
      });
      if(!route)return;
      travel(route);
      sound('latch');
      e.preventDefault();
    }
    window.addEventListener('keydown',navigate);
    return ()=>window.removeEventListener('keydown',navigate);
  },[me,setView,view,school.toggle,directory,settings,allow.hotkeys]);

  const currentPlanet =
    view.kind === 'planet'
      ? me.planets.find((planet) => planet.id === view.planetId)
      : null;
  const currentViewLabel =
    view.kind==='registry'?(instrument(lang,'registry')):
    view.kind === 'galaxy'
      ? view.fleet?labels.fleet:labels.galaxy
      : view.kind === 'market'
        ? labels.market
        : view.kind === 'bourse'
        ? labels.bourse
        : view.kind === 'comms'
          ? view.tab==='charters'?labels.factions:labels.comms
          : view.kind === 'combat' ? labels.defense : view.kind === 'ruins' ? labels.galaxy : (currentPlanet?.name ?? labels.planets);

  return (
    <DurationProvider value={me.timeScale}>
    <BridgeLanguage lang={lang} change={locale=>school.preferences({locale})}>
    <Reports value={school.record}>
    <HelpContext.Provider value={help}>
    <div lang={lang} className="ls-shell" data-action={prefs.lighting?mood:undefined}>
      <a className="ls-skip-link" href="#ls-game-stage">
        {instrument(lang,'skip')}
      </a>

      <span className="radar-announcement" role="status" aria-atomic="true">
        {me.radarBell && <span key={me.radarBell}>{radarBell[lang]}</span>}
      </span>
      <header className="ls-ribbon">
        <a className="ls-ribbon__brand" href="/" aria-label={instrument(lang,'brand')} title={t.appName+' · '+instrument(lang,'brand')}>
          <span className="ls-ribbon__brand-icon" aria-hidden="true">
            <img src="/atg.svg" alt="" width={36} height={36} />
          </span>
          <span className="ls-ribbon__wordmark">
            <strong>ATG</strong>
            <span>ACROSS THE GALAXIES</span>
          </span>
        </a>

        <div className="ls-ribbon__location" aria-label={currentViewLabel}>
          <span>{labels.bridge}</span>
          <ChevronRight size={13} aria-hidden="true" />
          <strong>{currentViewLabel}</strong>
        </div>

        <div className="ls-ribbon__pilot">
          <span className="ls-ribbon__pilot-icon" aria-hidden="true">
            <CircleUserRound size={18} strokeWidth={1.5} />
          </span>
          <span className="ls-ribbon__pilot-copy">
            <strong>{me.player.displayName}</strong>
            <span>{t.archetypes[me.player.politics]}</span>
          </span>
        </div>

        <SimulationClock lang={lang} speed={me.timeScale} viewer={me.player.id} />
        <HailIndicator />
        <Relay key={me.player.id} viewer={me.player.id} shortcuts={allow.hotkeys}
          lang={lang} />
        <PictureControl />
        <AudioControls />
        <button type="button" className="ots-open" aria-label={instrument(lang,'access')} title={instrument(lang,'access')} aria-haspopup="dialog" aria-keyshortcuts={bridgeHotkey('access')} aria-expanded={settings} onClick={()=>adjust(true)}><Settings2 size={19} aria-hidden="true"/></button>

        <FullScreenKey lang={lang} />
        <button
          className="ls-ribbon__logout"
          type="button"
          onClick={() => void logout()}
          aria-label={labels.logout}
          title={labels.logout}
        >
          <LogOut size={18} aria-hidden="true" />
        </button>
      </header>

      <nav className="ls-command-rail" aria-label={instrument(lang,'nav')} lang={lang}>
        <div className="ls-command-rail__beam" aria-hidden="true" />
        <div className="ls-command-rail__group">
          <RailButton
            icon={<MapIcon size={18} />}
            label={labels.galaxy}
            hotkey={bridgeHotkey('galaxy')}
            active={view.kind === 'galaxy' && !view.fleet}
            onClick={() => setView({ kind: 'galaxy' })}
          />
        </div>

        <div className="ls-command-rail__group ls-command-rail__group--worlds">
          <RailButton icon={<Orbit size={19}/>} label={worldCopy[school.locale].open} hotkey={bridgeHotkey('directory')}
            onClick={()=>showDirectory(true)} />
          <div className="world-ports" role="group" aria-label={labels.planets}>
          {me.planets.map((p,index) => (
            <RailButton
              key={p.id}
              {...(index === 0 && {hotkey:bridgeHotkey('planet')})}
              icon={p.awaitingFounders?p.orbital?<Satellite size={18}/>:<MapPin size={18}/>:<Globe2 size={18} />}
              label={p.name}
              smallName={tags.get(p.id)}
              active={activeWorld===p.id}
              onClick={()=>openWorld(p)}
            />
          ))}
          </div>
        </div>

        <div className="ls-command-rail__group ls-command-rail__group--network">
          <RailButton
            icon={<Rocket size={18} />}
            label={labels.fleet}
            hotkey={bridgeHotkey('fleet')}
            active={view.kind === 'galaxy' && !!view.fleet}
            onClick={()=>setView({kind:'galaxy',fleet:true})}
          />
          <RailButton
            icon={me.radarBell
              ? <BellRing className="radar-bell" size={18} />
              : <ShieldCheck size={18} />}
            label={labels.defense}
            hotkey={bridgeHotkey('defense')}
            active={view.kind === 'combat'}
            onClick={() => setView({ kind: 'combat' })}
          />
          <RailButton
            icon={<Store size={18} />}
            label={labels.market}
            hotkey={bridgeHotkey('market')}
            active={view.kind === 'market'}
            onClick={() => setView({ kind: 'market' })}
          />
          <RailButton
            icon={<ChartNoAxesCombined size={18} />}
            label={labels.bourse}
            hotkey={bridgeHotkey('bourse')}
            active={view.kind === 'bourse'}
            onClick={() => setView({ kind: 'bourse' })}
          />
          <RailButton
            icon={<MessagesSquare size={18} />}
            label={labels.comms}
            hotkey={bridgeHotkey('comms')}
            active={view.kind === 'comms' && view.tab !== 'charters'}
            onClick={() => setView({ kind: 'comms' })}
          />
          <RailButton
            icon={<Flag size={18} />}
            label={labels.factions}
            hotkey={bridgeHotkey('factions')}
            active={view.kind === 'comms' && view.tab === 'charters'}
            onClick={() => setView({ kind: 'comms', tab: 'charters' })}
          />
          {me.localRegistry&&<RailButton icon={<BookKey size={18}/>} label={instrument(lang,'registry')} hotkey={bridgeHotkey('registry')} active={view.kind==='registry'} onClick={()=>setView({kind:'registry'})}/>}
        </div>

        <div className="ls-command-rail__group ls-command-rail__group--codex">
          <RailButton
            icon={<GraduationCap size={19}/>}
            label={instrument(lang,'watch')}
            hotkey={bridgeHotkey('watch')}
            active={school.expanded}
            onClick={school.toggle}
          />
          <RailButton
            icon={<BookOpen size={18} />}
            label="Codex"
            hotkey={bridgeHotkey('codex')}
            active={codex !== null}
            onClick={openManual}
          />
        </div>

        <div className="bridge-vents" aria-hidden="true"/>
      </nav>

      <main id="ls-game-stage" className="ls-game-stage" tabIndex={-1}>
        {view.kind==='registry'&&me.localRegistry? (
          view.custody? (
            <StationGate station={bridgeStations.custody} lang={lang}>
              {(Custody)=><Custody key={me.player.id} world={view.world} subject={view.subject} drawerKey={view.drawer} lang={lang} openHelp={()=>openCodex({section:'registry'})}/>}
            </StationGate>
          ):(
            <StationGate station={bridgeStations.registry} lang={lang}>
              {(Registry)=><Registry key={view.world??me.player.id} worldId={view.world} lang={lang} openHelp={()=>openCodex({section:'registry'})}/>}
            </StationGate>
          )
        ):view.kind === 'galaxy' ? (
          view.fleet ? (
            <StationGate station={bridgeStations.fleet} lang={lang}>{(Fleet)=><Fleet lang={lang}/>}</StationGate>
          ) : (
            <StationGate station={bridgeStations.chart} lang={lang}>{(Chart)=><Chart lang={lang}/>}</StationGate>
          )
        ) : view.kind === 'comms' ? (
          <StationGate station={bridgeStations.comms} lang={lang}>
            {(Comms)=><Comms initialTab={view.tab} bodyId={view.bodyId} />}
          </StationGate>
        ) : view.kind === 'combat' ? (
          <StationGate station={bridgeStations.combat} lang={lang}>{(Combat) =>
            import.meta.env.DEV && dial
              ? <ReceiptClock value={view.tab === 'assaults'}><Combat /></ReceiptClock>
              : <Combat />
          }</StationGate>
        ) : view.kind === 'ruins' ? (
          <StationGate station={bridgeStations.ruins} lang={lang}>
            {(Ruins)=><Ruins key={view.bodyId} bodyId={view.bodyId} lang={lang}/>}
          </StationGate>
        ) : view.kind === 'market' ? (
          <StationGate station={bridgeStations.market} lang={lang}>{(Market)=><Market />}</StationGate>
        ) : view.kind === 'bourse' ? (
          <StationGate station={bridgeStations.bourse} lang={lang}>
            {(Bourse)=><Bourse key={me.player.id} viewer={me.player.id} give={view.give} get={view.get} world={view.bodyId} lang={lang} guide={()=>openCodex({section:'bourse'})}/>}
          </StationGate>
        ) : (
          view.kind==='planet' && (
            <StationGate station={bridgeStations.colony} lang={lang}>
              {(Colony)=><Colony lang={lang} key={view.planetId} planetId={view.planetId} />}
            </StationGate>
          )
        )}
      </main>

      {settings&&<StationGate station={bridgeStations.settings} lang={lang} close={()=>adjust(false)} fallback={<p role="status" className="wd-loading">{instrument(lang,'loading')}</p>}>
        {(OpticalDesk)=><OpticalDesk lang={lang} language={locale=>school.preferences({locale})} device={device}
          close={()=>adjust(false)} active={activeStation} go={travel} items={deskRoutes} />}
      </StationGate>}
      {directory&&<StationGate station={bridgeStations.directory} lang={lang} close={()=>showDirectory(false)} fallback={<p role="status" className="wd-loading">{worldCopy[school.locale].title}…</p>}>
        {(WorldIndex)=><WorldIndex worlds={me.planets} language={school.locale} current={activeWorld}
          close={()=>showDirectory(false)} choose={openWorld}/>}
      </StationGate>}
      {school.room}
      {codex !== null ? (
        <StationGate station={bridgeStations.codex} lang={lang} close={()=>openCodex(null)} fallback={<p role="status" className="wd-loading">Codex…</p>}>
          {(Codex)=><Codex
            lang={lang}
            registry={me.localRegistry}
            initialSection={codex.section}
            topic={codex.topic}
            onWatch={()=>{openCodex(null);school.open();}}
            planetId={currentPlanet?.id ?? null}
            onClose={() => openCodex(null)}
          />}
        </StationGate>
      ) : null}
    </div>
    </HelpContext.Provider>
    </Reports>
    </BridgeLanguage>
    </DurationProvider>
  );
}
