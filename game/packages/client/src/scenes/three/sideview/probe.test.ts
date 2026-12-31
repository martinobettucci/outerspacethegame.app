/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.230, 14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 | docs/MOVEMENTS.md §21 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 | docs/MOVEMENTS.md §21 */
import { PROBE, roomCrewSize, type SkyPart } from '@atg/shared';
import * as T from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PROBE_HITS } from '../../../interior/useRoomSound';
import { buildTracker } from '../tracker';
import { Kit } from './kit';
import { CRADLE, FOLD, HULL, LAPS, lampsAt, PROBE_SCALE, RACK, roofOver, SPAN } from './probePlan';
import { openRoom } from './roomCheck';
import { stateLamps } from './probeWorks';
import { rooms } from './rooms';
import { sampleProbe } from './sampleRoom';
import { bringMark, contentSignature, pickMark } from './stage';
import { sourcesOf } from './standby';
import { SideView } from './view';

type Options = NonNullable<Parameters<typeof sampleProbe>[1]>;
const all = () => true, levels = [1, 2, 3] as const, LAMPS = ['missing', 'allowance', 'paused', 'running'];
const sceneOf = (level: number, options: Options = {}) => {
  const plan = sampleProbe(level, options), scene = openRoom(rooms.probe_pad.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person') };
};
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, options: Options) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type : v)))); return real.apply(this, a) as never; });
  });
  try { sceneOf(level, options); } finally { spies.forEach((s) => s.mockRestore()); }
  return lines;
}
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
const count = (o: T.Object3D) => { const m = new T.Matrix4(); let n = 0; for (let i = 0; i < (o as T.InstancedMesh).count; i++) { (o as T.InstancedMesh).getMatrixAt(i, m); if (m.getMaxScaleOnAxis() > 0) n++; } return n; };
const boxOf = (o: T.Object3D) => { o.updateWorldMatrix(true, true); return new T.Box3().setFromObject(o, true); };
/** What moves besides the crew: where each part is. */
const MACHINES = ['port wing', 'starboard wing', 'Probe trolley', 'Umbilical 1', 'Umbilical 2', 'Lens carriage', 'Left jaw', 'Right jaw'];
const poseOf = (root: T.Object3D, name: string) => { root.updateMatrixWorld(); return root.children.find((o) => o.name === name)?.matrixWorld.elements.map((v) => v.toFixed(4)).join(); };
const moving = (level: number, options: Options) => { const { root, tick } = sceneOf(level, options), before = MACHINES.map((n) => poseOf(root, n)); for (let i = 0; i < 13; i++) tick(0.1, all); return MACHINES.filter((n, i) => before[i] !== undefined && poseOf(root, n) !== before[i]); };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;

describe('inside the probe pad', () => {
  it.each(levels)('level %i: each object of the list is found and picked on every screen', (level) => {
    const { plan, marks, people } = sceneOf(level, { item: 'probe_cradle', ships: [1, 2, 3, 1] });
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    for (const id of ['cradle', 'starts', 'rack', 'bench', 'desk-shift', 'bulk-ore', 'bulk-silicon']) expect(marks.has(id), id).toBe(true);
    expect(marks.has('desk-level')).toBe(level < 3);
    const { room, start, narrow } = rooms.probe_pad.place(level), view = new SideView(room, start, narrow);
    for (const [w, h, aside] of screens) {
      view.aside = aside;
      const top = w === 601 ? 136 : 92;
      view.resize(w, h);
      for (const [id, mark] of marks) for (const [i, pin] of mark.pins.entries()) {
        expect(mark.boxes[i]!.containsPoint(pin), id + ' ' + i).toBe(true);
        view.home();
        bringMark(view, mark, pin, top);
        const s = view.shot(), k = s.distance / (s.distance - pin.z);
        const x = w / 2 + ((pin.x - s.x) * k * h) / s.tall, y = h / 2 - ((s.eye + (pin.y - s.eye) * k - s.middle) * h) / s.tall, where = `${id} ${i} at ${w} × ${h}`;
        expect(x, where).toBeGreaterThan(0); expect(x, where).toBeLessThan(w);
        expect(y, where).toBeLessThan(h); expect(y, where + ' below plate').toBeGreaterThanOrEqual(top - 1e-6);
        const origin = new T.Vector3(s.x, s.eye, s.distance);
        expect(pickMark(marks, new T.Ray(origin, pin.clone().sub(origin).normalize())), where).toBe(id);
      }
    }
  });
  it('keeps every option of the building that the first version of the room had, and gives each its place, whatever the state', () => {
    /** Its desks are there while the building serves or could, the chart and the starts while it stands. */
    const stands = ['cradle', 'starts'], desks = ['desk-shift', 'desk-level', 'bench'], one = ['probe-probe-0'], full = [...stands, ...desks];
    const states: [Options, string[]][] = [
      [{}, [...full, ...one]], [{ item: 'probe_cradle' }, [...full, ...one]], [{ ships: [] }, full], [{ ships: [1, 2, 3, 1] }, [...full, ...one, 'probe-probe-1', 'probe-probe-2', 'rack']],
      [{ built: 99 }, [...full, ...one]], [{ stock: { ore: 0, silicon: 0 } }, [...full, ...one]], [{ runPct: 0 }, [...full, ...one]], [{ workforce: 0 }, [...full, ...one]], [{ patch: { condition: { hp: 50, maxHp: 100 } } }, [...full, ...one]],
      [{ patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }, [...stands, ...one]], [{ active: false }, one], [{ patch: { status: 'constructing', upgradeTo: 3 } }, one],
    ];
    for (const level of levels) for (const [options, own] of states) {
      const { plan, marks } = sceneOf(level, options), name = `level ${level} ${JSON.stringify(options)}`;
      expect([...marks.keys()].sort(), name).toEqual([...own.filter((id) => level < 3 || id !== 'desk-level'), 'bulk-ore', 'bulk-silicon'].sort());
      expect(plan.objects.map((o) => o.id).sort(), name).toEqual([...marks.keys()].sort());
      for (const o of plan.objects) expect('action' in o && o.action, `${name} ${o.id}`).toBeTruthy();
    }
  });
  it('adds the optical bench at the second level and the coupling at the third, and changes nothing that was there', () => {
    const lines = levels.map((level) => drawn(level, { stock: { ore: 20, silicon: 12 } })), has = (name: string) => lines.map((l) => under(l, name) !== '');
    const kept = ['cradle', 'service tower', 'tower galleries', 'pad rails', 'pad trolley', 'flame trench', 'ramp kerb', 'cooler', 'probe trolley', 'umbilical', 'control desk', 'bench', 'probe rack', 'panel trestle', 'winch console'];
    for (const name of kept) { expect(has(name), name).toEqual([true, true, true]); expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1); }
    for (const name of ['optical bench', 'lens carriage']) expect(has(name), name).toEqual([false, true, true]);
    for (const name of ['coupling post', 'coupling jaw']) expect(has(name), name).toEqual([false, false, true]);
    for (const name of ['frost spheres']) expect(has(name), name).toEqual([false, true, true]);
    expect(has('umbilical mast')).toEqual([false, false, true]);
    // The second booster of the colony stands on the same table.
    const barrels = lines.map((l) => under(l, 'launch pad').split('\n').length); expect(barrels[1]!).toBeGreaterThan(barrels[0]!); expect(barrels[2]).toBe(barrels[1]);
  });
});

describe('the probe in the cradle', () => {
  it('is the model of the chart, bow up, at its size', () => {
    for (const level of levels) {
      const { root, part } = sceneOf(level), model = buildTracker(level); model.userData.pose(0, 1);
      const real = boxOf(model), size = real.getSize(new T.Vector3()).multiplyScalar(PROBE_SCALE), box = boxOf(part('probe body')); for (const n of ['port wing', 'starboard wing']) box.union(boxOf(part(n)));
      const here = box.getSize(new T.Vector3());
      expect(here.y).toBeCloseTo(size.x, 1); expect(here.x).toBeCloseTo(size.z, 1);
      expect(box.min.y).toBeGreaterThan(CRADLE.seat - 0.02); expect(box.min.y).toBeLessThan(CRADLE.seat + 0.1); expect(box.max.x - CRADLE.x).toBeCloseTo(SPAN, 0);
      expect(root.children.filter((o) => o.name === 'probe body')).toHaveLength(1);
      // Its lengths are those of the model.
      expect(HULL[level].long).toBeCloseTo({ 1: 1.2, 2: 1.45, 3: 1.65 }[level] * PROBE_SCALE);
    }
  });
  it('folds both wings to the back and opens them again, and never shows a part of a build', () => {
    const { root, tick, part } = sceneOf(3), tips = () => ['port wing', 'starboard wing'].map((n) => boxOf(part(n))), open = tips();
    let folded = 0;
    for (let i = 0; i < LAPS.wing * 10; i++) { tick(0.1, all); const [a, b] = tips(); expect(a!.max.x - CRADLE.x).toBeCloseTo(CRADLE.x - b!.min.x, 1); folded = Math.max(folded, open[0]!.min.z - a!.min.z); expect(a!.max.z).toBeLessThan(open[0]!.max.z + 0.05); }
    expect(folded).toBeGreaterThan(Math.sin(FOLD) * SPAN * 0.7);
    expect(root.children.filter((o) => ['probe body', 'port wing', 'starboard wing'].includes(o.name))).toHaveLength(3);
  });
  it('tests each kind that can be ordered, and only those', () => {
    const common = ['port wing', 'starboard wing', 'Probe trolley', 'Umbilical 1', 'Umbilical 2'];
    expect(moving(3, {})).toEqual([...common, 'Lens carriage', 'Left jaw', 'Right jaw']);
    expect(moving(3, { stock: { ore: 35, silicon: 20 } })).toEqual([...common, 'Lens carriage']);
    expect(moving(3, { stock: { ore: 15, silicon: 10 } })).toEqual(common);
    expect(moving(3, { built: 20 })).toEqual([]);
  });
  it('is empty as soon as nothing can be ordered, with its clamps open', () => {
    for (const options of [{ built: 99 }, { stock: { ore: 0, silicon: 0 } }, { runPct: 0 }, { workforce: 0 }] as Options[]) for (const name of ['probe body', 'port wing', 'starboard wing']) expect(sceneOf(2, options).named(name), JSON.stringify(options)).toEqual([]);
    expect(under(drawn(2, { built: 99 }), 'cradle')).not.toBe(under(drawn(2, {}), 'cradle'));
  });
});

describe('the readings of the pad', () => {
  it('keeps a socket for each start of the day and a lamp for each one left, without building anything', () => {
    const { root, part, read } = sceneOf(2), before = [...root.children], places = PROBE.startsPerDay.pad[1]; const shows = () => [count(part('Ramp sockets')), count(part('Ramp lamps'))];
    expect(shows()).toEqual([places, places]);
    expect(read!(sampleProbe(2, { built: 3 }))).toBe(true); expect(shows()).toEqual([places, places - 3]);
    read!(sampleProbe(2, { rate: 0.5, built: 1 })); expect(shows()).toEqual([5, 4]);
    read!(sampleProbe(2, { built: 99 })); expect(shows()).toEqual([places, 0]);
    expect(read!(sampleProbe(2, { built: 99 }))).toBe(false); expect(root.children).toEqual(before);
  });
  it('fills both gauges and frames in red the one that stops the pad', () => {
    const { root, part, read } = sceneOf(1), burns = () => ['Lamp ore', 'Lamp silicon'].map((n) => part(n).visible), high = (i: number) => part('Contents ' + i).scale.y;
    expect(burns()).toEqual([false, false]);
    read!(sampleProbe(1, { stock: { ore: 40, silicon: 30 } })); expect(high(1)).toBeCloseTo(40 / 75, 1); expect(high(2)).toBeCloseTo(30 / 50, 1); expect(burns()).toEqual([false, false]);
    read!(sampleProbe(1, { stock: { ore: 900, silicon: 3 } })); expect(burns()).toEqual([false, true]);
    read!(sampleProbe(1, { stock: { ore: 1, silicon: 900 } })); expect(burns()).toEqual([true, false]); expect(root).toBeDefined();
  });
  it.each([['running', {}], ['missing', { stock: { ore: 0, silicon: 0 } }], ['allowance', { built: 99 }], ['paused', { runPct: 0 }]] as [string, Options][])('burns one lamp on the console: %s', (state, options) => {
    const { part } = sceneOf(1, options); expect(LAMPS.filter((n) => part('Lamp ' + n).visible)).toEqual([state]);
  });
  it('gives each stop its own colour on the console: red, amber, blue, then green at work', () => {
    const inks: Record<string, T.Color> = {}; let last = new T.Color();
    const rod = vi.spyOn(Kit.prototype, 'rod').mockImplementation(function (this: Kit, _, ink) { last = new T.Color(ink as T.Color); return this; });
    try { stateLamps({ mesh: (_: Kit, name: string) => { inks[name] = last; return new T.Group(); } } as never, new T.Group()); } finally { rod.mockRestore(); }
    const [missing, allowance, paused, running] = LAMPS.map((n) => inks['Lamp ' + n]!) as [T.Color, T.Color, T.Color, T.Color];
    expect(missing.r).toBeGreaterThan(3 * Math.max(missing.g, missing.b)); expect(Math.min(allowance.r, allowance.g)).toBeGreaterThan(3 * allowance.b); expect(allowance.g).toBeGreaterThan(3 * missing.g);
    expect(paused.b).toBeGreaterThan(2 * paused.r); expect(running.g).toBeGreaterThan(Math.max(running.r, running.b));
  });
  it('puts the probes over this world on the rack, wings stowed, three at most', () => {
    expect(sceneOf(1, { ships: [] }).root.children.filter((o) => o.name.startsWith('Rack probe'))).toEqual([]);
    const { root, marks } = sceneOf(1, { ships: [3, 1, 2, 2, 2] }), held = root.children.filter((o) => o.name.startsWith('Rack probe'));
    expect(held).toHaveLength(3); expect(marks.has('rack')).toBe(true);
    held.forEach((o, i) => { const b = boxOf(o), s = b.getSize(new T.Vector3()); expect(b.getCenter(new T.Vector3()).x).toBeCloseTo(RACK.x[i]!, 0); expect(s.x).toBeLessThan(2 * RACK.side + 0.2); expect(s.y).toBeCloseTo(HULL[([3, 1, 2] as const)[i]!].long, 0); });
  });
  it('shows the article under way at its own size, and lights a lamp for each tenth that is done', () => {
    const { part, read, named } = sceneOf(1, { item: 'probe_cradle', done: 0.3 }), lamps = () => count(part('Bench lamps').children[0]!);
    expect(named('Article')).toHaveLength(1); expect(part('Article').scale.toArray()).toEqual([1, 1, 1]);
    expect(lamps()).toBe(3); read!(sampleProbe(1, { item: 'probe_cradle', done: 0.8 })); expect(lamps()).toBe(8);
    expect(sceneOf(1).named('Article')).toEqual([]);
  });
  it('works slower with a small crew, and never on a guess', () => {
    const turned = (rate: number) => { const { root, tick, part } = sceneOf(1, { rate }), at = part('Probe trolley').position.x; for (let i = 0; i < 10; i++) tick(0.1, all); expect(root).toBeDefined(); return Math.abs(part('Probe trolley').position.x - at); };
    expect(turned(0.4)).toBeLessThan(turned(1) * 0.6);
  });
});

describe('the stops', () => {
  const stops: [string, Options][] = [['a used allowance', { built: 99 }], ['no silicon', { stock: { ore: 900, silicon: 0 } }], ['paused', { runPct: 0 }]];
  it.each(stops)('%s: the crew under its lamps from the first look, every machine at rest, no key and no motor', (_, options) => {
    for (const level of levels) {
      const { root, people, tick, service, shafts, heard, plan, lamps, pools, glows, openings } = sceneOf(level, options), before = MACHINES.map((n) => poseOf(root, n));
      expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
      const light = sourcesOf({ lamps, pools, glows, openings, shafts, service }, { hall: 0, wait: 1 });
      expect(light.pools.length).toBe([7, 9, 11][level - 1]); expect(lampsAt(level)).toHaveLength(light.pools.length);
      for (const p of people()) expect(Math.min(...light.pools.map(({ at }) => Math.hypot(at.x - p.position.x, at.y - 2.4 - p.position.y, at.z - p.position.z))), `${p.position.x}`).toBeLessThan(3);
      const clips = new Set<string>();
      for (let i = 0; i < 100; i++) { tick(0.1, all); for (const v of heard!.voices) clips.add(v.clip); }
      expect([...clips].filter((c) => c !== 'room/talk')).toEqual([]);
      expect(MACHINES.map((n) => poseOf(root, n))).toEqual(before);
    }
  });
  it('lets the bench go on through a stop of the starts', () => {
    const { root, tick, heard } = sceneOf(1, { built: 99, item: 'probe_cradle' }), at = () => { root.updateMatrixWorld(); return root.children.filter((o) => o.name === 'Tool arm').map((o) => o.matrixWorld.elements.join()).join(); }, before = at(), clips = new Set<string>();
    for (let i = 0; i < 40; i++) { tick(0.1, all); for (const v of heard!.voices) clips.add(v.clip); }
    expect(at()).not.toBe(before); expect(clips).toContain('room/finish');
  });
  it.each([
    ['no crew', { workforce: 0 }], ['closed', { active: false }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, silent and empty: %s', (_, options) => {
    const { tick, heard, lamps, people, root, plan, service } = sceneOf(3, { item: 'probe_cradle', ...options }), pose = () => { root.updateMatrixWorld(true); const out: number[] = []; root.traverse((o) => { out.push(...o.matrixWorld.elements); }); return out.join(); }, before = pose();
    expect(people()).toEqual([]); expect(service).toBeUndefined();
    expect(['Yard', 'Sky', 'Launch pad', 'Service tower'].map((n) => root.children.filter((o) => o.name === n).length)).toEqual([1, 1, 1, 1]);
    expect(LAMPS.some((n) => root.children.find((o) => o.name === 'Lamp ' + n)!.visible)).toBe(false);
    // The lamps of a site burn alone.
    expect(lamps!.pools.every((p) => !p.power)).toBe(true); expect(lamps!.glows.filter((g) => g.power).length).toBe(['works', 'repair'].includes(plan.probe.state) ? 1 : 0);
    for (let i = 0; i < 60; i++) tick(0.1, all);
    expect(pose()).toBe(before); expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
  });
  it('tells each trouble apart at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }, { patch: { condition: { hp: 5, maxHp: 9 } } }, { built: 99 }, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, options).join('\n'))).size).toBe(troubles.length);
    expect(sceneOf(1, troubles[3]).named('Umbilical 1')).toEqual([]); expect(sceneOf(1).named('Umbilical 1')).toHaveLength(1);
  });
  it('builds the room again for another kind, and not for a start', () => {
    expect(contentSignature(sampleProbe(3, { stock: { ore: 35, silicon: 20 } }))).not.toBe(contentSignature(sampleProbe(3)));
    expect(contentSignature(sampleProbe(3, { built: 4 }))).toBe(contentSignature(sampleProbe(3)));
  });
});

describe('the sky of the world', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const part = (weather: SkyPart['weather'], strength = 1) => ({ weather, strength }) as SkyPart;
  const light = (root: T.Object3D) => ((root.children.find((o) => o.name === 'Sky') as T.Mesh).material as T.ShaderMaterial).uniforms.day!.value as number;
  it('has the hour of the colony and its stars', () => {
    const day = sceneOf(1, { sky: { height: 1, parts: [] } as never }), night = sceneOf(1, { sky: { height: -1, parts: [] } as never });
    expect(light(day.root)).toBe(1); expect(light(night.root)).toBe(0);
    expect(day.part('Stars').visible).toBe(false); expect(night.part('Stars').visible).toBe(true);
    // Both are there whoever serves, and no window or beam of a hall is left.
    expect(sceneOf(1, { workforce: 0, sky: { height: -1, parts: [] } as never }).part('Stars').visible).toBe(true); expect([...day.openings, ...day.shafts]).toEqual([]);
  });
  it.each(levels.flatMap((level) => ([['rain', 'rain'], ['blizzard', 'snow'], ['sandstorm', 'dust']] as const).map(([weather, kind]) => ({ level, weather, kind }))))('level $level: $weather falls in the open, never under a roof', ({ level, weather, kind }) => {
    const { part: own, tick, root } = sceneOf(level, { sky: { height: 1, parts: [part(weather as SkyPart['weather'])] } as never }), m = new T.Matrix4(), drops: T.InstancedMesh[] = [];
    root.traverse((o) => { if (o.name.startsWith('Fall ')) drops.push(o as T.InstancedMesh); });
    expect(own('Weather')).toBeDefined(); expect(drops.filter((o) => o.visible).map((o) => o.name)).toEqual(['Fall ' + kind]);
    const mesh = drops.find((o) => o.visible)!; let open = 0, onRoof = 0, lowest = Infinity;
    for (let i = 0; i < 16; i++) {
      tick(0.6, all);
      for (let j = 0; j < mesh.count; j++) {
        mesh.getMatrixAt(j, m);
        if (m.getMaxScaleOnAxis() < 0.01) continue;
        const [x, y, z] = [m.elements[12]!, m.elements[13]!, m.elements[14]!], roof = roofOver(level, x, z);
        if (roof === null) open++; else { lowest = Math.min(lowest, y - roof); onRoof++; }
      }
    }
    expect(lowest).toBeGreaterThan(0); expect(open).toBeGreaterThan(1000); expect(onRoof).toBeGreaterThan(150);
  });
  it('is dry on a clear day, and rains on over a pad that nobody serves', () => {
    const falls = (root: T.Object3D) => { const out: string[] = []; root.traverse((o) => { if (o.name.startsWith('Fall ') && o.visible) out.push(o.name); }); return out; };
    expect(falls(sceneOf(1).root)).toEqual([]);
    const { root, tick, people } = sceneOf(1, { workforce: 0, sky: { height: 1, parts: [part('thunderstorm')] } as never }); let rain: T.InstancedMesh | undefined;
    root.traverse((o) => { if (o.name === 'Fall rain') rain = o as T.InstancedMesh; });
    const at = () => Array.from(rain!.instanceMatrix.array.slice(0, 1600)).join(), before = at();
    expect(falls(root)).toEqual(['Fall rain']); expect(people()).toEqual([]); tick(0.1, all); expect(at()).not.toBe(before);
  });
  it('shows lightning as at most two soft pulses in a second, and none in a still picture', () => {
    const { root, tick } = sceneOf(1, { workforce: 0, sky: { height: -1, parts: [part('thunderstorm')] } as never });
    let now = 1_000_000; vi.spyOn(Date, 'now').mockImplementation(() => now);
    const rises: number[] = []; let was = light(root), up = false, most = 0;
    for (let i = 0; i < 4000; i++) { now += 50; tick(0.05, all); const v = light(root); most = Math.max(most, v); if (v > was + 1e-6 && !up) { rises.push(now); up = true; } else if (v < was - 1e-6) up = false; was = v; }
    expect(most).toBeGreaterThan(0.2);
    for (let i = 2; i < rises.length; i++) expect(rises[i]! - rises[i - 2]!).toBeGreaterThan(1000);
    const still = light(root); now += 5000; tick(0, all); expect(light(root)).toBe(still);
  });
});

describe('the sound of the pad', () => {
  const listen = (level: number, seconds: number, options: Options = {}) => {
    const { heard, tick } = sceneOf(level, options), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThan(0.5); } for (const s of heard!.strikes) hits.add(s.hit); }
    return { clips: [...clips].sort(), hits: [...hits].sort() };
  };
  it('has steps, cases, keys, two people who talk and the quiet machines of the tests; the tool of the bench only at work', () => {
    const calm = listen(3, 60); expect(calm.clips).toEqual(['room/keys', 'room/talk', 'sampler', 'slide', 'vent']); expect(calm.hits).toEqual([...PROBE_HITS].sort());
    expect(listen(1, 20, { item: 'probe_cradle' }).clips).toContain('room/finish'); expect(listen(2, 20).clips).not.toContain('slide');
  });
});
