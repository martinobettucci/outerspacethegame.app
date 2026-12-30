/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { BASIC_RESOURCES, GENERIC_MINE, type FoodId } from '@atg/shared';
import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { sections } from './frontCases';
import { isYard, YardShafts } from './architecture/yardOrders';
import { slipMetres } from './architecture/yardTravel';
import { sectionOf } from './yardModels';
import { partsOf, type Part } from './jointSkin';
import { machine, titleOf } from './productionCases';
import { vertices } from './waterCheck';

const metres = 15;
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const width = (b: Box3) => b.max.x - b.min.x;
const height = (b: Box3) => b.max.y - b.min.y;
const centre = (b: Box3) => b.getCenter(new Vector3());
const box = (p: Part) => new Box3().setFromArray(p.geometry.getAttribute('position').array
  .subarray(3 * p.first, 3 * (p.first + p.count)));

function restsOn(base: Box3, item: Box3) {
  return near(base.max.y, item.min.y) && base.min.x <= item.min.x && base.max.x >= item.max.x &&
    base.min.z <= item.min.z && base.max.z >= item.max.z;
}

function checkOperator(parts: Part[], on: boolean, scale = metres) {
  const suit = parts.filter(p => p.name.endsWith('/worker')).map(box);
  const adult = suit.reduce((b, piece) => b.union(piece), new Box3());
  expect(height(adult) * scale).toBeCloseTo(on ? 1.74 : 0, 5);
  if (!on) return;
  const soles = suit.filter(b => near(b.min.y, adult.min.y));
  expect(soles).toHaveLength(2);
  const deck = parts.filter(p => !p.mobile && (p.name === 'foundation' || p.name === 'face' || p.name === 'serviceFloor' ||
    p.name === 'yardDeck' || p.name === 'yardDesk')).map(box);
  for (const foot of soles) {
    expect(deck.some(surface => restsOn(surface, foot))).toBe(true);
    expect((foot.max.z - foot.min.z) * scale).toBeCloseTo(.315, 5);
  }
}

function checkCells(parts: Part[]) {
  const rack = parts.filter(p => p.name === 'cartridges' || p.name === 'fuelRack').map(box);
  const feet = rack.filter(b => near(width(b), .058) && near(height(b), .008) && b.min.y < .2);
  expect(feet).toHaveLength(10);
  for (const foot of feet) {
    expect(rack.some(surface => restsOn(surface, foot))).toBe(true);
    const contact = rack.find(b => near(centre(b).x, centre(foot).x) &&
      near(centre(b).z, centre(foot).z) && near(width(b), .022))!;
    expect((contact.max.y - foot.min.y) * metres).toBeCloseTo(1.83, 5);
    for (const other of feet) if (other !== foot) expect(other.intersectsBox(foot)).toBe(false);
  }
}

function checkHarvest(parts: Part[], recipe: FoodId) {
  const tray = parts.filter(p => p.name === recipe + '/shutter/tray').map(box);
  const liner = tray.find(b => near(width(b), .12) && near(height(b), .01))!;
  const goods = tray.filter(b => near(b.min.y, liner.max.y));
  expect(goods).toHaveLength(4);
  for (const pack of goods) {
    expect(restsOn(liner, pack)).toBe(true);
    expect(width(pack) * metres).toBeGreaterThan(.49);
    expect(width(pack) * metres).toBeLessThan(.56);
    for (const other of goods) if (other !== pack) expect(other.intersectsBox(pack)).toBe(false);
  }
  const water = parts.filter(p => p.name === recipe + '/gutter').map(box)
    .filter(b => near(width(b), .234) && near(height(b), .01));
  expect(water.length).toBeGreaterThan(0);
  const crop = parts.filter(p => p.name === recipe + '/crop').map(box);
  if (recipe === 'food_3') {
    // Six vessels per bay. They stand just above the wet bed on their feet.
    const vats = crop.filter(b => near(height(b), .141));
    expect(vats).toHaveLength(6 * water.length);
    for (const vat of vats) expect(crop.some(foot => restsOn(foot, vat))).toBe(true);
  } else {
    // Every plant has six root tips. They must touch its own water.
    const tips = crop.filter(b => b.min.y < .34);
    expect(tips).toHaveLength(36 * water.length);
    for (const tip of tips) expect(water.some(b => b.intersectsBox(tip) && b.min.y < tip.min.y)).toBe(true);
  }
}

it.each([1, 2, 3])('supports the operators and products at both ends of a stroke at L%i', async level => {
  for (const b of sections(level)) {
    const actor = isYard(b.key) ? await sectionOf(b) : await machine(b), parts = partsOf(actor.group);
    try {
      if (b.key === 'solar_field' || b.key === 'wind_turbine') checkCells(parts);
      else if (b.recipe === GENERIC_MINE.recipe) {
        const receivers = parts.filter(p => p.name === 'bins/receiver').map(box);
        const feet = receivers.filter(b => near(height(b), .034));
        expect(feet).toHaveLength(BASIC_RESOURCES.length);
        const deck = parts.filter(p => p.name === 'foundation').map(box);
        for (const foot of feet) expect(deck.some(surface => restsOn(surface, foot))).toBe(true);
      } else {
        for (const [seconds, engaged] of [[0, 1], [8, 1], [8, 0]] as const) {
          const yard = isYard(b.key) ? new YardShafts() : undefined;
          if (yard) {
            yard.mainOn = yard.benchOn = engaged;
            yard.main = yard.bench = seconds;
          }
          actor.tick(seconds, engaged, false, undefined,
            { phase: 0, seconds, engaged, pressure: engaged, activity: engaged, yard });
          checkOperator(parts, !!engaged, b.key === 'shipyard' ? slipMetres : metres);
          for (const l of b.lines ?? []) checkHarvest(parts, l.recipe as FoodId);
        }
      }
    } catch (error) {
      throw new Error(b.key + ' ' + titleOf(b), { cause: error });
    } finally { actor.dispose(); }
  }
});


// Compare the real corners at rest, including duplicates. An extension
// may add new bearings, while the existing fits stay in place.
function fittings(parts: Part[]) {
  const fixtures = new Map<string, number>();
  for (const p of parts) {
    const key = [p.name, Number(p.mobile), ...Array.from(vertices(p), v => Math.round(v * 1e5))].join('/');
    fixtures.set(key, (fixtures.get(key) ?? 0) + 1);
  }
  return fixtures;
}

it.each([1, 2])('keeps every existing fitting and adds powered equipment above L%i', async level => {
  for (const b of sections(level)) {
    const low = await machine(b), high = await machine({ ...b, level: level + 1 });
    try {
      const was = partsOf(low.group), now = partsOf(high.group);
      const older = fittings(was), newer = fittings(now);
      const lost = [...older].filter(([key, n]) => n > (newer.get(key) ?? 0));
      expect(lost.map(([key]) => key.slice(0, 60)), b.key + ' ' + titleOf(b)).toEqual([]);
      const drive = new Set(was.filter(p => p.mobile).map(p => p.name));
      expect(now.some(p => p.mobile && !drive.has(p.name))).toBe(true);
    } finally { low.dispose(); high.dispose(); }
  }
}, 30_000);
