/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 5, 29–30 | docs/BALANCE_LOG.md Round 53 */
import { colonyGraceUntilMs } from '../colonization.js';
import { COMBAT, shieldDeadlineMs } from '../combat.js';
import { advanceGround, beginGround, groundColony, GROUND, type GroundSite } from '../groundAssault.js';
import { groundAllowed, transportHp, type GroundRights } from '../groundLanding.js';
import { embarkParty, LANDING_SEATS, partySize, shareRoll } from '../groundParty.js';
import { COLONY_MIN_SETTLERS } from '../recipes.js';
import { headcount, residentsOf, residentTotals } from '../residents.js';
import { SeededStream } from '../rng.js';
import { tradeCounts } from '../trades.js';
import { mineShift, recover, workingWorlds } from './groundEconomy.js';
import { approach, assault, battery, district, FORCE, screened, theatre } from './groundScenario.js';

const soldiers = (n: number) => tradeCounts({ soldier: n }, n);
const port: GroundSite[] = [
  { id: 'a', key: 'depot', level: 1, status: 'active' },
  { id: 'b', key: 'spaceport', level: 1, status: 'active' },
];
const mine: GroundSite = { id: 'c', key: 'mine', level: 1, status: 'active' };

export function depots(count: number, seed: string) {
  const cases = { count, base: 0, building: 0, finished: 0, changed: 0 };
  const belt = Array.from({ length: 17 }, (_, i) => ({ ...port[0]!, id: 'd' + i }));
  for (let i = 0; i < count; i++) {
    const t = theatre(seed, i);
    const r = new SeededStream(seed, 'depots:' + i);
    const sites = [...port, mine];
    const ids = [...sites, ...belt].map(s => s.id);
    const w = screened({ ...t, size: 'l', sites, priority: r.shuffle(ids), standing: r.shuffle(ids) }, t.guns);
    const base = assault(w, 'both');
    const building = assault({ ...w, sites: [...w.sites, ...belt.map(s => ({ ...s, status: 'constructing' as const }))] }, 'both');
    const finished = assault({ ...w, sites: [...w.sites, ...belt] }, 'both');
    if (JSON.stringify(base.battle) !== JSON.stringify(building.battle)) cases.changed++;
    if (base.outcome === 'taken') cases.base++;
    if (building.outcome === 'taken') cases.building++;
    if (finished.outcome === 'taken') cases.finished++;
  }
  return cases;
}

export function strip() {
  const { origin } = workingWorlds('53', 0);
  const full = mineShift(origin);
  let home = origin;
  const draw = (count: number) => {
    const available = tradeCounts(home.trades.active, residentTotals(home.residents).actives);
    return embarkParty(home, shareRoll(available, count), { hull: 'civil_l' }, 'relief').home;
  };
  function refused(count: number) {
    try { draw(count); } catch (e) {
      if (e instanceof RangeError) return true;
      throw e;
    }
    return false;
  }
  const all = refused(full.jobs);
  for (let i = 0; i < 4; i++) home = draw(FORCE);
  const thin = mineShift(home);
  const recovery = recover(origin, home, 2);
  home = draw(thin.jobs - 1);
  const left = residentTotals(home.residents);
  return { refused: all, finalRefused: refused(1), sent: full.jobs - left.actives, remaining: left.actives,
    heads: headcount(left), lostJobs: full.jobs - thin.jobs, lossPct: 100 * (1 - thin.output / full.output), recovery };
}

/** A wealthy attacker can replace every hull. The local population, route
 * and magazine do not reset. No intervening industry, schooling or ageing. */
export function probes(batch: number) {
  const r = new SeededStream('53', 'waves');
  const g = screened({ ...theatre('53', 0), sites: [mine], condition: 1, priority: [], standing: [],
    present: false, defence: soldiers(60), attack: soldiers(batch) },
    [battery('a', 'turret_light'), battery('b', 'tank_ground')]);
  let t = { ...g, colony: district(1100, soldiers(30), r), origin: district(1100, soldiers(FORCE), r) };
  const count = { sent: 0, tripDead: 0, wreckDead: 0, groundDead: 0, joined: 0, localDead: 0, waves: 0,
    hours: 0, carry: 0, ore: 0, damage: 0, keptControl: 0, taken: false };
  if (batch < LANDING_SEATS.s) return count;
  while (count.sent + batch <= FORCE && !count.taken) {
    const { entry, trip, loaded } = approach(t, 'both', [], count.carry);
    count.sent += partySize(loaded.party);
    count.carry = trip.carry;
    count.tripDead += partySize(trip.dead);
    count.wreckDead += partySize(entry.dead);
    count.damage += transportHp('m', 2) - entry.hp;
    count.waves++;
    t = { ...t, origin: loaded.home, stock: entry.stock };
    if (entry.status === 'turned') throw new Error('Unspent wave');
    if (!partySize(entry.ashore)) continue;
    const start = beginGround({ prepared: entry.prepared, colony: t.colony, sites: t.sites, party: entry.ashore,
      standing: { call: t.defence, priority: [], leaflet: 'refuse' } });
    count.keptControl += start.posts[0]!.control;
    const battle = advanceGround(start, GROUND.hours);
    count.hours += battle.hour;
    count.groundDead += partySize(battle.attackDead);
    count.localDead += partySize(battle.defenceDead);
    count.joined += partySize(battle.attacker);
    count.taken = battle.outcome === 'taken';
    t = { ...t, colony: groundColony(battle) };
  }
  count.ore = (g.stock.ore ?? 0) - (t.stock.ore ?? 0);
  return count;
}

export function exposed() {
  const rights: GroundRights = {
    authority: true, sanctuary: false, truce: false, pendingTruce: false, siege: false, worlds: 2, nowMs: shieldDeadlineMs(0), scale: 1,
    account: { createdMs: 0, distancePc: COMBAT.shieldPc, voided: false },
  };
  const protectedWorlds = [
    { ...rights, worlds: 1 }, { ...rights, starter: { boundUntilMs: null } },
    { ...rights, starter: { boundUntilMs: rights.nowMs + 1 } }, { ...rights, nowMs: rights.nowMs - 1 },
    ...[1, 3600].map(scale => ({ ...rights, scale, account: { ...rights.account, voided: true },
      colonizedMs: 0, nowMs: colonyGraceUntilMs(0, scale) - 1 })),
  ];
  const origin = district(1100, soldiers(FORCE), new SeededStream('53', 'first'));
  function cost(guard: number) {
    const colony = { residents: residentsOf({ children: 0, actives: COLONY_MIN_SETTLERS, seniors: 0 }, null),
      trades: { active: { soldier: guard } } };
    const t = screened({ ...theatre('53', 0), colony, origin, sites: port,
      defence: soldiers(guard), priority: [], standing: [], present: false }, []);
    for (let n = LANDING_SEATS.s; n <= FORCE; n++) {
      const run = assault({ ...t, attack: soldiers(n) }, 'none');
      if (run.outcome === 'taken') return { people: n, hour: run.battle!.hour };
    }
    return { people: 0, hour: 0 };
  }
  return { protectedOrders: protectedWorlds.length, admitted: protectedWorlds.filter(groundAllowed).length,
    open: cost(0), light: cost(20), trained: cost(40) };
}

/** Complete lattice in the five trades, including all pure parties. Score
 * titles against the same ladder of local soldiers. Keep every tied winner. */
export function mixes(parts: 5 | 10) {
  const rung = FORCE / parts;
  const r = new SeededStream('53', 'mixes');
  const g = theatre('53', 0);
  const ladder = Array.from({ length: 12 }, (_, i) => (i + 1) * 12);
  const colony = district(1100, soldiers(FORCE), r);
  const fronts = [
    screened({ ...g, sites: [mine] }, []),
    screened({ ...g, sites: [mine] }, [battery('a', 'turret_light')]),
    screened({ ...g, sites: [{ ...mine, level: 3 }] }, [battery('a', 'turret_light')]),
  ];
  const scores = fronts.map(() => ({ best: 0, winners: [] as string[], soldiers: 0, civilian: 0 }));
  let entries = 0;
  for (let a = 0; a <= parts; a++) for (let b = 0; b + a <= parts; b++) {
    for (let c = 0; c + b + a <= parts; c++) for (let d = 0; d + c + b + a <= parts; d++) {
      const attack = tradeCounts({ soldier: a * rung, engineer: b * rung, medic: c * rung, official: d * rung }, FORCE);
      const id = [attack.soldier, attack.engineer, attack.medic, attack.official, attack.civilian].join('/');
      const origin = district(1100, attack, r);
      entries++;
      for (const [k, front] of fronts.entries()) {
        const { entry } = approach({ ...front, condition: 1, attack, origin }, 'both', []);
        let won = 0;
        for (const n of ladder) {
          const start = beginGround({ prepared: entry.prepared, colony, sites: front.sites, party: entry.ashore,
            standing: { call: soldiers(n), priority: [], leaflet: 'refuse' } });
          if (advanceGround(start, GROUND.hours).outcome === 'taken') won++;
        }
        const score = scores[k]!;
        if (won > score.best) {
          score.winners = [];
          score.best = won;
        }
        if (won === score.best) score.winners.push(id);
        if (a === parts) score.soldiers = won;
        if (attack.civilian === FORCE) score.civilian = won;
      }
    }
  }
  return { entries, ladder, common: scores[0]!.winners.filter(id => scores.every(s => s.winners.includes(id))).length,
    fronts: scores.map(s => ({ ...s, example: s.winners[0], winners: s.winners.length })) };
}
