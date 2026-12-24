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
import {lazy as loadScreen,Suspense as StationWait} from 'react'
import {BookKey,Satellite,MapPin,Orbit} from 'lucide-react'
import {useMemo} from 'react'
import {railTags} from '../directory/railTags'
import {worldCopy} from '../directory/worldCopy'
import '../directory/worldRail.css'
const WorldIndex=loadScreen(()=>import('../directory/WorldIndex'))
const CustodyScreen=loadScreen(()=>import('../custody/CustodyRoom'))
const RegistryScreen=loadScreen(()=>import('../registry/RegistryRoom'))
import {
  ChevronRight,
  CircleUserRound,
  Map as MapIcon,
  Globe2,
  LockKeyhole,
  Rocket,
  ShieldCheck,
  Store,
  MessagesSquare,
  Flag,
  LogOut,
  GraduationCap,
  BookOpen,
} from 'lucide-react';
import { type ReactNode, useLayoutEffect, useState } from 'react';
import { t } from '../i18n/en.js';
import { useAppState } from '../state.tsx';
import { GalaxyMap } from '../scenes/GalaxyMap.tsx';
import { PlanetView } from '../scenes/PlanetView.tsx';
import { Codex } from '../codex/Codex.tsx';
import { type CodexSectionId, defaultSectionFor } from '../codex/sections.tsx';
import { codexEn } from '../codex/strings.ts';
import { sound } from '../audio/effects';
import { SimulationClock } from '../components/SimulationClock';
import { HailIndicator } from '../diplomacy/EntryPoints';
import { CombatScreen } from '../combat/CombatScreen';
import { CommsScreen } from './CommsScreen.tsx';
import { MarketScreen } from './MarketScreen.tsx';
import { FleetScreen } from './FleetScreen';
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
  const {snapshot:{mood,prefs}}=useAudio()
  const { view, setView, logout } = useAppState();
  const openWorld=(p:Me['planets'][number])=>setView(p.awaitingFounders&&me.localRegistry?{kind:'registry',world:p.id}:p.orbital?{kind:'galaxy',bodyId:p.id}:{kind:'planet',planetId:p.id})
  const school=useFlightSchool(me,setView);
  const [directory, showDirectory]=useState(false)
  const tags=useMemo(()=>railTags(me.planets),[me.planets])
  const activeWorld=view.kind==='planet'?view.planetId:view.kind==='registry'?view.world:view.kind==='galaxy'&&!view.fleet?view.bodyId:undefined
  const [codexSection, setCodexSection] = useState<CodexSectionId | null>(null);
  useLayoutEffect(()=>{
    function navigate(e:KeyboardEvent){
      if(!me||directory||e.isComposing||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.repeat||
        (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable=true],[role=dialog]'))||
        document.querySelector('[aria-modal=true]'))return;
      switch(e.key.toLowerCase()){
        case 'w':showDirectory(true);break;
        case 'h':school.toggle();break;
        case '?':setCodexSection(defaultSectionFor(view.kind));break;
        case 'g':setView({kind:'galaxy'});break;
        case 'f':setView({kind:'galaxy',fleet:true});break;
        case 'm':setView({kind:'market'});break;
        case 'c':setView({kind:'comms'});break;
        case 'b':setView({kind:'comms',tab:'charters'});break;
        case 'r':if(me.localRegistry)setView({kind:'registry'});else return;break;
        case 'd':setView({kind:'combat'});break;
        case 'p':if(me.planets[0])openWorld(me.planets[0]);break;
        default:return;
      }
      sound('latch');
      e.preventDefault();
    }
    window.addEventListener('keydown',navigate);
    return ()=>window.removeEventListener('keydown',navigate);
  },[me,setView,view,school.toggle,directory]);

  const currentPlanet =
    view.kind === 'planet'
      ? me.planets.find((planet) => planet.id === view.planetId)
      : null;
  const currentViewLabel =
    view.kind==='registry'?(school.locale==='fr'?'Registre':'Registry'):
    view.kind === 'galaxy'
      ? view.fleet?t.nav.fleet:t.nav.galaxy
      : view.kind === 'market'
        ? t.nav.market
        : view.kind === 'comms'
          ? view.tab==='charters'?t.nav.factions:t.nav.comms
          : view.kind === 'combat' ? t.nav.defense : (currentPlanet?.name ?? t.nav.planets);

  return (
    <Reports value={school.record}>
    <div className="ls-shell" data-action={prefs.lighting?mood:undefined}>
      <a className="ls-skip-link" href="#ls-game-stage">
        Skip to game view
      </a>

      <header className="ls-ribbon">
        <a className="ls-ribbon__brand" href="/" aria-label="Reconnect to bridge" title={t.appName+' · Reconnect to bridge'}>
          <span className="ls-ribbon__brand-icon" aria-hidden="true">
            <img src="/atg.svg" alt="" width={36} height={36} />
          </span>
          <span className="ls-ribbon__wordmark">
            <strong>ATG</strong>
            <span>ACROSS THE GALAXIES</span>
          </span>
        </a>

        <div className="ls-ribbon__location" aria-label={currentViewLabel}>
          <span>{t.nav.bridge}</span>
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

        <SimulationClock speed={me.timeScale} />
        <HailIndicator />
        <Relay key={me.player.id} viewer={me.player.id}/>
        <PictureControl />
        <AudioControls />

        <button
          className="ls-ribbon__logout"
          type="button"
          onClick={() => void logout()}
          aria-label={t.nav.logout}
          title={t.nav.logout}
        >
          <LogOut size={18} aria-hidden="true" />
        </button>
      </header>

      <nav className="ls-command-rail" aria-label="Main">
        <div className="ls-command-rail__beam" aria-hidden="true" />
        <div className="ls-command-rail__group">
          <RailButton
            icon={<MapIcon size={18} />}
            label={t.nav.galaxy}
            hotkey="G"
            active={view.kind === 'galaxy' && !view.fleet}
            onClick={() => setView({ kind: 'galaxy' })}
          />
        </div>

        <div className="ls-command-rail__group ls-command-rail__group--worlds">
          <RailButton icon={<Orbit size={19}/>} label={worldCopy[school.locale].open} hotkey="W"
            onClick={()=>showDirectory(true)} />
          <div className="world-ports" role="group" aria-label={t.nav.planets}>
          {me.planets.map((p,index) => (
            <RailButton
              key={p.id}
              {...(index === 0 && {hotkey:'P'})}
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
            label={t.nav.fleet}
            hotkey="F"
            active={view.kind === 'galaxy' && !!view.fleet}
            onClick={()=>setView({kind:'galaxy',fleet:true})}
          />
          <RailButton
            icon={<ShieldCheck size={18} />}
            label={t.nav.defense}
            hotkey="D"
            active={view.kind === 'combat'}
            onClick={() => setView({ kind: 'combat' })}
          />
          <RailButton
            icon={<Store size={18} />}
            label={t.nav.market}
            hotkey="M"
            active={view.kind === 'market'}
            onClick={() => setView({ kind: 'market' })}
          />
          <RailButton
            icon={<MessagesSquare size={18} />}
            label={t.nav.comms}
            hotkey="C"
            active={view.kind === 'comms' && view.tab !== 'charters'}
            onClick={() => setView({ kind: 'comms' })}
          />
          <RailButton
            icon={<Flag size={18} />}
            label={t.nav.factions}
            hotkey="B"
            active={view.kind === 'comms' && view.tab === 'charters'}
            onClick={() => setView({ kind: 'comms', tab: 'charters' })}
          />
          {me.localRegistry&&<RailButton icon={<BookKey size={18}/>} label={school.locale==='fr'?'Registre':'Registry'} hotkey="R" active={view.kind==='registry'} onClick={()=>setView({kind:'registry'})}/>}
        </div>

        <div className="ls-command-rail__group ls-command-rail__group--codex">
          <RailButton
            icon={<GraduationCap size={19}/>}
            label={school.locale==='fr'?'Formation':'First watch'}
            hotkey="H"
            active={school.expanded}
            onClick={school.toggle}
          />
          <RailButton
            icon={<BookOpen size={18} />}
            label={codexEn.open}
            hotkey="?"
            active={codexSection !== null}
            onClick={() => setCodexSection(defaultSectionFor(view.kind))}
          />
        </div>

        <div className="bridge-vents" aria-hidden="true"/>
      </nav>

      <main id="ls-game-stage" className="ls-game-stage" tabIndex={-1}>
        {view.kind==='registry'&&me.localRegistry? (
            <StationWait fallback={<p role="status">ATG · {school.locale==='fr'?'Lecture du registre…':'Reading registry…'}</p>}>
              {view.custody?<CustodyScreen key={me.player.id} world={view.world} subject={view.subject} drawerKey={view.drawer} lang={school.locale} openHelp={()=>setCodexSection('registry')}/>:<RegistryScreen key={view.world??me.player.id} worldId={view.world} lang={school.locale} openHelp={()=>setCodexSection('registry')}/>}
            </StationWait>
        ):view.kind === 'galaxy' ? (
          view.fleet ? <FleetScreen lang={school.locale}/> : <GalaxyMap lang={school.locale} />
        ) : view.kind === 'comms' ? (
          <CommsScreen initialTab={view.tab} bodyId={view.bodyId} />
        ) : view.kind === 'combat' ? (
          <CombatScreen />
        ) : view.kind === 'market' ? (
          <MarketScreen />
        ) : (
          view.kind==='planet' && <PlanetView lang={school.locale} key={view.planetId} planetId={view.planetId} />
        )}
      </main>

      {directory&&<StationWait fallback={<p role="status" className="wd-loading">{worldCopy[school.locale].title}…</p>}>
        <WorldIndex worlds={me.planets} language={school.locale} current={activeWorld}
          close={()=>showDirectory(false)} choose={openWorld}/>
      </StationWait>}
      {school.room}
      {codexSection !== null ? (
        <Codex
          registry={me.localRegistry}
          initialSection={codexSection}
          onWatch={()=>{setCodexSection(null);school.open();}}
          planetId={currentPlanet?.id ?? null}
          onClose={() => setCodexSection(null)}
        />
      ) : null}
    </div>
    </Reports>
  );
}
