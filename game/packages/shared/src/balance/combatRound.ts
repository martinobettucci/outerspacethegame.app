/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §§2–4/8 | docs/DESIGN_GUIDE.md §§8–10/19 | docs/OVERHAUL.md §O6.2 */
import { COMBAT, combatStats, escapeRound, groundFire, simultaneousVolley, type Combatant, type FireOrder } from '../combat.js';
import { armorHpMult, canFitGear, GEAR, type InstalledUpgrades } from '../items.js';
import { HULLS, MIN_CREW, shipBuildCost } from '../ships.js';
import { ALL_RESOURCE_IDS, type ResourceBundle } from '../resources.js';
import { ALL_UNIT_KEYS, UNITS, unitStats, type UnitKey } from '../units.js';
import { censusValue } from '../exchange.js';
import type { HullSize } from '../types.js';

const sizes = ['s', 'm', 'l'] as const;
const grades = [1, 2, 3] as const;
type Grade = typeof grades[number];
type Clock = 1 | 3600;
type Piece = { hp: number; power: number; mitigation: number; speed: number };
type Result = 'won' | 'lost' | 'mutual' | 'escaped' | 'silent';
const tally = () => ({ won: 0, lost: 0, mutual: 0, escaped: 0, silent: 0, rounds: 0, wallMs: 0 });
const census: ResourceBundle = Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, 1000]));
export const MATERIAL_CAP = 2400;

/** Price all material invoices, including installation. A single upgrade
 * fits its whole family. Mk III can be bought directly. No external OBS fee. */
export function battleHull(size: HullSize, mark: Grade, options: {
  support?: boolean; freight?: boolean; full?: boolean; crew?: number; fuel?: number;
  ground?: boolean; bulk?: boolean; scarce?: boolean; mediumAir?: number;
} = {}) {
  const category = options.freight ? 'cargo' : 'combat';
  const base = HULLS[`${category}_${size}`];
  const upgrades: InstalledUpgrades = {};
  const totals = options.scarce ? { ...census, steel_h: 300 } : census;
  const yard = size === 'l' ? 3 : options.bulk ? 2 : 1;
  let cost = censusValue(shipBuildCost(base, yard), totals);
  if (mark !== 1) for (const key of ['armor', 'engine', 'obs', 'weapon'] as const) {
    if (!base.slots[key]) continue;
    const def = GEAR[key + '_l' + mark]!;
    if (!canFitGear(def, ['metamorphic_hull'], upgrades, { ...base.slots }).ok) throw new Error('Invalid fit');
    cost += censusValue(def.fabricationCost, totals) + censusValue(def.installCost, totals);
    upgrades[key] = mark;
  }
  const stat = combatStats({ category, size, crew: options.crew ?? MIN_CREW[size], fuel: options.fuel ?? base.tankU,
    externalObs: options.support ?? false, anchored: false, upgrades, cargoUsed: options.full ? base.containers : 0 });
  const power = options.ground ? stat.ground : stat.air * (size === 'm' ? options.mediumAir ?? 1 : 1);
  return { size, mark, upgrades, hp: base.armorHp * armorHpMult(upgrades), speed: stat.speed,
    power, mitigation: stat.mitigation, range: stat.rangePc, cost, crew: MIN_CREW[size] };
}

export function defense(key: UnitKey, level: number): Piece {
  const { hp, mitigation } = unitStats(key, level);
  return { hp, mitigation, power: groundFire(key, level, 'hover', COMBAT.bandPc), speed: 0 };
}

/** Both groups start in contact. Each living ship receives one legal focus
 * target before damage is applied. Indexing the opposing survivors avoids
 * generating a quadratic candidate set. Split fire is a separate policy. */
export function encounter(left: Piece, right: Piece, options: {
  attackers?: number; defenders?: number; leave?: 'attacker' | 'defender';
  split?: boolean; scale?: Clock;
} = {}) {
  const group = (piece: Piece, n: number, tag: string) => {
    if (!Number.isSafeInteger(n) || n < 1 || n > 500) throw new RangeError('Fleet size');
    return Array.from({ length: n }, (_, i): Combatant => ({
      id: tag + i, name: tag + i, threat: piece.power, hp: piece.hp, mitigation: piece.mitigation,
    }));
  };
  let a = group(left, options.attackers ?? 1, 'a'), b = group(right, options.defenders ?? 1, 'b');
  const lock = options.leave === 'attacker' ? escapeRound(true, right.speed, left.speed)
    : options.leave === 'defender' ? escapeRound(false, left.speed, right.speed) : Infinity;
  const step = Math.max(1, Math.round(1000 * COMBAT.roundSeconds / (options.scale ?? 1)));
  function outcome(result: Result, rounds: number) {
    return { result, rounds, wallMs: rounds * step, attackers: a.length, defenders: b.length,
      leftHp: a.reduce((x, c) => x + c.hp, 0), rightHp: b.reduce((x, c) => x + c.hp, 0) };
  }
  if (!(left.power > 0 || right.power > 0)) return outcome('silent', 0);
  const orders = (team: Combatant[], enemy: Combatant[]): FireOrder[] => team.map((source, i) => {
    const target = enemy[options.split ? i % enemy.length : 0]!;
    return { source, candidates: [{ target, power: source.threat }], priority: 'focus', focusId: target.id };
  });
  for (let round = 1; round <= 2000; round++) {
    const { impacts } = simultaneousVolley([...orders(a, b), ...orders(b, a)]);
    const hp = new Map(impacts.map(hit => [hit.id, hit.hp]));
    const alive = (unit: Combatant) => (unit.hp = hp.get(unit.id) ?? unit.hp) > 0;
    a = a.filter(alive);
    b = b.filter(alive);
    if (!a.length || !b.length) return outcome(a.length ? 'won' : b.length ? 'lost' : 'mutual', round);
    if (round >= lock) return outcome('escaped', round);
  }
  throw new Error('Unresolved contact');
}

type Battle = ReturnType<typeof encounter>;
function add(t: ReturnType<typeof tally>, result: Battle) {
  t[result.result]++;
  t.rounds += result.rounds;
  t.wallMs += result.wallMs;
}

export type Formation = 'crew' | 'materials' | 'bulk' | 'scarce';
export function formations(budget: Formation, split = false, mediumAir = 1, scale: Clock = 1) {
  const wins = { s: 0, m: 0, l: 0, mutual: 0 };
  const perGrade = grades.map(mark => {
    const row = { s: 0, m: 0, l: 0, mutual: 0 };
    for (const support of [false, true]) for (const size of sizes) for (const rival of sizes) {
      if (size === rival) continue;
      const options = { support, bulk: budget === 'bulk', scarce: budget === 'scarce', mediumAir };
      const a = battleHull(size, mark, options), b = battleHull(rival, mark, options);
      const n = (fit: typeof a) => budget === 'crew' ? 24 / fit.crew : Math.floor(MATERIAL_CAP / fit.cost);
      const r = encounter(a, b, { attackers: n(a), defenders: n(b), split, scale });
      const winner = r.result === 'won' ? size : r.result === 'lost' ? rival : 'mutual';
      row[winner]++;
      wins[winner]++;
    }
    return { mark, ...row };
  });
  return { budget, split, mediumAir, wins, perGrade };
}

export function combatRound(scale: Clock = 1, mediumAir = 1) {
  const duels = tally(), haulers = tally(), ground = tally(), weak = tally(), strong = tally();
  const byFit = [];
  const attackerOnly = tally();
  let noFire = 0;
  for (const mark of grades) for (const size of sizes) {
    const targets = tally(), retreats = tally(), cargo = tally(), defenses = tally();
    const fit = battleHull(size, mark, { support: true, mediumAir });
    for (const support of [false, true]) {
      const current = battleHull(size, mark, { support, mediumAir });
      for (const gate of [{ crew: MIN_CREW[size] - 1 }, { fuel: 0 }]) {
        if (battleHull(size, mark, { ...gate, support }).power === 0) noFire++;
      }
      for (const variant of grades) for (const opponent of sizes) {
        const other = battleHull(opponent, variant, { support, mediumAir });
        const hold = encounter(current, other, { scale });
        const flight = encounter(current, other, { leave: 'defender', scale });
        // Separate sensitivity with external support granted only to the attacking side.
        const baseline = support && opponent === 's' ? battleHull(opponent, variant, { mediumAir }) : other;
        add(attackerOnly, encounter(current, baseline, { scale }));
        add(attackerOnly, encounter(current, baseline, { leave: 'defender', scale }));
        add(duels, hold);
        add(duels, flight);
        add(targets, hold);
        add(retreats, flight);
        if (mark === 1 && variant === 3) add(weak, hold);
        if (mark === 3 && variant === 1) add(strong, hold);
        for (const full of [false, true]) {
          const prey = battleHull(opponent, variant, { freight: true, full });
          const raid = encounter(current, prey, { leave: 'defender', scale });
          add(cargo, raid);
          add(haulers, raid);
        }
      }
      for (const key of ALL_UNIT_KEYS) for (let level = 1; level <= UNITS[key].levels; level++) {
        const screen = encounter(battleHull(size, mark, { support, ground: true }), defense(key, level), { scale });
        add(ground, screen);
        add(defenses, screen);
      }
    }
    byFit.push({ fit, targets, retreats, cargo, defenses });
  }
  const groups = (['crew', 'materials', 'bulk', 'scarce'] as const).flatMap(b =>
    [false, true].map(split => formations(b, split, mediumAir, scale)));
  return { scale, mediumAir, attackerOnly, duels, weak, strong, haulers, ground, noFire, byFit, groups };
}
