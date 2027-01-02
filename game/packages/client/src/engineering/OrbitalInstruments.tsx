/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { gameNow, useClockSetting, wallDelay } from '../hooks/devClock';
import { formatMetric } from '../i18n/displayUnits';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { industryLabels } from '../i18n/industryLabels';
import type { Language } from '../i18n/terms';
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { census } from './census';
import type { Pyramid } from '@atg/shared';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { useEffect, useRef, useState } from 'react';
import { Orbit } from 'lucide-react';
import { PanelBlock } from '../components/panel/PanelBlock';
import { GAME_DAY_SECONDS, HABITAT, CIVIL_LINES, type HabitatProject } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { clearance } from './clearance';
import { lifePanel } from './lifeline';
import { drawTelegraph } from './telegraph';
import { stationPlan } from './stationPlan';
import { cabinIssue, projectData } from './projects';
import { readProject, tellProject } from './projectNotice';

export function chronometer(start: string | null, finish: string | null, now: number) {
  const t0 = Date.parse(start ?? ''),
    t1 = Date.parse(finish ?? '');
  if (!Number.isFinite(t0) || !Number.isFinite(t1) || !(t1 > t0)) return 0;
  return Math.min(1, Math.max(0, (now - t0) / (t1 - t0)));
}

import { formatDeadline, pauseWords } from '../i18n/devClock';

export function remainingTime(ms: number, lang: 'en' | 'fr' = 'en') {
  const wait = wallDelay(ms);
  if (wait == null) return pauseWords[lang];
  const total = Math.max(0, Math.ceil(wait / 1000));
  const groups = [Math.floor(total / 3600) % 24, Math.floor(total / 60) % 60, total % 60];
  return (
    (total >= 86400 ? Math.floor(total / 86400) + (lang === 'fr' ? 'j ' : 'd ') : '') +
    groups.map((v) => String(v).padStart(2, '0')).join(':')
  );
}

export function useClock(on: boolean) {
  const setting = useClockSetting();
  const [clock, set] = useState(gameNow);
  useEffect(() => {
    set(gameNow());
    if (!on) return;
    const id = setInterval(() => set(gameNow()), 240);
    document.addEventListener('visibilitychange', wake);
    function wake() {
      set(gameNow());
    }
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [on, setting]);
  return clock;
}

type Exclusion = { x: number; z: number; radius: number };
type Screen =
  | { kind: 'evacuation'; crew: Pyramid }
  | { kind: 'sweep'; dx: number; dy: number; range: number; near: Exclusion[] }
  | { kind: 'life'; world: PlanetDetail }
  | { kind: 'hull'; hull: HabitatProject }
  | { kind: 'fuel'; available: number; required: number; progress: number | null };

function supply(w: PlanetDetail, key: 'food' | 'water' | 'oxygen') {
  const line = w.survivalForecasts[key];
  if (!line) return null;
  if (!line.dryAt) return 'covered' as const;
  const scale = w.supplyCalendar?.timeScale ?? 1;
  return Math.max(0, Date.parse(line.dryAt) - gameNow()) * scale / (GAME_DAY_SECONDS * 1000);
}

export function Instrument(input: Screen) {
  const spoken = useRef<Language>('en');
  spoken.current = usePanelLanguage();
  const latest = useRef(input);
  latest.current = input;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;
    const mode = motionSignal();
    const shape = latest.current.kind;
    const plan = shape === 'hull' ? stationPlan(ctx) : undefined;
    if (!plan) {
      const [w, h] =
        shape === 'evacuation'
          ? ([434, 118] as const)
          : shape === 'sweep'
            ? ([256, 136] as const)
            : shape === 'life'
              ? ([312, 108] as const)
              : ([360, 76] as const);
      canvas.width = w * 2;
      canvas.height = h * 2;
      ctx.setTransform(2, 0, 0, 2, 0, 0);
    }
    let frame = 0,
      last = -Infinity;
    function draw(stamp: number) {
      if (!ctx) return;
      frame = requestAnimationFrame(draw);
      if (document.hidden || stamp - last < (mode.matches ? 200 : 50)) return;
      last = stamp;
      const t = stamp / 1000,
        still = mode.matches;
      const p = latest.current;
      if (p.kind === 'hull') {
        const h = p.hull;
        plan?.tick(t, chronometer(h.startedAt, h.readyAt, gameNow()), still);
      }
      // Last sailing has no whole seats left on the planet in any age group.
      if (p.kind === 'evacuation')
        census(ctx, 434, 118, t, [0, 0, 0], [p.crew.children, p.crew.actives, p.crew.seniors], still, spoken.current);
      if (p.kind === 'life')
        lifePanel(
          ctx,
          312,
          108,
          t,
          supply(p.world, 'food'),
          supply(p.world, 'water'),
          supply(p.world, 'oxygen'),
          still,
          spoken.current,
        );
      if (p.kind === 'sweep') clearance(ctx, p.dx, p.dy, p.range, p.near, t, still, spoken.current);
      if (p.kind === 'fuel')
        drawTelegraph(ctx, 360, 76, still ? 0 : t, p.available, p.required, p.progress, still, true, spoken.current);
    }
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [input.kind]);
  return <canvas aria-hidden="true" className={'orbit-display orbit-display--' + input.kind} ref={ref} />;
}
export function YardDesk({
  world,
  site,
  open,
  deliver,
}: {
  world: PlanetDetail;
  site: string;
  open: () => void;
  deliver: () => void;
}) {
  const lang = usePanelLanguage();
  const legends = industryLabels[lang];
  const hull = world.orbital?.hull;
  const now = useClock(!!hull?.readyAt);
  // The account at the yard owns progress and controls until delivery.
  if (!hull || hull.assembling) return null;
  const { lines, labels, payable, blocked } = projectData(world, 'artificial_planet_yard', hull, lang);
  const wait = hull.readyAt ? Date.parse(hull.readyAt) - now : null;
  const yard = world.buildings.find((b) => b.id === site && b.status === 'active');
  const live = !!yard;
  const permit = world.tech.maskAllowed.includes('artificial_planet_yard');
  const hint = !live
    ? tellProject('noYard')
    : !permit
      ? tellProject('noCouncil')
      : wait === null
        ? tellProject('colonizers')
        : wait > 0
          ? tellProject('berthed')
          : null;
  const help = hint ? readProject(lang, hint) : cabinIssue(world, lang);
  return (
    <PanelBlock id="world" icon={Orbit} target="habitat"
      figure={wait === null ? legends.funding : wait > 0 ? remainingTime(wait, lang) : legends.ready}>
      <div className="orbital-works">
      <div className="orbital-stamp">
        <span data-lit={!!hull.id} />
        {legends.hullAssembly} <b>{wait === null ? legends.funding : wait > 0 ? remainingTime(wait, lang) : legends.ready}</b>
      </div>
      <Instrument kind="hull" hull={hull} />
      {wait === null ? (
        <div className="orbital-kit">
          {lines.map((k) => (
            <div key={k}>
              <span>{labels[k]}</span>
              <b>
                {hull.paid[k].toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} / {hull.total[k].toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')}
              </b>
              <meter
                min={0}
                value={hull.paid[k]}
                max={hull.total[k]}
                aria-label={labels[k] + ` ${legends.delivered}`}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="orbital-progress">
          <progress
            value={chronometer(hull.startedAt, hull.readyAt, now)}
            max={1}
            aria-label={legends.assemblyProgress}
          />
          <span>
            {wait > 0 ? legends.ready : legends.completed} · {formatDeadline(lang, Date.parse(hull.readyAt!), false)}
          </span>
        </div>
      )}
      {help && <p>{help}</p>}
      {wait === null ? (
        <>
          <p>{formatMetric(lang, HABITAT.buildingDays / (yard?.service?.effective ?? 1), '', 2)} {legends.gameDaysOfAssemblyAfter}</p>
          <button
            type="button"
            className="ls-button ls-button--block"
            data-use-key
            disabled={!live || !permit || blocked}
            onClick={deliver}
          >
            {CIVIL_LINES.some((k) => payable[k]) ? legends.assemblyReview : legends.inspectBill}
          </button>
        </>
      ) : (
        <button
          type="button"
          className="ls-button ls-button--block"
          data-use-key
          disabled={!live || !permit || wait > 0}
          onClick={open}
        >
          {legends.prepareDeployment}
        </button>
      )}
      </div>
    </PanelBlock>
  );
}
