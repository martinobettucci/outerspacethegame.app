/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §14.152 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 */
/** @spec docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-13 | docs/COMBAT.md §24 | docs/ANIMATION.md §11 | docs/DAT.md §14.53 | docs/DESIGN_SYSTEM_APP.md §14.73 | docs/MANUAL_PLAN.md §10.52 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
import { lineWords } from '../../i18n/lineStops';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Maximize,
  Minimize,
  Globe2,
  Crosshair,
  ScanLine,
  Shield,
  Radio,
  Rewind,
  Send,
  ShieldAlert,
  SkipBack,
  ChevronRight,
  Focus,
  Swords,
} from 'lucide-react';
import {
  FLEET_RULES,
  FLEET_TACTICS,
  percentSign,
  tacticBlock,
  patchSupply,
  type CombatBoard,
  type CombatWatch,
  type CombatShip,
  type FleetTactic,
} from '@atg/shared';
import { useDialogFocus } from '../../components/useDialogFocus';
import { useLanguage } from '../../i18n/session';
import { useGameClock } from '../../hooks/useGameClock';
import { useReducedMotion } from '../../access/useReducedMotion';
import { MotionHold } from '../../access/MotionHold';
import { sound } from '../../audio/effects';
import { useAppState } from '../../state';
import { AmmoLine, AmmoTag } from '../Ammo';
import { useCombatText } from '../copy';
import { Deadline } from '../Instruments';
import { Withdrawal } from '../WingCommands';
import type { Controls } from '../useDefense';
import { FleetScope, RANGE_ICONS } from './FleetScope';
import { historicalShots, rosters, shownRows, type Entry } from './formation';
import { doctrineText, reasonText } from './tacticsCopy';
import { localField } from '../battleField';
import { battleRange, inRange, orbitGround, rangeName, rangeOf, reportRange } from '../battleRange';
import { api, type GalaxyBody } from '../../api';
import './engagementWatch.css';
import { routeValue } from '../../i18n/issuedNames';
import { shotName } from '../../i18n/combatMail';

type WatchProps = { board: CombatBoard; controls: Controls; selected?: string };
function theaterName(w: CombatWatch, fr: boolean) {
  if (w.mode === 'duel') return modeName(w.mode, fr);
  return w.world?.altitude === 'landing'
    ? fr
      ? 'Descente'
      : 'Landing'
    : w.world?.altitude === 'landed'
      ? fr
        ? 'Au sol'
        : 'Landed'
      : w.world?.altitude === 'hover'
        ? w.mode === 'raid'
          ? fr
            ? 'Raid en survol'
            : 'Hovering raid'
          : fr
            ? 'Tir sol-air'
            : 'Anti-air fire'
        : modeName(w.mode, fr);
}
function modeName(mode: CombatWatch['mode'], fr: boolean) {
  return mode === 'duel'
    ? fr
      ? 'Flottes'
      : 'Fleets'
    : mode === 'raid'
      ? fr
        ? 'Raid orbital'
        : 'Orbital raid'
      : fr
        ? 'Barrage au sol'
        : 'Ground fire';
}
const num = (n: number, fr: boolean) => n.toLocaleString(fr ? 'fr' : 'en', { maximumFractionDigits: 2 });
function rowName(board: CombatBoard, e: CombatWatch, fr: boolean) {
  return (
    e.world?.name ??
    board.ships.find((h) => h.id === e.ready)?.name ??
    board.ships.find((h) => e.ships.includes(h.id))?.name ??
    modeName(e.mode, fr)
  );
}
export function EngagementWatch({ board, selected, controls }: WatchProps) {
  const { setView } = useAppState();
  const fr = useLanguage() === 'fr';
  const t = (en: string, f: string) => (fr ? f : en);
  const active = board.battles ?? [];
  const current = active.find((b) => b.id === selected) ?? active[0];
  if (!current)
    return (
      <div className="fw-empty">
        <Radio size={27} aria-hidden />
        <h2>{t('No active battles', 'Aucun combat en cours')}</h2>
        <p>
          {t(
            'Engaged ships and planetary defenses appear here. Read earlier exchanges in Reports.',
            'Les vaisseaux engagés et les défenses planétaires apparaissent ici. Retrouvez les échanges passés dans Rapports.',
          )}
        </p>
        <button
          type="button"
          className="def-btn"
          onClick={() => setView({ kind: 'combat', tab: 'reports' })}
        >
          {t('Open reports', 'Ouvrir les rapports')}
        </button>
      </div>
    );
  return (
    <section className="fw-bay">
      <nav className="fw-tuner" aria-label={t('Active battles', 'Combats en cours')}>
        {active.map((e) => (
          <button
            type="button"
            key={e.id}
            aria-pressed={e.id === current.id}
            onClick={() => setView({ kind: 'combat', tab: 'battles', battleId: e.id })}
          >
            <Swords size={16} aria-hidden />
            <span>
              <strong>{rowName(board, e, fr)}</strong>
              <small>
                {theaterName(e, fr)} · {t('Turn', 'Tour')} {e.round + 1}
              </small>
            </span>
            <Deadline at={e.nextAt} label={t('Next shot', 'Prochain tir')} tone="danger" />
          </button>
        ))}
      </nav>
      <Theater key={current.id} board={board} battle={current} controls={controls} />
    </section>
  );
}

/** The world under a fight between ships, read from the star chart that every
 * captain has. The chart is asked for only when a hull hovers, and again at
 * the next turn as long as it gave no world. */
function useOrbitGround(board: CombatBoard, battle: CombatWatch) {
  const [chart, load] = useState<GalaxyBody[]>([]);
  const ground = useMemo(() => orbitGround(battle, board, chart), [battle, board, chart]);
  const above =
    battle.mode === 'duel' &&
    [...board.ships, ...board.contacts].some(
      (h) => h.status === 'hovering' && (battle.ships.includes(h.id) || battle.contacts.includes(h.id)),
    );
  const wanted = above && !ground;
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    api.galaxy().then(
      (reply) => live && load(reply.bodies),
      // Without the chart the duel keeps its starfield until the next turn.
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [wanted, battle.round]);
  return ground;
}

function Theater({
  board,
  battle,
  controls,
}: {
  board: CombatBoard;
  battle: CombatWatch;
  controls: Controls;
}) {
  const labels = useCombatText();
  const fr = useLanguage() === 'fr';
  const t = (en: string, f: string) => (fr ? f : en);
  const { setView } = useAppState();
  const now = useGameClock();
  const reduced = useReducedMotion();
  const { own, opposing } = rosters(battle, board, labels, fr);
  const [choice, choose] = useState<{ round: number; id: string }>();
  const [aim, point] = useState<{ round: number; id: string | null }>();
  const [review, watch] = useState<{ id: string; start: number } | null>(null);
  const [still, hold] = useState(false);
  const stillKey = useRef<HTMLButtonElement>(null);
  const [raised, enlarge] = useState(false);
  const monitor = useDialogFocus(() => enlarge(false), raised);
  const expandLabel = raised
    ? t('Reduce monitor', 'Réduire le moniteur')
    : t('Enlarge monitor', 'Agrandir le moniteur');
  const focus =
    // Over a site the choice also holds the field on the monitor. It lasts.
    ((battle.mode !== 'duel' || choice?.round === battle.round) &&
      own.find((h) => h.id === choice?.id)) ||
    own.find((h) => h.id === battle.ready) ||
    own.find((h) => inRange(h, battleRange(battle))) ||
    own[0];
  const below = useOrbitGround(board, battle);
  const vessel = board.ships.find((h) => h.id === focus?.id);
  const gun = battle.ground.find((g) => g.id === focus?.id);
  const plan = vessel?.station?.plan;
  const selected = aim?.round === battle.round ? aim.id : plan?.targetId;
  const target = opposing.find((h) => h.id === selected);
  const canAim = battle.ready === focus?.id && !!vessel && !vessel.station?.sensors;
  const report = battle.last;
  const replay = report && review?.id === report.id ? review : null;
  const movie = report && replay ? historicalShots(report, labels, fr, { battle, own, opposing }) : null;
  const chosenRange = focus ? rangeOf(focus, battleRange(battle)) : battleRange(battle);
  const range = report && movie ? reportRange(report, chosenRange) : chosenRange;
  const elapsed = review ? Math.max(0, performance.now() - review.start) : 0;
  const showingReplay = useRef(false);
  useLayoutEffect(() => {
    // When the temporary Live button disappears, keep Escape and Tab
    // inside the monitor. Never steal the focus of a surviving control.
    if (raised && showingReplay.current && !movie && document.activeElement === document.body) {
      const host = monitor.current;
      const focus =
        host?.querySelector<HTMLElement>('canvas:not([hidden])') ??
        host?.querySelector<HTMLElement>('.fw-enlarge');
      focus?.focus({ preventScroll: true });
    }
    showingReplay.current = !!movie;
  }, [raised, !!movie]);
  const played = useRef<string | null>(null);
  useEffect(() => {
    if (!report || played.current === report.id || now - report.eventAt >= 5000) return;
    played.current = report.id;
    if (!reduced && !still && report.hits.length) watch({ id: report.id, start: performance.now() });
  }, [report, now, reduced, still]);
  useEffect(() => {
    if (!replay) return;
    if (!document.hidden) sound('salvo', -0.21);
    const hit = window.setTimeout(() => {
      if (!document.hidden)
        sound(
          report?.hits.some((hit) => hit.replay?.targetLost || hit.replay?.sourceLost)
            ? 'rupture'
            : 'strike',
          0.28,
        );
    }, 420);
    const end = window.setTimeout(() => watch(null), 2700);
    return () => {
      clearTimeout(hit);
      clearTimeout(end);
    };
  }, [replay]);
  const setFocus = (h: Entry) => {
    watch(null);
    choose({ round: battle.round, id: h.id });
  };
  const setTarget = (h: Entry) => {
    if (!canAim || !battle.targets.includes(h.id)) return;
    watch(null);
    point({ round: battle.round, id: selected === h.id ? null : h.id });
  };
  const onMap = (id: string) => {
    if (movie) return;
    const a = own.find((h) => h.id === id);
    const b = opposing.find((h) => h.id === id);
    if (a) setFocus(a);
    if (b) setTarget(b);
  };
  const ground = battle.mode !== 'duel';
  const surface =
    (battle.mode === 'raid' && battle.side === 'defense') ||
    (battle.mode === 'screen' && battle.side === 'attack');
  function bank(list: Entry[], friendly: boolean) {
    const title = friendly
      ? surface
        ? t('Defense', 'Défense')
        : t('Our ships', 'Nos coques')
      : ground && !surface
        ? t('Planet', 'Planète')
        : t('Contacts', 'Contacts');
    return (
      <section className={'fw-bank ' + (friendly ? 'own' : 'other')} aria-label={title}>
        <h3>
          {friendly ? <Shield size={15} /> : <Crosshair size={15} />} {title}
          <b>{list.length}</b>
        </h3>
        <div>
          {list.map((h) => {
            const enabled = friendly || (canAim && battle.targets.includes(h.id));
            const marked = friendly ? focus?.id === h.id : target?.id === h.id;
            const model = h.model;
            // A unit of another field stays in the list with the name of it.
            const field = rangeOf(h, range);
            const Elsewhere = RANGE_ICONS[field];
            const image = model
              ? '/generated/models/hull-' +
                model.hullCategory +
                (model.hullCategory === 'probe'
                  ? '_' + (model.probeLevel ?? 1)
                  : model.hullSize
                    ? '_' + model.hullSize
                    : '') +
                '.webp'
              : h.figure?.kind === 'unit'
                ? '/generated/models/unit-' + h.figure.key + '-' + h.figure.level + '.webp'
                : null;
            return (
              <button
                type="button"
                className="fw-hull"
                key={h.id}
                aria-pressed={marked}
                aria-disabled={!enabled}
                onClick={() => {
                  if (enabled) friendly ? setFocus(h) : setTarget(h);
                }}
              >
                <span className="fw-icon">
                  {image ? (
                    <img alt="" src={image} />
                  ) : h.figure?.kind === 'planet' ? (
                    <Globe2 size={27} aria-hidden />
                  ) : (
                    <ShieldAlert size={27} />
                  )}
                  <b>{h.tag}</b>
                </span>
                <span className="fw-meta">
                  <strong>{h.title}</strong>
                  <small>
                    {battle.ready === h.id ||
                    battle.airTurn === h.id ||
                    battle.ground.some((g) => g.id === h.id && g.ready)
                      ? t('Next gun', 'Au tir')
                      : h.kind}
                  </small>
                  <AmmoTag ammo={battle.ground.find((g) => g.id === h.id)?.ammo} />
                  {!inRange(h, range) && (
                    <small className="fw-elsewhere">
                      <Elsewhere size={13} aria-hidden /> {rangeName(field, fr)}
                    </small>
                  )}
                  {friendly &&
                    battle.formations
                      ?.filter((f) => f.ships.includes(h.id))
                      .map((f) => (
                        <small key={f.id} className="fw-watch-wing">
                          {f.name}
                          {f.leader === h.id ? t(' · lead', ' · amiral') : ''}
                        </small>
                      ))}
                  {!friendly && board.contacts.some((c) => c.id === h.id && c.hostile) && (
                    <small className="wing-mark">
                      <ShieldAlert size={13} /> Hostile
                    </small>
                  )}
                  {h.hp !== undefined && h.max !== undefined ? (
                    <span
                      className="fw-strength"
                      style={{ '--hp': Math.min(100, (h.hp / h.max) * 100) + '%' } as CSSProperties}
                    >
                      {num(h.hp, fr)} / {h.max}
                    </span>
                  ) : (
                    <small>
                      {h.figure?.kind === 'planet'
                        ? h.figure.site.artificial
                          ? t('Orbital habitat', 'Habitat orbital')
                          : t('Planetary site', 'Site planétaire')
                        : h.figure?.kind === 'screen' || h.figure?.kind === 'structure'
                          ? t('Site status unknown', 'État du site inconnu')
                          : t('Hull status unknown', 'État inconnu')}
                    </small>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {!list.length && (
          <p>
            {friendly
              ? t('No active battery', 'Aucune batterie active')
              : t('No current lock', 'Aucune cible visible')}
          </p>
        )}
      </section>
    );
  }
  // Each field draws its own units only. The lists keep everyone.
  const here = (list: Entry[]) => list.filter((h) => inRange(h, range));
  const ownRows = shownRows(here(own), focus?.id ?? null);
  const threats = shownRows(here(opposing), target?.id ?? null);
  const team = movie ? here(movie.units) : [...ownRows, ...threats];
  const summary = report?.hits
    .map((hit) => {
      const name = hit.action
        ? doctrineText(fr)[hit.action.tactic][0]
        : hit.fault
          ? doctrineText(fr)[hit.fault][0]
          : '';
      const from =
        hit.replay?.from.kind === 'unit'
          ? labels.unitNames[hit.replay.from.key]
          : hit.replay?.from.kind === 'screen'
            ? t('Screen', 'Défense')
            : shotName(hit.replay?.from, hit.source, board.ships);
      const to =
        hit.replay?.to.kind === 'unit'
          ? labels.unitNames[hit.replay.to.key]
          : hit.replay?.to.kind === 'screen'
            ? t('Screen', 'Défense')
            : hit.replay?.to.kind === 'structure'
              ? t('Building', 'Bâtiment')
              : shotName(hit.replay?.to, hit.target, board.ships);
      return (
        (name ? name + ' · ' : '') +
        from +
        ' → ' +
        to +
        ' −' +
        num(hit.damage, fr) +
        (hit.action?.patch ? ' · +' + num(hit.action.patch.hp, fr) + ' ' + t('HP', 'PV') : '')
      );
    })
    .join('   /   ');
  const enabled = !controls.busy && now < battle.nextAt && !!battle.ready;
  return (
    <>
      {gun?.ammo && (
        <div className="fw-fire">
          <ScanLine size={17} aria-hidden />
          <strong>{focus?.title}</strong>
          <AmmoLine kind={gun.key} ammo={gun.ammo} />
        </div>
      )}
      <div className="fw-field">
        {bank(own, true)}
        <div
          className="fw-glass"
          ref={monitor}
          data-expanded={raised || undefined}
          role={raised ? 'dialog' : 'group'}
          aria-modal={raised || undefined}
          aria-label={t('Battle monitor', 'Moniteur de combat') + ' · ' + rowName(board, battle, fr)}
        >
          {raised && (
            <div className="fw-dial">
              <ScanLine size={22} aria-hidden />
              <strong>{rowName(board, battle, fr)}</strong>
              <span>
                {theaterName(battle, fr)} · {t('Turn', 'Tour')} {battle.round + 1}
              </span>
              <Deadline at={battle.nextAt} label={t('Next shot', 'Prochain tir')} tone="danger" />
            </div>
          )}
          <FleetScope
            units={team}
            field={localField(battle, board.timeScale, range, below)}
            place={battle.world?.name ?? below?.name}
            fr={fr}
            select={onMap}
            state={{
              focus: movie ? null : (focus?.id ?? null),
              target: movie ? null : (target?.id ?? null),
              still: still || reduced,
              elapsedMs: elapsed,
              shots: movie?.shots ?? [],
              gone: [],
              lost: movie?.lost ?? [],
            }}
          />
          <div className="fw-rec">
            <small>
              <i />
              {movie ? t('Replay', 'Relecture') + ' · ' + report?.round : t('Live', 'Direct')}
            </small>
            {!reduced && (
              <button type="button" ref={stillKey} onClick={() => hold(!still)} aria-pressed={still}>
                {t('Still', 'Fixe')}
              </button>
            )}
            <button
              type="button"
              className="fw-enlarge"
              onClick={() => enlarge(!raised)}
              title={expandLabel}
              aria-label={expandLabel}
              aria-expanded={raised}
            >
              {raised ? <Minimize size={15} aria-hidden /> : <Maximize size={15} aria-hidden />}
            </button>
            {movie && (
              <button type="button" onClick={() => watch(null)}>
                {t('Live', 'Direct')}
              </button>
            )}
          </div>
          {raised && (
            <div className="fw-monitor-foot">
              <MotionHold lang={fr ? 'fr' : 'en'} focusTo={stillKey} />
              <span>
                {t(
                  'Drag to rotate · Arrows to pan · 0 to center',
                  'Glisser pour pivoter · Flèches pour déplacer · 0 pour recentrer',
                )}
              </span>
              <button className="def-btn" type="button" onClick={() => enlarge(false)}>
                {t('Return to commands', 'Retour aux commandes')} <kbd>{t('Esc', 'Échap')}</kbd>
              </button>
            </div>
          )}
        </div>
        {bank(opposing, false)}
      </div>
      {!!battle.relief?.length && (
        <div className="fw-observe">
          {battle.relief.map((r) => r.dueAt == null
            ? <span key={r.id}>{t('Relief · ', 'Renfort · ')}{r.name} · {lineWords[fr ? 'fr' : 'en'].hold}</span>
            : <Deadline key={r.id} at={r.dueAt} label={t('Relief · ', 'Renfort · ') + r.name} />)}
        </div>
      )}
      <div className="fw-log">
        {!raised && <MotionHold lang={fr ? 'fr' : 'en'} focusTo={stillKey} />}
        <button
          className="def-btn"
          disabled={!report}
          type="button"
          onClick={() => {
            if (report) watch({ id: report.id, start: performance.now() });
          }}
        >
          <Rewind size={15} />
          {t('Replay', 'Revoir')} {report?.round}
        </button>
        <button
          type="button"
          className="def-btn"
          onClick={() => setView({ kind: 'galaxy', fleet: true, formations: true, reinforce: battle.id })}
        >
          {t('Reinforce', 'Envoyer des renforts')}
        </button>
        {vessel && battle.mode === 'duel' && (
          <Withdrawal board={board} ship={vessel} battle={battle.id} controls={controls} />
        )}
        <span>
          {summary ||
            t(
              'Opening contact. Both sides fire together.',
              'Premier contact. Les deux camps tirent ensemble.',
            )}
        </span>
        <button
          type="button"
          className="def-btn"
          onClick={() => setView({ kind: 'combat', tab: 'reports' })}
        >
          {t('Reports', 'Rapports')}
          <ChevronRight size={14} />
        </button>
      </div>
      {vessel && vessel.station && battle.ready === vessel.id ? (
        <Panel
          key={vessel.id + '-' + battle.round}
          vessel={vessel}
          battle={battle}
          enabled={enabled}
          target={target}
          fr={fr}
          controls={controls}
        />
      ) : (
        <div className="fw-observe">
          {!gun?.ammo && <>
            <ScanLine size={17} />
            <strong>{focus?.title ?? modeName(battle.mode, fr)}</strong>
          </>}
          <span>
            {ground
              ? t(
                  'Surface combat. The fleets and local defenses follow their orders.',
                  'Combat en surface. Les flottes et les défenses locales suivent leurs consignes.',
                )
              : battle.ready
                ? t('Select the firing ship for this turn.', 'Sélectionnez le tireur de ce tour.')
                : t(
                    'Awaiting an eligible ship. Standing orders continue.',
                    'Aucune coque prête à tirer. Les consignes restent en vigueur.',
                  )}
          </span>
          {battle.mode === 'duel' && vessel?.engagement && (
            <button
              type="button"
              className="def-btn"
              disabled={
                controls.busy ||
                vessel.engagement.retreating ||
                vessel.engagement.mobile === false ||
                vessel.station?.mobile === false
              }
              onClick={() => controls.send({ action: 'retreat', shipId: vessel.id })}
            >
              <SkipBack size={15} aria-hidden />
              {vessel.engagement.retreating ? t('Withdrawing', 'En repli') : t('Withdraw', 'Se replier')}
            </button>
          )}
          {battle.ready && (
            <button
              type="button"
              className="def-btn"
              onClick={() => {
                choose(undefined);
                watch(null);
              }}
            >
              <Focus size={15} />
              {t('Next gun', 'Au tir')}
            </button>
          )}
          <button
            type="button"
            className="def-btn"
            onClick={() =>
              setView({
                kind: 'combat',
                tab: surface ? 'garrison' : 'contacts',
                bodyId: battle.world?.id,
                shipId: vessel?.id,
              })
            }
          >
            {surface ? t('Garrison', 'Garnison') : t('Orders', 'Ordres')}
          </button>
        </div>
      )}
    </>
  );
}
function Panel({
  vessel,
  battle,
  enabled,
  target,
  fr,
  controls,
}: {
  vessel: CombatShip;
  battle: CombatWatch;
  enabled: boolean;
  target?: Entry;
  fr: boolean;
  controls: Controls;
}) {
  const t = (en: string, f: string) => (fr ? f : en);
  const station = vessel.station!;
  const state = { ...station, hp: vessel.hp, maxHp: vessel.maxHp, fittings: vessel.accessories };
  const text = doctrineText(fr);
  const reasons = reasonText(fr);
  const [queued, choose] = useState<FleetTactic>();
  const [remember, save] = useState(false);
  const current = station.plan?.tactic ?? station.standing;
  const selected = queued ?? (station.sensors || tacticBlock(state, current) ? 'battery' : current);
  const block = tacticBlock(state, selected);
  const firing = FLEET_RULES.fireShare[selected] * (station.guns ? FLEET_RULES.damagedGuns : 1);
  const disabled = !!block || !enabled || (!!station.sensors && selected !== 'battery');
  const fresh = station.plan?.round === battle.round + 1;
  const title = t('Turn', 'Tour') + ' ' + (battle.round + 1);
  const name = target?.title ?? t('Standing priority', 'Priorité automatique');
  const cost =
    selected === 'patch' && !block
      ? patchSupply(state) === 'repair_cassette'
        ? t('One repair cassette', 'Une cassette de dépannage')
        : routeValue(FLEET_RULES.repairSteelT, fr ? 'fr' : 'en') + t(' T of light steel', ' T d’acier léger')
      : null;
  return (
    <section className="fw-order" aria-label={t('Fire control', 'Conduite de tir')}>
      <div className="fw-gun">
        <small>
          {title} · {t('Firing ship', 'Tireur')}
        </small>
        <strong>{vessel.name}</strong>
        <span>
          <Crosshair size={13} /> {name}
        </span>
        <span>
          {fresh ? t('Accepted', 'Reçu') : t('Standing order', 'Consigne')} · {text[current][0]}
        </span>
        <button
          className="def-btn"
          type="button"
          disabled={controls.busy || !station.mobile || vessel.engagement?.retreating}
          onClick={() => controls.send({ action: 'retreat', shipId: vessel.id })}
        >
          <SkipBack size={14} />
          {vessel.engagement?.retreating ? t('Withdrawing', 'En repli') : t('Withdraw', 'Se replier')}
        </button>
      </div>
      <div className="fw-switches">
        {FLEET_TACTICS.map((k) => {
          const cause = tacticBlock(state, k);
          return (
            <button
              key={k}
              type="button"
              aria-pressed={selected === k}
              data-blocked={!!cause || (station.sensors && k !== 'battery')}
              onClick={() => choose(k)}
            >
              {text[k][0]}
            </button>
          );
        })}
      </div>
      <div className="fw-description" aria-live="polite">
        <header>
          {text[selected][1]}
          <b>{num(100 * firing, fr)}{percentSign(fr ? 'fr' : 'en')}</b>
        </header>
        <p>{text[selected][2]}</p>
        {cost && <strong>{cost}</strong>}
        {block && <strong data-risk>{reasons[block]}</strong>}
        {(station.guns || station.sensors) && (
          <strong data-risk>
            {[
              station.guns && t('Guns damaged', 'Armes touchées'),
              station.sensors && t('Sensors jammed', 'Capteurs brouillés'),
            ]
              .filter(Boolean)
              .join(' · ')}
          </strong>
        )}
      </div>
      <div className="fw-sign">
        <label>
          <input type="checkbox" checked={remember} onChange={(e) => save(e.target.checked)} />
          {t('Keep tactic', 'Mémoriser')}
        </label>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (disabled) return;
            controls.send({
              action: 'tactic',
              shipId: vessel.id,
              engagementId: battle.id,
              round: battle.round + 1,
              tactic: selected,
              ...(target && !station.sensors && { targetId: target.id }),
              remember,
            });
          }}
        >
          <Send size={15} />
          {fresh ? t('Replace', 'Remplacer') : t('Transmit', 'Transmettre')}
        </button>
      </div>
    </section>
  );
}
