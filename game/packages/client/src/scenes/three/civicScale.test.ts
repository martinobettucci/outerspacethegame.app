/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { DIPLOMATIC_BONUS_PINGS, DIPLOMATIC_BONUS_SHARES, HABITAT } from '@atg/shared';
import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { civicCases, civicPlant } from './civicCases';
import { partsOf, type Part } from './jointSkin';
import { machine } from './productionCases';
import { vertices } from './waterCheck';

const metre = 15;
const near = (a: number, b: number) => Math.abs(a-b) < 1e-6;
const width = (b: Box3) => b.max.x - b.min.x;
const height = (b: Box3) => b.max.y - b.min.y;
const box = (p: Part) => new Box3().setFromArray(p.geometry.getAttribute('position').array
  .subarray(3*p.first, 3*(p.first+p.count)));
const extent = (parts: Box3[]) => parts.reduce((b, p) => b.union(p), new Box3());
const rests = (base: Box3, item: Box3) => near(base.max.y, item.min.y) &&
  base.min.x <= item.min.x && base.max.x >= item.max.x && base.min.z <= item.min.z && base.max.z >= item.max.z;

it.each(civicCases)('supports people, fittings and goods at human scale · $key L$level', async ({key, level}) => {
  const b = civicPlant(key, level), actor = await machine(b), parts = partsOf(actor.group);
  const blocks = (id: string) => parts.filter(p => p.name === id).map(box);
  try {
    for (const [seconds, on] of [[0, 1], [6.8, 1], [9, 0]] as const) {
      actor.tick(seconds, on, false, undefined, { phase: 0, seconds, engaged: on, pressure: on, activity: on,
        civic: { load: on, piece: key === 'artificial_planet_yard' ? 'lift' : undefined,
          cores: key === 'artificial_planet_yard' ? HABITAT.price.cores : 0 } });
      const suit = blocks('civicDesk/worker');
      if (key === 'artificial_land') {
        expect(suit).toHaveLength(0);
        const rods = parts.filter(p => p.name.endsWith('/rods')).map(box);
        const collars = parts.filter(p => p.name.endsWith('/yoke')).map(box);
        expect(rods).toHaveLength(2*level);
        for (const rod of rods) {
          expect(rod.min.y).toBeCloseTo(.335, 6);
          expect(collars.some(yoke => near(yoke.min.y, rod.max.y) &&
            yoke.min.x <= rod.min.x && yoke.max.x >= rod.max.x &&
            yoke.min.z <= rod.min.z && yoke.max.z >= rod.max.z)).toBe(true);
        }
        continue;
      }
      const adult = extent(suit);
      expect(height(adult)*metre).toBeCloseTo(on * 1.74, 5);
      if (on) {
        const feet = suit.filter(s => near(s.min.y, adult.min.y));
        expect(feet).toHaveLength(2);
        for (const foot of feet) {
          expect((foot.max.z - foot.min.z)*metre).toBeCloseTo(.315, 5);
          expect(blocks('foundation').some(f => rests(f, foot))).toBe(true);
        }
      }
      if (key === 'diplomatic_district') {
        expect(blocks('hailBank').filter(p => near(height(p), .014))).toHaveLength(level * DIPLOMATIC_BONUS_PINGS);
        expect(blocks('grantKeys').filter(p => near(height(p), .006))).toHaveLength(level * DIPLOMATIC_BONUS_SHARES);
      }
      if (key === 'artificial_planet_yard') {
        const coreBoxes: Box3[] = [];
        for (let i=0; i<HABITAT.price.cores; i++) {
          const module = extent(blocks('hullCores/' + i));
          expect(width(module)*metre).toBeCloseTo(1.92, 5);
          expect(height(module)*metre).toBeCloseTo(1.8, 5);
          expect(blocks('hullFrame').some(p => rests(p, module))).toBe(true);
          expect(coreBoxes.every(other => !module.intersectsBox(other))).toBe(true);
          coreBoxes.push(module);
        }
      }
    }
  } finally { actor.dispose(); }
});

// A level can add a socket, adjust the house needle or spread the piles.
// Compare the original solids on the powered stages, in local axes.
it.each(civicCases.filter(f => f.level < 3))('keeps the existing bearings of $key above L$level', async ({key, level}) => {
  const first = await machine(civicPlant(key, level)), next = await machine(civicPlant(key, level+1));
  function mobile(parts: Part[]) {
    return parts.filter(p => p.mobile).map(p => {
      const corners = vertices(p);
      const x = key === 'artificial_land' ? new Box3().setFromArray(corners).getCenter(new Vector3()).x : 0;
      return [p.name, ...Array.from(corners, (n,i) => Math.round((i%3 ? n : n-x)*1e5))].join('/');
    });
  }
  try {
    const low = mobile(partsOf(first.group)), high = mobile(partsOf(next.group));
    expect(high.length).toBeGreaterThan(low.length);
    for (const id of low) {
      const k = high.indexOf(id);
      expect(k, id.split('/').slice(0,2).join('/')).toBeGreaterThanOrEqual(0);
      high.splice(k,1);
    }
  } finally { first.dispose(); next.dispose(); }
});
