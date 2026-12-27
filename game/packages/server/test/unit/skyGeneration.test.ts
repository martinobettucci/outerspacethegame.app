/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BUILDINGS, GENERATOR_KEYS, averagePower, generatorOutput, powerDay, worldSky, refusals,
} from '@atg/shared';
import { generationAt, privatePower, skySource } from '../../src/sim/skyGeneration.js';
import { crossingTime } from '../../src/sim/lazy.js';

const body = { id: 'public', seed: 'stored-world', climate: 'hot', artificial: false } as const;
const sites = ['solar_field', 'wind_turbine'].map((key, i) =>
  ({ id: key, key, level: (1 + i) as 1 | 2, status: 'active', run_pct: 100 }));
const at = Date.UTC(2026, 11, 27, 21, 28);
const clock = { UNIVERSE_SEED: 'private-test-universe', TIME_SCALE: 1 };

describe('The worker takes the sky at the due instant', () => {
  it.each([1, 3600])('follows even a change between winds of the same name at ×%i', (TIME_SCALE) => {
    const speed = { ...clock, TIME_SCALE };
    const source = skySource(body, speed);
    let same = false;
    for (let d = 0; d < 12; d++) {
      const first = at + d * 86400000 / TIME_SCALE;
      const end = first + 86400000 / TIME_SCALE;
      let t = first, stock = 0;
      while (t < end) {
        const { generation, nextSkyMs } = generationAt(body, sites, null, t, speed);
        const change = crossingTime(nextSkyMs!, t).getTime();
        const sky = worldSky(source, t, TIME_SCALE);
        expect(change).toBeGreaterThan(t);
        expect(change).toBe(Math.ceil(sky.spellEndsAt!));
        const after = worldSky(source, change, TIME_SCALE);
        if (sky.weather === after.weather && sky.spellWind !== after.spellWind) same = true;
        const days = (Math.min(change, end) - t) * TIME_SCALE / 86400000;
        for (const site of generation!.sites)
          stock += days * generatorOutput[site.key](site.level, generation!.sky, site.stop);
        t = change;
      }
      const day = powerDay(source, first, TIME_SCALE);
      expect(stock).toBeCloseTo(averagePower('solar_field', 1, day) + averagePower('wind_turbine', 2, day), 4);
    }
    expect(same).toBe(true);
  });

  it('only wakes natural worlds with an operating generator', () => {
    const unrelated = [{ ...sites[0]!, key: 'mine' }];
    expect(generationAt(body, unrelated, null, at, clock)).toEqual({ nextSkyMs: null });
    expect(generationAt({ ...body, artificial: true }, sites.slice(0, 1), null, at, clock).nextSkyMs).toBeNull();
    for (const stop of ['sealed', 'stopped'] as const) {
      const held = generationAt(body, sites, stop, at, clock);
      expect(held.nextSkyMs).toBeNull();
      expect(held.generation!.sites.map(s => s.stop)).toEqual([stop, stop]);
    }
    for (const disabled of [{ abandoned_at: new Date() }, { repair_due_at: new Date() }, { combat_hp: 0 }]) {
      const idle = generationAt(body, [{ ...sites[0]!, ...disabled }], null, at, clock);
      expect(idle.nextSkyMs).toBeNull();
      expect(idle.generation!.sites[0]!.stop).toBe('stopped');
    }
    const waiting = generationAt(body, [
      { ...sites[0]!, run_pct: 0 }, { ...sites[1]!, status: 'constructing' },
    ], null, at, clock);
    expect(waiting.nextSkyMs).toBeNull();
    expect(waiting.generation!.sites.map(s => s.stop)).toEqual(['paused', 'stopped']);
    const reading = privatePower(body, { rateInput: { generation: waiting.generation, planetMultiplier: 1 },
      rates: { storageU: 1 } }, at, clock);
    expect(reading.placementStop).toBe('storage_full');
    expect(reading.sites.map(s => s.stop)).toEqual(['paused', 'stopped']);
    expect(JSON.stringify(reading)).not.toContain(body.seed);
    expect(JSON.stringify(reading)).not.toContain(clock.UNIVERSE_SEED);
  });

  it('keeps the study and the three prices in migration 145 in step with the catalogue', () => {
    const sql = readFileSync(new URL('../../migrations/145_sky_power.sql', import.meta.url), 'utf8');
    for (const key of GENERATOR_KEYS) {
      const row = sql.split('\n').find(line => line.includes("('" + key + "',"))!;
      const prices = [...row.matchAll(/'(\{.+?\})'/g)].map(([, bundle]) => JSON.parse(bundle!));
      const def = BUILDINGS[key];
      expect(prices).toEqual([def.unlockCost, def.placementCost, ...def.levelUpCost]);
    }
    expect(sql).toMatch(/UNIQUE INDEX[\s\S]+ON buildings\s*\(body_id, key\)/i);
    expect(refusals.notices.turbineNeedsWind.en).toContain('wind');
    expect(refusals.notices.turbineNeedsWind.fr).toContain('vent');
  });
});
