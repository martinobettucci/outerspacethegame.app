/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.101 | docs/MANUAL_PLAN.md §10.84 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import { humanTime } from '../hooks/devClock';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronUp,
  Compass,
  Crosshair,
  Crown,
  Flag,
  Headphones,
  Navigation,
  Orbit,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  Ship,
  Swords,
  Users,
  X,
} from 'lucide-react';
import type {
  CommandFleet,
  DeparturePlan,
  ExpeditionDraft,
  FleetDesk,
  FleetInstruction,
  Objective,
  SortieSignal,
} from '@atg/shared';
import { isCrusader } from '@atg/shared';
import { callSigns } from '../components/callSigns';
import { api, call, type GalaxyBody, type ShipView } from '../api';
import { Analog } from '../components/Hardware';
import { HunterScope } from './HunterScope';
import { useAppState } from '../state';
import { useGameClock } from '../hooks/useGameClock';
import { useReducedMotion } from '../access/useReducedMotion';
import { MotionHold } from '../access/MotionHold';
import { problemText } from '../i18n/problems';
import { hullPortrait } from '../scenes/three/VesselStage';
import { FleetScope, type ScopeActor } from '../combat/fleet/FleetScope';
import { placeWord } from '../scenes/whereabouts';
import {
  aircraft,
  battleName,
  CheckFlight,
  count,
  independent,
  named,
  OperationsLog,
  outcome,
  stamp,
  trimRoster,
  type Edition,
} from './expeditionReadings';

type Props = {
  lang: Edition;
  ships: ShipView[];
  ready: boolean;
  error: boolean;
  retry: () => void;
  initial?: string;
  battle?: string;
  sighting?: string;
};
type Tab = 'flight' | 'log' | 'organize' | 'release';
type Packet = { draft: ExpeditionDraft; plan: DeparturePlan };
const empty: FleetDesk = { wings: [], missions: [], battles: [], contacts: [], records: [] };

type Feedback =
  | { result: SortieSignal; receipt: string }
  | { fleet: 'saved' | 'released' }
  | { contact: 'lost' }
  | { error: unknown };
function describeFeedback(feedback: Feedback, lang: 'en' | 'fr'): string {
  if ('result' in feedback) return outcome(feedback.result, lang);
  if ('error' in feedback) return problemText(feedback.error, lang, true);
  const fr = lang === 'fr';
  if ('contact' in feedback)
    return fr ? 'Contact perdu. Vérifiez une destination visible.' : 'Contact lost. Review a visible destination.';
  if (feedback.fleet === 'saved') return fr ? 'Flotte enregistrée.' : 'Fleet saved.';
  return fr ? 'Vaisseaux détachés.' : 'Ships released.';
}

export function ExpeditionDesk({ lang, ships, initial, battle, sighting, error, retry, ready }: Props) {
  const { me, setView } = useAppState();
  const viewer = me?.player.id;
  const fr = lang === 'fr',
    t = (en: string, frText: string) => (fr ? frText : en);
  const now = useGameClock(),
    reduced = useReducedMotion();
  const [data, install] = useState<FleetDesk>();
  const [stars, chart] = useState<GalaxyBody[]>([]);
  const [revision, reload] = useState(0);
  const [tab, open] = useState<Tab>('flight');
  const [goal, mode] = useState<Objective['kind']>(sighting ? 'vengeance' : battle ? 'relief' : 'orbit');
  const [mark, marking] = useState(sighting ?? '');
  const [fight, help] = useState(battle ?? '');
  const [orbit, selectBody] = useState('');
  const [limit, cap] = useState(20);
  const [reserve, floor] = useState(2);
  const [focus, choose] = useState<string>();
  const [selected, command] = useState<string>();
  const [candidate, edit] = useState<CommandFleet>();
  const [x, setX] = useState(''),
    [y, setY] = useState('');
  const [ticket, seal] = useState<Packet>();
  const [busy, working] = useState(false);
  const [offline, fail] = useState(false);
  const [feedback, advise] = useState<Feedback>();
  const [filter, search] = useState('');
  const [still, hold] = useState(false);
  const entering = useRef(false),
    sequence = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  const review = useRef<HTMLButtonElement>(null);
  const toggled = useRef<string>();
  const cancel = useRef<HTMLButtonElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const choice = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    let active = true,
      reading = false;
    const grab = async () => {
      if (!active || document.hidden || reading) return;
      reading = true;
      const epoch = sequence.current;
      try {
        const snapshot = await call<FleetDesk>('GET', '/fleets', undefined, viewer);
        if (active && sequence.current === epoch) {
          install(snapshot);
          fail(false);
        }
      } catch {
        if (active) fail(true);
      } finally {
        reading = false;
      }
    };
    void grab();
    const timer = setInterval(grab, 2400);
    document.addEventListener('visibilitychange', grab);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', grab);
    };
  }, [viewer, revision]);
  useEffect(() => {
    let active = true;
    api
      .galaxy()
      .then((batch) => {
        if (active) chart(batch.bodies);
      })
      .catch(() => {
        if (active) chart([]);
      });
    return () => {
      active = false;
    };
  }, [viewer, revision]);
  const desk = data ?? empty;
  const { wings, battles, contacts } = desk;
  const bad = !!feedback && ('error' in feedback || 'contact' in feedback);
  const receipt = feedback && 'receipt' in feedback ? desk.missions.find((m) => m.id === feedback.receipt) : undefined;
  // A chart can arrive before the private roster. An empty response and
  // a pending request grant different authority over the visible ships.
  const available = data&&ready ? ships.filter(independent) : [];
  const free = available.filter((s) => !wings.some((f) => f.members.includes(s.id)));
  const preferred =
    wings.find((f) => f.members.includes(initial ?? ''))?.id ?? free.find((s) => s.id === initial)?.id;
  const active = selected ?? preferred ?? wings[0]?.id ?? free[0]?.id;
  const current = wings.find((f) => f.id === active);
  const single = free.find((s) => s.id === active);
  const unit = tab === 'organize' ? candidate : current;
  const ids = unit?.members ?? (single ? [single.id] : []);
  const members = ids.flatMap((id) => ships.find((s) => s.id === id) ?? []);
  const inspected = members.find((s) => s.id === focus) ?? members[0];
  const editing = tab === 'organize' && !!candidate;
  const live = contacts.find((h) => h.hostile?.sightingId === mark);
  const conflict = battles.find((e) => e.id === fight);
  const invalidTarget =
    goal === 'vengeance'
      ? !live || live.protected
      : goal === 'relief'
        ? !conflict
        : goal === 'orbit'
          ? !orbit
          : !(x.trim() && y.trim() && Number.isFinite(Number(x)) && Number.isFinite(Number(y)));
  const disconnected = error || offline;
  const deskOK = !!data && ready && !disconnected;
  const visible = !!ticket && !disconnected && !invalidTarget;
  const expired = !!ticket && ticket.plan.expiresAt <= humanTime(now);
  const back = () => setView({ kind: 'galaxy', fleet: true, shipId: inspected?.id ?? initial });
  function reset() {
    seal(undefined);
    advise(undefined);
  }
  function focusReview() {
    requestAnimationFrame(() => review.current?.focus());
  }
  function viewTab(next: Tab) {
    reset();
    open(next);
    if (next !== 'organize') edit(undefined);
    if (panel.current) panel.current.scrollTop = 0;
  }
  function select(id: string) {
    command(id);
    choose(undefined);
    viewTab('flight');
  }
  function prepare(copy?: CommandFleet) {
    edit(
      copy
        ? { ...copy, members: [...copy.members] }
        : { id: '', name: '', revision: 0, members: single ? [single.id] : [] },
    );
    choose(undefined);
    viewTab('organize');
  }
  function redirect(next: Objective['kind']) {
    reset();
    mode(next);
    if (next === 'relief' && !fight) help(battles[0]?.id ?? '');
    if (next === 'vengeance' && !mark) marking(contacts[0]?.hostile?.sightingId ?? '');
  }
  function follow(id: string) {
    viewTab('flight');
    mode('vengeance');
    marking(id);
    requestAnimationFrame(() => choice.current?.focus());
  }
  const watch = (id: string) => setView({ kind: 'combat', tab: 'battles', battleId: id });
  useEffect(() => {
    if (ticket && invalidTarget) {
      seal(undefined);
      advise({ contact: 'lost' });
    }
  }, [ticket, invalidTarget, lang]);
  useEffect(() => {
    // A keep toggle re-reads the review in place: the key pressed keeps the focus.
    const hull = toggled.current;
    toggled.current = undefined;
    const key = hull && ticket ? panel.current?.querySelector<HTMLElement>(`[data-hull="${hull}"]`) : null;
    if (key) key.focus({ preventScroll: true });
    else if (ticket || tab === 'release') cancel.current?.focus();
    else if (tab === 'organize') nameField.current?.focus();
  }, [tab, ticket]);
  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
      if (document.querySelector('[aria-modal=true],dialog[open]')) return;
      e.preventDefault();
      e.stopPropagation();
      if (busy) return;
      if (ticket) {
        reset();
        focusReview();
      } else if (tab !== 'flight') {
        viewTab('flight');
      } else back();
    };
    document.addEventListener('keydown', onEscape, true);
    return () => document.removeEventListener('keydown', onEscape, true);
  });
  async function issue(order: FleetInstruction) {
    if (entering.current) return;
    entering.current = true;
    working(true);
    advise(undefined);
    sequence.current++;
    try {
      const reply = await call<unknown>('POST', '/fleets/orders', order, viewer);
      if (order.action === 'review') {
        seal({ draft: order.draft, plan: reply as DeparturePlan });
        if (panel.current && !toggled.current) panel.current.scrollTop = 0;
        return;
      }
      if (order.action === 'send' || order.action === 'stop') {
        viewTab('log');
        const sent = reply as { id: string; result: SortieSignal };
        advise({ result: sent.result, receipt: sent.id });
      } else {
        const saved=order.action==='organize'?reply as CommandFleet:null
        const changing=order.action==='dissolve'?order.group.id:saved!.id
        install(old=>{
          if(!old)return old
          const others=old.wings.filter(w=>w.id!==changing)
          return {...old,wings:saved?[...others,saved].sort((a,b)=>a.name.localeCompare(b.name,lang)):others}
        })
        select(saved?.id??members[0]?.id??'');
        advise({ fleet: order.action === 'organize' ? 'saved' : 'released' });
      }
      retry();
    } catch (e) {
      toggled.current = undefined;
      if (order.action === 'send') {
        seal(undefined);
        focusReview();
      }
      advise({ error: e });
    } finally {
      entering.current = false;
      working(false);
      sequence.current++;
      reload((n) => n + 1);
    }
  }
  /** A new keep choice needs its own signed review. */
  function keepBehind(id: string) {
    if (!ticket || entering.current) return;
    const kept = ticket.draft.keepBehind ?? [];
    const next = kept.includes(id) ? kept.filter((k) => k !== id) : [...kept, id];
    toggled.current = id;
    void issue({ action: 'review', draft: { ...ticket.draft, keepBehind: next.length ? next : undefined } });
  }
  function assess() {
    if ((!current && !single) || invalidTarget || !deskOK) return;
    const objective: Objective =
      goal === 'relief'
        ? { kind: goal, battleId: fight }
        : goal === 'vengeance'
          ? { kind: goal, sightingId: mark, reserve, extraPc: limit }
          : goal === 'point'
            ? { kind: goal, x: Number(x), y: Number(y) }
            : { kind: 'orbit', bodyId: orbit };
    void issue({
      action: 'review',
      draft: { wing: current ? { group: named(current) } : { solo: single!.id }, goal: objective },
    });
  }
  const preview = trimRoster(members, inspected?.id);
  const actors: ScopeActor[] = preview.map((s) => ({
    id: s.id,
    wing: -1,
    parade: true,
    title: s.name,
    tag: 'A' + (1 + ids.indexOf(s.id)),
    model: {
      hullCategory: s.hullCategory,
      hullSize: s.hullSize,
      engineType: s.engineType,
      probeLevel: s.probeLevel,
      accessories: s.accessories,
      upgrades: s.upgrades,
      crusader: s.crusader && { docks: s.crusader.docks },
      status: s.status,
    },
  }));
  const buttons = [
    { kind: 'orbit', icon: Orbit, label: t('Orbit', 'Orbite') },
    { kind: 'point', icon: Compass, label: t('Point', 'Point') },
    { kind: 'relief', icon: Swords, label: t('Relief', 'Renfort') },
    { kind: 'vengeance', icon: Crosshair, label: 'Vengeance' },
  ] as const;
  const grounded = !deskOK || busy;
  const matches = (value: string) =>
    !filter.trim() || value.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase());
  return (
    <section className="wing-desk" aria-label={t('Fleets and expeditions', 'Flottes et expéditions')}>
      <header className="wing-top">
        <button type="button" onClick={back} disabled={busy}>
          <ArrowLeft size={17} />
          {t('Vessels', 'Vaisseaux')}
        </button>
        <h1>{t('Fleet command', 'Commandement des flottes')}</h1>
        <span className="wing-link" data-broken={disconnected}>
          <Radio size={16} />{' '}
          {disconnected ? t('Signal lost', 'Signal perdu') : !deskOK?t('Reading roster','Lecture du registre'):t('Link active', 'Liaison active')}
        </span>
        <button
          type="button"
          aria-pressed={tab === 'log'}
          onClick={() => viewTab(tab === 'log' ? 'flight' : 'log')}
          disabled={busy}
        >
          <Headphones size={16} />
          {t('Signals', 'Signaux')} <b>{desk.missions.filter((m) => m.result === 'flying').length}</b>
        </button>
        <button
          type="button"
          title={t('Refresh', 'Actualiser')}
          aria-label={t('Refresh', 'Actualiser')}
          disabled={busy}
          onClick={() => {
            retry();
            reload((n) => n + 1);
          }}
        >
          <RefreshCw size={15} />
        </button>
      </header>
      <div className="wing-work">
        <aside className="wing-roster">
          <button className="wing-new" type="button" disabled={grounded} onClick={() => prepare()}>
            <Plus size={16} />
            {t('New fleet', 'Nouvelle flotte')}
          </button>
          <input
            type="search"
            aria-label={t('Find a fleet', 'Chercher une flotte')}
            value={filter}
            onChange={(e) => search(e.target.value)}
            placeholder={t('Name or call sign', 'Nom ou indicatif')}
          />
          <div className="wing-pick" aria-busy={!data||!ready}>
            <h3>
              {t('Formations', 'Formations')} · {wings.length}
            </h3>
            {wings
              .filter(
                (f) => matches(f.name) || ships.some((s) => f.members.includes(s.id) && matches(s.name)),
              )
              .map((f) => (
                <button
                  type="button"
                  key={f.id}
                  disabled={busy}
                  aria-pressed={active === f.id}
                  onClick={() => select(f.id)}
                >
                  <Flag size={18} />
                  <span>
                    <strong>{f.name}</strong>
                    <small>{ships.find((s) => s.id === f.members[0])?.name}</small>
                  </span>
                  <b>{f.members.length}</b>
                </button>
              ))}
            {!!data && ready && !wings.length && (
              <p>
                {t(
                  'Each independent vessel can depart alone.',
                  'Chaque vaisseau indépendant peut partir seul.',
                )}
              </p>
            )}
            <h3>
              {t('Independent', 'Indépendants')} · {free.length}
            </h3>
            {free
              .filter((s) => matches(s.name))
              .map((s) => (
                <button
                  type="button"
                  key={s.id}
                  disabled={busy}
                  aria-pressed={active === s.id}
                  onClick={() => select(s.id)}
                >
                  <img alt="" src={hullPortrait(s)} />
                  <span>
                    <strong>{s.name}</strong>
                    <small>{aircraft(s, lang)}</small>
                  </span>
                </button>
              ))}
            {!!(ships.length - available.length) && (
              <p>
                {t('Attached or unavailable', 'Rattachés ou indisponibles')} ·{' '}
                {data&&ready?ships.length - available.length:'—'}
              </p>
            )}
          </div>
        </aside>
        <div className="wing-core">
          <header>
            <span>
              <small>
                {editing
                  ? t('Assembly', 'Constitution')
                  : current
                    ? t('Formation', 'Formation')
                    : t('Independent flight', 'Vol indépendant')}
              </small>
              <h2>
                {unit?.name || (!editing && single?.name) || t('Choose vessels', 'Choisir les vaisseaux')}
              </h2>
            </span>
            {!editing && current && (
              <button type="button" disabled={grounded} onClick={() => prepare(current)}>
                <Users size={15} />
                {t('Edit fleet', 'Modifier la flotte')}
              </button>
            )}
          </header>
          <div className="wing-optics">
            {actors.length ? (
              <FleetScope
                fr={fr}
                units={actors}
                state={{
                  still: reduced || still,
                  focus: inspected?.id ?? null,
                  live: new Map(ships.map(s => [s.id, s])),
                  target: null,
                  shots: [],
                  elapsedMs: 0,
                  lost: [],
                  gone: [],
                }}
                select={choose}
              />
            ) : (
              <div className="wing-no-hull">
                <Ship size={40} />
                <span>
                  {t(
                    'Select the first ship to lead the formation.',
                    'Le premier vaisseau choisi prend le commandement.',
                  )}
                </span>
              </div>
            )}
            {!!actors.length && (
              <div className="wing-hud">
                <span>
                  {t('Formation view', 'Vue de formation')} · {actors.length}/{members.length}
                </span>
                <MotionHold lang={fr ? 'fr' : 'en'}>
                  <button type="button" aria-pressed={still} onClick={() => hold(!still)}>
                    {t('Still', 'Fixe')}
                  </button>
                </MotionHold>
              </div>
            )}
          </div>
          {goal === 'vengeance' && deskOK && live?.hostile?.radar && tab !== 'organize' && (
            <HunterScope fix={live.hostile.radar} fr={fr} still={still || reduced} />
          )}
          <div className="wing-focus">
            {inspected && (
              <>
                <span>
                  <strong>{inspected.name}</strong>
                  <small>
                    {aircraft(inspected, lang)} · {placeWord(inspected, lang, ships)}
                  </small>
                </span>
                {inspected.hull.maxHp > 0 && (
                  <span>
                    <strong>
                      {count(inspected.hull.hp, lang, 1)} / {count(inspected.hull.maxHp, lang, 1)}
                    </strong>
                    <small>{t('Hull', 'Coque')}</small>
                  </span>
                )}
              </>
            )}
          </div>
          <div className="wing-line">
            {members.map((s, i) => (
              <div key={s.id}>
                <button type="button" aria-pressed={s.id === inspected?.id} onClick={() => choose(s.id)}>
                  <b>A{i + 1}</b>
                  <img alt="" src={hullPortrait(s)} />
                  <span>
                    <strong>{s.name}</strong>
                    <small>
                      {!i && unit ? t('Flagship', 'Navire amiral') : placeWord(s, lang, ships)}
                    </small>
                  </span>
                  {i === 0 && unit && <Crown size={15} />}
                </button>
                {candidate && i > 0 && (
                  <button
                    type="button"
                    aria-label={t('Promote ', 'Promouvoir ') + s.name}
                    disabled={busy}
                    onClick={() => {
                      const priority = [...ids];
                      priority.splice(i, 1);
                      priority.splice(i - 1, 0, s.id);
                      edit({ ...candidate, members: priority });
                    }}
                  >
                    <ChevronUp size={16} />
                  </button>
                )}
                {candidate && (
                  <button
                    type="button"
                    aria-label={t('Detach ', 'Détacher ') + s.name}
                    disabled={busy}
                    onClick={() => edit({ ...candidate, members: ids.filter((k) => k !== s.id) })}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="wing-right">
          {feedback && (
            <div
              className="wing-feedback"
              role={bad ? 'alert' : 'status'}
              data-error={bad}
            >
              {receipt ? outcome(receipt.result, lang) : describeFeedback(feedback, lang)}
            </div>
          )}
          <div className="wing-paper" ref={panel}>
            {tab === 'log' ? (
              <OperationsLog
                lang={lang}
                data={desk}
                now={now}
                track={follow}
                watch={watch}
                busy={busy}
                halt={(id) => void issue({ action: 'stop', mission: id })}
              />
            ) : editing && candidate ? (
              <div className="wing-edit">
                <h3>
                  {candidate.id
                    ? t('Edit fleet', 'Modifier la flotte')
                    : t('New fleet', 'Nouvelle flotte')}
                </h3>
                <label>
                  {t('Fleet name', 'Nom de la flotte')}
                  <input
                    ref={nameField}
                    maxLength={48}
                    value={candidate.name}
                    disabled={busy}
                    onChange={(e) => edit({ ...candidate, name: e.target.value })}
                  />
                </label>
                <p>
                  {t(
                    'Select ships in succession order. Move a ship up to promote it. The first takes command.',
                    'Sélectionnez les coques par ordre de succession. Remontez un vaisseau pour le promouvoir. Le premier commande.',
                  )}
                </p>
                {available
                  .filter(
                    (s) =>
                      free.includes(s) || wings.find((f) => f.id === candidate.id)?.members.includes(s.id),
                  )
                  .map((s) => (
                    <button
                      key={s.id}
                      className="wing-checkbox"
                      type="button"
                      aria-pressed={ids.includes(s.id)}
                      disabled={busy}
                      onClick={() =>
                        edit({
                          ...candidate,
                          members: ids.includes(s.id) ? ids.filter((k) => k !== s.id) : [...ids, s.id],
                        })
                      }
                    >
                      <span>{ids.includes(s.id) ? ids.indexOf(s.id) + 1 : '+'}</span>
                      {s.name}
                    </button>
                  ))}
                {!!candidate.id && (
                  <button type="button" disabled={busy} onClick={() => viewTab('release')}>
                    {t('Dissolve fleet', 'Dissoudre la flotte')}
                  </button>
                )}
              </div>
            ) : tab === 'release' ? (
              <>
                <h3>{t('Dissolve fleet', 'Dissoudre la flotte')}</h3>
                <p>
                  {t(
                    'Every member becomes independent. Paid journeys continue.',
                    'Chaque coque redevient indépendante. Les trajets déjà payés continuent.',
                  )}
                </p>
              </>
            ) : visible && ticket ? (
              <CheckFlight lang={lang} now={now} plan={ticket.plan} pursuit={goal === 'vengeance'}
                company={{
                  carrier: members.filter((s) => isCrusader(s.hullCategory, s.hullSize)).map((s) => s.name).join(' · '),
                  kept: new Set(ticket.draft.keepBehind),
                  codes: callSigns(ships.map((s) => s.id)),
                  busy,
                  onKeep: keepBehind,
                }} />
            ) : (
              <div className="wing-orders">
                <h3>
                  <Navigation size={15} />
                  {t('Expedition destination', 'Destination de l’expédition')}
                </h3>
                <div className="wing-switches">
                  {buttons.map((k) => (
                    <button
                      type="button"
                      key={k.kind}
                      disabled={busy}
                      aria-pressed={goal === k.kind}
                      onClick={() => redirect(k.kind)}
                    >
                      <k.icon size={16} />
                      {k.label}
                    </button>
                  ))}
                </div>
                {goal === 'point' ? (
                  <div className="wing-point">
                    <label>
                      X · pc
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={x}
                        onChange={(e) => setX(e.target.value)}
                      />
                    </label>
                    <label>
                      Y · pc
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={y}
                        onChange={(e) => setY(e.target.value)}
                      />
                    </label>
                  </div>
                ) : goal === 'orbit' ? (
                  <>
                    <label>
                      {t('Charted body', 'Astre répertorié')}
                      <select value={orbit} onChange={(e) => selectBody(e.target.value)}>
                        <option value="">{t('Select a body', 'Choisissez un astre')}</option>
                        {stars.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} · {count(b.x, lang, 1)} / {count(b.y, lang, 1)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p>
                      {t(
                        'The fleet holds in orbit. Landing and deployment need separate orders.',
                        'La flotte reste en orbite. L’atterrissage et le déploiement se commandent séparément.',
                      )}
                    </p>
                  </>
                ) : goal === 'relief' ? (
                  <>
                    <label>
                      {t('Current battle', 'Combat en cours')}
                      <select ref={choice} value={fight} onChange={(e) => help(e.target.value)}>
                        <option value="">{t('Choose a battle', 'Choisissez un combat')}</option>
                        {battles.map((b) => (
                          <option key={b.id} value={b.id}>
                            {battleName(b, ships, lang)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {conflict ? (
                      <button type="button" onClick={() => watch(conflict.id)}>
                        <Swords size={16} />
                        {t('Follow battle', 'Suivre le combat')}
                      </button>
                    ) : (
                      <p>{t('No matching battle in progress.', 'Aucun combat correspondant en cours.')}</p>
                    )}
                    <p>
                      {t(
                        'Join our side if fighting continues. A late fleet holds at the approved point. A pursuit requires its own order.',
                        'Renforcez votre camp si le combat se poursuit. En cas de retard, la flotte attend au point convenu. Une poursuite exige un autre ordre.',
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <label>
                      {t('Hostile in range of radar', 'Hostile sous radar')}
                      <select ref={choice} value={mark} onChange={(e) => marking(e.target.value)}>
                        <option value="">{t('Select a contact', 'Choisissez un contact')}</option>
                        {contacts.map((c) => (
                          <option key={c.id} value={c.hostile!.sightingId}>
                            {c.name} · {c.ownerName}
                          </option>
                        ))}
                      </select>
                    </label>
                    {live && deskOK ? (
                      <div className="wing-alarm">
                        <strong>
                          <ShieldAlert size={15} />
                          {t('Hostile', 'Hostile')} · {live.name}
                        </strong>
                        <small>
                          {t('Attack on ', 'Attaque de ')}
                          {live.hostile!.victim} · {stamp(live.hostile!.observedAt, lang)}
                        </small>
                        {live.protected && <p>{t('Protected target', 'Cible protégée')}</p>}
                      </div>
                    ) : (
                      <p>
                        {t(
                          'Select a visible hostile. Past incidents are under Signals.',
                          'Sélectionnez un hostile visible. Les incidents passés figurent dans Signaux.',
                        )}
                      </p>
                    )}
                    <label>
                      {t('Extra pursuit range', 'Distance de poursuite supplémentaire')}{' '}
                      <strong>{limit} pc</strong>
                      <Analog
                        kind="horizontal"
                        max={250}
                        value={limit}
                        disabled={busy}
                        name={t('Additional parsecs', 'Parsecs supplémentaires')}
                        formatted={limit + ' pc'}
                        onValue={cap}
                      />
                    </label>
                    <label>
                      {t('Keep per ship', 'Réserve par coque')} <strong>{reserve} u</strong>
                      <Analog
                        kind="horizontal"
                        max={100}
                        value={reserve}
                        disabled={busy}
                        name={t('Fuel reserve', 'Réserve de carburant')}
                        formatted={reserve + ' ' + t('fuel units', 'unités de carburant')}
                        onValue={floor}
                      />
                    </label>
                    <p>
                      {t(
                        'Visible targets only. Your own radar can take over. A lost contact needs a new order.',
                        'Votre radar peut prendre le relais. Une cible perdue puis retrouvée exige un nouvel ordre.',
                      )}
                    </p>
                  </>
                )}
                {inspected && (
                  <p className="wing-source">
                    {t('Selected position', 'Position choisie')} · {count(inspected.x, lang, 4)} /{' '}
                    {count(inspected.y, lang, 4)} pc
                  </p>
                )}
              </div>
            )}
          </div>
          <footer>
            {tab === 'log' ? (
              <button type="button" onClick={() => viewTab('flight')}>
                {t('Back to orders', 'Retour aux ordres')}
              </button>
            ) : editing && candidate ? (
              <>
                <button type="button" disabled={busy} onClick={() => viewTab('flight')}>
                  {t('Cancel', 'Annuler')}
                </button>
                <button
                  className="wing-send"
                  type="button"
                  disabled={grounded || !candidate.name.trim() || !ids.length}
                  onClick={() =>
                    void issue({
                      action: 'organize',
                      draft: {
                        name: candidate.name,
                        members: ids,
                        ...(candidate.id && { current: named(candidate) }),
                      },
                    })
                  }
                >
                  <Check size={16} />
                  {t('Save fleet', 'Enregistrer la flotte')}
                </button>
              </>
            ) : tab === 'release' ? (
              <>
                <button ref={cancel} type="button" onClick={() => viewTab('flight')}>
                  {t('Cancel', 'Annuler')}
                </button>
                <button
                  type="button"
                  disabled={!current || grounded}
                  onClick={() => current && void issue({ action: 'dissolve', group: named(current) })}
                >
                  {t('Confirm release', 'Confirmer la dissolution')}
                </button>
              </>
            ) : visible && ticket ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  ref={cancel}
                  onClick={() => {
                    reset();
                    focusReview();
                  }}
                >
                  {t('Back', 'Retour')}
                </button>
                <button
                  className="wing-send"
                  type="button"
                  disabled={grounded || expired}
                  onClick={() =>
                    void issue({ action: 'send', draft: ticket.draft, signature: ticket.plan.signature })
                  }
                >
                  {expired
                    ? t('Expired', 'Expiré')
                    : ticket.plan.instant
                      ? t('Engage now', 'Engager maintenant')
                      : t('Dispatch fleet', 'Envoyer la flotte')}
                </button>
              </>
            ) : (
              <button
                className="wing-send"
                type="button"
                ref={review}
                disabled={grounded || invalidTarget || !members.length}
                onClick={assess}
              >
                <Navigation size={15} />
                {t('Review departure', 'Vérifier le départ')}
              </button>
            )}
          </footer>
        </div>
      </div>
    </section>
  );
}
