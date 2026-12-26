/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-67 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { term, localeFor } from '../i18n/catalogue';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { Dumpers } from './Attribution';
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { useEffect, useRef } from 'react';
import { Anchor, Radio, Settings2, X } from 'lucide-react';
import {
  CLAIM_HOURS,
  CLAIM_RADIUS_PC,
  claimTimeMult,
  JUNK_HAZARD_HP_PER_T_PER_DAY,
} from '@atg/shared';
import type { ShipView } from '../api';
import { DebrisWatch } from './DebrisWatch';
import { identity } from './Rendezvous';
import { recoveryCraft, type RecoveryMark, sameCell } from './recovery';
import type { JunkFieldView } from '../api';
import { search } from './search';
import { despatch } from './despatch';
import { tubeNames, type pressure } from './recovery';
import { routeValue } from '../i18n/issuedNames';

export function Scope({ rack }: { rack: NonNullable<ReturnType<typeof pressure>> }) {
  const lang = usePanelLanguage();
  const names = tubeNames[lang];
  const tubes = rack.reserves.map(({ key, fill }) => ({ label: names[key], fill }));
  return (
    <Display
      height={66}
      paint={(ctx, t, reduced) =>
        despatch(ctx, 250, 66, tubes, rack.days, rack.threshold, t, reduced, lang)
      }
    />
  );
}
export function Display({
  height,
  paint,
}: {
  height: number;
  paint: (c: CanvasRenderingContext2D, t: number, still: boolean) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const render = useRef(paint);
  useEffect(() => {
    render.current = paint;
  }, [paint]);
  useEffect(() => {
    const tube = ref.current;
    const c = tube?.getContext('2d');
    if (!tube || !c) return;
    const motion = motionSignal();
    const width = tube.width / 2;
    let id = 0,
      visible = true,
      last = -Infinity;
    function draw(now: number) {
      if (!c || !visible || document.hidden) return;
      if (now - last > 64) {
        c.setTransform(2, 0, 0, 2, 0, 0);
        c.clearRect(0, 0, width, height);
        c.save();
        render.current(c, motion.matches ? 0 : now / 1000, motion.matches);
        c.restore();
        last = now;
      }
      if (!motion.matches) id = requestAnimationFrame(draw);
    }
    function wake() {
      cancelAnimationFrame(id);
      last = -Infinity;
      draw(performance.now());
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      wake();
    });
    observer.observe(tube);
    motion.addEventListener('change', wake);
    document.addEventListener('visibilitychange', wake);
    wake();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(id);
      motion.removeEventListener('change', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [height]);
  useEffect(() => {
    const tube = ref.current;
    if (!tube || !motionSignal().matches) return;
    const ctx = tube.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.clearRect(0, 0, tube.width / 2, height);
      paint(ctx, 0, true);
      ctx.restore();
    }
  }, [height, paint]);
  return (
    <canvas
      aria-hidden
      className="watch-tube"
      ref={ref}
      width={height === 66 ? 500 : 520}
      height={height * 2}
    />
  );
}

export function RecoveryWatch({
  codes,
  mark,
  fleet,
  scrap,
  close,
  select,
}: {
  codes:ReadonlyMap<string,string>;
  mark: RecoveryMark;
  fleet: ShipView[];
  scrap: JunkFieldView[];
  close: () => void;
  select: (ship: ShipView, approach: boolean) => void;
}) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const rescue = mark.kind === 'wreck';
  const craft = rescue ? recoveryCraft(mark, fleet) : undefined;
  const field = scrap.find((f) => sameCell(f, mark.point));
  const amount = field?.amountT ?? 0;
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, [mark.id]);
  useEffect(() => {
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[aria-modal=true]')) {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', exit);
    return () => window.removeEventListener('keydown', exit);
  }, [close]);
  const signal = codes.get(mark.id);
  const hours = CLAIM_HOURS * claimTimeMult(craft?.ship.accessories ?? []);
  return (
    <aside className="galaxy-panel galaxy-panel--body recovery-watch" aria-label={legends.recoveryWatch}>
      <header>
        <Radio aria-hidden size={18} />
        <h2>{rescue ? legends.distressBeacon : legends.debrisField}</h2>
        <button className="chart-close" aria-label={legends.closeRecoveryWatch} onClick={close} ref={closeRef}>
          <X size={15} aria-hidden />
        </button>
      </header>
      {mark.kind === 'junk' ? (
        <DebrisWatch key={mark.id} field={mark.point} fleet={fleet} codes={codes} select={select} />
      ) : (
        <>
          <div className="watch-ident">
            <b>{mark.point.name}</b>
            <span>
              {term(lang, mark.point.hullCategory) + ' ' + (mark.point.hullSize ?? '')} · {signal}
            </span>
          </div>
          {craft && (
            <Display
              height={88}
              paint={(ctx, t, still) => search(ctx, 260, 88, craft.bearing, craft.distance, amount, t, still, lang)}
            />
          )}
          <dl>
            <dt>Position</dt>
            <dd>
              {routeValue(mark.point.x, lang, 2)} · {routeValue(mark.point.y, lang, 2)} pc
            </dd>
            {amount > 0 && (
              <>
                <dt>Fragments</dt>
                <dd>
                  {amount.toLocaleString(localeFor(lang), { maximumFractionDigits: 2 })} T · −
                  {routeValue(+(amount * JUNK_HAZARD_HP_PER_T_PER_DAY).toFixed(3), lang)} {legends.hpD}
                </dd>
              </>
            )}
            <dt>{legends.equipment}</dt>
            <dd>{legends.claimRig}</dd>
            {craft && (
              <>
                <dt>{legends.range}</dt>
                <dd>{routeValue(craft.distance, lang, 2)} pc</dd>
              </>
            )}
          </dl>
          <Dumpers names={field?.dumpers} />
          <p>
            {`${legends.holdWithin} ` + CLAIM_RADIUS_PC + ` ${legends.pcFor} ` + hours + ` ${legends.gameHoursARecoveredHull}`}
          </p>
          {!craft ? (
            <p>
              {legends.fitA} {legends.claimRigInline} {legends.toAShipInStorage}
            </p>
          ) : (
            <>
              <div className="watch-craft">
                <b>{craft.here ? legends.onStation : legends.recoveryShip}</b>
                <span>{identity(craft.ship, codes, lang)}</span>
              </div>
              {!craft.available && (
                <p>
                  {craft.ship.status === 'stranded'
                    ? legends.refuelTheShipBeforeWorking
                    : craft.here
                      ? legends.undockToWorkTheSite
                      : legends.assignACrewBeforeDeparture}
                </p>
              )}
              {craft.ship.claimingTargetId && <p>{legends.claimInProgressHoldPosition}</p>}
              {!craft.here &&
                craft.ship.status !== 'stranded' &&
                craft.ship.crewCount > 0 &&
                !craft.ship.claimingTargetId && (
                  <button className="chart-key chart-key--hot" onClick={() => select(craft.ship, true)}>
                    <Anchor aria-hidden size={16} />
                    {legends.reviewApproach}
                  </button>
                )}
              <button className="chart-key" onClick={() => select(craft.ship, false)}>
                <Settings2 size={16} aria-hidden />
                {legends.commandRecoveryShip}
              </button>
            </>
          )}
        </>
      )}
    </aside>
  );
}
