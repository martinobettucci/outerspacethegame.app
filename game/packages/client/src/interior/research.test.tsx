/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/MANUAL_PLAN.md §10.207 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/MANUAL_PLAN.md §10.207 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
import { readFileSync } from 'node:fs';
import { NEW_TEAM_LOSS, serviceRate, TECH_NODES } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding } from '../api';
import { titleTerm } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import { sampleResearch } from '../scenes/three/sideview/sampleRoom';
import { contentSignature } from '../scenes/three/sideview/stage';
import { daylightOf, paceOf, standsBy } from '../scenes/three/sideview/standby';
import { hasInterior } from './roomPlan';
import { objectName, roomLine, signText } from './signs';

const file = (name: string) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

describe('what the research center reads', () => {
  it('has an inside, from its first works on', () => {
    const site = { key: 'research_center', status: 'active' } as PlanetBuilding;
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('gives the share of its service, and calls a whole crew a whole crew on its first day', () => {
    expect(sampleResearch(2).research).toMatchObject({ state: 'running', share: 1, damaged: false });
    expect(sampleResearch(2, { rate: 0.5 }).research).toMatchObject({ state: 'short', share: 0.5 });
    expect(sampleResearch(2, { rate: serviceRate(1 - NEW_TEAM_LOSS, 1) }).research.state).toBe('running');
    expect(sampleResearch(2, { rate: 0 }).research).toMatchObject({ state: 'short', share: 0 });
  });
  it.each([
    ['works', 'researchWorks', { status: 'constructing', upgradeTo: 2 }], ['works', 'researchWorks', { status: 'demolishing' }],
    ['repair', 'researchRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }],
  ] as const)('is %s, says %s once and serves nobody (%o)', (state, say, patch) => {
    const plan = sampleResearch(3, { item: 'survey_suite', patch });
    expect(plan.research).toMatchObject({ state, share: 0 });
    expect(plan.research.bench?.making).toBe(false);
    expect(plan.notes.filter((n) => n.say !== 'researchDamaged')).toEqual([{ say }]);
    expect(plan).toMatchObject({ active: false, crew: 0 });
  });
  it('tells damage next to the state, not twice during the repair, and a short crew once', () => {
    expect(sampleResearch(1, { patch: { condition: { hp: 5, maxHp: 9 } } }).notes).toEqual([{ say: 'researchDamaged' }]);
    expect(sampleResearch(1, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }).notes).toEqual([{ say: 'researchRepair' }]);
    expect(sampleResearch(1, { rate: 0.4 }).notes).toEqual([{ say: 'researchShort' }]);
    expect(sampleResearch(1).notes).toEqual([]);
  });
  it('is a service: it stays lit while somebody serves, whatever is ordered', () => {
    for (const plan of [sampleResearch(1), sampleResearch(3, { rate: 0.2 })]) {
      expect(paceOf(plan)).toBeUndefined();
      expect(standsBy(plan)).toBe(false);
    }
  });
  it('shows the accessory of this building alone, in tenths of its work', () => {
    expect(sampleResearch(2, { item: 'survey_suite', done: 0.47 }).research.bench).toEqual({ item: 'survey_suite', making: true, done: 0.4 });
    expect(sampleResearch(2, { item: 'survey_suite', running: false }).research.bench!.making).toBe(false);
    expect(sampleResearch(2, { item: 'survey_suite', host: 'other' }).research.bench).toBeNull();
    expect(sampleResearch(2).research.bench).toBeNull();
  });
  it('takes the hour and the weather of the colony', () => {
    const night = sampleResearch(1, { sky: { hour: 1, height: -0.7, parts: [{ weather: 'rain', strength: 1 }] } });
    expect(night.research.daylight).toBe(0);
    expect(night.research.weather.rain).toBeGreaterThan(0.3);
    // The windows give a part of the light only: the hall has its own lamps.
    expect(daylightOf(night)).toBeCloseTo(0.4);
    expect(daylightOf(sampleResearch(1))).toBe(1);
  });
  it('knows no technology: neither a name, nor a count, nor a price', () => {
    const tech = { maxLevel: { research_center: 3 }, unlocked: Object.keys(TECH_NODES), nodes: Object.keys(TECH_NODES), factor: 0.5 };
    expect(sampleResearch(2, { planet: { tech } })).toEqual(sampleResearch(2));
    expect(Object.keys(sampleResearch(3).research).sort()).toEqual(['bench', 'damaged', 'daylight', 'share', 'state', 'weather', 'world']);
  });
  it('builds nothing again for the service, the hour, the weather or the progress of an article, and builds once at nightfall', () => {
    const base = { item: 'survey_suite', sky: { hour: 12, height: 0.6 } } as const, same = contentSignature(sampleResearch(2, base));
    for (const more of [{ rate: 0.4 }, { done: 0.9 }, { running: false }, { sky: { hour: 9, height: 0.3, parts: [{ weather: 'rain', strength: 1 }] } }])
      expect(contentSignature(sampleResearch(2, { ...base, ...more } as never)), JSON.stringify(more)).toBe(same);
    for (const more of [{ item: 'course_optimizer' }, { workforce: 40 }, { patch: { condition: { hp: 1, maxHp: 9 } } }])
      expect(contentSignature(sampleResearch(2, { ...base, ...more })), JSON.stringify(more)).not.toBe(same);
    const night = (height: number) => contentSignature(sampleResearch(2, { ...base, sky: { hour: 1, height } }));
    expect(night(-0.5)).not.toBe(same); expect(night(-0.9)).toBe(night(-0.5));
  });
});

describe('objects and words of the research center', () => {
  it('leads each object to a control that exists', () => {
    const by = Object.fromEntries(sampleResearch(2, { item: 'survey_suite' }).objects.map((o) => [o.id, o.action]));
    expect(by).toEqual({
      'desk-shift': { open: 'desk', desk: 'shift' }, 'desk-level': { open: 'desk', desk: 'level' }, table: { open: 'tech' },
      bench: { open: 'desk', desk: 'bench', item: 'survey_suite' },
    });
    expect(sampleResearch(3).objects.some((o) => o.id === 'desk-level')).toBe(false);
    // The key of the world bar is there at all times. The desks close with the service.
    expect(sampleResearch(1, { patch: { status: 'constructing', upgradeTo: 2 } }).objects.map((o) => o.id)).toEqual(['table']);
  });
  it('opens the same window as the key of the world bar', () => {
    const view = file('scenes/PlanetView.tsx');
    expect(view).toContain('study={() => setTechOpen(true)}');
    expect(view.match(/onClick=\{\(\) => setTechOpen\(true\)\}/g)).toHaveLength(1);
    expect(file('interior/InteriorView.tsx')).toContain("action?.open === 'tech') study()");
    expect(file('components/CrewSlider.tsx')).toContain('data-room-desk={room}');
    expect(file('components/panel/TransformationBlock.tsx')).toContain('data-room-desk="level"');
  });
  it('reads the sky of the colony in the view', () => {
    const view = file('interior/InteriorView.tsx');
    expect(view.match(/const watched = .*/)![0]).toContain("'research_center'");
    expect(view.match(/const readAir = .*/)![0]).toContain("'research_center'");
    expect(view.match(/const inPlate = [\s\S]*?;/)![0]).toContain("'research_center'");
  });
  it.each(['en', 'fr'] as const)('says each fact once, in short sentences without a figure (%s)', (lang) => {
    const t = interiorLabels[lang], said = (['researchWorks', 'researchRepair', 'researchDamaged', 'researchShort'] as const).map((k) => t[k]);
    for (const line of said) { expect(line.length, line).toBeGreaterThan(8); expect(line.length, line).toBeLessThan(100); expect(line).toMatch(/\.$/); expect(line).not.toMatch(/\d|;/); }
    expect(new Set(said).size).toBe(4);
    const plan = sampleResearch(2, { item: 'survey_suite', rate: 0.424 });
    for (const o of plan.objects) { expect(objectName(o, lang).length).toBeLessThan(80); expect(signText(o, lang)).toBe(''); }
    expect(objectName(plan.objects.find((o) => o.id === 'bench')!, lang)).toContain(titleTerm(lang, 'survey_suite'));
    expect(roomLine(plan, lang)).toMatch(/42/);
    // Nothing is announced: no discovery, no study under way.
    for (const line of [...said, roomLine(plan, lang), ...plan.objects.map((o) => objectName(o, lang))]) expect(line).not.toMatch(/discover|découv|under study|à l’étude/i);
  });
});
