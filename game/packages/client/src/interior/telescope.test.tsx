/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/MANUAL_PLAN.md §10.202 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/MANUAL_PLAN.md §10.202 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
import { readFileSync } from 'node:fs';
import { GEAR, NEW_TEAM_LOSS, serviceRate, telescopeRangePc, type SkyPicture } from '@atg/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, ShipView } from '../api';
import { interiorLabels } from '../i18n/interiorLabels';
import { charted, sampleChart, sampleTelescope } from '../scenes/three/sideview/sampleRoom';
import { contentSignature } from '../scenes/three/sideview/stage';
import { paceOf, standsBy } from '../scenes/three/sideview/standby';
import { hasInterior, type RoomPlan } from './roomPlan';
import { objectName, roomLine, signText } from './signs';
import { hullsOf, outsideOf, outsideStep, PLOTTED, tableOf } from './telescope';
import { readFrame, TABLE_MS, watchTable, type Frame } from './useSkyTable';

const levels = [1, 2, 3] as const, seen = (plan: RoomPlan) => plan.telescope!.table!.bodies.map((b) => b.body.id);
const hurt = { condition: { hp: 5, maxHp: 9 } };

describe('what the telescope reads', () => {
  it('has an inside, from its first works on', () => {
    const site = { key: 'telescope', status: 'active' } as PlanetBuilding;
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing', upgradeTo: 2 })).toBe(true);
  });
  it('sees as far as the panel says, at each level and with each crew', () => {
    for (const level of levels) for (const rate of [1, 0.55, 0.1]) {
      const { range, reach } = sampleTelescope(level, { rate }).telescope!;
      expect(range).toBe(telescopeRangePc(level, rate));
      expect(reach).toBe(telescopeRangePc(level));
    }
    // Somebody at the post carries it further than its level: the table grows with it.
    const far = sampleTelescope(1, { patch: { service: { rate: 1, effective: 1.2, present: 100, needed: 100, standby: 0, lacks: [] } } }).telescope!;
    expect(far.range).toBe(telescopeRangePc(1, 1.2)); expect(far.reach).toBe(far.range); expect(far.digits).toBe(2);
  });
  it('lays out the chart within its range and nothing else', () => {
    const all = sampleChart().bodies;
    for (const level of levels) for (const rate of [1, 0.4]) {
      const plan = sampleTelescope(level, { rate }), range = telescopeRangePc(level, rate), { table } = plan.telescope!;
      expect(seen(plan).sort()).toEqual(all.filter((b) => Math.hypot(b.x - 400, b.y - 300) <= range).map((b) => b.id).sort());
      for (const { body, x, y } of table!.bodies) { expect(all).toContainEqual(body); expect([x, y]).toEqual([body.x - 400, body.y - 300]); }
      for (const h of table!.hulls) expect(Math.hypot(h.x, h.y)).toBeLessThanOrEqual(range);
      // Nothing on it tells that something lies further away.
      expect(Object.keys(table!)).toEqual(['bodies', 'hulls']);
    }
    expect(seen(sampleTelescope(1, { rate: 0.3 })).length).toBeLessThan(seen(sampleTelescope(1)).length);
  });
  it('gives the weather of a world only where its bulletin is open', () => {
    const { bodies } = sampleTelescope(3).telescope!.table!, of = (id: string) => bodies.find((b) => b.body.id === id)!.weather;
    expect(of('p1')).toEqual({ kind: 'snowfall', day: true });
    expect(of('p4')).toEqual({ kind: 'clear', day: true });
    // Its sky has been read, but its bulletin is closed.
    expect(sampleChart().skies.p2).toBeDefined(); expect(of('p2')).toBeUndefined(); expect(of('w')).toBeUndefined();
  });
  it('keeps the nearest ones when the table is full', () => {
    const many = Array.from({ length: 60 }, (_, i) => charted('n' + i, 5 + i * 3, 0));
    const table = tableOf(sampleChart({ bodies: [charted('w', 0, 0), ...many.reverse()] }), 'w', 500)!;
    expect(table.bodies).toHaveLength(PLOTTED.bodies);
    expect(table.bodies.map((b) => b.x)).toEqual([0, ...Array.from({ length: PLOTTED.bodies - 1 }, (_, i) => 5 + i * 3)]);
  });
  it('is dark and empty without a crew, without a reading, and off its own chart', () => {
    for (const plan of [sampleTelescope(2, { workforce: 0 }), sampleTelescope(2, { active: false }), sampleTelescope(2, { chart: null }), sampleTelescope(2, { chart: sampleChart({ bodies: [] }) })])
      expect(plan.telescope!.table).toBeNull();
  });
  it('draws the hulls of the chart: none from a berth or a store, none twice', () => {
    const ship = (id: string, status: string, mission: object | null = null) => ({ id, name: id, x: 1, y: 2, status, mission }) as ShipView;
    const hulls = hullsOf([ship('a', 'docked'), ship('b', 'warehoused'), ship('c', 'hovering'), ship('d', 'traveling', { originX: 0, originY: 0, destX: 0, destY: 9 })],
      [{ id: 'c', name: 'again', x: 0, y: 0 }, { id: 'e', name: 'e', x: 4, y: 4, heading: { x: -1, y: 0 } }]);
    expect(hulls.map((h) => [h.id, h.own])).toEqual([['c', true], ['d', true], ['e', false]]);
    expect(hulls.map((h) => h.heading)).toEqual([undefined, Math.PI / 2, Math.PI]);
  });
  it('holds the accessory ordered here, and stops it with its order', () => {
    expect(sampleTelescope(1).telescope!.bench).toEqual({ item: 'signal_mirror', making: true });
    expect(sampleTelescope(1, { order: 'paused' }).telescope!.bench).toEqual({ item: 'signal_mirror', making: false });
    expect(sampleTelescope(1, { workforce: 0 }).telescope!.bench).toEqual({ item: 'signal_mirror', making: false });
    expect(sampleTelescope(1, { item: '' }).telescope!.bench).toBeNull();
    expect(GEAR.signal_mirror!.fabricator).toBe('telescope');
  });
  it('shows the hour and what falls, and ties neither to the range', () => {
    const sky = (height: number, parts: SkyPicture['parts']) => ({ hour: 1, weather: 'clear', parts, sun: { x: 0, y: height, z: 0, height } }) as unknown as SkyPicture;
    const at = (...a: Parameters<typeof sky>) => outsideOf(outsideStep(sky(...a)));
    expect(at(0.9, []).daylight).toBe(1); expect(at(-0.6, []).daylight).toBe(0);
    expect(at(0.9, [{ weather: 'rain', strength: 0.3 }, { weather: 'snowfall', strength: 0.7 }]).fall).toEqual({ kind: 'snow', strength: 0.7 });
    expect(at(0.9, [{ weather: 'cloudy', strength: 1 }]).fall).toBeNull();
    expect(outsideOf(outsideStep(undefined))).toEqual({ daylight: 1, fall: null });
    const storm = sampleTelescope(2, { outside: at(-0.6, [{ weather: 'thunderstorm', strength: 1 }]) });
    expect(storm.telescope).toMatchObject({ state: 'running', range: telescopeRangePc(2) });
    expect(contentSignature(storm)).toBe(contentSignature(sampleTelescope(2)));
  });
  it('is short of people only under what a whole crew gives on its first day', () => {
    const fresh = sampleTelescope(3, { rate: serviceRate(1 - NEW_TEAM_LOSS, 1) });
    expect(fresh.telescope!.state).toBe('running'); expect(fresh.notes).toEqual([]);
    const short = sampleTelescope(3, { rate: 0.5 });
    expect(short.telescope!.state).toBe('short'); expect(short.notes).toEqual([{ say: 'telescopeShort' }]);
    // It has no pace: the hall never goes dark while somebody serves.
    expect(paceOf(short)).toBeUndefined(); expect(standsBy(short)).toBe(false); expect(standsBy(sampleTelescope(1, { item: '' }))).toBe(false);
  });
  it.each([
    ['works', 'telescopeWorks', { status: 'constructing', upgradeTo: 2 }], ['works', 'telescopeWorks', { status: 'demolishing' }],
    ['repair', 'telescopeRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }],
  ] as const)('is %s and says %s once for %o, with nobody inside', (state, say, patch) => {
    const plan = sampleTelescope(3, { patch });
    expect(plan.telescope).toMatchObject({ state, table: null, range: 0 });
    expect(plan.notes.filter((n) => n.say !== 'telescopeDamaged')).toEqual([{ say }]);
    expect(plan).toMatchObject({ active: false, crew: 0 });
  });
  it('tells damage next to the state, but not twice during the repair', () => {
    expect(sampleTelescope(1, { patch: hurt })).toMatchObject({ telescope: { damaged: true, state: 'running' }, notes: [{ say: 'telescopeDamaged' }] });
    expect(sampleTelescope(1, { patch: { condition: { ...hurt.condition, repairDueAt: 1 } } }).notes).toEqual([{ say: 'telescopeRepair' }]);
  });
  it('builds nothing again for the chart, the range or the hour, and something for the bench or a stop', () => {
    const same = contentSignature(sampleTelescope(2));
    for (const over of [{ chart: null }, { chart: sampleChart({ hulls: [] }) }, { rate: 0.5 }, { rate: 0.95 }, { outside: { daylight: 0.2, fall: null } }]) expect(contentSignature(sampleTelescope(2, over)), JSON.stringify(over).slice(0, 60)).toBe(same);
    for (const over of [{ item: '' }, { order: 'paused' }, { patch: hurt }, { workforce: 0 }, { workforce: 40 }]) expect(contentSignature(sampleTelescope(2, over))).not.toBe(same);
  });
});

describe('the reading of the chart', () => {
  const listeners = new Set<() => void>(), page = { hidden: false, addEventListener: (_: string, f: () => void) => listeners.add(f), removeEventListener: (_: string, f: () => void) => listeners.delete(f) };
  const frame = { bodies: [], ships: [], contacts: [], skies: {} } as Frame;
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('document', page); page.hidden = false; });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  it('asks the three routes of the chart, for the same captain', async () => {
    const from = { galaxy: vi.fn(async () => ({ bodies: [] })), fleet: vi.fn(async () => ({ ships: [] })), skies: vi.fn(async () => ({ atMs: 0, skies: {} })) };
    expect(await readFrame('me', from as never)).toEqual(frame);
    expect(from.galaxy).toHaveBeenCalledWith('me'); expect(from.skies).toHaveBeenCalledWith('me');
  });
  it('empties the table after a failed reading, and fills it again', async () => {
    const show = vi.fn(), read = vi.fn<() => Promise<Frame>>().mockResolvedValueOnce(frame).mockRejectedValueOnce(new Error('off')).mockResolvedValue(frame), stop = watchTable(read, show);
    await vi.advanceTimersByTimeAsync(2 * TABLE_MS);
    expect(show.mock.calls).toEqual([[frame], [null], [frame]]);
    stop();
    await vi.advanceTimersByTimeAsync(5 * TABLE_MS);
    expect(read).toHaveBeenCalledTimes(3); expect(listeners.size).toBe(0);
  });
  it('asks nothing in a hidden tab, asks again on its return, and drops a late reply', async () => {
    page.hidden = true;
    const show = vi.fn(), read = vi.fn(async () => frame), stop = watchTable(read, show);
    await vi.advanceTimersByTimeAsync(3 * TABLE_MS);
    expect(read).not.toHaveBeenCalled();
    page.hidden = false; for (const f of listeners) f();
    stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1); expect(show).not.toHaveBeenCalled();
  });
});

describe('objects and words of the telescope', () => {
  it('leads each object to a control that exists', () => {
    const by = (plan: RoomPlan) => Object.fromEntries(plan.objects.map((o) => [o.id, o.action]));
    expect(by(sampleTelescope(2))).toEqual({
      'desk-shift': { open: 'desk', desk: 'shift' }, 'desk-level': { open: 'desk', desk: 'level' }, table: { open: 'chart' }, bench: { open: 'desk', desk: 'bench', item: 'signal_mirror' },
    });
    expect(sampleTelescope(3).objects.some((o) => o.id === 'desk-level')).toBe(false);
    // The panel drops the key of the chart and the order of the bench with the service.
    expect(sampleTelescope(1, { patch: { status: 'constructing', upgradeTo: 2 } }).objects).toEqual([]);
  });
  it('finds these marks in the panel, and opens the chart with the action of its key', () => {
    const file = (name: string) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
    expect(file('components/CrewSlider.tsx')).toContain('data-room-desk={room}');
    expect(file('components/panel/TransformationBlock.tsx')).toContain('data-room-desk="level"');
    expect(file('components/BuildingPanel.tsx')).toMatch(/key === 'telescope' && props\.openChart/);
    const view = file('scenes/PlanetView.tsx');
    expect(view).toContain("openChart={() => setView({ kind: 'galaxy', bodyId: planet.id })}");
    expect(view).toContain("chart={() => setView({ kind: 'galaxy', bodyId: planet.id })}");
  });
  it.each(['en', 'fr'] as const)('gives the range once, as the panel writes it, and each stop in one short sentence (%s)', (lang) => {
    const t = interiorLabels[lang], plan = sampleTelescope(1), table = plan.objects.find((o) => o.id === 'table')!;
    expect(roomLine(plan, lang)).toMatch(/260.pc/);
    expect(roomLine(sampleTelescope(1, { rate: 0.5 }), lang)).toMatch(/160.pc/);
    expect(roomLine(sampleTelescope(1, { workforce: 0 }), lang)).toBe(t.telescopeDark);
    expect(objectName(table, lang)).toBe(t.skyTable); expect(signText(table, lang)).toBe('');
    const said = (['telescopeWorks', 'telescopeRepair', 'telescopeDamaged', 'telescopeShort'] as const).map((k) => t[k]);
    for (const line of said) { expect(line.length, line).toBeGreaterThan(8); expect(line.length, line).toBeLessThan(100); expect(line).toMatch(/\.$/); expect(line).not.toMatch(/\d|;/); }
    expect(new Set(said).size).toBe(4);
    expect(t.inside.telescope.length).toBeGreaterThan(5);
  });
});
