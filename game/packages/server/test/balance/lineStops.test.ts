/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/BALANCE_LOG.md Rounds 74–76 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/BALANCE_LOG.md Rounds 74–76 */
/** Offline only. Real pocket search, planet rolls and bonus placement. No player,
 * connection or running galaxy. The registration draws between these calls follow
 * gen/spawn.ts, including the grant between two starter rolls. */
import { expect, it } from 'vitest';
import {
  BASE_SKY_PC, canColonizeBody, crewOutlook, flightDrive, HULLS, LINE_RADIUS_PC, LINE_STOP_DAYS, lineHoverFuel,
  lineMeetings, lineReserves, lineStoresClosed, minimumEmbarkation, MIN_CREW, planTrip,
  PROBE_SCAN_PC, SeededStream, settlerLosses, settlerTripRisk, starterStores, type Plot,
} from '@atg/shared';
import {
  choosePocketCenter, placeBonusCandidate, POCKET_STAR_MAX_PC, POCKET_WILD_MAX_PC,
} from '../../src/gen/spawn.js';
import {
  BONUS_CENTROID_FALLBACK_N, BONUS_COUNT_MAX, BONUS_COUNT_MIN, bonusRhoEffFromCentroid,
  bonusRhoEffFromPocket, pocketLuckStream, rollBonusPlanet, rollPlanet, rollPocketLuck, rollStar,
} from '../../src/gen/rolls.js';

type World = Plot & { id: string; owner?: number; eligible: boolean };
const pc = (a: Plot, b: Plot) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a: Plot, b: Plot, r: number) => Math.abs(a.x - b.x) <= r && pc(a, b) <= r;
const eligible = (climate: string) => canColonizeBody({ bodyType: 'planet', ownerId: null, climate }).ok;

async function chart(seed: string, count: number) {
  const bases: World[] = [], homes: World[] = [], worlds: World[] = [];
  const stars: (Plot & { radius: number })[] = [];
  const inside = (p: Plot) => stars.some(s => Math.abs(p.x - s.x) < s.radius && pc(p, s) < s.radius);
  for (let i = 0; i < count; i++) {
    const key = 'pilot-' + i;
    const random = new SeededStream(seed, 'pocket:' + key);
    const luck = rollPocketLuck(pocketLuckStream('round-' + seed, key));
    bases.sort((a, b) => a.x - b.x || a.y - b.y);
    const center = await choosePocketCenter(random, bases, [], async (x, y) => inside({ x, y }));
    const centroid = bases.length < BONUS_CENTROID_FALLBACK_N ? null : {
      x: bases.reduce((n, b) => n + b.x, 0) / bases.length,
      y: bases.reduce((n, b) => n + b.y, 0) / bases.length,
    };
    const position = (r: number) => {
      const t = random.uniform(0, 2 * Math.PI);
      return { x: center.x + r * Math.cos(t), y: center.y + r * Math.sin(t) };
    };
    const star = { ...position(POCKET_STAR_MAX_PC), radius: rollStar(seed + ':star:' + key, 's').rNova };
    stars.push(star);
    const local = (starter: boolean) => {
      for (let j = 0; j < 66; j++) {
        const p = position(random.uniform(18, POCKET_WILD_MAX_PC));
        if (starter ? !inside(p) : pc(p, star) >= star.radius) return p;
      }
      throw Error('Saturated pocket ' + key);
    };
    for (let j = 0; j < luck.starters; j++) {
      const w = { ...(j ? local(true) : center), id: key + '-' + j, owner: i, eligible: false };
      if (!j) homes.push(w);
      bases.push(w);
      worlds.push(w);
      random.uniform(1, 1.3);
    }
    for (let j = 0; j < luck.wilds; j++) {
      const id = seed + ':wild:' + key + ':' + j;
      worlds.push({ ...local(false), id, eligible: eligible(rollPlanet(id).climate) });
    }
    const n = new SeededStream(seed, 'bonus-count:' + key).int(BONUS_COUNT_MIN, BONUS_COUNT_MAX);
    for (let j = 0; j < n; j++) {
      const id = seed + ':bonus:' + key + ':' + j;
      const radius = rollStar(seed + ':bonusstar:' + key + ':' + j).rNova;
      const spot = await placeBonusCandidate(new SeededStream(seed, 'bonus-place:' + key + ':' + j), center,
        async (x, y) => bases.some(b => near(b, { x, y }, BASE_SKY_PC)),
        (x, y) => centroid ? bonusRhoEffFromCentroid(pc({ x, y }, centroid)) : bonusRhoEffFromPocket(pc({ x, y }, center)),
        radius, async (x, y) => bases.some(b => Math.abs(x - b.x) < radius && pc({ x, y }, b) < radius));
      if (!spot) continue;
      worlds.push({ x: spot.x, y: spot.y, id, eligible: eligible(rollBonusPlanet(id, spot.rho).climate) });
      if (spot.hasStar) stars.push({ x: spot.starX!, y: spot.starY!, radius });
    }
  }
  return { homes, bases, worlds };
}

function study(key: 'civil_m' | 'civil_l' | 'cargo_s') {
  const h = HULLS[key];
  const fit = { hullCategory: h.category, hullSize: h.size, engineType: 'cold', containers: h.containers,
    used: 0, upgrades: {}, accessories: [], conversions: {} };
  const drive = flightDrive(fit, 0, false, 86_400_000)!;
  const reach = drive.tank / drive.burnPerPc;
  const watch = { human: MIN_CREW[h.size], forged: 0, vess: 0 };
  const pax = h.category === 'civil' ? minimumEmbarkation() : 0;
  const hover = lineHoverFuel(fit);
  const result = { key, trips: 0, known: 0, surpriseTrips: 0, surprises: 0, multiple: 0, fuelWaits: 0, spareDepartures: 0, spareWaits: 0,
    passengers: 0, ordinaryLoss: 0, repeatedLoss: 0, crew: 0, fullLoss: 0, oneDayLoss: 0,
    oneDayPassengersAtRisk: 0, protectedLoss: 0, protectedPassengersAtRisk: 0 };
  const add = ({ homes, bases, worlds }: Awaited<ReturnType<typeof chart>>) => {
    for (const a of homes) {
      const own = bases.filter(b => b.owner === a.owner);
      const local = worlds.filter(b => near(a, b, reach + LINE_RADIUS_PC));
      for (const b of local) {
        if ((pax ? !b.eligible : b.owner === undefined || b.owner === a.owner) || pc(a, b) > reach) continue;
        // A level-one probe on the goal sees its surroundings too.
        const meets = lineMeetings(a, b, local);
        const known = meets.filter(({ world }) => own.some(w => near(w, world, BASE_SKY_PC))
          || near(world, b, PROBE_SCAN_PC)).length;
        const unseen = meets.length - known;
        const flying = planTrip(pc(a, b), drive.paces).days;
        const due = lineReserves(flying, known, hover);
        const planned = flying + due.days;
        const fuel = pc(a, b) * drive.burnPerPc + due.hover;
        if (fuel > drive.tank || due.packDays > h.survivalCrewDays) continue;
        result.trips++;
        result.crew += watch.human;
        result.passengers += pax;
        result.known += known;
        result.surprises += unseen;
        if (unseen) result.surpriseTrips++;
        if (unseen > 1) result.multiple++;
        const short = fuel + unseen * LINE_STOP_DAYS * hover > drive.tank;
        if (short) result.fuelWaits++;
        if (fuel + LINE_STOP_DAYS * hover <= drive.tank) {
          result.spareDepartures++;
          if (short) result.spareWaits++;
        }
        const loss = settlerLosses(pax, settlerTripRisk([]), 0).deaths;
        result.ordinaryLoss += loss;
        // Counterfactual: charging the passenger assessment at every surprise
        // as if it ended the route, then at the real destination. Fresh routes.
        let left = pax;
        for (let j = 0; j <= unseen; j++) left -= settlerLosses(left, settlerTripRisk([]), 0).deaths;
        result.repeatedLoss += pax - left - loss;
        const duration = (days: number) => crewOutlook(starterStores(watch, days), watch).lossDays!;
        const fatal = (supply: number, days: number) => duration(supply) <= days + 1e-9;
        const exposed = planned + unseen * LINE_STOP_DAYS;
        if (fatal(h.survivalCrewDays, exposed)) result.fullLoss += watch.human;
        if (fatal(due.packDays, exposed)) {
          result.oneDayLoss += watch.human;
          result.oneDayPassengersAtRisk += pax;
        }
        // Use the very predicate that governs both the hull and the carrier's guests.
        const compulsory = { surprise: true, until: LINE_STOP_DAYS };
        const charged = lineStoresClosed(compulsory, 0) ? 0 : LINE_STOP_DAYS;
        if (fatal(due.packDays, planned + unseen * charged)) {
          result.protectedLoss += watch.human;
          result.protectedPassengersAtRisk += pax;
        }
      }
    }
  };
  return { add, result };
}

it('measures compulsory watches, without battles, extra waiting or other losses', async () => {
  const cohorts = [study('cargo_s'), study('civil_m'), study('civil_l')];
  let total = 0;
  for (let i = 0; i < 4; i++) {
    const map = await chart('line-74-' + i, 1000);
    total += map.worlds.length;
    for (const cohort of cohorts) cohort.add(map);
  }
  console.log(JSON.stringify({ worlds: total, cohorts: cohorts.map(c => c.result) }));
  for (const { result } of cohorts) {
    expect(result.trips).toBeGreaterThan(0);
    expect(result.oneDayLoss).toBeGreaterThan(0);
    expect(result.protectedLoss).toBe(0);
    expect(result.protectedPassengersAtRisk).toBe(0);
    if (result.passengers) expect(result.repeatedLoss).toBeGreaterThan(0);
  }
}, 120_000);
