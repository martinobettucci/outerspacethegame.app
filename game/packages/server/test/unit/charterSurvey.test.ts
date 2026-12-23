/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { it, expect, describe } from 'vitest';
import {
  CHARTER_MIN_PC,
  worldCharter as cp,
  charterLocations as lc,
  charterDistribution as ds,
  UNIVERSE_SIZE_PC,
} from '@atg/shared';
import { planCharter, naturalOdds, localOffers } from '../../src/services/charterGrant.js';
import { rollPlanet, rollCharterPlanet } from '../../src/gen/rolls.js';

const origin = { x: 499985, y: 499925 };
describe('Survey of genuine generator rolls', () => {
  it('the price board and the persistent generator have identical clamping and never lift A or B', () => {
    expect(naturalOdds).toEqual({ F: 40, E: 25, D: 16, C: 10, B: 6, A: 3 });
    expect(localOffers().map((q) => q.offeredWeights.C)).toEqual([10, 10, 10, 91, 10, 10, 10, 91]);
    const offers = localOffers().slice(0, 4);
    for (let n = 0; n < 160; n++) {
      const seed = 'grading:' + n,
        base = rollPlanet(seed);
      for (const { order } of offers) {
        const floor = order.minimumGrade;
        const { planet, drawnGrade } = rollCharterPlanet(seed, floor);
        expect(drawnGrade).toBe(base.quality);
        expect(planet.quality).toBe(cp.raiseToMinimum(base.quality, floor));
        expect(planet.tiles).toBe(base.tiles);
        expect(planet.deposits.map((d) => d.resource)).toEqual(base.deposits.map((d) => d.resource));
        if (!floor || planet.quality === base.quality) expect(planet).toEqual(base);
        else
          for (const [i, d] of planet.deposits.entries())
            expect(d.initialT).toBeGreaterThanOrEqual(base.deposits[i]!.initialT);
      }
    }
  });
  it('rejection changes only the address, even for the other four planets', () => {
    const p = { worlds: 5 as const, minimumGrade: 'C' as const };
    const first = planCharter('fixed', p, origin, []);
    const blocked = planCharter(
      'fixed',
      p,
      origin,
      first.map((w) => w.entry),
    );
    for (const [i, w] of blocked.entries()) {
      const before = first[i]!;
      expect(w.deposits).toEqual(before.deposits);
      expect(w.entry.grade).toBe(before.entry.grade);
      expect(w.entry.drawnGrade).toBe(before.entry.drawnGrade);
      expect(w.seed).toBe(before.seed);
      for (const neighbour of first)
        expect(
          Math.hypot(w.entry.x - neighbour.entry.x, w.entry.y - neighbour.entry.y),
        ).toBeGreaterThanOrEqual(CHARTER_MIN_PC);
    }
    expect(blocked[0]!.entry.attempts).toBeGreaterThan(1);
    const edge = planCharter('edge', p, { x: 0, y: UNIVERSE_SIZE_PC }, []);
    for (const { entry } of edge) expect(entry.y < UNIVERSE_SIZE_PC && entry.x >= 0).toBe(true);
    expect(() => planCharter('no-address', p, { x: -1e8, y: -1e8 }, [])).toThrow('No safe placement');
  });
  it('measures placement and grade distortion across 1,000 whole packs', () => {
    const rows: ds.Award[] = [],
      batches: lc.LocationSurvey[] = [];
    const levels = [null, 'E', 'D', 'C'] as const;
    for (let p = 0; p < 1000; p++) {
      const pack = 'order-' + p,
        minimumGrade = levels[p % 4]!;
      const sample = planCharter(pack, { worlds: 5, minimumGrade }, origin, []);
      const offered = sample.reduce((n, w) => n + w.entry.attempts, 0);
      batches.push({
        count: 5,
        bidderWorlds: [origin],
        newWorlds: sample.map(({ entry: { x, y } }) => ({ x, y })),
        offered,
        rejected: offered - 5,
      });
      for (const [index, w] of sample.entries()) {
        const e = w.entry;
        rows.push({
          owner: 'local',
          pack,
          id: pack + '-' + index,
          index,
          count: 5,
          base: e.drawnGrade,
          granted: e.grade,
          floor: minimumGrade,
          distance: e.distance,
          deposit: Object.fromEntries(w.deposits.map((d) => [d.resource, d.initialT])),
        });
      }
    }
    const audit = ds.gradeStudy(rows),
      spatial = lc.auditLocationSurveys(batches);
    const central = spatial.distance?.median.observedPc;
    console.log(
      JSON.stringify({
        survey: 'four floors',
        packs: audit.packs.complete,
        clamp: audit.clamp,
        drawn: audit.total.base,
        granted: audit.total.granted,
        central,
        range90: spatial.distance?.p90.observedPc,
        offered: spatial.ledger.offered,
        rejected: spatial.ledger.rejected,
        verdict: spatial.verdict,
      }),
    );
    expect(audit.packs.complete).toBe(1000);
    expect(audit.clamp).toMatchObject({ checked: 5000, verdict: 'holds', topRankChanges: 0 });
    expect(spatial.usableWorlds).toBe(5000);
    expect(central).toBeGreaterThan(47);
    expect(central).toBeLessThan(53);
    expect(spatial.ledger.rejected).toBeGreaterThan(0);
    expect(spatial.ledger.offered - spatial.ledger.rejected).toBe(5000);
    expect(audit.total.tonnes.length).toBeGreaterThan(0);
  }, 20000);
});
