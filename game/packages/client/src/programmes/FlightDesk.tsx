/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109, §14.106 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93, §10.90 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { formatDeadline } from '../i18n/devClock';
import { fleetLabels } from '../i18n/fleetLabels';
import { term } from '../i18n/catalogue';
import { placeWord } from '../scenes/whereabouts';
import { resourceName } from '../i18n/terms';
import { detailText, problemText } from '../i18n/problems';
import {jointFlight} from '../watch/fleetIndex'
import {useLanguage,useLanguageControl} from '../i18n/session';
import { useState, useRef, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  ArrowUpFromLine,
  ChevronRight,
  ClipboardCheck,
  Crosshair,
  FileClock,
  Fuel,
  Orbit,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  MIN_CREW,
  MAX_PROGRAMME_DAYS,
  type HullSize,
  type FlightProgramme,
  type FlightRecord,
  type ProgrammeChange,
} from '@atg/shared';
import { api, type ShipView, type GalaxyBody, type StargateView } from '../api';
import { crewBlock, readyCrew } from '../watch/crewReserves';
import { useDialogFocus } from '../components/useDialogFocus';
import { Analog, Indicator } from '../components/Hardware';
import { ShuttleEditor, type RouteOrder } from './ShuttleEditor';
import { PassageDesk, type CircuitOrder } from './PassageDesk';
import { PatrolEditor, patrolWarnings, type PatrolValue } from './PatrolEditor';
import { ConvoyDesk, type ConvoyPlan } from './ConvoyDesk';
import { measureCheck } from './measureCheck';
import { ConditionRack, type GateCheck } from './ConditionRack';
import { ProgramStrip } from './ProgramStrip';
import { VesselStage } from '../scenes/three/VesselStage';
import { gaugeReading, type FreightReading } from './gaugeReading';
import { TapeSignal } from './TapeSignal';
import { LogSlips } from './LogSlips';
import { Reviewed } from './Reviewed';
import {
  gatePaths,
  goodsFor,
  modeName,
  origin,
  point,
  preflight,
  readyPorts,
  resource,
  routeTicket,
  spare,
  type Language,
  type Mode,
} from './logbook';
import { type useFlightBook, useHarbour } from './useFlightBook';
import './flight.css';
import { routeValue } from '../i18n/issuedNames';

export type FlightDeskProps = {
  ship: ShipView;
  fleet: ShipView[];
  bodies: GalaxyBody[];
  gates: StargateView[];
  book: ReturnType<typeof useFlightBook>;
  viewer: string;
  close: () => void;
  refresh: () => Promise<void>;
};
const keys: Mode[] = ['shuttle', 'trade', 'patrol', 'escort', 'support'];
const icon = {
  shuttle: ArrowUpFromLine,
  trade: ArrowLeftRight,
  patrol: Crosshair,
  escort: Shield,
  support: Fuel,
};
const initialPatrol = (): PatrolValue => ({ points: [], period: 1, engage: 'hold' });
const digits = (v: number) => Number(v.toFixed(3));
function slotAvailable(m: Mode, s: ShipView) {
  switch (m) {
    case 'shuttle':
      return !s.crusader && s.containers > 0;
    case 'trade':
      return s.hullCategory === 'cargo' || s.hullCategory === 'civil';
    case 'patrol':
    case 'escort':
      return s.hullCategory === 'combat';
    case 'support':
      return s.tankU > 0;
  }
}
type DeskProblem = 'berths' | 'route' | { patrol: PatrolValue; sites: GalaxyBody[] } | { error: unknown };
type DeskNews = keyof (typeof news)['en'];
const news = {
  en: {
    stopped: 'Programme stopped. Paid flights continue.',
    resumed: 'Resume requested.',
    signed: 'Programme signed.',
  },
  fr: {
    stopped: 'Ordre arrêté. Les vols payés continuent.',
    resumed: 'Reprise demandée.',
    signed: 'Programme signé.',
  },
};
function describeProblem(problem: DeskProblem, lang: Language): string {
  if (problem === 'berths') return lang === 'fr' ? 'Escales indisponibles.' : 'Review both berths.';
  if (problem === 'route') return lang === 'fr' ? 'Relire les escales.' : 'Review the route again.';
  if ('error' in problem) return problemText(problem.error, lang, true);
  return patrolWarnings(problem.sites, problem.patrol, lang)[0] ?? '';
}
export function FlightDesk({ ship, fleet, bodies, gates, book, viewer, close, refresh }: FlightDeskProps) {
  const t = book.rows?.find((record) => record.shipId === ship.id);
  const [modeKey, pick] = useState<Mode>(
    t?.signature.kind ?? (ship.hullCategory === 'combat' ? 'patrol' : 'shuttle'),
  );
  const [freight, setFreight] = useState<FreightReading | null>(null);
  const [closed, setClosed] = useState<FlightRecord>();
  const [draft, setDraft] = useState<FlightProgramme>();
  const [latched, lock] = useState(false);
  const [error, warn] = useState<DeskProblem | null>(null);
  const [message, tell] = useState<DeskNews | null>(null);
  const [conditions, setConditions] = useState<GateCheck[]>([]);
  const [patrol, planPatrol] = useState<PatrolValue>(initialPatrol);
  const [period, repeat] = useState(1);
  const lang = useLanguage();
  const changeLanguage = useLanguageControl();
  const fr = lang === 'fr';
  const editing = useRef<HTMLDivElement>(null);
  const receipt = useRef<HTMLDivElement>(null);
  const goTo = (target: HTMLDivElement | null) => {
    target?.focus({ preventScroll: true });
    const scroller = target?.closest('.fd-scroll');
    if (scroller) scroller.scrollTop = Math.max(0, (target?.offsetTop ?? 0) - 8);
  };
  const edit = () => {
    setDraft(undefined);
    warn(null);
    requestAnimationFrame(() => goTo(editing.current));
  };
  const working = useRef(false);
  const frame = useDialogFocus(() => {
    if (working.current) return;
    if (draft && !t) {
      edit();
      return;
    }
    close();
  });
  const mode = t?.signature.kind ?? modeKey;
  const p = t?.signature ?? draft;
  const current = t?.phase;
  const busy = latched || !book.ready;
  const live = useRef(true);
  const lastSigned = useRef(t?.id);
  useEffect(() => {
    // A stop removes the focused confirmation, even when the editor
    // cannot return during flight. Escape still belongs to the desk.
    if (lastSigned.current && !t) goTo(editing.current);
    lastSigned.current = t?.id;
  }, [t?.id]);
  useEffect(() => {
    if (t) void refresh();
  }, [t?.id, t?.wake]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => tell(null), 4300);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    if (t || draft) goTo(receipt.current);
  }, [!!t, !!draft]);
  useEffect(() => {
    if (t) {
      setClosed(undefined);
      pick(t.signature.kind);
      setDraft(undefined);
    }
  }, [t?.id]);
  const ports = useMemo(() => readyPorts(bodies), [bodies]);
  const dock = ports.find((w) => w.own && w.id === ship.dockedBodyId);
  const home = p && 'home' in p ? ports.find((w) => w.id === p.home.id) : dock;
  const away = p && 'away' in p ? ports.find((w) => w.id === p.away.id) : undefined;
  const world = useHarbour(
    !t && home?.own && (mode === 'shuttle' || mode === 'trade') ? home.id : undefined,
    viewer,
  );
  const other = useHarbour(!t && away?.own && mode === 'shuttle' ? away.id : undefined, viewer);
  const deals = useMemo(
    () => (home && mode === 'trade' ? gatePaths(home, ports, gates, ship, lang) : []),
    [home, mode, ports, gates, ship],
  );
  const via =
    p?.kind === 'trade' && p.gate
      ? deals.find(
          (row) =>
            row.port === p.away.id &&
            row.via.gate.id === p.gate?.id &&
            row.via.entry.id === (p.gate.via?.entry.id ?? p.home.id),
        )?.via
      : undefined;
  const calls = ports
    .filter((w) => w.id !== home?.id)
    .map((w) => ({ ...w, distance: Math.hypot(w.x - ship.x, w.y - ship.y) }));
  const owned = calls.filter((w) => w.own);
  const sites = bodies.filter((w) => !w.annihilated);
  const cargo = goodsFor(lang)
    .map((g) => ({ ...g, amount: world.data?.stock[g.id]?.amount ?? 0 }))
    .sort((a, b) => Number(b.amount > 0) - Number(a.amount > 0) || a.name.localeCompare(b.name));
  const labels = fleet
    .filter(
      (s) =>
        s.id !== ship.id &&
        !s.followShipId &&
        !['derelict', 'warehoused', 'colonizing'].includes(s.status) &&
        (mode !== 'support' || (s.fuelType === ship.fuelType && s.tankU > 0)),
    )
    .map((s) => ({
      id: s.id,
      name: s.name,
      display:
        s.name +
        ' · ' +
        routeValue(Math.hypot(s.x - ship.x, s.y - ship.y), lang, 2) +
        ' pc · ' +
        s.id.slice(0, 4).toUpperCase(),
    }));
  const active = 'fuel_' + ship.fuelType;
  const fuel = ship.fuel[ship.fuelType] ?? 0;
  const space = spare(ship);
  const reading = p?.kind === 'shuttle' ? { resource: p.out.resource, tons: t ? 0 : p.out.tons } : freight;
  const required = ship.hullSize ? (MIN_CREW[ship.hullSize as HullSize] ?? 0) : 0;
  const wing=jointFlight(ship)
  const groupReason=wing?wing.name+' · '+(fr?'Retirez le vaisseau dans Modifier la flotte avant de signer un programme individuel.':'Release the ship in Edit fleet before signing an individual programme.'):null
  const unavailable = groupReason ?? (!!ship.followShipId
    ? fr
      ? 'Quittez la formation attachée.'
      : 'Detach from the carrier first.'
    : !['idle', 'hovering', 'docked'].includes(ship.status)
      ? fr
        ? 'Attendez la fin de la manœuvre.'
        : 'Wait until this ship is at rest.'
      : ship.autoTrade.length
        ? fr
          ? 'Désarmez les achats en survol.'
          : 'Clear hovering purchases before signing.'
        : ship.crewCount < required
          ? fr
            ? 'Complétez l’équipage.'
            : 'Complete the crew before signing.'
        : crewBlock(lang, ship, required)
          ? crewBlock(lang, ship, required)
          : !slotAvailable(mode, ship)
            ? fr
              ? 'Coque incompatible.'
              : 'Select a compatible hull.'
            : (mode === 'shuttle' || mode === 'trade') && (!dock || !home)
              ? fr
                ? 'Accostez sur l’un de vos mondes.'
                : 'Land at a berth on your own world.'
              : mode === 'shuttle' && !owned.length
                ? fr
                  ? 'La navette nécessite deux mondes à vous.'
                  : 'A supply route needs two of your own worlds.'
                : mode === 'trade' && !calls.length
                  ? fr
                    ? 'Repérez un autre port.'
                    : 'Bring a second inhabited port into view.'
                  : mode === 'support' && !labels.length
                    ? fr
                      ? 'Aucun moteur compatible.'
                      : 'No other vessel has a compatible engine.'
                    : mode === 'escort' && !labels.length
                      ? fr
                        ? 'Aucun vaisseau à escorter.'
                        : 'No independent leader available.'
                      : null);
  const previewWarning = p ? preflight(p, ship, bodies, fleet, via, lang) : null;
  const roll = p ? routeTicket(p, bodies, fleet, lang) : [];
  const signal = t?.blocked ? 'blocked' : t ? 'active' : draft ? 'ready' : 'off';
  const switchTo = (mode: Mode) => {
    if (t || working.current) return;
    warn(null);
    tell(null);
    pick(mode);
    setFreight(null);
    setConditions([]);
    setDraft(undefined);
    planPatrol(initialPatrol());
    editing.current?.closest('.fd-scroll')?.scrollTo(0, 0);
  };
  function preview(next: FlightProgramme) {
    warn(null);
    tell(null);
    setDraft(next);
  }
  const base = { checks: conditions, start: origin(ship) };
  function shuttle(order: RouteOrder) {
    const destination = ports.find((q) => q.id === order.receiver && q.own);
    if (!home || !destination) {
      warn('berths');
      return;
    }
    const pack = (c: { resource: string; tons: number; floor: number }) => ({
      resource: resource(c.resource),
      tons: c.tons,
      floor: c.floor,
    });
    preview({
      ...base,
      kind: 'shuttle',
      period: order.period,
      home: point(home),
      away: point(destination),
      out: pack(order),
      back: order.back ? pack(order.back) : null,
    });
  }
  function circuit(order: CircuitOrder) {
    const destination = ports.find((q) => q.id === order.port);
    const v = deals.find((row) => row.id === order.gate?.id && row.port === order.port)?.via;
    if (!home || !destination || (order.gate && !v)) {
      warn('route');
      return;
    }
    preview({
      ...base,
      kind: 'trade',
      period: order.period,
      home: point(home),
      away: point(destination),
      out: { ...order.out, resource: resource(order.out.resource) },
      back: { ...order.back, resource: resource(order.back.resource) },
      gate:
        v && order.gate
          ? {
              id: v.gate.id,
              resource: v.gate.resource ? resource(v.gate.resource) : null,
              tollCap: order.gate.tollCap,
              via: { entry: point(v.entry), exit: point(v.exit) },
            }
          : null,
      refillBelow: order.refillBelow,
      fuelLimits: order.fuelLimits,
    });
  }
  function convoy(order: ConvoyPlan) {
    if (order.kind === 'escort')
      preview({ ...base, kind: 'escort', leader: order.leader, period, retaliate: order.retaliate });
    if (order.kind === 'support')
      preview({
        ...base,
        kind: 'support',
        leader: order.leader,
        period: order.days,
        resource: resource(order.resource),
        limit: order.limit,
        floor: order.floor,
      });
  }
  function patrolReview() {
    const warnings = patrolWarnings(sites, patrol, lang);
    if (warnings.length) {
      warn({ patrol, sites });
      return;
    }
    preview({
      ...base,
      kind: 'patrol',
      period: patrol.period,
      engage: patrol.engage,
      points: patrol.points.map((id) => point(sites.find((w) => w.id === id)!)),
    });
  }
  async function send(command: ProgrammeChange['command'] | 'sign') {
    if (working.current || !book.ready) return;
    if (command === 'sign' ? !draft || t || previewWarning || unavailable : !t) return;
    working.current = true;
    lock(true);
    warn(null);
    tell(null);
    try {
      const result =
        command === 'sign'
          ? await api.signFlight(ship.id, draft!)
          : await api.amendFlight(ship.id, { id: t!.id, wake: t!.wake, command });
      if (!live.current) return;
      if (command === 'stop' && t) setClosed(t);
      book.amend(ship.id, result.programme);
      setDraft(undefined);
      setConditions([]);
      if (command === 'stop')
        tell('stopped');
      else
        tell(command === 'resume' ? 'resumed' : 'signed');
      void refresh();
    } catch (e) {
      if (!live.current) return;
      warn({ error: e });
      await book.read();
    } finally {
      if (live.current) lock(false);
      working.current = false;
    }
  }
  const prepare = () => {
    if (unavailable)
      return (
        <div className="fd-idle">
          <Orbit size={31} />
          <h3>{modeName(mode, lang)}</h3>
          <p>{unavailable}</p>
          <small>
            {fr
              ? 'Vous pouvez toujours piloter manuellement.'
              : 'Manual flight stays available on the bridge.'}
          </small>
        </div>
      );
    if (mode === 'shuttle' || mode === 'trade') {
      if (!home || !world.data)
        return (
          <div className="fd-idle">
            <FileClock />
            {world.fault ? (
              <button type="button" onClick={world.refresh}>
                {fr ? 'Relire les réserves' : 'Read stores again'}
              </button>
            ) : fr ? (
              'Relevé des réserves…'
            ) : (
              'Reading home stores…'
            )}
          </div>
        );
      return mode === 'shuttle' ? (
        <ShuttleEditor
          key={home.id}
          home={{ id: home.id, name: home.name }}
          ports={owned}
          cargo={cargo}
          free={space}
          language={lang}
          busy={busy}
          reviewOnly
          onGauge={setFreight}
          sign={shuttle}
          close={close}
        />
      ) : (
        <PassageDesk
          key={home.id}
          home={home.name}
          ports={calls}
          cargo={cargo.filter((g) => g.id !== 'fuel_cells')}
          gates={deals}
          capacity={space}
          language={lang}
          busy={busy}
          shipLimits={ship.fuelLimits}
          onReview={circuit}
          onCancel={close}
        />
      );
    }
    if (mode === 'patrol')
      return (
        <>
          <PatrolEditor
            lang={lang}
            ports={sites}
            value={patrol}
            onValue={(v) => {
              warn(null);
              planPatrol(v);
            }}
            locked={busy}
          />
          <div className="fd-commit">
            <button type="button" className="fd-brass" onClick={patrolReview} disabled={busy}>
              <ClipboardCheck size={16} />
              {fr ? 'Relire la patrouille' : 'Review patrol'}
            </button>
          </div>
        </>
      );
    return (
      <>
        {mode === 'escort' && (
          <div className="fd-period">
            <Analog
              kind="rotary"
              min={1}
              max={MAX_PROGRAMME_DAYS}
              step={1}
              value={period}
              name={fr ? 'Intervalle d’interception' : 'Intercept interval'}
              onValue={repeat}
            />
            <span>
              {fr ? 'Prochain rendez-vous' : 'Repeat intercept'}
              <b>
                {period} {fr ? 'j de jeu' : period === 1 ? 'game day' : 'game days'}
              </b>
            </span>
            <small>
              {fr
                ? 'Chaque interception consomme son propre carburant.'
                : 'Each intercept burns this ship’s fuel.'}
            </small>
          </div>
        )}
        <ConvoyDesk
          key={mode}
          wingMode={mode}
          ship={ship}
          language={lang}
          ports={sites}
          leaders={labels}
          cargo={fuel > 0 ? [{ id: active, name: resourceName(lang, active), amount: fuel }] : []}
          busy={busy}
          onReview={convoy}
          onCancel={close}
        />
      </>
    );
  };
  return createPortal(
    <div
      className="fd-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget && !working.current) close();
      }}
    >
      <div
        ref={frame}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-labelledby="fd-title"
        className="fd-console"
        lang={lang}
      >
        <header className="fd-header">
          <div className="fd-mark">
            <Orbit size={23} />
          </div>
          <div>
            <h2 id="fd-title">{fr ? 'Programmes de vol' : 'Flight programmes'}</h2>
            <small>
              {ship.name} · {term(lang, ship.hullCategory ?? '')} {ship.hullSize?.toUpperCase()} ·{' '}
              {dock?.name ?? placeWord(ship, lang, fleet)}
            </small>
          </div>
          <div className="fd-lamp">
            <Indicator on={book.ready} />
            {!book.ready
              ? fr
                ? 'Liaison'
                : 'Link'
              : t?.blocked
                ? fr
                  ? 'Suspendu'
                  : 'Suspended'
                : t
                  ? fr
                    ? 'En service'
                    : 'Running'
                  : draft
                    ? fr
                      ? 'Relecture'
                      : 'Review'
                    : fr
                      ? 'Brouillon'
                      : 'Draft'}
          </div>
          <button
            type="button"
            className="fd-key"
            disabled={latched || !changeLanguage}
            aria-label={fr ? 'Passer en anglais' : 'Switch to French'}
            onClick={() => changeLanguage?.(fr ? 'en' : 'fr')}
          >
            {fr ? 'EN' : 'FR'}
          </button>
          <button
            type="button"
            className="fd-key"
            aria-label={fr ? 'Fermer les programmes' : 'Close flight programmes'}
            disabled={latched}
            onClick={close}
          >
            <X size={19} />
          </button>
        </header>
        {!t && !draft && (
          <nav aria-label={fr ? 'Missions' : 'Missions'} className="fd-modes">
            {keys.map((m) => {
              const Icon = icon[m];
              return (
                <button
                  type="button"
                  key={m}
                  aria-pressed={mode === m}
                  disabled={latched}
                  onClick={() => switchTo(m)}
                  data-compatible={slotAvailable(m, ship)}
                >
                  <Icon size={17} />
                  {modeName(m, lang)}
                </button>
              );
            })}
          </nav>
        )}
        {(error || message || book.fault) && (
          <div
            className={'fd-flash' + (error || book.fault ? ' is-fault' : '')}
            role={error || book.fault ? 'alert' : 'status'}
          >
            {book.fault
              ? fr
                ? 'Liaison perdue. Attendre la relecture.'
                : 'Link lost. Waiting for the latest order.'
              : error
                ? describeProblem(error, lang)
                : message && news[lang][message]}
            {book.fault && (
              <button type="button" onClick={() => void book.read()}>
                <RefreshCw size={13} />
                {fr ? 'Relire' : 'Read again'}
              </button>
            )}
          </div>
        )}
        <div className="fd-body">
          <aside className="fd-scope">
            <div className="fd-bay">
              <div className="fd-glass">
                <TapeSignal
                  lang={lang}
                  steps={roll.length}
                  mode={mode}
                  record={t}
                  draft={draft}
                  {...gaugeReading(ship.cargo, space, reading)}
                />
                {t ? (
                  <span>
                    {fr ? 'Lecteur' : 'Tape'} ·{' '}
                    {t.blocked ? (fr ? 'Suspendu' : 'Hold') : modeName(mode, lang)}
                  </span>
                ) : (
                  <span>
                    {mode === 'trade' ? 'VIA' : mode === 'shuttle' ? 'TFR' : 'OBS'} ·{' '}
                    {fr ? 'Aperçu' : 'Preview'}
                  </span>
                )}
              </div>
              <div className="fd-gauges">
                <div>
                  {fr ? 'Soute libre' : 'Free hold'}
                  <b>
                    {space} / {ship.containers}
                  </b>
                </div>
                <div>
                  {fr ? 'Réservoir' : 'Tank'}
                  <b>{routeValue(digits(fuel), lang)} u</b>
                </div>
                <div>
                  {fr ? 'Équipage' : 'Crew'}
                  <b>
                    {readyCrew(ship)} / {required}
                  </b>
                </div>
              </div>
            </div>
            {t ? (
              <ProgramStrip
                key={t.id}
                name={modeName(mode, lang)}
                locale={lang}
                state={signal}
                signed
                steps={roll}
                leg={t.progress.index}
                busy={busy}
                deadline={t.due !== null ? formatDeadline(lang, new Date(t.due).getTime(), true) : null}
                reason={t.blocked&&groupReason?groupReason:detailText(t.blockedDetail, lang)??t.blocked}
                onEdit={() => goTo(receipt.current)}
                onReview={() => goTo(receipt.current)}
                onResume={t.blocked&&!wing ? () => void send('resume') : undefined}
                onStop={() => void send('stop')}
              />
            ) : (
              <div className="fd-bulletin">
                <h3>
                  <FileClock size={17} />
                  {fr ? 'Journal de bord' : 'Bridge log'}
                </h3>
                <p>
                  {draft
                    ? fr
                      ? 'Confirmez les escales avant signature. Le premier ordre sera exécuté dès la prochaine relève.'
                      : 'Check each stop before signing. The first service starts on the next watch.'
                    : fr
                      ? 'Ces ordres continuent en votre absence. Un ordre manuel accepté reprend la main.'
                      : 'Signed orders run while you are away. An accepted manual course takes over.'}
                </p>
                <span>
                  {routeValue(ship.x, lang, 2)} · {routeValue(ship.y, lang, 2)} pc
                </span>
              </div>
            )}
            {closed && closed.shipId === ship.id && !t && (
              <section className="fd-closed">
                <h3>{fr ? 'Bande archivée au pupitre' : 'Closed tape'}</h3>
                <p>
                  {fr
                    ? 'Ces reçus restent à bord jusqu’à la fermeture du pupitre ou la prochaine signature.'
                    : 'Receipts stay here until you close the desk or sign again.'}
                </p>
                <LogSlips
                  record={closed}
                  lang={lang}
                  steps={routeTicket(closed.signature, bodies, fleet, lang)}
                />
              </section>
            )}
            {!t && !draft && !unavailable && (
              <details className="fd-interlocks">
                <summary>
                  <SlidersHorizontal size={16} />
                  {fr ? 'Conditions de départ' : 'Departure checks'}
                  <span>{conditions.length}</span>
                  <ChevronRight size={14} />
                </summary>
                <ConditionRack
                  measure={(c) => measureCheck(c, ship, lang, world.data, other.data)}
                  value={conditions}
                  update={(v) => {
                    warn(null);
                    setConditions(v);
                  }}
                  language={lang}
                  resources={goodsFor(lang)}
                  disabled={busy}
                />
              </details>
            )}
            {!t && (
              <div className="fd-yard">
                <VesselStage compact ship={ship} leader={fleet.find((x) => x.id === ship.followShipId)} />
              </div>
            )}
          </aside>
          <main className="fd-scroll">
            {!t && (
              <div ref={editing} tabIndex={-1} className="fd-edit" hidden={!!draft}>
                {book.rows === undefined ? (
                  <div className="fd-idle">{fr ? 'Ouverture du registre…' : 'Reading flight book…'}</div>
                ) : (
                  prepare()
                )}
              </div>
            )}
            {p && (
              <div ref={receipt} tabIndex={-1} className="fd-paper">
                <Reviewed
                  plan={p}
                  ship={ship}
                  fleet={fleet}
                  bodies={bodies}
                  record={t}
                  lang={lang}
                  home={home}
                  away={away}
                  stock={world.data}
                  receiver={other.data}
                  via={via}
                  warning={previewWarning ?? unavailable}
                  busy={busy}
                  back={edit}
                  sign={() => void send('sign')}
                />
              </div>
            )}
          </main>
        </div>
        <footer className="fd-footer">
          <span>
            {String(t?.wake ?? 0).padStart(3, '0')} · {current ? fleetLabels[lang].manoeuvres[current] : fr ? 'DIRECT' : 'MANUAL'}
          </span>
          <small>{fr ? 'Une signature par coque' : 'One programme per hull'}</small>
          <kbd>Esc</kbd>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
