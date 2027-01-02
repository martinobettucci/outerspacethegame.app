/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/MANUAL_PLAN.md §10.190 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/MANUAL_PLAN.md §10.190 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
import { readFileSync } from 'node:fs';
import { ALL_RESOURCE_IDS, effectiveIllness, FEED_DAYS, MEDICINE_RESOURCES, NEW_TEAM_LOSS, serviceRate } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding } from '../api';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { sampleClinic } from '../scenes/three/sideview/sampleRoom';
import { contentSignature } from '../scenes/three/sideview/stage';
import { paceOf, standsBy } from '../scenes/three/sideview/standby';
import { bedCount, FULL_WARD, SEATS, type Patient } from './clinic';
import { hasInterior, type RoomPlan } from './roomPlan';
import { objectName, roomLine, signText } from './signs';

const levels = [1, 2, 3] as const, places = (level: number) => 1 + SEATS + bedCount(level);
const taken = (plan: RoomPlan) => plan.clinic!.patients.map((p) => p.place + (p.place === 'consult' ? '' : p.n)).sort();
const count = (plan: RoomPlan) => plan.clinic!.patients.length;
const none = [0, 0, 0] as const;

describe('what the clinic reads', () => {
  it('has an inside, from its first works on', () => {
    const site = { key: 'clinic', status: 'active' } as PlanetBuilding;
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('shows more patients with more illness, one at the first sign, none without any', () => {
    for (const level of levels) {
      const seen = [0, 0.0004, 0.0006, 0.05, 0.1, 0.2, 0.3, FULL_WARD, 0.9].map((i) => count(sampleClinic(level, i)));
      expect(seen.slice(0, 3)).toEqual([0, 0, 1]);
      expect(seen).toEqual([...seen].sort((a, b) => a - b));
      expect(seen.at(-1)).toBe(places(level));
      expect(new Set(seen).size).toBeGreaterThan(4);
    }
    expect(taken(sampleClinic(1, 0.01))).toEqual(['consult']);
    expect(taken(sampleClinic(1, 0.9))).toEqual(['bed1', 'bed2', 'consult', 'seat1', 'seat2', 'seat3', 'seat4']);
    // Nobody is drawn twice, and nobody who does not live there.
    expect(count(sampleClinic(3, 1, { human: [0, 2, 0], vess: none }))).toBe(2);
  });
  it('treats Humans and Vess in their proportion, and never a Forged', () => {
    const who = (human: readonly [number, number, number], vess: readonly [number, number, number]) => sampleClinic(3, 1, { human, vess, forged: 900 }).clinic!.patients.map((p) => p.people);
    expect(new Set(who([0, 90, 0], none))).toEqual(new Set(['human']));
    expect(new Set(who(none, [0, 90, 0]))).toEqual(new Set(['vess']));
    const even = who([0, 90, 0], [0, 90, 0]);
    expect(Math.abs(even.filter((p) => p === 'vess').length * 2 - even.length)).toBeLessThanOrEqual(1);
    expect(count(sampleClinic(3, 1, { human: none, vess: none, forged: 900 }))).toBe(0);
    // One birth more changes nobody.
    expect(sampleClinic(3, 1, { human: [71, 110, 40] }).clinic!.patients).toEqual(sampleClinic(3, 1).clinic!.patients);
  });
  it('never leaves a child alone: next to an adult on the seats, and in no other place', () => {
    let children = 0;
    for (const level of levels) for (let i = 1; i <= 20; i++) for (const days of [[1, 1, 1], none]) for (const human of [[70, 110, 40], [300, 20, 5], [90, 0, 30]] as const) {
      const { patients } = sampleClinic(level, i / 20, { human, days }).clinic!;
      for (const p of patients.filter((q) => q.age === 'children')) {
        children++;
        expect(p.place).toBe('seat');
        const adult = patients.find((q) => q.place === 'seat' && q.n === p.n - 1);
        expect(adult && adult.age !== 'children', JSON.stringify(patients)).toBe(true);
      }
    }
    expect(children).toBeGreaterThan(50);
    // No child is made up on a world without children, and nobody of an age that does not exist.
    const ages = (human: readonly [number, number, number]) => new Set(sampleClinic(3, 1, { human, vess: none }).clinic!.patients.map((p: Patient) => p.age));
    expect(ages([0, 90, 0])).toEqual(new Set(['actives']));
    expect(ages([0, 0, 90])).toEqual(new Set(['seniors']));
    // Children alone in the world have nobody to bring them.
    expect(count(sampleClinic(3, 1, { human: [90, 0, 0], vess: none }))).toBe(0);
  });
  it('fills the shelves with days of the need of this world', () => {
    const { shelves } = sampleClinic(1, 0.1, { days: [FEED_DAYS / 2, FEED_DAYS * 3, 0] }).clinic!;
    expect(shelves.map((s) => s.resource)).toEqual([...MEDICINE_RESOURCES]);
    expect(shelves.map((s) => +s.share.toFixed(3))).toEqual([0.5, 1, 0]);
    // One empty set of shelves is no lack while another medicine covers the need.
    expect(shelves.every((s) => !s.short)).toBe(true);
    // Nobody who can fall ill: whatever is held is enough.
    expect(sampleClinic(1, 0, { human: none, vess: none, planet: { stock: { med_1: { amount: 2 } } } }).clinic!.shelves.map((s) => s.share)).toEqual([1, 0, 0]);
  });
  it('misses medicine only when neither a stock nor what is made here covers the need', () => {
    const dry = sampleClinic(2, 0.3, { days: none });
    expect(dry.clinic).toMatchObject({ state: 'missing', shelves: [{ short: true, share: 0 }, { short: true }, { short: true }] });
    expect(dry.notes).toEqual([{ say: 'clinicMissing' }]);
    const need = dry.clinic!, made = (tPerDay: number) => sampleClinic(2, 0.3, { days: none, planet: { ledger: { med_2: { made: [], daily: [], used: [{ source: { kind: 'people', people: 'human' }, tPerDay }, { source: { kind: 'building', id: 'x' }, tPerDay: 9 }] } } } });
    expect(need.patients.length).toBeGreaterThan(0);
    expect(made(0.0001).clinic!.state).toBe('missing');
    expect(made(1).clinic).toMatchObject({ state: 'running', shelves: [{ short: false }, { short: false }, { short: false }] });
    // Nobody needs any.
    expect(sampleClinic(2, 0, { days: none, human: none, vess: none }).clinic!.state).toBe('running');
  });
  it('stays lit and at work without medicine: people wait on the seats first', () => {
    const dry = sampleClinic(2, 0.12, { days: none }), full = sampleClinic(2, 0.12);
    expect(count(dry)).toBe(count(full));
    expect(taken(dry)).toEqual(['seat1', 'seat2', 'seat3']);
    expect(taken(full)).toEqual(['bed1', 'consult', 'seat1']);
    expect(dry.active).toBe(true);
    // The rule itself: a clinic without medicine lowers illness as much as before.
    expect(paceOf(dry)).toBeUndefined();
    expect(standsBy(dry)).toBe(false);
    expect(standsBy(sampleClinic(1, 0, { rate: 0.05 }))).toBe(false);
  });
  it('closes beds from the left with a short crew, and always keeps one', () => {
    const open = (level: number, rate: number) => sampleClinic(level, 1, { rate }).clinic!.beds.map((b) => b.open);
    expect(open(1, 1)).toEqual([true, true]);
    expect(open(1, 0.9)).toEqual([false, true]);
    expect(open(3, 0.5)).toEqual([false, false, true, true]);
    expect(open(3, 0.02)).toEqual([false, false, false, true]);
    const short = sampleClinic(3, 1, { rate: 0.5 });
    expect(short.clinic).toMatchObject({ state: 'short', share: 0.5 });
    expect(short.notes).toEqual([{ say: 'clinicShort' }]);
    expect(taken(short)).toEqual(['bed3', 'bed4', 'consult', 'seat1', 'seat2', 'seat3', 'seat4']);
    // Less service leaves more of the illness: the sentence says that and nothing else.
    expect(effectiveIllness(0.3, 3, 0.5)).toBeGreaterThan(effectiveIllness(0.3, 3, 1));
  });
  it('closes no bed for a whole crew on its first day together', () => {
    const fresh = sampleClinic(3, 1, { rate: serviceRate(1 - NEW_TEAM_LOSS, 1) });
    expect(fresh.clinic!.share).toBeLessThan(1);
    expect(fresh.clinic).toMatchObject({ state: 'running', beds: Array(4).fill({ open: true }) });
    expect(fresh.notes).toEqual([]);
    expect(sampleClinic(3, 1, { rate: 0.95 }).clinic).toMatchObject({ state: 'short', beds: [{ open: false }, { open: true }, { open: true }, { open: true }] });
  });
  it('says one sentence only when the medicine and the crew are both short', () => {
    expect(sampleClinic(2, 0.3, { days: none, rate: 0.4 }).notes).toEqual([{ say: 'clinicMissing' }]);
  });
  it.each([
    ['works', 'clinicWorks', { status: 'constructing', upgradeTo: 2 }], ['works', 'clinicWorks', { status: 'demolishing' }],
    ['repair', 'clinicRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }],
  ] as const)('is %s and says %s once for %o, with nobody inside', (state, say, patch) => {
    const plan = sampleClinic(3, 0.9, { days: none, patch });
    expect(plan.clinic!.state).toBe(state);
    expect(plan.notes.filter((n) => n.say !== 'clinicDamaged')).toEqual([{ say }]);
    expect(plan).toMatchObject({ active: false, crew: 0, clinic: { patients: [], share: 0 } });
    expect(plan.clinic!.shelves.some((s) => s.short)).toBe(false);
    expect(standsBy(plan)).toBe(false);
  });
  it('has the hour and the weather over its forecourt, which build nothing, and a clear day until they are read', () => {
    expect(sampleClinic(1, 0.1).clinic!.outside).toEqual({ daylight: 1, fall: null });
    const outside = { daylight: 0.2, fall: { kind: 'rain', strength: 0.7 } } as const, wet = sampleClinic(1, 0.1, { outside });
    expect(wet.clinic!.outside).toEqual(outside); expect(contentSignature(wet)).toBe(contentSignature(sampleClinic(1, 0.1)));
    // Nobody on duty: the sky is still there.
    expect(sampleClinic(1, 0.1, { outside, workforce: 0 }).clinic!.outside).toEqual(outside);
    // The view reads the sky of the world for a clinic as it does for a telescope.
    expect(readFileSync(new URL('./InteriorView.tsx', import.meta.url), 'utf8')).toMatch(/const open = [^;]*of === 'clinic'/);
  });
  it('tells damage next to the state, but not twice during the repair', () => {
    expect(sampleClinic(1, 0.1, { patch: { condition: { hp: 5, maxHp: 9 } } })).toMatchObject({ clinic: { damaged: true, state: 'running' }, notes: [{ say: 'clinicDamaged' }] });
    expect(sampleClinic(1, 0.1, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }).notes).toEqual([{ say: 'clinicRepair' }]);
    expect(sampleClinic(1, 0.1).notes).toEqual([]);
  });
  it('builds nothing again for a stock, and something for a patient or a bed', () => {
    const same = contentSignature(sampleClinic(2, 0.2));
    expect(contentSignature(sampleClinic(2, 0.2, { days: [1, 0, 0.2] }))).toBe(same);
    expect(contentSignature(sampleClinic(2, 0.201))).toBe(same);
    expect(contentSignature(sampleClinic(2, 0.4))).not.toBe(same);
    expect(contentSignature(sampleClinic(2, 0.2, { rate: 0.5 }))).not.toBe(same);
    // Both rates close the same beds.
    expect(contentSignature(sampleClinic(2, 0.2, { rate: 0.52 }))).toBe(contentSignature(sampleClinic(2, 0.2, { rate: 0.6 })));
  });
});

describe('objects and words of the clinic', () => {
  it('leads each object to a control that exists', () => {
    const plan = sampleClinic(2, 0.2), by = Object.fromEntries(plan.objects.map((o) => [o.id, o.action]));
    expect(by).toEqual({
      'desk-shift': { open: 'desk', desk: 'shift' }, 'desk-level': { open: 'desk', desk: 'level' },
      'care-seats': { open: 'people' }, 'care-consult': { open: 'people' }, 'care-ward': { open: 'people' },
      'bulk-med_1': { open: 'stock', resource: 'med_1' }, 'bulk-med_2': { open: 'stock', resource: 'med_2' }, 'bulk-med_3': { open: 'stock', resource: 'med_3' },
    });
    expect(sampleClinic(3, 0.2).objects.some((o) => o.id === 'desk-level')).toBe(false);
    // The statistics are of the world and stay open; the desks close with the service.
    expect(sampleClinic(1, 0.2, { patch: { status: 'constructing', upgradeTo: 2 } }).objects.map((o) => o.id)).toEqual(['bulk-med_1', 'bulk-med_2', 'bulk-med_3']);
  });
  it('finds these marks in the panel', () => {
    for (const [file, mark] of [['CrewSlider.tsx', 'data-room-desk={room}'], ['panel/TransformationBlock.tsx', 'data-room-desk="level"']] as const)
      expect(readFileSync(new URL('../components/' + file, import.meta.url), 'utf8')).toContain(mark);
  });
  it.each(['en', 'fr'] as const)('never gives a count of the ill, and says each stop in one short sentence (%s)', (lang) => {
    const t = interiorLabels[lang], sick = sampleClinic(3, 0.63);
    for (const o of sick.objects) {
      const name = objectName(o, lang);
      expect(name.length, name).toBeGreaterThan(5);
      expect(name.length, name).toBeLessThan(60);
      if (o.kind === 'care') { expect(name).not.toMatch(/\d/); expect(signText(o, lang)).toBe(''); }
    }
    const said = (['clinicWorks', 'clinicRepair', 'clinicDamaged', 'clinicMissing', 'clinicShort'] as const).map((k) => t[k]);
    for (const line of said) { expect(line.length, line).toBeGreaterThan(8); expect(line.length, line).toBeLessThan(90); expect(line).toMatch(/\.$/); expect(line).not.toMatch(/\d|;/); }
    expect(new Set(said).size).toBe(5);
    expect(roomLine(sick, lang)).toContain('100');
    expect(roomLine(sampleClinic(3, 0.63, { rate: 0.424 }), lang)).toMatch(/42/);
    expect(roomLine(sick, lang)).not.toMatch(/63/);
    expect(t.inside.clinic.length).toBeGreaterThan(5);
    // The names of the medicines are those of the stock.
    for (const r of MEDICINE_RESOURCES) { expect(ALL_RESOURCE_IDS).toContain(r); expect(objectName(sick.objects.find((o) => o.id === 'bulk-' + r)!, lang)).toContain(resourceName(lang, r)); }
  });
});
