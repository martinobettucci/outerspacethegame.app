/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/BALANCE_LOG.md Round 86 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 */
import { describe, expect, it } from 'vitest';
import { junkHitHp } from '../junk.js';
import { ALL_HULL_KEYS, HULLS, PROBE } from '../ships.js';
import { NOX_PULL_HOURS, noxWearPerDay } from '../nox.js';
import { debrisRound, fieldOver, HULL_SAMPLES, orbit, PLATINGS } from './debrisRound.js';

const round = debrisRound();
const { fields } = round;

it('leaves 3.6 T of intact cargo out of the debris of a full large hauler', () => {
  expect(round.wrecks.find(w => w.key === 'cargo_l')!.full).toBeCloseTo(70.56, 6);
});

describe('Round 86 · the fields that battles leave', () => {
  it('weighs one lost ship of each size, duels, fleets and a daily assault', () => {
    expect(round.wrecks.map(w => [w.key, w.empty])).toEqual([
      ['combat_s', 6], ['combat_m', 22.5], ['combat_l', 90], ['cargo_s', 7.5], ['cargo_m', 22.5], ['cargo_l', 67.5],
      ['civil_s', 6.75], ['civil_m', 21], ['civil_l', 63],
    ]);
    expect(round.battles.map(b => [b.pair, b.duel, b.crew, b.materials])).toEqual([
      ['s s', 12, 288, 720], ['s m', 6, 222, 450], ['s l', 6, 330, 396],
      ['m m', 45, 360, 720], ['m l', 22.5, 270, 585], ['l l', 180, 540, 720],
    ]);
    expect(round.siege.daily).toBeCloseTo(152.4, 6);
    expect(round.siege.alone[60]).toBeCloseTo(6118.9, 1);
    expect(round.siege.collected[60]).toBeCloseTo(4914.4, 1);
    expect(fields.densest).toBeCloseTo(28908, 0);
  });

  it('lets one collector clear a common field at once and a large one in three days', () => {
    expect(fieldOver(3, fields.common, 0, 30)).toEqual([0, 0, 0, 0]);
    expect(fieldOver(3, fields.large, 0, 30).at(-1)).toBe(0);
    expect(round.collector.scoops(fields.fleet)).toBeLessThanOrEqual(24);
  });
});

describe('Round 86 · the limits set by the owner', () => {
  const weakest = Math.min(...ALL_HULL_KEYS.map(key => HULLS[key].armorHp));

  it('samples the weakest hull of the game', () => {
    expect(weakest).toBe(HULL_SAMPLES[0]);
  });

  it('never takes more than 3 HP in one passage, and about 1 HP in a common field', () => {
    for (const p of round.passages) expect(p.hit[0]).toBeLessThanOrEqual(3);
    expect(junkHitHp(fields.common)).toBeGreaterThan(0.8);
    expect(junkHitHp(fields.common)).toBeLessThan(1.3);
  });

  it('costs less than a tenth of the weakest hull in 30 days over the field of one battle', () => {
    for (const tons of [fields.small, fields.common, fields.large, fields.fleet])
      expect(weakest - orbit({ hp: weakest }, tons).after(30)).toBeLessThan(weakest / 10);
  });

  it('spares a probe in the same way, the smallest craft that debris touches', () => {
    for (const tons of [fields.common, fields.fleet, fields.densest])
      expect(PROBE.maxHp - orbit({ hp: PROBE.maxHp }, tons, true).after(30)).toBeLessThan(PROBE.maxHp / 10);
    expect(orbit({ hp: PROBE.maxHp }, fields.densest, true).lossDays).toBeGreaterThan(365);
  });

  it('loses no hull before 60 days, even in the densest field kept dense, even with other wear', () => {
    for (const hp of [1, ...HULL_SAMPLES]) for (const accessories of PLATINGS) for (const tolls of [0, 1, 2, 4])
      for (const tons of Object.values(fields)) for (const kept of [true, false]) {
        const { lossDays } = orbit({ hp, accessories, tolls }, tons, kept);
        if (lossDays !== null) expect(lossDays).toBeGreaterThanOrEqual(60 - 1e-9);
      }
  });

  it('still ends a hull that is left alone for a very long time', () => {
    expect(orbit({ hp: 70 }, fields.densest, true).lossDays).toBeCloseTo(520, 6);
    expect(orbit({ hp: 70 }, fields.common).lossDays).toBeNull();
  });

  it('adds little to the wear that exists already', () => {
    // One unshielded toll wears 5 % a day. Debris adds a twentieth of that to the weakest hull.
    const toll = orbit({ hp: weakest, tolls: 1 }, 0).half!;
    const both = orbit({ hp: weakest, tolls: 1 }, fields.densest, true).half!;
    expect(toll).toBeCloseTo(10, 6);
    expect(both).toBeGreaterThan(9.5);
    // A nox pull wears for its hours only.
    expect(noxWearPerDay(weakest, false) * NOX_PULL_HOURS / 24).toBeGreaterThan(0);
  });

  it('pays the collector back with two full scoops', () => {
    expect(round.collector.costT).toBe(20);
    expect(2 * round.collector.steelT(30)).toBeGreaterThan(round.collector.costT);
  });
});
