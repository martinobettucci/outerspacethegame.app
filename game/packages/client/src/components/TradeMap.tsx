/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O2-56 | docs/DESIGN_GUIDE.md §4.4 | docs/DESIGN_SYSTEM_APP.md §14.213 | docs/MANUAL_PLAN.md §10.191 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §§14.95, 14.146 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.117 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  GAME_DAY_SECONDS, SCHOOL, SPECIALISTS, TRADES, hasLivingResidents, schoolPlan, tradeCounts, tradeGoal, tradeSeats, tradeTotal, type Trade, type TradeTargets,
} from '@atg/shared';
import { GraduationCap, HeartPulse, Landmark, Pickaxe, RotateCcw, Shield, Users, type LucideIcon } from 'lucide-react';
import { api, type PlanetDetail } from '../api';
import { durationPair, useTimeBasis } from '../hooks/durations';
import { formatPeople } from '../i18n/displayUnits';
import { useLanguage } from '../i18n/session';
import { percentText, tradeLabels } from '../i18n/tradeLabels';
import { censusOf } from './colonyCensus';
import { RUNG, handleShare, ladderVector, moveTrade, pickLadder, presentShares, stepShare, tradeGain } from './tradeMix';
import { SchoolReview } from './SchoolReview';
import './tradeMap.css';

const ICONS: Record<Trade, LucideIcon> = { civilian: Users, engineer: Pickaxe, medic: HeartPulse, official: Landmark, soldier: Shield };
/** The civilian and the two upper corners carry their figures above the tip. */
const ABOVE: readonly Trade[] = ['civilian', 'engineer', 'soldier'];
const LABEL_GAP = 18;
/** Half the side of a handle: its 44 px hit area. */
const REACH = 22;
/** A press this close to the middle of a handle is on the handle, farther it is on a rung. */
const CAP = 8;
const TICKS = Array.from({ length: 100 / RUNG }, (_, index) => (index + 1) * RUNG);

type Point = { x: number; y: number };
type Gesture = {
  pointer: number;
  /** Unknown while several handles meet and the finger has not moved yet. */
  trade: Trade | null;
  candidates: Trade[];
  start: TradeTargets;
  before: Held;
  down: Point;
  /** The ladder whose rung is under the finger, beside the handles it took. */
  rung: Trade | null;
  /** Where the handle was, less where the finger took it. */
  offset: number;
  moved: boolean;
};
/** A draft belongs to the order it was drawn over. */
type Held = { over: string; mix: TradeTargets } | null;
type Props = { planet: PlanetDetail; busy: boolean; send: (order: () => Promise<unknown>) => void };

const same = (a: TradeTargets, b: TradeTargets) => TRADES.every((trade) => a[trade] === b[trade]);

export function TradeMap({ planet, busy, send }: Props) {
  const lang = useLanguage(), words = tradeLabels[lang], scale = useTimeBasis();
  const roll = planet.peoples.trades!, adults = planet.pyramid.actives;
  const counts = tradeCounts(roll.active, adults), present = presentShares(counts);
  const inForce = roll.target ?? present;
  const over = JSON.stringify(roll.target ?? null);
  const [held, setHeld] = useState<Held>(null);
  const [blocked, setBlocked] = useState(false);
  const [width, setWidth] = useState(560);
  const wanted = held?.over === over ? held.mix : inForce;
  const changed = !same(wanted, inForce);
  const housed = planet.buildings.some((building) => building.key === 'residential' && building.status === 'active');
  // Quote a future school when drawing an order. An existing class with
  // no school can only keep drawing supplies until the next count.
  const losing = !housed && tradeTotal(roll.training) > 0;

  const stage = useRef<HTMLDivElement>(null);
  const handles = useRef<Partial<Record<Trade, HTMLDivElement | null>>>({});
  const gesture = useRef<Gesture | null>(null);
  const keys = useRef<{ trade: Trade; start: TradeTargets } | null>(null);

  const label = Math.min(148, Math.floor((width - 8) / 3));
  const labelHeight = label < 100 ? 156 : label < 136 ? 132 : 106;
  // Never taller than the glass of a small desk: a ladder is dragged from end to end without scrolling.
  const available = 486 - 2 * (labelHeight + LABEL_GAP);
  const radius = Math.max(60, Math.min(Math.floor(available / 1.81), (width - label) / 1.91));
  const centre = { x: width / 2, y: labelHeight + LABEL_GAP + radius };
  const height = Math.ceil(centre.y + radius * 0.81 + LABEL_GAP + labelHeight);
  const at = (trade: Trade, share: number): Point => {
    const along = ladderVector(trade);
    return { x: centre.x + along.x * radius * share / 100, y: centre.y + along.y * radius * share / 100 };
  };
  const reading = (trade: Trade, point: Point) => {
    const along = ladderVector(trade);
    return ((point.x - centre.x) * along.x + (point.y - centre.y) * along.y) / radius * 100;
  };
  /** The point of the stage under the pointer, in the units the stage is drawn in. */
  const pointAt = (clientX: number, clientY: number): Point => {
    const box = stage.current!.getBoundingClientRect();
    const ratio = box.width ? width / box.width : 1;
    return { x: (clientX - box.left) * ratio, y: (clientY - box.top) * ratio };
  };
  const away = (point: Point, trade: Trade) => {
    const handle = at(trade, wanted[trade]);
    return Math.hypot(point.x - handle.x, point.y - handle.y);
  };
  /** The nearest ladder passing under a point, away from the very centre where all five meet. */
  const ladderAt = (point: Point): Trade | null => {
    let best: { trade: Trade; off: number } | null = null;
    for (const trade of TRADES) {
      const distance = reading(trade, point) * radius / 100;
      if (distance < CAP || distance > radius + 12) continue;
      const foot = at(trade, Math.min(distance / radius * 100, 100));
      const off = Math.hypot(point.x - foot.x, point.y - foot.y);
      if (off <= 18 && (!best || off < best.off)) best = { trade, off };
    }
    return best?.trade ?? null;
  };
  /** What a finger finds there: the handles it covers and the rung under it. */
  const hit = (point: Point) => {
    const near = TRADES.filter((trade) => away(point, trade) <= REACH), rung = ladderAt(point);
    return near.length || rung ? { near, rung: near.some((trade) => away(point, trade) <= CAP) ? null : rung } : null;
  };

  const hold = (mix: TradeTargets) => setHeld(same(mix, inForce) ? null : { over, mix });
  const move = (start: TradeTargets, trade: Trade, share: number) => {
    setBlocked(trade === 'civilian' && share < start.civilian && SPECIALISTS.every((other) => start[other] === 0));
    hold(moveTrade(start, trade, share));
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || gesture.current) return;
    const point = pointAt(event.clientX, event.clientY), target = hit(point);
    if (!target) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    keys.current = null;
    const { near, rung } = target;
    const only = near.length === 0 ? rung : near.length === 1 ? near[0]! : null;
    gesture.current = {
      pointer: event.pointerId, trade: only, candidates: near, rung,
      start: wanted, before: held, down: point, moved: near.length === 0,
      offset: only && near.length ? wanted[only] - reading(only, point) : 0,
    };
    if (only) handles.current[only]?.focus({ preventScroll: true });
    // A bare rung takes the handle at once.
    if (only && !near.length) move(wanted, only, handleShare(wanted[only], reading(only, point)));
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    const point = pointAt(event.clientX, event.clientY);
    const way = { x: point.x - current.down.x, y: point.y - current.down.y };
    if (!current.moved && Math.hypot(way.x, way.y) < (current.trade ? 3 : 6)) return;
    if (!current.trade) {
      const trade = pickLadder(current.candidates, current.start, way);
      if (!trade) return;
      current.trade = trade;
      current.offset = current.start[trade] - reading(trade, current.down);
      handles.current[trade]?.focus({ preventScroll: true });
    }
    current.moved = true;
    move(current.start, current.trade, handleShare(current.start[current.trade], reading(current.trade, point) + current.offset));
  };
  const release = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (current?.pointer !== event.pointerId) return;
    gesture.current = null;
    // A touch beside the handles, without a drag, sends the handle of that ladder to the rung.
    if (current.moved || !current.rung) return;
    handles.current[current.rung]?.focus({ preventScroll: true });
    move(current.start, current.rung, handleShare(current.start[current.rung], reading(current.rung, current.down)));
  };
  const cancel = (event: PointerEvent<HTMLDivElement>) => {
    if (gesture.current?.pointer !== event.pointerId) return;
    setHeld(gesture.current.before);
    gesture.current = null;
  };

  // A finger on a handle or a ladder moves it; anywhere else it still scrolls the page.
  const grabs = useRef<(x: number, y: number) => boolean>(() => false);
  grabs.current = (x, y) => hit(pointAt(x, y)) !== null;
  useEffect(() => {
    const element = stage.current;
    if (!element) return undefined;
    const touch = (event: TouchEvent) => {
      const finger = event.touches[0];
      if (finger && grabs.current(finger.clientX, finger.clientY)) event.preventDefault();
    };
    element.addEventListener('touchstart', touch, { passive: false });
    const observer = typeof ResizeObserver === 'undefined' ? null
      : new ResizeObserver(([entry]) => { if (entry!.contentRect.width > 0) setWidth(entry!.contentRect.width); });
    observer?.observe(element);
    return () => { element.removeEventListener('touchstart', touch); observer?.disconnect(); };
  }, []);

  const key = (trade: Trade) => (event: KeyboardEvent) => {
    const way = event.key === 'ArrowUp' || event.key === 'ArrowRight' ? 1
      : event.key === 'ArrowDown' || event.key === 'ArrowLeft' ? -1 : 0;
    if (!way && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    event.stopPropagation();
    // Presses on one handle are one gesture, measured from where it began.
    if (keys.current?.trade !== trade) keys.current = { trade, start: wanted };
    const share = way ? stepShare(wanted[trade], way) : event.key === 'Home' ? 0 : 100;
    move(keys.current.start, trade, share);
  };

  // Whole percentages keep the five handles on their rungs. A real seat
  // must still be visible on a world where it would round to zero.
  const today = (trade: Trade) => {
    const seats = tradeSeats(adults), heads = counts[trade], share = present[trade];
    if (!heads || heads >= seats || (share > 0 && share < 100)) return percentText(lang, share);
    const value = 100 * heads / seats;
    const digits = Math.max(1, 1 - Math.floor(Math.log10(100 * Math.min(heads, seats - heads) / seats)));
    return percentText(lang, value, digits);
  };
  const gainText = (trade: Trade, heads: number) => {
    if (trade === 'civilian') return words.everyJob;
    const gain = tradeGain(trade, heads, adults) * 100;
    if (gain <= 0) return words.noGain(words.works[trade]);
    const digits = gain < 0.05 ? Math.ceil(-Math.log10(gain)) : Math.round(gain * 10) % 10 ? 1 : 0;
    return words.gain(words.works[trade], percentText(lang, gain, digits));
  };
  const corners = (trade: Trade) => {
    const tip = at(trade, 100), above = ABOVE.includes(trade);
    const space = above ? label + 4 : label / 2 + 3;
    const x = trade === 'civilian' ? centre.x
      : centre.x + Math.sign(tip.x - centre.x) * Math.max(Math.abs(tip.x - centre.x), space);
    return { left: Math.min(width - label / 2, Math.max(label / 2, x)), top: tip.y + (above ? -LABEL_GAP : LABEL_GAP),
      width: label, transform: above ? 'translate(-50%, -100%)' : 'translate(-50%, 0)' };
  };
  const shape = (mix: TradeTargets) => TRADES.map((trade) => { const point = at(trade, mix[trade]); return `${point.x},${point.y}`; }).join(' ');
  const notch = (trade: Trade, share: number, half: number) => {
    const point = at(trade, share), along = ladderVector(trade);
    return { x1: point.x - along.y * half, y1: point.y + along.x * half, x2: point.x + along.y * half, y2: point.y - along.x * half };
  };

  const { school } = planet.peoples;
  const residents = censusOf(planet);
  const instant = !hasLivingResidents(residents), Symbol = instant ? Users : GraduationCap;
  const untilCount = school ? school.nextCountMs - school.asOfMs : 0;
  const accepted = useMemo(() => !instant && roll.target && (school?.plan ??
    schoolPlan(roll, roll.target, residents, planet.worksStore, untilCount, { housed: !losing, shift: planet.shift })),
  [instant, roll, school, residents, planet.worksStore, planet.shift, untilCount, losing]);
  const draft = useMemo(() => !instant && changed
    ? schoolPlan(roll, wanted, residents, planet.worksStore, untilCount, { housed: !losing, shift: planet.shift }) : null,
  [instant, changed, roll, wanted, residents, planet.worksStore, planet.shift, untilCount, losing]);
  const planText = instant && changed ? null : !draft ? words.unchanged : draft.people === 0 ? words.nobody
    : words.plan(formatPeople(lang, draft.people), durationPair(draft.days * GAME_DAY_SECONDS * 1000, scale, lang));
  const later = (trade: Trade) => gainText(trade, tradeGoal(adults, wanted[trade]));
  const rows = instant ? [] : SPECIALISTS.flatMap((trade) => {
    const retired = roll.senior?.[trade] ?? 0;
    return retired > 0
      ? [<li key={trade}>{words.line(words.names[trade], words.retired(formatPeople(lang, retired)))}</li>] : [];
  });
  // A corner says “Once trained” only where it differs from today.
  const moves = (trade: Trade) => percentText(lang, wanted[trade]) !== today(trade)
    || later(trade) !== gainText(trade, counts[trade]);

  const change = (trade: Trade) => [
    percentText(lang, wanted[trade]) !== today(trade) && percentText(lang, wanted[trade]),
    later(trade) !== gainText(trade, counts[trade]) && later(trade),
  ].filter(Boolean).join(' · ');

  return (
    <article className="hw-block trade-school" data-testid="trade-school" data-use-target={instant ? undefined : 'training'}>
      <h4 className="hw-block__title"><Symbol size={14} aria-hidden /> {words.title}</h4>
      <p className="ls-window-note">{instant ? words.instant : words.facts(durationPair(SCHOOL.days * GAME_DAY_SECONDS * 1000, scale, lang))}</p>
      {!instant && !housed && <p className="ls-window-note trade-school__idle" role="status">{losing ? words.lastSchool : words.unhoused}</p>}
      <div className="trade-map">
        <div className="trade-map__glass">
          <div className="trade-map__stage" ref={stage} style={{ height }}
            onPointerDown={down} onPointerMove={drag} onPointerUp={release} onPointerCancel={cancel}>
            <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
              {TRADES.map((trade) => {
                const tip = at(trade, 100);
                return <g key={trade} data-ladder={trade}>
                  <line className="trade-map__groove" x1={centre.x} y1={centre.y} x2={tip.x} y2={tip.y} />
                  {TICKS.map((share) => <line key={share} className="trade-map__rung" {...notch(trade, share, 4)} />)}
                </g>;
              })}
              <polygon className="trade-map__today" points={shape(present)} />
              {TRADES.map((trade) => present[trade] > 0 && <circle key={trade} className="trade-map__today-point"
                cx={at(trade, present[trade]).x} cy={at(trade, present[trade]).y} r={4} />)}
              {SPECIALISTS.map((trade) => <line key={trade} className="trade-map__mark" data-mark={SCHOOL.saturationPct}
                {...notch(trade, SCHOOL.saturationPct, 9)} />)}
              <polygon className="trade-map__wanted" points={shape(wanted)} />
              <circle className="trade-map__hub" cx={centre.x} cy={centre.y} r={5} />
            </svg>
            {TRADES.map((trade) => (
              <div key={trade} className="trade-map__corner" data-corner={trade} data-tight={label < 100 || undefined} style={corners(trade)}>
                <strong>{words.names[trade]}</strong>
                <b data-fine={today(trade).length > 5 || undefined}>{today(trade)}</b>
                <span>{words.today} · {formatPeople(lang, counts[trade])}</span>
                <span className="trade-map__gain">{gainText(trade, counts[trade])}</span>
                {instant && moves(trade) && <span className="trade-map__future">{words.order} · {change(trade)}</span>}
                {(accepted || draft) && moves(trade) && <span className="trade-map__future">
                  {words.once} {percentText(lang, wanted[trade])}
                  {trade !== 'civilian' && <span>{later(trade)}</span>}
                </span>}
              </div>
            ))}
            {TRADES.map((trade) => {
              const Icon = ICONS[trade], point = at(trade, wanted[trade]), share = percentText(lang, wanted[trade]);
              return (
                <div key={trade} ref={(element) => { handles.current[trade] = element; }} role="slider" tabIndex={0}
                  className="trade-map__handle" data-trade={trade} data-home={wanted[trade] === 0 || undefined}
                  style={{ left: point.x, top: point.y }}
                  aria-label={`${words.names[trade]} · ${words.wanted}`} aria-valuemin={0} aria-valuemax={100}
                  aria-valuenow={wanted[trade]} aria-valuetext={instant ? [share, later(trade)].join(' · ')
                    : words.spoken(words.names[trade], today(trade), gainText(trade, counts[trade]), share, later(trade))}
                  onKeyDown={key(trade)} onBlur={() => { keys.current = null; }}>
                  <span><Icon size={13} aria-hidden /></span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="trade-map__side">
          <ul className="trade-map__legend">
            <li data-key="today">{words.today}</li>
            <li data-key="wanted">{words.order}</li>
            <li data-key="mark">{words.mark(percentText(lang, SCHOOL.saturationPct))}</li>
          </ul>
          <p className="ls-window-note">{words.how}</p>
          {accepted && <SchoolReview planet={planet} plan={accepted} housed={housed} draft={false} compact={changed} />}
          {rows.length > 0 && <ul className="trade-map__rows">{rows}</ul>}
          {draft && <SchoolReview planet={planet} plan={draft} housed={housed} draft />}
          <p className="trade-map__status" role="status">{blocked ? words.raiseFirst : changed ? words.unsent : ''}</p>
          <button type="button" className="hw-key trade-map__send" data-testid="trade-send" data-use-key aria-disabled={!changed || busy}
            onClick={() => { if (changed && !busy) send(() => api.orderTrades(planet.id, wanted)); }}>
            <strong>{words.send}</strong>{planText && <span>{planText}</span>}
          </button>
          <button type="button" className="hw-key" data-testid="trade-reset" aria-disabled={!changed}
            onClick={() => { keys.current = null; setHeld(null); setBlocked(false); }}>
            <RotateCcw size={16} aria-hidden /> {words.reset}
          </button>
        </div>
      </div>
    </article>
  );
}
