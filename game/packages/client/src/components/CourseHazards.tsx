/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/DESIGN_SYSTEM.md §§1.5, 6–9 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/21 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §21 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §20/21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §5 */
import { Fragment } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  assessHazards, engineTravel, GAME_DAY_SECONDS, HULL_WEAR_FLOOR_HP, planTrip, scoopAlong,
  type CourseHazard, type HazardLeg, type TripPace,
} from '@atg/shared';
import type { GalaxyBody, JunkFieldView, ShipView } from '../api';
import { hazardLabels } from '../i18n/hazardLabels';
import { routeValue } from '../i18n/issuedNames';
import { useLanguage } from '../i18n/session';
import type { Language } from '../i18n/terms';
import './courseHazards.css';

interface Reading {
  lang?: Language;
  leg: HazardLeg;
  /** The leg being left on a turn, up to now. Its toll is still due. */
  flown?: HazardLeg & { untilMs: number };
  ship: ShipView;
  escorts: ShipView[];
  bodies: GalaxyBody[];
  fields: JunkFieldView[];
  codes: ReadonlyMap<string,string>;
  slingWear: number;
  live: boolean;
}

/** The course under review, at the speeds the drive will hold on the way. */
export function plottedLeg(
  start: HazardLeg['start'], end: HazardLeg['end'], paces: readonly TripPace[], timeScale: number,
): HazardLeg {
  const { days, bends } = planTrip(Math.hypot(end.x - start.x, end.y - start.y), paces);
  const day = GAME_DAY_SECONDS * 1000 / timeScale;
  return {
    start, end, startMs: 0, endMs: Math.ceil(days * day), timeScale,
    bends: bends.map(b => ({ atMs: b.days * day, share: b.share })),
  };
}

/** The current flight of a ship under way, on the player's clock. */
export function flownLeg(ship: ShipView, untilMs: number, timeScale: number): Reading['flown'] {
  const m = ship.status === 'transit' ? ship.mission : null;
  return m ? {
    start: { x: m.originX, y: m.originY }, end: { x: m.destX, y: m.destY },
    startMs: Date.parse(m.departedAt), endMs: Date.parse(m.flightEndsAt ?? m.arrivesAt), timeScale, untilMs, bends: m.payment?.bends,
  } : undefined;
}

/** All contacts come from the same current /galaxy response as the
 * visible chart. Never ask the server to price an arbitrary hidden line. */
export function CourseHazards({ lang: shown, leg, flown, ship, escorts, bodies, fields, codes, slingWear, live }: Reading) {
  const lang = useLanguage(shown);
  const copy = hazardLabels[lang];
  const hp = (value: number) =>
    (value > 0 && value < 0.005 ? '<' + routeValue(0.01, lang, 2) : routeValue(value, lang, 2)) + ' ' + copy.hp;
  const sourceName = (source: CourseHazard) => {
    if (source.kind !== 'debris' && source.kind !== 'arrival' && source.kind !== 'takeoff') return source.name;
    const code = codes.get(source.id);
    return code ? copy.debris + ' ' + code : copy.debris;
  };
  if (!live) return <section aria-label={copy.title} className="course-hazards">
    <strong>{copy.title}</strong> · {copy.surveyUnavailable}
  </section>;
  const immune = ship.hull.maxHp <= 0;
  const enhanced = ship.accessories.includes('ram_scoop_enhanced');
  const scoop = scoopAlong(leg.start, leg.end, bodies, {
    engineType: ship.engineType, enhanced,
    runPct: ship.conversions[enhanced ? 'ram_scoop_enhanced' : 'ram_scoop']?.runPct ?? 0,
  });
  const fit = (s: ShipView) => ({
    ...s.hull, shields: s.shields, accessories: s.accessories, fieldWear: engineTravel(s.hullCategory, s.engineType).wear,
  });
  // Impacts already due are the worker's. Only the climate toll waits for a turn.
  const toll = (s: ShipView) => flown ? s.hull.hp - assessHazards(flown, fit(s), bodies, [], s.hull.paidThrough ?? flown.startMs, flown.untilMs).hp : 0;
  const owed = toll(ship);
  const room = Math.max(0, ship.hull.hp - owed - HULL_WEAR_FLOOR_HP);
  const sling = Math.min(room, slingWear);
  const ram = Math.min(room - sling, scoop.wear);
  // An escort is in orbit already. Only this ship may still stand on the ground.
  const fromGround = !flown && ship.status === 'docked' && !!ship.dockedBodyId;
  const forecast = (s: ShipView, prepaid: number, route = leg) =>
    assessHazards(route, { ...fit(s), hp: s.hull.hp - prepaid }, bodies, fields);
  const result = forecast(ship, owed + sling + ram, { ...leg, fromGround });
  const lost = ship.hull.hp - result.hp;
  const others = escorts.map(s => ({ ship: s, hp: forecast(s, toll(s)).hp }));
  const { sources } = result;
  const world = bodies.find(b => b.bodyType === 'planet' && b.x === leg.end.x && b.y === leg.end.y);
  const lands = !!world && world.climate !== 'poison' && ship.hullCategory !== 'probe' && !ship.crusader;

  return (
    <section aria-label={copy.title} className="course-hazards">
      <details open>
        <summary>
          <ChevronRight size={15} aria-hidden />
          <strong>{copy.title}</strong>
          <span aria-live="polite">
            {copy.expectedLoss} · {hp(lost)}
          </span>
        </summary>
        <ul>
          {owed > 0 && <li><span>{copy.flown}</span><b>{hp(owed)}</b></li>}
          {sling > 0 && <li><span>{copy.sling}</span><b>{hp(sling)}</b></li>}
          {ram > 0 && <li><span>{copy.ram}</span><b>{hp(ram)}</b></li>}
          {sources.map(s => s.kind !== 'arrival' ? (
            <li key={s.id + s.kind}>
              <span>{sourceName(s)} · {copy.kinds[s.kind]}</span>
              <b>{s.shielded ? copy.shielded : hp(s.damageHp)}</b>
            </li>
          ) : (
            <Fragment key={s.id + s.kind}>
              {lands && <li><span>{sourceName(s)} · {copy.kinds.landing}</span><b>{hp(s.landingHp ?? 0)}</b></li>}
              <li>
                <span>{sourceName(s)} · {world ? copy.kinds.orbit : copy.kinds.stopped}</span>
                <b>{hp(s.stoppedHpPerDay ?? 0) + copy.perDay}</b>
              </li>
            </Fragment>
          ))}
          {!sources.length && <li>{copy.none}</li>}
          {others.map(e => <li key={e.ship.id}>
            <span>{copy.escort} · {e.ship.name}</span>
            <b>{hp(e.ship.hull.hp - e.hp)}</b>
          </li>)}
        </ul>
        <small>{immune ? copy.immune : copy.projected + ' · ' + hp(result.hp) + copy.onArrival}
          {!immune && sources.some(s => s.kind === 'arrival') && ' ' + copy.after}
        </small>
      </details>
    </section>
  );
}
