/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { COMBAT } from '@atg/shared';
import { createRoot } from 'react-dom/client';
import {
  PlaneLanding,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Target,
  Shield,
  RadioTower,
} from 'lucide-react';
import { ApproachSelector, type ApproachPhase as Phase } from './ApproachSelector';
import { SquadDirective } from './SquadDirective';
import { ThreatBands } from './ThreatBands';
import { useReducedMotion } from '../../src/access/useReducedMotion';
import { startMotion } from '../../src/access/motionChoice';
import { MotionHold } from '../../src/access/MotionHold';
import { opening, sortie, stopAt, carrierHP, exposure, type Order } from './landing';
import { Monitor } from './monitor';
import { labels } from './dispatch';
import '@fontsource/orbitron/700.css';
import '@fontsource/jetbrains-mono/500.css';
import './descent.css';

function Bridge() {
  const [fr, locale] = useState(() => new URLSearchParams(location.search).get('lang') === 'fr');
  const [order, setOrder] = useState(opening);
  const frames = useMemo(() => sortie(order), [order]);
  const [playing, play] = useState(false);
  const [index, seek] = useState(0);
  const [diagram, detent] = useState<Phase>();
  const [stamp, advance] = useState(0);
  const [tab, open] = useState<'range' | 'crew' | 'record'>('range');
  const reduced = useReducedMotion();
  const [fixed, freeze] = useState(reduced);
  useEffect(() => freeze(reduced), [reduced]);
  const stillKey = useRef<HTMLButtonElement>(null);
  const lang = fr ? 'fr' : 'en',
    copy = labels(fr);
  const title = fr ? 'Exercice de débarquement' : 'Landing exercise';
  useEffect(() => {
    document.title = title + ' · OSTG';
    document.documentElement.lang = lang;
  }, [title, lang]);
  const frame = frames[index]!,
    phase = diagram ?? frame.phase,
    last = index === frames.length - 1;
  const report = copy.report(frame, order);
  function go(i: number, run = false, preview?: Phase) {
    seek(Math.min(frames.length - 1, Math.max(0, i)));
    detent(preview);
    play(run);
    advance((x) => x + 1);
  }
  function change(patch: Partial<Order>) {
    const next = { ...order, ...patch };
    setOrder(next);
    if ('objective' in patch || 'veteran' in patch) {
      const path = sortie(next);
      if (phase === 'surface' && path.at(-1)?.kind === 'success') {
        const target = stopAt(path, 'surface');
        seek(target);
        play(false);
        detent(undefined);
        advance((x) => x + 1);
        return;
      }
    }
    go(0);
  }
  function toggle() {
    if (!playing && last) go(0, true);
    else play(!playing);
  }
  const shield = fr ? 'Écran de protection' : 'Protection screen';
  const lock = fr ? 'Canon en priorité' : 'Cannon first';
  const low = frame.hull < 100;
  const brief = fr
    ? 'L’exercice ne modifie ni la colonie ni votre carrière. Les altitudes servent de repères.'
    : 'This exercise leaves your colony and career untouched. Altitudes are illustrative.';
  const sum = frames.slice(0, index + 1).reduce((s, f) => s + (f.exchange?.saved ?? 0), 0);
  const tabs = [
    ['range', fr ? 'Portées' : 'Ranges'],
    ['crew', fr ? 'Escouade' : 'Squad'],
    ['record', fr ? 'Journal' : 'Log'],
  ] as const;
  const action = playing ? 'Pause' : last ? (fr ? 'Rejouer' : 'Replay') : fr ? 'Lecture' : 'Play';
  return (
    <main className="ds-frame" lang={lang} data-fixed={fixed}>
      <header className="ds-head">
        <PlaneLanding className="ds-wings" aria-hidden size={31} />
        <div>
          <small>OSTG &nbsp; / &nbsp; MIRA &nbsp; 07</small>
          <h1>{title}</h1>
        </div>
        <span className="ds-dev">
          <RadioTower aria-hidden size={14} />
          {fr ? 'Simulation isolée' : 'Isolated simulation'}
        </span>
        <button
          className="ds-lang"
          type="button"
          aria-label={fr ? 'Switch to English' : 'Passer en français'}
          onClick={() => locale(!fr)}
        >
          {fr ? 'EN' : 'FR'}
        </button>
      </header>
      <div className="ds-columns">
        <section className="ds-deck" aria-label={fr ? 'Moniteur de descente' : 'Descent monitor'}>
          <Monitor
            {...{ order, frame, phase, fr, playing, stamp }}
            still={fixed}
            onAdvance={() => (last ? play(false) : go(index + 1, true))}
          />
          <div className="ds-dispatch" data-alert={frame.kind === 'blocked' || frame.kind === 'loss'}>
            <div className="ds-hull" data-low={low}>
              <span>
                {fr ? 'Coque' : 'Hull'} <strong>{frame.hull}</strong> / {carrierHP}
              </span>
              <meter
                min={0}
                max={carrierHP}
                value={frame.hull}
                low={100}
                high={250}
                optimum={carrierHP}
                aria-label={fr ? 'Coque du transport' : 'Transport hull'}
              />
            </div>
            <div role="status">{report}</div>
          </div>
          <div className="ds-controls">
            <button type="button" className="ds-roll" onClick={toggle} aria-label={action}>
              {playing ? <Pause aria-hidden size={16} /> : <Play aria-hidden size={16} />}
              {action}
            </button>
            <button type="button" onClick={() => go(0)} aria-label={fr ? 'Revenir au début' : 'Restart'}>
              <RotateCcw aria-hidden size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                if (index > 0) go(index - 1);
              }}
              aria-label={fr ? 'Étape précédente' : 'Previous step'}
              aria-disabled={index === 0}
            >
              <SkipBack aria-hidden size={16} />
            </button>
            <input
              type="range"
              min={0}
              max={frames.length - 1}
              value={index}
              aria-label={fr ? 'Étape du vol' : 'Flight step'}
              aria-valuetext={copy.phase[frame.phase] + ' · ' + report}
              onChange={(e) => go(e.currentTarget.valueAsNumber)}
            />
            <span>
              {index + 1} / {frames.length}
            </span>
            <button
              type="button"
              onClick={() => {
                if (!last) go(index + 1);
              }}
              aria-label={fr ? 'Étape suivante' : 'Next step'}
              aria-disabled={last}
            >
              <SkipForward aria-hidden size={16} />
            </button>
            <button type="button" ref={stillKey} className="ds-still" aria-pressed={fixed} onClick={() => freeze(!fixed)}>
              {fr ? 'Fixe' : 'Still'}
            </button>
          </div>
          {/* @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */}
          <MotionHold lang={lang} playing={!fixed} focusTo={stillKey} />
          <ApproachSelector
            lang={lang}
            phase={phase}
            onSelect={(p) => {
              const i = stopAt(frames, p);
              go(i, false, frames[i]?.phase === p ? undefined : p);
            }}
          />
          <p className="ds-note">
            {fr
              ? 'Glisser pour pivoter · Flèches pour déplacer · 0 pour recentrer'
              : 'Drag to rotate · Arrows to pan · 0 to recenter'}
          </p>
        </section>
        <aside className="ds-rack">
          <div className="ds-switches">
            <div className="ds-mode">
              <button type="button" aria-pressed={!order.trial} onClick={() => change({ trial: false })}>
                {fr ? 'Règle actuelle' : 'Current rule'}
              </button>
              <button type="button" aria-pressed={order.trial} onClick={() => change({ trial: true })}>
                {fr ? 'Variante' : 'Variant'}
              </button>
            </div>
            <p>
              {order.trial
                ? fr
                  ? 'Le canon atteint l’orbite. Une fois le ciel dégagé, le transport peut descendre sous le feu du char.'
                  : 'The cannon reaches orbit. Once the sky is clear, the shuttle can descend under tank fire.'
                : fr
                  ? 'Même un seul char interdit le posé forcé. Le canon orbital ne peut tirer qu’en survol.'
                  : 'Even one tank prevents a forced landing. The orbital cannon can only fire during hover.'}
            </p>
            {(
              [
                [
                  'prepare',
                  Target,
                  lock,
                  fr ? 'En orbite, avant l’intercepteur' : 'In orbit, before the interceptor',
                ],
                [
                  'shield',
                  Shield,
                  shield,
                  fr ? 'Absorbe un quart de chaque tir' : 'Absorbs one quarter of each hit',
                ],
              ] as const
            ).map(([field, Icon, name, hint]) => (
              <button
                type="button"
                key={field}
                disabled={field === 'prepare' && !order.trial}
                role="switch"
                aria-checked={order[field] && (field !== 'prepare' || order.trial)}
                aria-label={name}
                onClick={() => change({ [field]: !order[field] })}
              >
                <Icon aria-hidden size={18} />
                <span>
                  <b>{name}</b>
                  <small>{hint}</small>
                </span>
                <i aria-hidden />
              </button>
            ))}
          </div>
          <div className="ds-tabrow">
            {tabs.map(([value, name]) => (
              <button type="button" key={value} aria-pressed={value === tab} onClick={() => open(value)}>
                {name}
              </button>
            ))}
          </div>
          {tab === 'range' ? (
            <>
              <ThreatBands lang={lang} phase={phase} trial={order.trial} />
              <div className="ds-reach">
                <Target aria-hidden size={19} />
                <span>
                  <b>
                    {fr ? 'Portée du canon' : 'Cannon range'} · ≤ {COMBAT.bandPc} pc
                  </b>
                  {fr
                    ? 'Le tableau indique quelles armes peuvent tirer. Le journal indique celles qui tirent vraiment.'
                    : 'The chart shows which weapons can engage. The log shows which ones fired.'}
                </span>
              </div>
            </>
          ) : tab === 'crew' ? (
            <div className="ds-crew">
              <SquadDirective
                lang={lang}
                objective={order.objective}
                onChoose={(objective) => change({ objective })}
                veteran={order.veteran}
                onVeteran={(veteran) => change({ veteran })}
              />
              <div className="ds-mission">
                <strong>
                  {order.veteran
                    ? fr
                      ? 'Lieutenante Mara'
                      : 'Lt. Mara'
                    : fr
                      ? 'Escouade de ligne'
                      : 'Line squad'}
                </strong>
                <span>
                  {fr ? 'Exposition au sol' : 'Surface exposure'} ·{' '}
                  {exposure[order.objective] - Number(order.veteran)} / {exposure[order.objective]}
                </span>
                <p>
                  {fr
                    ? 'Mara prépare la première étape en vol. L’escouade peut aussi accomplir seule chaque mission.'
                    : 'Mara prepares the first step in flight. The squad can complete every mission on its own.'}
                </p>
                <p>
                  {fr
                    ? 'La navette doit survivre au posé dans la variante.'
                    : 'Reach the surface with a surviving transport in Variant mode.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="ds-log">
              <strong>
                {fr ? 'Dégâts absorbés' : 'Damage absorbed'} · {sum}
              </strong>
              <ol reversed start={index + 1}>
                {frames
                  .slice(0, index + 1)
                  .reverse()
                  .map((f, i) => (
                    <li key={index - i}>
                      <small>
                        {copy.phase[f.phase]} · {fr ? 'Coque' : 'Hull'} {f.hull}
                      </small>
                      <span>{copy.report(f, order)}</span>
                    </li>
                  ))}
              </ol>
            </div>
          )}
        </aside>
      </div>
      <footer>
        {brief}{' '}
        {fr
          ? 'Les deux camps échangent un tir simultané par tour.'
          : 'Each side fires once per round, simultaneously.'}
      </footer>
    </main>
  );
}
// @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137
startMotion(document.documentElement, window);
if (import.meta.env.DEV) createRoot(document.getElementById('descent')!).render(<Bridge />);
