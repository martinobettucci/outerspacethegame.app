/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 | docs/ANIMATION.md §34 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 | docs/ANIMATION.md §34 */
import { describe, expect, it } from 'vitest';
import type { SiteStage } from '../../../interior/site';
import { ALL_SITES } from './sampleRoom';
import { whole } from './pace';
import { bodyOf, COURSES, footingsOf } from './siteBody';
import { siteShift } from './siteCrew';
import { solidGround } from './siteGround';
import { siteLooks } from './siteLooks';
import { blocksOf, HALF, LIFT_HEIGHT, siteLayout, YARD } from './sitePlan';
import { deliveredAs } from './siteYard';
import { ALL_RESOURCE_IDS } from '@atg/shared';

const stages: SiteStage[] = ['grounds', 'structure', 'semi'];
const all = ALL_SITES.flatMap(([name, key, recipe]) => stages.map((stage) => [name + ', ' + stage, key, recipe, stage] as const));

describe('one yard for each building', () => {
  it('has the 32 buildings and the gas well, and never two rows, two scaffolds or two sets of covers alike', () => {
    const looks = Object.values(siteLooks);
    expect(looks).toHaveLength(33);
    for (const of of [(l: typeof looks[0]) => l.row, (l: typeof looks[0]) => JSON.stringify(l.scaffolds), (l: typeof looks[0]) => JSON.stringify(l.covers)]) expect(new Set(looks.map(of)).size).toBe(33);
    for (const l of looks) expect(l.extra.length).toBeGreaterThan(0);
  });
  it('gives the gas well its own yard, and the ore mine another', () => {
    expect(siteLayout('mine', 1, 'extract:hydrogen', 'semi').look).toBe(siteLooks.well);
    expect(siteLayout('mine', 1, 'extract:ore', 'semi').look).toBe(siteLooks.mine);
  });
  it.each(all)('%s: every stretch has its place, inside the yard', (_, key, recipe, stage) => {
    const p = siteLayout(key, 1, recipe, stage), kinds = p.blocks.map((b) => b.kind);
    expect(kinds.filter((k) => k !== 'P').sort().join('')).toBe(key === 'artificial_land' ? 'CGHSTUW' : 'CDGHSTUW');
    expect(blocksOf(p, 'P').length).toBeGreaterThan(0);
    for (const [i, b] of p.blocks.entries()) { expect(b.from).toBeGreaterThan(i ? p.blocks[i - 1]!.to + 0.4 : 1); expect(b.to).toBeLessThan(p.room.length - 0.5); }
    // The building has air on both sides, and the crane stands beside it.
    expect(p.middle - p.half).toBeGreaterThan(4); expect(p.middle + p.half).toBeLessThan(p.room.length - 4);
    expect(Math.abs(p.crane.mast - p.middle)).toBeGreaterThan(p.half + 1);
    if (stage !== 'grounds') expect(p.crane.high).toBeGreaterThan(p.top + 3);
    expect(p.room.height).toBeGreaterThan(p.crane.high + 1);
    for (const d of p.scaffolds) { expect(d.from).toBeGreaterThanOrEqual(p.middle - p.half); expect(d.to).toBeLessThanOrEqual(p.middle + p.half); expect(d.levels * LIFT_HEIGHT).toBeLessThan(p.top + LIFT_HEIGHT); }
  });
  it.each(all)('%s: a dozen people, each with a work of their own', (_, key, recipe, stage) => {
    const { shift, jobs } = siteShift(siteLayout(key, 1, recipe, stage), stage, 'a');
    expect(shift.walkers.length).toBeGreaterThanOrEqual(12);
    expect(new Set(jobs.slice(0, 6)).size).toBe(6);
    expect(shift.apart).toBe(true); expect(shift.drivers).toEqual([]);
  });
  it('shows every good that a building can cost', () => { for (const id of ALL_RESOURCE_IDS) expect(deliveredAs(id)).toHaveLength(2); });
});

describe('the building of the outside model at human size', () => {
  it.each(ALL_SITES)('%s: keeps its outline, stands behind the cut and rises from the ground', (_, key, recipe) => {
    const p = siteLayout(key, 1, recipe, 'semi'), frame = whole(bodyOf(p, key, 1, recipe, 'structure')), shell = whole(bodyOf(p, key, 1, recipe, 'semi'));
    expect(frame.courses).toHaveLength(COURSES); expect(shell.courses).toHaveLength(COURSES);
    const top = Math.max(...shell.boxes.map((b) => b.max.y));
    // Nothing of its height is lost with the front half.
    expect(top).toBeGreaterThan(p.top * 0.92);
    for (const { min, max } of shell.boxes) { expect(max.z).toBeLessThanOrEqual(YARD.face + 0.01); expect(min.x).toBeGreaterThan(p.middle - p.half - 1.5); expect(max.x).toBeLessThan(p.middle + p.half + 1.5); }
    expect(frame.boxes.length).toBeGreaterThan(5);
    expect(shell.boxes.length).toBeGreaterThan(frame.boxes.length);
  });
  it.each(ALL_SITES)('%s: digs its footings under itself, and never two in one', (_, key, recipe) => {
    const p = siteLayout(key, 1, recipe, 'grounds'), feet = footingsOf(p, key, 1, recipe);
    expect(feet.length).toBeGreaterThanOrEqual(2);
    for (const [i, a] of feet.entries()) {
      expect(a.x0).toBeGreaterThan(p.middle - HALF * p.look.unit - 1.2); expect(a.x1).toBeLessThan(p.middle + HALF * p.look.unit + 1.2); expect(a.z1).toBeLessThan(YARD.face);
      for (const b of feet.slice(i + 1)) expect(a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0).toBe(false);
    }
  });
  it('gives no two buildings the same outline', () => {
    const outline = ALL_SITES.map(([, key, recipe]) => { const p = siteLayout(key, 1, recipe, 'semi'); return whole(bodyOf(p, key, 1, recipe, 'semi')).boxes.map((b) => [b.min.x - p.middle, b.max.y].map((v) => v.toFixed(1)).join()).join(' '); });
    expect(new Set(outline).size).toBe(ALL_SITES.length);
  });
});

it('covers the whole ground with blocks that never overlap, holes left open', () => {
  const area = { x0: 0, x1: 20, z0: -10, z1: 0 }, holes = [{ x0: 2, x1: 5, z0: -4, z1: 0 }, { x0: 8, x1: 9, z0: -7, z1: -6 }, { x0: 8.5, x1: 12, z0: -3, z1: 0 }];
  const blocks = solidGround(area, holes), size = (r: typeof area) => (r.x1 - r.x0) * (r.z1 - r.z0);
  expect(blocks.reduce((n, b) => n + size(b), 0)).toBeCloseTo(size(area) - holes.reduce((n, h) => n + size(h), 0));
  for (const [i, a] of blocks.entries()) for (const b of [...blocks.slice(i + 1), ...holes]) expect(a.x0 < b.x1 - 1e-9 && a.x1 > b.x0 + 1e-9 && a.z0 < b.z1 - 1e-9 && a.z1 > b.z0 + 1e-9).toBe(false);
});
