/** @spec docs/BACKLOG.md#O5-51 | docs/DESIGN_SYSTEM_APP.md §14.240 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/MANUAL_PLAN.md §10.120 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-45 | docs/AUDIO_PLAN.md §11.2 | docs/DAT.md §14.46 | docs/DESIGN_SYSTEM_APP.md §14.67 | docs/MANUAL_PLAN.md §10.46 */
/** @spec docs/BACKLOG.md#O1-44 | docs/OVERHAUL.md §O1.44 | docs/ASSET_PIPELINE.md §10.11 | docs/DESIGN_SYSTEM_APP.md §14.66 | docs/DAT.md §14.45 | docs/MANUAL_PLAN.md §10.45 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  Aperture,
  ChevronUp,
  ChevronDown,
  Construction,
  LocateFixed,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Scan,
  Video,
  X,
} from 'lucide-react';
import type { Language } from '../i18n/terms';
import { levelMark, term } from '../i18n/catalogue';
import { siteName } from '../i18n/genericMine';
import { powerLabels, powerNumber } from '../i18n/powerLabels';
import { formatPeople } from '../i18n/displayUnits';
import { MotionHold } from '../access/MotionHold';
import { gameNow, scheduleCalendar } from '../hooks/devClock';
import { useGameClock } from '../hooks/useGameClock';
import { worksLabels } from '../i18n/worksLabels';
import { useReducedMotion } from '../access/useReducedMotion';
import { useDialogFocus } from './useDialogFocus';
import {
  mechanismFor,
  mechanismLabels,
  equipped,
  progressOf,
  siteSignature,
  type SiteReading,
} from '../scenes/three/worksite/site';
import type { WorkStage } from '../scenes/three/worksite/workStage';
import type { LensKey, WorkAngle } from '../scenes/three/worksite/workLens';
import './WorkshopMonitor.css';

import { isStore } from '../scenes/three/architecture/stockReadings';
import { useAudio } from '../audio/useAudio';
import type { ListeningDesk } from '../audio/listeningDesk';
import { flightTools } from '../i18n/flightTools';
import { isFlight } from '../scenes/three/architecture/flightService';
import { tradeTools } from '../i18n/tradeTools';
import { isTradeSite, medicine } from '../tradeSites';
import { unattended } from '../scenes/three/architecture/tradeCrew';
import { factoryTools } from '../i18n/factoryTools';
import { crewWords } from '../i18n/construction';
import { routeValue } from '../i18n/issuedNames';
import type { MachinePart } from '../i18n/productionTools';
import { isYard, yardAt } from '../scenes/three/architecture/yardOrders';
import { civicAt, civicLevel, isCivic, keptDeck } from '../scenes/three/architecture/civicWork';
import { civicPart, civicParts, civicReason } from '../i18n/civicTools';
import { yardReason } from '../i18n/yardTools';
import { MachineTools } from './WaterTools';
interface Feed {
  listener?: ListeningDesk;
  lang: Language;
  source: string;
  site: SiteReading;
  reason?: string;
  sampleControl?: ReactNode;
}

function status({ lang, site, reason }: Feed, now: number, duty: number) {
  const b = site.building,
    fr = lang === 'fr';
  if (site.frozenAt != null) return fr ? 'Monde sous scellés' : 'World sealed';
  if (b.condition?.repairDueAt != null) return fr ? 'En réparation' : 'Under repair';
  if (b.condition?.abandoned) return fr ? 'Abandonné' : 'Abandoned';
  if (b.condition?.hp === 0) return fr ? 'Hors service' : 'Out of service';
  if (b.status === 'retooling' || b.status === 'occupied' || b.status === 'unpowered') return term(lang, b.status);
  if (site.civic && keptDeck(b)) {
    const deck = civicAt(site.civic, now);
    if (deck.stop) return civicReason(lang, deck);
  }
  if (b.status !== 'active') {
    const crew = crewWords[lang];
    const state = b.works?.state === 'suspended' ? crew.suspended
      : b.works?.state === 'waiting' ? crew.waitNotice : term(lang, b.status);
    return state + ' · ' + worksLabels[lang].stage[progressOf(site, now).stage];
  }
  const stop = site.power?.reading.reasons.stop;
  if (stop) return powerLabels[lang].reasons[stop];
  if (duty > 0 && site.flight?.waiting)
    return flightTools[lang].waiting[site.flight.grade === 1 ? 'optics' : 'fuel'][site.flight.waiting];
  if (site.civic) return civicReason(lang, civicAt(site.civic, now));
  if (site.yard && site.staffed) return yardReason(lang, yardAt(site.yard, now));
  if (duty > 0) return fr ? 'En service' : 'Running';
  if (!site.staffed) return fr ? 'Site inhabité' : 'Uninhabited';
  if (site.flight?.stop) return flightTools[lang].stops[site.flight.stop];
  if (site.unattended || unattended(b)) return tradeTools[lang].noHands;
  if (b.key === 'lab' && !medicine(b.recipe)) return tradeTools[lang].noRecipe;
  // A thin crew only slows the work: an empty fixture has a reason of its own.
  const thin = b.limiting === 'understaffed' && b.workforce > 0 && b.runPct > 0;
  if (b.limiting && b.limiting !== 'ok' && reason && !(site.idle && thin)) return reason;
  if ((b.recipe || b.key === 'workshop') && b.runPct === 0) return fr ? 'Production suspendue' : 'Production paused';
  if (b.workforceOptimal > 0 && b.workforce === 0) return fr ? 'Sans personnel' : 'Unstaffed';
  const { idle } = site, words = factoryTools[lang];
  if (idle) return idle === 'order' ? words.noOrder : idle === 'room' ? words.noRoom
    : idle === 'workshop' ? words.noShop : words.noPart + term(lang, idle);
  return fr ? 'En veille' : 'Standby';
}

export function InspectFacility(props: Feed) {
  const [open, show] = useState(false);
  const label = props.lang === 'fr' ? 'Inspecter le site' : 'Inspect site';
  return (
    <>
      <button
        type="button"
        className="work-loupe"
        onClick={() => show(true)}
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
      >
        <img className="surface-elevation" src={props.source} alt="" />
        <span>
          <Scan size={16} aria-hidden="true" />
        </span>
      </button>
      {open && createPortal(<LiveMonitor {...props} close={() => show(false)} />, document.body)}
    </>
  );
}

function LiveMonitor(props: Feed & { close: () => void }) {
  const { manager } = useAudio();
  return <WorkshopMonitor {...props} listener={manager.listener} />;
}
export function WorkshopMonitor(props: Feed & { close: () => void }) {
  const { lang, site, source, close, listener } = props;
  const b = site.building;
  const ref = useDialogFocus(close),
    title = useId(),
    hint = useId();
  const fallbackFocus = useRef<HTMLButtonElement>(null);
  const stage = useRef<WorkStage>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [still, hold] = useState(false);
  const reduced = useReducedMotion();
  const [angle, select] = useState<WorkAngle>('establish');
  const [connection, link] = useState<'wait' | 'off' | 'on'>('wait');
  const [attempt, retry] = useState(0);
  const signature = siteSignature(site);
  const [part, selectPart] = useState<MachinePart>();
  const feed = useRef({ site, angle, still, reduced, listener, selectPart });
  feed.current = { site, angle, still, reduced, listener, selectPart };
  useEffect(() => selectPart(undefined), [signature, angle]);
  useEffect(() => {
    if ((part === 'yardWork' && !site.yard?.fit.part) || (part === 'benchWork' && !site.yard?.fit.article))
      selectPart(undefined);
  }, [part, site.yard]);
  const online = connection === 'on',
    fallback = connection === 'off';
  const fr = lang === 'fr';
  const word = (en: string, frText: string) => (fr ? frText : en);
  const label = siteName(lang, b);
  const detail = mechanismLabels[mechanismFor(b)][fr ? 1 : 0];
  const time = useGameClock(), now = site.yard || site.civic ? gameNow() : time;
  const yard = site.yard && yardAt(site.yard, now);
  const civic = site.civic && civicAt(site.civic, now);
  const outdated = part && civicPart(part) && !civicParts(b.key, civicLevel(b), civic)?.includes(part);
  useEffect(() => { if (outdated) selectPart(undefined); }, [outdated]);
  const [, wake] = useState(0);
  // A checkpoint can fall between countdown ticks, including on a still.
  const due = civic?.next ?? yard?.next;
  useEffect(() => due === undefined ? undefined : scheduleCalendar(due, () => wake(n => n + 1)), [due]);
  const current = angle !== 'machine' ? label : equipped(site, now) ? detail : worksLabels[lang].stores;
  // A staffed store can wait a long time for the next real movement.
  const duty = keptDeck(b) && civic ? civic.load : site.works ?? civic?.load ??
    (yard ? yard.load : isStore(b.key) ? site.drives?.get(b.id)?.activity ?? 0 : site.load);
  const state = status(props, now, duty);
  const interlocked = isCivic(b.key) || isFlight(b.key) || isYard(b.key);
  const headcount = !interlocked || b.workforce > 0 || b.works?.workers != null || b.condition?.repairOre || site.power;
  // A photograph shows a building that stands. A bare site has none.
  const works = progressOf(site, now), bare = works.stage !== 'finished' && !works.goal && !keptDeck(b);
  const paused = still || reduced;
  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    link('wait');
    const controller = new AbortController();
    function fail() {
      if (controller.signal.aborted) return;
      clearTimeout(deadline);
      controller.abort();
      stage.current = undefined;
      link('off');
    }
    const deadline = window.setTimeout(fail, 18000);
    void import('../scenes/three/worksite/workStage')
      .then(async ({ inspectWorksite }) => {
        const live = await inspectWorksite(surface, feed.current, controller.signal, fail, () => {
          clearTimeout(deadline);
          if (!controller.signal.aborted) link('on');
        });
        if (!live || controller.signal.aborted) return;
        stage.current = live;
        live.read(feed.current);
      })
      .catch(fail);
    return () => {
      clearTimeout(deadline);
      controller.abort();
      stage.current = undefined;
    };
  }, [signature, attempt, listener]);
  useEffect(() => {
    stage.current?.read(feed.current);
    if (
      ref.current &&
      (document.activeElement === document.body || document.activeElement?.matches(':disabled'))
    )
      fallbackFocus.current?.focus({ preventScroll: true });
  }, [angle, still, reduced, site, connection, ref]);
  const lens = (move: LensKey, en: string, translation: string, icon: ReactNode) => {
    const caption = word(en, translation);
    return (
      <button
        type="button"
        disabled={!online}
        title={caption}
        aria-label={caption}
        onClick={() => stage.current?.key(move)}
      >
        {icon}
      </button>
    );
  };
  const channel = (shot: WorkAngle, en: string, translation: string, icon: ReactNode) => (
    <button
      type="button"
      disabled={!online}
      className="work-shot"
      aria-pressed={angle === shot}
      onClick={() => select(shot)}
    >
      {icon}
      {word(en, translation)}
    </button>
  );
  const dismiss = word('Return to building', 'Retour au bâtiment');
  const description = word(
    'Drag or use arrow keys to turn and tilt. Wheel or + / − to zoom.',
    'Glisser ou utiliser les flèches pour pivoter et incliner. Molette ou + / − pour zoomer.',
  );
  return (
    <div
      className="work-shade"
      onMouseDown={(e) => {
        if (e.currentTarget === e.target) close();
      }}
    >
      <div
        ref={ref}
        className="work-monitor"
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-labelledby={title}
        onKeyDown={(e) => e.stopPropagation()}
        data-motion={paused ? 'hold' : 'live'}
      >
        <header>
          <div className="work-emblem">
            <Aperture aria-hidden="true" size={27} />
          </div>
          <div className="work-badge">
            <small>
              {site.name} ·{' '}
              {site.orbital ? word('Orbital deck', 'Plateforme orbitale') : term(lang, site.climate)}
            </small>
            <h2 id={title}>
              {label} <span> {levelMark(lang, b.level)}</span>
            </h2>
          </div>
          <div className="work-duty" data-on={duty > 0}>
            <strong aria-live={interlocked || isTradeSite(b.key) ? 'polite' : undefined} aria-atomic={interlocked || undefined}>
              <i />
              {state}
            </strong>
            {!!headcount && <span>
              {b.works?.workers != null
                ? crewWords[lang].posted(formatPeople(lang, b.works.workers))
                : b.condition?.repairOre
                ? word('Integrity', 'Intégrité') + ' ' + routeValue(b.condition.hp, lang) + ' / ' + routeValue(b.condition.maxHp, lang)
                : site.power
                  ? powerNumber(site.power.reading.now, lang) + ' ' + powerLabels[lang].unit
                  : b.recipe === 'generic_mine' ? powerLabels[lang].alone
                  : word('Personnel', 'Personnel') + ' ' + formatPeople(fr ? 'fr' : 'en', b.workforce)}
            </span>}
          </div>
          <button
            type="button"
            ref={fallbackFocus}
            className="work-back"
            onClick={close}
            title={dismiss}
            aria-label={dismiss}
          >
            <X size={21} />
          </button>
          {import.meta.env.DEV && props.sampleControl}
        </header>
        <div className="work-frame" data-signal={connection}>
          <canvas
            key={signature + '-' + attempt}
            ref={canvas}
            aria-label={current}
            aria-describedby={hint}
            tabIndex={online ? 0 : -1}
          />
          {!online && (
            <div className="work-wait" role="status">
              {bare ? (
                <>
                  <Construction size={72} strokeWidth={1.2} aria-hidden="true" />
                  <strong>{worksLabels[lang].stage[works.stage]}</strong>
                </>
              ) : (
                <img src={source} alt={label} />
              )}
              {fallback ? (
                <>
                  <span>
                    {bare
                      ? word('Video unavailable', 'Vidéo indisponible')
                      : word(
                          'Video unavailable · Site photograph',
                          'Vidéo indisponible · Photographie du site',
                        )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      fallbackFocus.current?.focus({ preventScroll: true });
                      retry((i) => i + 1);
                    }}
                  >
                    {word('Reconnect', 'Reconnecter')}
                  </button>
                </>
              ) : (
                word('Connecting to site…', 'Connexion au site…')
              )}
            </div>
          )}
          {((online && angle === 'machine') || (fallback && isCivic(b.key))) && equipped(site, now) && (
            <MachineTools key={signature} lang={lang} building={b} fit={site.yard?.fit}
              civic={civic} selected={part} choose={selectPart} />
          )}
          {online && (
            <>
              <div className="work-cut" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </div>
              <div className="work-signal">
                <i />
                {paused ? word('Still', 'Fixe') : word('Live', 'Direct')}
              </div>
              {(!interlocked || angle === 'machine') && (
                <div className="work-index" aria-live="polite">{current}</div>
              )}
            </>
          )}
        </div>
        <div className="work-console">
          <div role="group" aria-label={word('View', 'Vue')}>
            {channel('establish', 'Whole site', 'Ensemble', <Video size={16} />)}
            {channel('machine', 'Machinery', 'Machines', <Scan size={16} />)}
          </div>
          <div role="group" aria-label={word('Camera', 'Caméra')}>
            {lens('ArrowLeft', 'Turn left', 'Tourner à gauche', <RotateCcw size={17} />)}
            {lens('ArrowRight', 'Turn right', 'Tourner à droite', <RotateCw size={17} />)}
            {lens('ArrowUp', 'Raise camera', 'Monter la caméra', <ChevronUp size={19} />)}
            {lens('ArrowDown', 'Lower camera', 'Descendre la caméra', <ChevronDown size={19} />)}
            {lens('-', 'Zoom out', 'Éloigner', <Minus size={17} />)}
            {lens('+', 'Zoom in', 'Rapprocher', <Plus size={17} />)}
            {lens('Home', 'Reset camera', 'Recentrer', <LocateFixed size={17} />)}
          </div>
          <MotionHold lang={fr ? 'fr' : 'en'} className="work-hold">
            <button
              className="work-shutter"
              type="button"
              disabled={!online}
              aria-pressed={still}
              onClick={() => hold(!still)}
            >
              {still ? <Play size={16} /> : <Pause size={16} />}
              {still ? word('Resume', 'Reprendre') : word('Still frame', 'Arrêt sur image')}
            </button>
          </MotionHold>
        </div>
        <footer id={hint}>
          <span>{description}</span>
          <span>{word('Esc · Back', 'Échap · Retour')}</span>
        </footer>
      </div>
    </div>
  );
}
