/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/MANUAL_PLAN.md §10.208 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/MANUAL_PLAN.md §10.208 */
import { readFileSync } from 'node:fs';
import { PROBE, probeBuildCost, type ProbeLevel } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { titleTerm } from '../i18n/catalogue';
import { fleetLabels } from '../i18n/fleetLabels';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { flightService } from '../scenes/three/architecture/flightService';
import { sampleProbe } from '../scenes/three/sideview/sampleRoom';
import { contentSignature } from '../scenes/three/sideview/stage';
import { daylightOf, paceOf, standsBy } from '../scenes/three/sideview/standby';
import { RACK_PLACES } from './probe';
import { hasInterior } from './roomPlan';
import { objectName, roomLine, signText } from './signs';

const levels = [1, 2, 3] as const satisfies readonly ProbeLevel[];
const costs = levels.map((l) => probeBuildCost(l));

describe('what the probe pad reads', () => {
  it('has an inside from its first works on', () => {
    const site = { key: 'probe_pad', status: 'active' } as PlanetBuilding;
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('holds the highest kind that can be ordered now, and none above its level', () => {
    for (const level of levels) {
      expect(sampleProbe(level).probe).toMatchObject({ state: 'running', grade: level, pace: 1 });
      for (const kind of levels.slice(0, level)) expect(sampleProbe(level, { stock: { ore: costs[kind - 1]!.ore, silicon: costs[kind - 1]!.silicon } }).probe.grade).toBe(kind);
    }
  });
  it('tells what the pad of the colony tells, in every stop', () => {
    for (const [stop, state, options] of [
      ['allowance', 'allowance', { built: 10 }], ['ore', 'missing', { stock: { ore: 0, silicon: 900 } }], ['silicon', 'missing', { stock: { ore: 900, silicon: 0 } }], ['paused', 'paused', { runPct: 0 }],
    ] as const) {
      const plan = sampleProbe(2, options), site = { id: 'a', key: 'probe_pad', level: 2, status: 'active', runPct: 'runPct' in options ? options.runPct : 100, workforce: 100, workforceOptimal: 100, service: { rate: 1, present: 100, standby: 0, lacks: [] } } as unknown as PlanetBuilding;
      const stock = 'stock' in options ? options.stock : { ore: 4000, silicon: 3000 };
      const world = { population: 300, probes: { built: 'built' in options ? options.built : 0, capacity: 10, nextAt: null, maxLevel: 2 }, stock: { ore: { amount: stock.ore }, silicon: { amount: stock.silicon } } } as unknown as PlanetDetail;
      expect(flightService(site, world).stop).toBe(stop);
      expect(plan.probe).toMatchObject({ state, grade: 0, pace: 0 });
      expect(standsBy(plan)).toBe(true);
      expect(plan.notes).toHaveLength(1);
    }
  });
  it('names what the first kind lacks, and only that', () => {
    const short = (stock: { ore: number; silicon: number }) => sampleProbe(3, { stock }).notes;
    expect(short({ ore: 0, silicon: 900 })).toEqual([{ say: 'probeMissing', goods: ['ore'] }]);
    expect(short({ ore: 900, silicon: 0 })).toEqual([{ say: 'probeMissing', goods: ['silicon'] }]);
    expect(short({ ore: 1, silicon: 1 })).toEqual([{ say: 'probeMissing', goods: ['ore', 'silicon'] }]);
    // Enough for the first kind: the pad works, the dearer tests hold still, and nobody complains.
    expect(sampleProbe(3, { stock: { ore: 15, silicon: 10 } })).toMatchObject({ notes: [], probe: { grade: 1, state: 'running', feeds: [{ short: false }, { short: false }] } });
  });
  it('keeps one lamp for each start of the day', () => {
    for (const level of levels) {
      const all = PROBE.startsPerDay.pad[level - 1]!;
      expect(sampleProbe(level).probe.starts).toEqual({ places: all, left: all });
      expect(sampleProbe(level, { built: 2 }).probe.starts).toEqual({ places: all, left: all - 2 });
      // A crew that came down after the starts were made leaves none, never less.
      expect(sampleProbe(level, { built: all + 3 }).probe.starts.left).toBe(0);
    }
    expect(sampleProbe(2, { rate: 0.5 }).probe).toMatchObject({ starts: { places: 5, left: 5 }, pace: 0.5 });
  });
  it('fills the bins for a day of the dearest kind on offer', () => {
    const { ore, silicon } = costs[1]!, day = PROBE.startsPerDay.pad[1];
    expect(sampleProbe(2, { stock: { ore: ore! * day, silicon: silicon! * day * 0.5 } }).probe.feeds.map((f) => [f.resource, f.share])).toEqual([['ore', 1], ['silicon', 0.5]]);
    expect(sampleProbe(2, { stock: { ore: ore! * day * 0.95, silicon: 0 }, planet: { probes: { built: 0, capacity: day, nextAt: null, maxLevel: 2, materialDiscount: 0.05 } } }).probe.feeds[0]!.share).toBeCloseTo(1, 6);
  });
  it('puts on the rack the probes of the captain over this world, and counts those without a place', () => {
    const { probe, objects } = sampleProbe(3, { ships: [2, 1, 3, 1, 1] });
    expect(probe.craft).toEqual([{ id: 'probe-0', level: 2 }, { id: 'probe-1', level: 1 }, { id: 'probe-2', level: 3 }]);
    expect(probe.waiting).toBe(5);
    expect(objects.filter((o) => o.kind === 'probe')).toHaveLength(RACK_PLACES);
    expect(objects.find((o) => o.kind === 'rack')).toMatchObject({ count: 5, action: { open: 'chart' } });
    expect(sampleProbe(3, { ships: [1, 1, 1] }).objects.some((o) => o.kind === 'rack')).toBe(false);
    expect(sampleProbe(3, { ships: [] }).probe).toMatchObject({ craft: [], waiting: 0 });
  });
  it('makes nothing up while a reading is missing', () => {
    for (const planet of [{ probes: undefined }, { stock: undefined }]) expect(sampleProbe(2, { planet })).toMatchObject({ notes: [], probe: { grade: 0, pace: 0, state: 'running' } });
    expect(sampleProbe(2, { planet: { probes: undefined } }).objects.some((o) => o.kind === 'cradle' || o.kind === 'starts')).toBe(false);
  });
  it.each([
    ['works', 'probeWorks', { status: 'constructing', upgradeTo: 2 }], ['works', 'probeWorks', { status: 'demolishing' }],
    ['repair', 'probeRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }],
  ] as const)('is %s, says %s once, and orders nothing (%o)', (state, say, patch) => {
    const plan = sampleProbe(3, { patch });
    expect(plan.probe).toMatchObject({ state, grade: 0, pace: 0 });
    expect(plan.notes.filter((n) => n.say !== 'probeDamaged')).toEqual([{ say }]);
    expect(plan).toMatchObject({ active: false, crew: 0 });
    // Out of service it is dark, not waiting.
    expect(standsBy(plan)).toBe(false);
  });
  it('tells damage next to the state, and not twice during the repair', () => {
    expect(sampleProbe(1, { patch: { condition: { hp: 5, maxHp: 9 } } }).notes).toEqual([{ say: 'probeDamaged' }]);
    expect(sampleProbe(1, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }).notes).toEqual([{ say: 'probeRepair' }]);
    expect(sampleProbe(1).notes).toEqual([]);
  });
  it('goes at the pace of its service, and knows the hour', () => {
    expect(paceOf(sampleProbe(1, { rate: 0.4 }))).toBeCloseTo(0.4);
    expect(standsBy(sampleProbe(1, { rate: 0.4 }))).toBe(false);
    expect(daylightOf(sampleProbe(1, { sky: { hour: 0, height: -1 } }))).toBe(0);
  });
  it('shows the accessory of this pad with the part that is done', () => {
    expect(sampleProbe(2, { item: 'probe_cradle', done: 0.47 }).probe.bench).toEqual({ item: 'probe_cradle', making: true, done: 0.4 });
    expect(sampleProbe(2, { item: 'probe_cradle', running: false }).probe.bench!.making).toBe(false);
    // The bench has its own work: a used allowance does not stop it.
    expect(sampleProbe(2, { item: 'probe_cradle', built: 10 }).probe.bench!.making).toBe(true);
    expect(sampleProbe(2).probe.bench).toBeNull();
  });
  it('builds nothing again for a start, a stock, the pace, the weather or the progress of an article', () => {
    const base = { item: 'probe_cradle', sky: { hour: 12, height: 0.6 } } as const, same = contentSignature(sampleProbe(2, base));
    for (const more of [{ built: 3 }, { stock: { ore: 900, silicon: 700 } }, { rate: 0.6 }, { done: 0.9 }, { sky: { hour: 15, height: 0.4, parts: [{ weather: 'rain', strength: 1 }] } }] as const)
      expect(contentSignature(sampleProbe(2, { ...base, ...more } as never)), JSON.stringify(more)).toBe(same);
    // Two stops of the same crew keep the room too.
    expect(contentSignature(sampleProbe(2, { ...base, built: 10 }))).toBe(contentSignature(sampleProbe(2, { ...base, stock: { ore: 0, silicon: 0 } })));
    for (const more of [{ stock: { ore: 15, silicon: 10 } }, { built: 10 }, { ships: [1, 1] }, { ships: [2] }, { item: 'probe_cradle_enhanced' }, { running: false }, { sky: { hour: 1, height: -0.7 } }, { patch: { condition: { hp: 1, maxHp: 9 } } }] as const)
      expect(contentSignature(sampleProbe(2, { ...base, ...more } as never)), JSON.stringify(more)).not.toBe(same);
  });
});

describe('objects and words of the pad', () => {
  it('leads each object to a control that exists', () => {
    const by = Object.fromEntries(sampleProbe(2, { item: 'probe_cradle' }).objects.map((o) => [o.id, o.action]));
    expect(by).toMatchObject({
      'desk-shift': { open: 'desk', desk: 'shift' }, 'desk-level': { open: 'desk', desk: 'level' }, cradle: { open: 'chart' }, starts: { open: 'desk', desk: 'probes' },
      bench: { open: 'desk', desk: 'bench', item: 'probe_cradle' }, 'probe-probe-0': { open: 'ship', ship: { id: 'probe-0' } }, 'bulk-ore': { open: 'stock', resource: 'ore' }, 'bulk-silicon': { open: 'stock', resource: 'silicon' },
    });
    expect(Object.keys(by)).toHaveLength(8);
    expect(sampleProbe(3).objects.some((o) => o.id === 'desk-level')).toBe(false);
    // The probes and the stocks stay whatever becomes of the pad. The desks close with the service.
    expect(sampleProbe(1, { patch: { status: 'constructing', upgradeTo: 2 } }).objects.map((o) => o.id)).toEqual(['probe-probe-0', 'bulk-ore', 'bulk-silicon']);
  });
  it('finds these marks in the panel, and the order of a probe on the chart', () => {
    const file = (name: string) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
    expect(file('components/panel/SmallBlocks.tsx')).toContain('<PanelBlock id="probes"');
    expect(file('components/panel/PanelBlock.tsx')).toContain('data-block={id}');
    expect(file('interior/useInterior.ts')).toContain(`probes: '[data-block="probes"]'`);
    expect(file('scenes/PlanetView.tsx')).toContain("chart={() => setView({ kind: 'galaxy', bodyId: planet.id })}");
    expect(file('scenes/GalaxyMap.tsx')).toContain('<ProbeRack');
  });
  it.each(['en', 'fr'] as const)('says each fact once, in short sentences without a figure (%s)', (lang) => {
    const t = interiorLabels[lang], said = [...(['probeWorks', 'probeRepair', 'probeDamaged', 'probePaused', 'probeAllowance'] as const).map((k) => t[k]), t.probeMissing(resourceName(lang, 'ore'))];
    for (const line of said) { expect(line.length, line).toBeGreaterThan(8); expect(line.length, line).toBeLessThan(90); expect(line).toMatch(/\.$/); expect(line).not.toMatch(/\d|;/); }
    expect(new Set(said).size).toBe(said.length);
    const plan = sampleProbe(2, { item: 'probe_cradle', ships: [2, 1, 1, 1], built: 3 }), name = (id: string) => objectName(plan.objects.find((o) => o.id === id)!, lang);
    for (const o of plan.objects) { expect(objectName(o, lang).length).toBeLessThan(80); if (o.kind !== 'bulk') expect(signText(o, lang)).toBe(''); }
    // The kinds have the words of the chart, where they are ordered.
    expect(name('cradle')).toContain(fleetLabels[lang].telescope);
    expect(name('probe-probe-0')).toBe(`Probe 1 · ${fleetLabels[lang].telescope}`);
    expect(name('starts')).toMatch(/7/); expect(name('rack')).toMatch(/4/);
    expect(name('bench')).toContain(titleTerm(lang, 'probe_cradle'));
    expect(roomLine(plan, lang)).toContain(fleetLabels[lang].telescope);
    expect(roomLine(sampleProbe(2, { built: 10 }), lang)).toBe(t.probeEmpty);
    // The heading never repeats the allowance of the panel.
    for (const line of [roomLine(plan, lang), ...said]) expect(line).not.toMatch(/\d/);
  });
});
