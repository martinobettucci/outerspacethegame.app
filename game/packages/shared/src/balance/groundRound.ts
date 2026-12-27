/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§5, 29–30 | docs/BALANCE_LOG.md Round 53 */
import { COMBAT } from '../combat.js';
import { GROUND } from '../groundAssault.js';
import { LANDING_SEATS, partySize } from '../groundParty.js';
import { NPC_ROLES, type NpcRole } from '../types.js';
import { depots, exposed, mixes, probes, strip } from './groundChecks.js';
import { costs, recover, workingWorlds } from './groundEconomy.js';
import { approach, assault, battery, FORCE, screened, theatre, type Assault, type Theatre } from './groundScenario.js';

function row() {
  return { orders: 0, turned: 0, wreck: 0, taken: 0, repelled: 0, early: 0, first: 0, winHours: 0,
    attempts: 0, extraLanded: 0, attackDead: 0, defenceDead: 0, joined: 0 };
}
type Row = ReturnType<typeof row>;

function record(row: Row, t: Theatre, run: Assault) {
  if (run.outcome === 'cancelled' || run.outcome === 'fighting') throw new Error('Unsettled order');
  row.orders++;
  row[run.outcome]++;
  if (run.extra) {
    row.attempts++;
    if (run.extra.entry.status === 'landed') row.extraLanded++;
  }
  for (const wave of run.extra ? [run, run.extra] : [run]) {
    row.attackDead += partySize(wave.trip.dead) + partySize(wave.entry.dead);
  }
  if (run.battle) {
    row.attackDead += partySize(run.battle.attackDead);
    row.defenceDead += partySize(run.battle.defenceDead);
    row.joined += partySize(run.battle.attacker);
  }
  if (run.outcome === 'taken') {
    const h = run.battle!.hour;
    if (h < (t.present ? COMBAT.occupationHours : GROUND.absentHours)) row.early++;
    if (!row.first || h < row.first) row.first = h;
    row.winHours += h;
  }
}

function officer() {
  return { none: row(), armour: row(), cover: row(), both: row(), clear: row() };
}

const trials = {
  initial: { ...GROUND, pace: 1000, losses: 0.04, hours: 72, battery: 0.55, level: 0.10,
    supportShare: 0.25, delay: 0.50 },
  h72: { ...GROUND, hours: 72 },
  h96: { ...GROUND, hours: 96 },
  noLimit: { ...GROUND, unprepared: FORCE },
  whole: { ...GROUND, unprepared: LANDING_SEATS.s },
};

/** Raw counts. Every comparison uses the same worlds, the same damage and the
 * same choices of trades and priorities. The unit test runs a small prefix. */
export function groundRound(count = 2048, seed = '53') {
  const rows = { ...officer(), clearGood: row(), light: row(), heavy: row(),
    attack: row(), defence: row(), relief: row() };
  const groups = { s: row(), m: row(), l: row(), present: row(), absent: row(), tiny: row(), many: row() };
  const heroes = Object.fromEntries(NPC_ROLES.map(role => [role, officer()])) as
    Record<NpcRole, ReturnType<typeof officer>>;
  const alternatives = { initial: row(), h72: row(), h96: row(), noLimit: row(), whole: row() };
  for (let i = 0; i < count; i++) {
    const t = theatre(seed, i);
    const clear = screened(t, []);
    const good = assault(t, 'both');
    record(rows.both, t, good);
    record(groups[t.size], t, good);
    record(t.present ? groups.present : groups.absent, t, good);
    record(t.sites.length <= 2 ? groups.tiny : groups.many, t, good);
    for (const prep of ['none', 'armour', 'cover'] as const) record(rows[prep], t, assault(t, prep));
    record(rows.clear, t, assault(clear, 'none'));
    record(rows.clearGood, t, assault(clear, 'both'));
    record(rows.light, t, assault(screened(t, [battery('a', 'turret_light')]), 'both'));
    record(rows.heavy, t, assault(screened(t, [battery('a', 'turret_heavy', 2), battery('b', 'tank_antiair', 2)]), 'both'));
    for (const side of ['attack', 'defence', 'both'] as const) {
      record(rows[side === 'both' ? 'relief' : side], t, assault(t, 'both', undefined, side));
    }
    for (const role of NPC_ROLES) {
      for (const prep of ['none', 'armour', 'cover', 'both'] as const) {
        record(heroes[role][prep], t, assault(t, prep, role));
      }
      record(heroes[role].clear, t, assault(clear, 'none', role));
    }
    for (const key of ['initial', 'h72', 'h96'] as const) {
      record(alternatives[key], t, assault(t, 'both', undefined, undefined, trials[key]));
    }
    for (const key of ['noLimit', 'whole'] as const) {
      record(alternatives[key], t, assault(clear, 'none', undefined, undefined, trials[key]));
    }
  }
  return { count, seed, rows, groups, heroes, trials: alternatives };
}

/** One bounded, single-process campaign. Fixed stress cases need no resampling. */
export function groundStudy(count = 2048, seed = '53') {
  const w = workingWorlds('53', 0);
  const { home } = approach(w, 'both', []).loaded;
  return { ...groundRound(count, seed), costs: costs(count, seed), depots: depots(count, seed),
    exposed: exposed(), strip: strip(), waves: [1, 25, 30, 40, 60, FORCE].map(probes),
    housing: ([0, 1, 2, 3] as const).map(level => ({ level, ...recover(w.origin, home, level) })),
    mixes: mixes(10) };
}
