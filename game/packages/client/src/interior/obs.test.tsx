/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/MANUAL_PLAN.md §10.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/MANUAL_PLAN.md §10.203 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
import { readFileSync } from 'node:fs';
import { COMBAT, NEW_TEAM_LOSS, serviceRate, SKY_WEATHERS, UNITS } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding } from '../api';
import { interiorLabels } from '../i18n/interiorLabels';
import { titleTerm } from '../i18n/catalogue';
import { sampleObs } from '../scenes/three/sideview/sampleRoom';
import { contentSignature } from '../scenes/three/sideview/stage';
import { paceOf, standsBy } from '../scenes/three/sideview/standby';
import { bearingOf, ECHOES, partsOf, partsStep, weatherOf } from './obs';
import { hasInterior } from './roomPlan';
import { objectName, roomLine, signText } from './signs';

const levels = [1, 2, 3] as const;
const marks = (plan: ReturnType<typeof sampleObs>) => Object.fromEntries(plan.obs.echoes.map((e) => [e.id, e.mark]));
const contact = (id: string, dx: number, more = {}) => ({ id, name: id, x: 40 + dx, y: 25, category: 'cargo', size: 'l', status: 'flying', protected: false, tier: 1, ownerName: 'Other', ...more });

describe('what the station reads', () => {
  it('has an inside, from its first works on', () => {
    const site = { key: 'obs_station', status: 'active' } as PlanetBuilding;
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('guides as far as the rule says: the radius of the level times its service', () => {
    for (const level of levels) {
      const radius = COMBAT.stationRadiiPc[level - 1]!;
      expect(sampleObs(level).obs).toMatchObject({ range: radius, reach: radius, share: 1, state: 'running' });
      expect(sampleObs(level, { rate: 0.5 }).obs).toMatchObject({ range: radius, reach: radius / 2, state: 'short' });
      const { reach, range } = sampleObs(level, { patch: { holder: { bonus: 0.1 } } }).obs;
      expect(reach).toBeCloseTo(radius * 1.1);
      expect(range).toBe(reach);
    }
    expect(sampleObs(1, { rate: serviceRate(1 - NEW_TEAM_LOSS, 1) }).obs.state).toBe('running');
  });
  it('puts the garrisons of this world under the numbers of the colony', () => {
    const { posts } = sampleObs(2, { garrison: ['turret_light', 'turret_heavy', 'tank_antiair'] }).obs;
    expect(posts.map((p) => [p.code, p.key, p.size])).toEqual([['G1', 'turret_light', UNITS.turret_light.size], ['G2', 'turret_heavy', UNITS.turret_heavy.size], ['G3', 'tank_antiair', UNITS.tank_antiair.size]]);
    expect(sampleObs(2, { garrison: [] }).obs.posts).toEqual([]);
  });
  it('shows only ships of the board, inside the reach of the level, the nearest first', () => {
    const near = contact('near', 1), edge = contact('edge', COMBAT.stationRadiiPc[0]), far = contact('far', COMBAT.stationRadiiPc[0] + 0.1), berth = contact('berth', 0, { status: 'docked' });
    const plan = sampleObs(1, { ships: 0, contacts: [far, edge, berth, near] });
    expect(plan.obs.echoes.map((e) => e.id)).toEqual(['near', 'edge']);
    expect(plan.obs.echoes[0]).toEqual({ id: 'near', name: 'near', dx: 1, dy: 0, category: 'cargo', size: 'l', mark: 'known' });
    // An unknown size stays unknown.
    expect(sampleObs(1, { ships: 0, contacts: [contact('x', 1, { size: null })] }).obs.echoes[0]!.size).toBeNull();
    const crowd = Array.from({ length: 25 }, (_, i) => contact('c' + String(i).padStart(2, '0'), 0.2 + i * 0.1));
    expect(sampleObs(1, { ships: 0, contacts: crowd }).obs.echoes.map((e) => e.id)).toEqual(crowd.slice(0, ECHOES).map((c) => c.id));
    // The enemy that the sight follows is drawn, however many ships are nearer.
    const seen = sampleObs(1, { ships: 0, contacts: crowd, hostile: [4, 0] }).obs;
    expect(seen.echoes).toHaveLength(ECHOES);
    expect(seen.echoes.some((e) => e.id === seen.target!.id)).toBe(true);
  });
  it('makes nothing up: a calm table without a board, without this world on it, or without ships', () => {
    for (const plan of [sampleObs(3, { ships: 0 }), sampleObs(3, { board: { worlds: [] }, battle: true, hostile: [1, 1] })]) {
      expect(plan.obs).toMatchObject({ echoes: [], target: null, fight: null, state: 'running' });
      expect(plan.obs.posts).toHaveLength(3);
    }
  });
  it('marks the hostile, the guided, the own and the others', () => {
    const plan = sampleObs(3, { ships: 2, hostile: [-3, 2], contacts: [contact('trader', 2)] });
    expect(marks(plan)).toEqual({ 'own-0': 'guided', 'own-1': 'own', trader: 'known', foe: 'hostile' });
    // The board says that a hull is guided. A shorter reach leaves it to another station.
    expect(marks(sampleObs(1, { ships: 1, rate: 0.1 }))).toEqual({ 'own-0': 'own' });
    const lone = { ...contact('mine', 1), category: 'combat', size: 's', stats: { externalObs: false } };
    expect(marks(sampleObs(1, { ships: 0, own: [lone] }))).toEqual({ mine: 'own' });
  });
  it('follows the bearing of a hostile ship, north up as on the chart', () => {
    const at = (hostile: readonly [number, number]) => sampleObs(3, { hostile }).obs.target!.bearing;
    expect(at([0, -2])).toBeCloseTo(0);
    expect(at([2, 0])).toBeCloseTo(Math.PI / 2);
    expect(at([-2, 0])).toBeCloseTo(-Math.PI / 2);
    expect(Math.abs(bearingOf(0, 2))).toBeCloseTo(Math.PI);
    expect(at([0, 0])).toBeNull();
    expect(sampleObs(3).obs.target).toBeNull();
  });
  it('reads a battle over this world, its garrisons that may fire and those that fired', () => {
    const calm = sampleObs(2, { hostile: [1, 1] }), war = sampleObs(2, { hostile: [0, 0], battle: true, shot: 'r1' });
    expect(calm.obs.fight).toBeNull();
    expect(war.obs.fight).toEqual({ id: 'battle', ready: ['unit-0', 'unit-1', 'unit-2'], shot: { id: 'r1', from: ['unit-0'] } });
    expect(war.obs.target).toEqual({ id: 'foe', name: 'Grey Tern', bearing: null });
    // A garrison that opens fire on a visitor is the attacker on the board (`screen`): it is a battle over this world too.
    const other = (patch: object) => sampleObs(2, { board: { battles: [{ id: 'b', mode: 'raid', side: 'defense', world: { id: 'here' }, contacts: [], ground: [], ...patch }] } }).obs.fight;
    expect(other({})).not.toBeNull();
    expect(other({ mode: 'screen', side: 'attack' })).not.toBeNull();
    expect(other({ world: { id: 'far' } })).toBeNull();
    expect(other({ world: undefined })).toBeNull();
  });
  it('shows an attacker that the board does not identify by no ship at all', () => {
    const blind = sampleObs(2, { ships: 0, battle: true });
    expect(blind.obs).toMatchObject({ echoes: [], target: null, fight: { id: 'battle' } });
  });
  it.each([
    ['works', 'obsWorks', { status: 'constructing', upgradeTo: 2 }], ['works', 'obsWorks', { status: 'demolishing' }],
    ['repair', 'obsRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }],
  ] as const)('is %s, says %s once, and its table shows no ship (%o)', (state, say, patch) => {
    const plan = sampleObs(3, { battle: true, hostile: [1, 1], patch });
    expect(plan.obs).toMatchObject({ state, echoes: [], target: null, fight: null, share: 0, reach: 0 });
    expect(plan.notes.filter((n) => n.say !== 'obsDamaged')).toEqual([{ say }]);
    expect(plan).toMatchObject({ active: false, crew: 0 });
  });
  it('tells damage next to the state, not twice during the repair, and a short crew once', () => {
    expect(sampleObs(1, { patch: { condition: { hp: 5, maxHp: 9 } } }).notes).toEqual([{ say: 'obsDamaged' }]);
    expect(sampleObs(1, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }).notes).toEqual([{ say: 'obsRepair' }]);
    expect(sampleObs(1, { rate: 0.4 }).notes).toEqual([{ say: 'obsShort' }]);
    expect(sampleObs(1).notes).toEqual([]);
  });
  it('stays lit on a calm watch', () => {
    const calm = sampleObs(1, { ships: 0, garrison: [] });
    expect(paceOf(calm)).toBeUndefined();
    expect(standsBy(calm)).toBe(false);
  });
  it('shows the accessory of this station with the part that is done', () => {
    expect(sampleObs(2, { item: 'flare_dampers', done: 0.47 }).obs.bench).toEqual({ item: 'flare_dampers', making: true, done: 0.4 });
    expect(sampleObs(2, { item: 'flare_dampers', running: false }).obs.bench!.making).toBe(false);
    expect(sampleObs(2, { item: 'flare_dampers', patch: { workforce: 0 } }).obs.bench!.making).toBe(false);
    expect(sampleObs(2).obs.bench).toBeNull();
  });
  it('reads each weather of the colony as the colony shows it', () => {
    const at = (weather: string, strength = 1) => weatherOf([{ weather, strength } as never]);
    expect(weatherOf()).toEqual({ cover: 0, rain: 0, snow: 0, dust: 0, storm: 0 });
    for (const w of ['rain', 'thunderstorm', 'acid_rain', 'electric_storm']) expect(at(w).rain, w).toBeGreaterThan(0.3);
    for (const w of ['snowfall', 'blizzard']) expect(at(w), w).toMatchObject({ rain: 0, dust: 0 });
    for (const w of ['dust', 'sandstorm']) expect(at(w), w).toMatchObject({ rain: 0, snow: 0 });
    expect(Object.values(SKY_WEATHERS).flat().filter((w) => at(w).storm > 0)).toEqual(['thunderstorm', 'dry_thunder', 'electric_storm']);
    expect(at('rain', 0.5).rain).toBeLessThan(at('rain').rain);
    expect(partsOf(partsStep([{ weather: 'rain', strength: 0.52 }, { weather: 'clear', strength: 0.01 }]))).toEqual([{ weather: 'rain', strength: 0.5 }]);
  });
  it('builds nothing again for a ship, a shot, a service, the weather or the progress of an article', () => {
    const base = { hostile: [2, 1], battle: true, shot: 'r1', item: 'flare_dampers', sky: { hour: 12, height: 0.6 } } as const, same = contentSignature(sampleObs(2, base));
    for (const more of [{ hostile: [-2, 1] }, { ships: 4 }, { shot: 'r2' }, { done: 0.9 }, { running: false }, { sky: { hour: 15, height: 0.4, parts: [{ weather: 'rain', strength: 1 }] } }] as const)
      expect(contentSignature(sampleObs(2, { ...base, ...more } as never)), JSON.stringify(more)).toBe(same);
    expect(contentSignature(sampleObs(2, { ...base, rate: 0.5 }))).toBe(contentSignature(sampleObs(2, { ...base, rate: 0.6 })));
    for (const more of [{ battle: false }, { garrison: ['turret_light'] }, { item: 'beacon_transponder' }, { rate: 0.3 }, { sky: { hour: 1, height: -0.7 } }, { patch: { condition: { hp: 1, maxHp: 9 } } }] as const)
      expect(contentSignature(sampleObs(2, { ...base, ...more } as never)), JSON.stringify(more)).not.toBe(same);
  });
});

describe('objects and words of the station', () => {
  it('leads each object to a control that exists', () => {
    const by = Object.fromEntries(sampleObs(2, { item: 'flare_dampers' }).objects.map((o) => [o.id, o.action]));
    expect(by).toEqual({
      'desk-shift': { open: 'desk', desk: 'shift' }, 'desk-level': { open: 'desk', desk: 'level' }, table: { open: 'defense' },
      bench: { open: 'desk', desk: 'bench', item: 'flare_dampers' },
    });
    expect(sampleObs(3).objects.some((o) => o.id === 'desk-level')).toBe(false);
    // The garrisons are of the world: their console stays open. The desks close with the service.
    expect(sampleObs(1, { patch: { status: 'constructing', upgradeTo: 2 } }).objects.map((o) => o.id)).toEqual(['table']);
  });
  it('finds these marks in the panel, and the console of the garrisons in the view of the colony', () => {
    const file = (name: string) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
    expect(file('components/CrewSlider.tsx')).toContain('data-room-desk={room}');
    expect(file('components/panel/TransformationBlock.tsx')).toContain('data-room-desk="level"');
    expect(file('scenes/PlanetView.tsx')).toContain("defend={() => setView({ kind: 'combat', bodyId: planet.id, tab: 'garrison' })}");
    expect(file('interior/InteriorView.tsx')).toContain("action?.open === 'defense') defend()");
  });
  it.each(['en', 'fr'] as const)('says each fact once, in short sentences without a figure (%s)', (lang) => {
    const t = interiorLabels[lang], said = (['obsWorks', 'obsRepair', 'obsDamaged', 'obsShort'] as const).map((k) => t[k]);
    for (const line of said) { expect(line.length, line).toBeGreaterThan(8); expect(line.length, line).toBeLessThan(90); expect(line).toMatch(/\.$/); expect(line).not.toMatch(/\d|;/); }
    expect(new Set(said).size).toBe(4);
    const table = (opts: Parameters<typeof sampleObs>[1]) => objectName(sampleObs(2, opts).objects.find((o) => o.id === 'table')!, lang);
    expect(table({ hostile: [1, 1] })).toContain('Grey Tern');
    expect(table({ ships: 2 })).toMatch(/3 garnisons, 2 vaisseaux|3 garrisons, 2 ships/);
    // An empty table is not told as such: nothing says what is not seen.
    expect(table({ ships: 0, garrison: [] })).not.toMatch(/\d|no |aucun/i);
    const plan = sampleObs(2, { item: 'flare_dampers', rate: 0.424 });
    for (const o of plan.objects) { expect(objectName(o, lang).length).toBeLessThan(80); expect(signText(o, lang)).toBe(''); }
    expect(objectName(plan.objects.find((o) => o.id === 'bench')!, lang)).toContain(titleTerm(lang, 'flare_dampers'));
    expect(roomLine(plan, lang)).toMatch(/42/);
    // The station helps ships, never a garrison: no sentence says otherwise.
    for (const line of [...said, roomLine(plan, lang)]) expect(line).not.toMatch(/garnison|garrison/i);
  });
});
