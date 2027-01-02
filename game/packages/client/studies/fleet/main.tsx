/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Antenna,
  Aperture,
  ChevronRight,
  Crosshair,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  Radio,
  SignalZero,
  SkipBack,
  Target,
  Timer,
  Waypoints,
} from 'lucide-react';
import { FLEET_RULES, FLEET_TACTICS, tacticBlock, type FleetTactic } from '@atg/shared';
import { FleetScope } from '../../src/combat/fleet/FleetScope';
import { doctrineText, reasonText } from '../../src/combat/fleet/tacticsCopy';
import { useReducedMotion } from '../../src/access/useReducedMotion';
import { startMotion } from '../../src/access/motionChoice';
import { MotionHold } from '../../src/access/MotionHold';
import {
  available,
  remainingLock,
  drillMs,
  turnMs,
  type Unit,
  type Id,
  type Scenario,
} from './engagement';
import { makeDrill, command, frame, finished, nextActor, STEP_MS, aim, type Control } from './drill';
import '@fontsource-variable/inter';
import '@fontsource/orbitron/700.css';
import '@fontsource/jetbrains-mono/500.css';
import './drill.css';

function time(ms: number) {
  const n = Math.max(Math.ceil(ms / 1000), 0);
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
}
const two = (n: number) => String(n).padStart(2, '0');
function Bridge() {
  const [fr, locale] = useState(() => new URLSearchParams(location.search).get('lang') === 'fr');
  const [s, set] = useState(() => makeDrill('convoy', performance.now()));
  const [staticView, freeze] = useState(false);
  const pauseKey = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const still = staticView || reduced;
  const say = (en: string, frText: string) => (fr ? frText : en);
  const doIt = (action: Control) => {
    const now = performance.now();
    set((prev) => command(prev, action, now));
  };
  const [open, details] = useState<FleetTactic | null>(null);
  useEffect(() => {
    document.documentElement.lang = fr ? 'fr' : 'en';
    document.title = fr ? 'OSTG · Exercice de flotte' : 'OSTG · Fleet exercise';
  }, [fr]);
  useEffect(() => {
    const timer = setInterval(() => doIt({ op: 'tick' }), 100);
    return () => clearInterval(timer);
  }, []);
  const text = doctrineText(fr);
  const reasons = reasonText(fr);
  const no = s.archive.length + 1;
  const next = nextActor(s);
  const peek = frame(s);
  const replay = !!s.replay;
  const historical = replay || !!peek?.playing;
  const roster = historical && peek ? peek.report.after : s.ships;
  const sel = s.ships.find((u) => u.id === s.selected)!;
  const remaining = s.deadline !== null ? s.deadline - s.clock : drillMs;
  const outcome = finished(s);
  const editable = !outcome && s.linked && !replay && next === sel.id;
  const needed = sel.station.standing;
  const tactic = s.tactics[sel.id] ?? needed;
  const mode = open ?? tactic;
  const target = !outcome ? aim(s.ships, sel.id, s.pending, no, s.tactics) : null;
  const select = (id: string) => {
    const ship = s.ships.find((u) => u.id === id);
    if (!ship || !available(ship)) return;
    if (ship.wing === -1) doIt({ op: 'choose', id: ship.id });
    else if (editable) doIt({ op: 'focus', value: ship.id });
    details(null);
  };
  const plans = {
    convoy: say('Convoy', 'Convoi'),
    wing: say('Swarm', 'Essaim'),
    duel: say('Duel', 'Duel'),
  };
  const result = {
    held: say('Sector secure', 'Secteur sécurisé'),
    lost: say('Mission failed', 'Échec de la mission'),
    clear: say('Transport clear', 'Transport dégagé'),
    draw: say('Mutual loss', 'Destruction mutuelle'),
  };
  const note =
    s.scenario === 'convoy'
      ? say('Get Tenax through the blockade.', 'Faire franchir le blocus au Tenax.')
      : s.scenario === 'wing'
        ? say('Engage five fighters with fan fire.', 'Disperser cinq chasseurs au tir ventilé.')
        : say('Both batteries have a lethal shot.', 'Les deux tirs sont mortels.');
  const unitType = (u: Unit) =>
    u.role === 'cargo'
      ? say('Transport', 'Transport')
      : u.size === 's'
        ? say('Fighter', 'Chasseur')
        : say('Frigate', 'Frégate');
  const kind = (u: Unit) =>
    !u.hp
      ? say('Lost', 'Détruit')
      : u.escaped
        ? say('Clear', 'Dégagé')
        : u.id === next
          ? say('Next gun', 'Au tir')
          : u.id === target
            ? say('Target', 'Cible')
            : u.role === 'cargo'
              ? say('Exit in ', 'Fuite dans ') +
                remainingLock(u, s.ships, no - 1) +
                say(' turns', ' tours')
              : unitType(u);
  const visible = peek?.shots[peek.index];
  const fan = peek?.shots.filter((v) => v.from === visible?.from) ?? [];
  const nextName = s.ships.find((h) => h.id === next)?.name;
  const targetName = s.ships.find((h) => h.id === target)?.name;
  const deck = (wing: -1 | 1) => {
    const own = wing === -1,
      team = roster.filter((x) => x.wing === wing);
    return (
      <section className={'fd-flank ' + (own ? 'our' : 'their')}>
        <header>
          {own ? <Shield size={16} /> : <Crosshair size={16} />}{' '}
          <strong>{own ? say('Escort', 'Escorte') : say('Opposition', 'Adversaire')}</strong>
          <b>{two(team.filter(available).length)}</b>
        </header>
        <div>
          {team.map((h) => (
            <button
              type="button"
              className="fd-card"
              aria-pressed={own ? h.id === s.selected : h.id === target}
              data-active={own ? h.id === s.selected : h.id === target}
              data-closed={!available(h)}
              disabled={!available(h) || (!own && !editable)}
              key={h.id}
              onClick={() => select(h.id)}
            >
              <div className="fd-picture">
                <img alt="" src={'/generated/models/hull-' + h.role + '_' + h.size + '.webp'} />
                <i>{h.id}</i>
              </div>
              <span className="fd-name">{h.name}</span>
              <small>
                {h.station.sensors
                  ? say('Jammed', 'Brouillé')
                  : h.station.guns
                    ? say('Gun damage', 'Arme touchée')
                    : h.station.stalled === no - 1
                      ? say('Drive hit', 'Moteur touché')
                      : kind(h)}
              </small>
              <span className="fd-life" style={{ '--value': (100 * h.hp) / h.max + '%' } as CSSProperties}>
                <i />
              </span>
              <span className="fd-count">
                {Number(h.hp.toFixed(1)).toLocaleString(fr ? 'fr' : 'en')}
                <small>/{h.max}</small>
              </span>
            </button>
          ))}
        </div>
        <footer>
          <i className="fd-lamp" />{' '}
          {own ? say('Secure link', 'Liaison locale') : say('Training data', 'Données fictives')}
        </footer>
      </section>
    );
  };
  return (
    <main className="fd-body" data-still={still}>
      <header className="fd-mast">
        <div className="fd-title">
          <Aperture width={37} height={37} strokeWidth={1.3} />
          <div>
            <small>OSTG &nbsp; / &nbsp; {say('SIMULATOR', 'SIMULATEUR')}</small>
            <h1>{say('Fleet command', 'Combat de flottes')}</h1>
          </div>
        </div>
        <div className="fd-scenarios">
          {(Object.keys(plans) as Scenario[]).map((sc) => (
            <button
              key={sc}
              aria-pressed={s.scenario === sc}
              onClick={() => {
                doIt({ op: 'reset', scenario: sc });
                details(null);
              }}
            >
              {plans[sc]}
            </button>
          ))}
        </div>
        <div className="fd-misc">
          {!reduced && (
            <button
              ref={pauseKey}
              title={say('Reduced motion', 'Mouvement réduit')}
              aria-label={say('Reduced motion', 'Mouvement réduit')}
              onClick={() => freeze((x) => !x)}
              aria-pressed={still}
            >
              <Pause size={15} />
            </button>
          )}
          <button lang={fr ? 'en' : 'fr'} onClick={() => locale((v) => !v)}>
            {fr ? 'EN' : 'FR'}
          </button>
        </div>
      </header>
      <div className="fd-upper">
        <div className="fd-order">
          <Waypoints size={20} />
          <div>
            <small>
              {say('Exercise', 'Exercice')} &nbsp; · &nbsp; {say('Perseus', 'Persée')} 07
            </small>
            <strong>{note}</strong>
          </div>
        </div>
        {/* The page is a grid of fixed rows: the plate stands inside this one. */}
        <MotionHold lang={fr ? 'fr' : 'en'} focusTo={pauseKey} />
        <div className="fd-clock">
          <Timer size={17} />
          <div>
            <small>{say('Turn', 'Tour')}</small>
            <strong>{two(outcome ? no - 1 : no)}</strong>
          </div>
          <div>
            <small>{say('In game', 'En jeu')}</small>
            <strong>{outcome ? '—' : time((remaining * turnMs) / drillMs)}</strong>
          </div>
          <div>
            <small>{say('Real time', 'Temps réel')}</small>
            <strong>{outcome ? '—' : time(remaining)}</strong>
          </div>
        </div>
        <button
          className="fd-action"
          onClick={() =>
            doIt(outcome ? { op: 'reset', scenario: s.scenario } : { op: s.deadline ? 'link' : 'start' })
          }
        >
          {outcome ? <RotateCcw /> : s.deadline ? s.linked ? <Radio /> : <SignalZero /> : <Play />}
          {outcome
            ? say('Restart', 'Recommencer')
            : s.deadline
              ? s.linked
                ? say('Leave to crew', 'Laisser agir')
                : say('Take over', 'Reprendre')
              : say('Engage', 'Engager')}
        </button>
      </div>
      <div className="fd-theatre">
        {deck(-1)}
        <section className="fd-glass">
          <FleetScope
            units={roster.map((u) => ({
              id: u.id,
              tag: u.id,
              title: u.name,
              wing: u.wing,
              model: { hullCategory: u.role, hullSize: u.size, upgrades: u.upgrades },
            }))}
            state={{
              still,
              focus: sel.id,
              target: target ?? null,
              elapsedMs: peek?.ms ?? 0,
              shots: peek
                ? peek.shots.map((x, i) => ({
                    ...x,
                    afterMs: x.from[0] === peek.shots[0]!.from[0] ? 0 : STEP_MS,
                    lethal: peek.report.lost.includes(x.to),
                  }))
                : [],
              lost: roster.filter((x) => !x.hp).map((x) => x.id),
              gone: roster.filter((x) => x.escaped).map((x) => x.id),
            }}
            select={select}
            fr={fr}
          />
          <div className="fd-rec">
            <small>
              <i className="fd-lamp" />
              {historical
                ? say('Playback', 'Relecture') + ' · ' + two(peek?.report.no ?? 0)
                : s.linked
                  ? say('Tactical link', 'Liaison tactique')
                  : say('Autonomous', 'Autonome')}
            </small>
            <small>PER–07 &nbsp; / &nbsp; {say('ORBIT', 'ORBITE')}</small>
          </div>
          {visible && peek?.playing && (
            <div className="fd-event">
              {text[peek.report.actions.find((a) => a.id === visible.from)?.tactic ?? 'battery'][0]} ·{' '}
              {visible.from} ⟶ {fan.map((f) => f.to).join(' · ')} &nbsp; −
              {Intl.NumberFormat(fr ? 'fr' : 'en', { maximumFractionDigits: 1 }).format(visible.damage)}
            </div>
          )}
          {outcome && !replay && !peek?.playing && (
            <div role="status" className="fd-end">
              {result[outcome]}
            </div>
          )}
        </section>
        {deck(1)}
      </div>
      <section className="fd-lower">
        <div className="fd-details">
          <header>
            <Antenna size={16} />
            <small>{say('Selected hull', 'Coque choisie')}</small>
          </header>
          <h2>
            {sel.id} · {sel.name}
          </h2>
          <p>
            {unitType(sel)} · {sel.size.toUpperCase()} &nbsp; / &nbsp; {sel.crew} {say('crew', 'à bord')}
          </p>
          <div className="fd-route">
            {nextName ?? '—'}
            <ChevronRight size={14} />
            <b>{targetName ?? '—'}</b>
          </div>
          <select
            aria-label={say('Standing priority', 'Priorité automatique')}
            disabled={!sel.stats.canFire || !!outcome || replay || !s.linked}
            value={sel.plan}
            onChange={(e) => doIt({ op: 'plan', value: e.target.value as 'weakest' | 'strongest' })}
          >
            <option value="weakest">{say('Weakest first', 'Plus faible d’abord')}</option>
            <option value="strongest">{say('Strongest first', 'Plus dangereux d’abord')}</option>
            {!sel.stats.canFire && <option value="evade">{say('Withdraw', 'Fuite')}</option>}
          </select>
        </div>
        <div className="fd-actions">
          <div className="fd-strip">
            <Target size={15} />
            <strong>
              {say('Maneuver', 'Manœuvre')}
              {!outcome ? ' · ' + two(no) : ''}
            </strong>
            <small>
              {s.tactics[sel.id] ? say('This turn', 'Pour ce tour') : say('Standing plan', 'Par défaut')}
            </small>
            <button
              disabled={!editable || tactic === needed}
              onClick={() => doIt({ op: 'standing', value: tactic })}
            >
              {say('Make permanent', 'Mémoriser')}
            </button>
          </div>
          <div>
            {FLEET_TACTICS.map((t) => {
              const block = tacticBlock(sel.station, t);
              return (
                <button
                  key={t}
                  aria-pressed={t === tactic}
                  aria-disabled={!editable || !!block}
                  onFocus={() => details(t)}
                  onBlur={() => details(null)}
                  onMouseEnter={() => details(t)}
                  onMouseLeave={() => details(null)}
                  onClick={() => {
                    if (!block && editable) doIt({ op: 'tactic', value: t });
                    details(t);
                  }}
                >
                  {text[t][0]}
                </button>
              );
            })}
          </div>
        </div>
        <article className="fd-reading" aria-live="polite">
          <header>
            <span>{text[mode][1]}</span>
            <b>{Math.round(FLEET_RULES.fireShare[mode] * 100)} %</b>
          </header>
          <h3>{text[mode][0]}</h3>
          <p>{text[mode][2]}</p>
          {tacticBlock(sel.station, mode) ? (
            <small>
              <ShieldAlert size={14} />
              {reasons[tacticBlock(sel.station, mode)!]}
            </small>
          ) : (
            !editable &&
            !outcome && (
              <small>
                {replay
                  ? say('Playback', 'Relecture')
                  : !s.linked
                    ? say('Autonomous', 'Autonome')
                    : say('Next gun', 'Au tir') + ' · ' + nextName}
              </small>
            )
          )}
        </article>
      </section>
      <footer className="fd-log">
        <SkipBack size={16} />
        <span>{say('Shots', 'Salves')}</span>
        {s.archive.length ? (
          s.archive.map(({ report }) => (
            <button
              key={report.no}
              onClick={() => doIt({ op: 'watch', no: report.no })}
              aria-pressed={s.replay?.report.no === report.no}
            >
              {two(report.no)}
            </button>
          ))
        ) : (
          <small>
            {say(
              'Both sides fire simultaneously. One shooter per side.',
              'Tirs simultanés. Un tireur par camp.',
            )}
          </small>
        )}
        {replay && (
          <button onClick={() => doIt({ op: 'review' })}>{say('Return', 'Retour au direct')}</button>
        )}
        <span className="fd-id">
          {say('Illustrative exercise', 'Exercice fictif')} &nbsp; • &nbsp; ATG / 04
        </span>
      </footer>
    </main>
  );
}
// @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137
startMotion(document.documentElement, window);
createRoot(document.getElementById('fleet')!).render(<Bridge />);
