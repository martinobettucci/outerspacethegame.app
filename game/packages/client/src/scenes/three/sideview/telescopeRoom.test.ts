/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.224, 14.237 | docs/ANIMATION.md §33 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.224, 14.237 | docs/ANIMATION.md §33 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { telescopeRangePc } from '@atg/shared';
import * as T from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { TELESCOPE_HITS } from '../../../interior/useRoomSound';
import { TELESCOPE_TURN } from '../architecture/telescope';
import { Kit } from './kit';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { charted, sampleChart, sampleTelescope } from './sampleRoom';
import { bringMark, contentSignature, pickMark } from './stage';
import { swingAt } from './telescopeMount';
import { mirrorOver, MOUNT, PITCH, roofOver, SIDE_DISHES, SWEEP, TABLE } from './telescopePlan';
import { namesOf, scaleOf, sizeOf, skyTable } from './telescopeTable';
import { SideView } from './view';

type Options = NonNullable<Parameters<typeof sampleTelescope>[1]>;
const all = () => true, levels = [1, 2, 3] as const, hurt = { patch: { condition: { hp: 50, maxHp: 100 } } };
const sceneOf = (level: number, options: Options = {}) => {
  const plan = sampleTelescope(level, options), scene = openRoom(rooms.telescope.build, plan);
  scene.tick(0, all);
  const named = (name: string) => { const out: T.Object3D[] = []; scene.root.traverse((o) => { if (o.name === name) out.push(o); }); return out; };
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
/** What is drawn under one name. */
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
const worldsOf = (root: T.Object3D) => { const out: string[] = []; root.traverse((o) => { if (o.name.startsWith('World ')) out.push(o.name.slice(6)); }); return out.sort(); };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;

describe('inside the telescope', () => {
  it.each(levels)('level %i: each object of the list is found and picked on every screen', (level) => {
    const { plan, marks, people } = sceneOf(level);
    expect(people()).toHaveLength(crewShown(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    const { room, start, narrow } = rooms.telescope.place(level), view = new SideView(room, start, narrow);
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
        expect(x, where).toBeGreaterThan(0);
        expect(x, where).toBeLessThan(w);
        expect(y, where).toBeLessThan(h);
        expect(y, where + ' below plate').toBeGreaterThanOrEqual(top - 1e-6);
        const origin = new T.Vector3(s.x, s.eye, s.distance);
        expect(pickMark(marks, new T.Ray(origin, pin.clone().sub(origin).normalize())), where).toBe(id);
      }
    }
  });
  it('adds instruments with each level, and changes nothing of those that were there', () => {
    const lines = levels.map((level) => drawn(level, {})), has = (name: string) => lines.map((l) => under(l, name) !== '');
    for (const name of ['plotting table', 'plotting desk left', 'pointing desk', 'light table', 'plate shelves']) { expect(has(name), name).toEqual([true, true, true]); expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1); }
    for (const name of ['comparison desk', 'weather desk', 'comparison dish 1']) expect(has(name), name).toEqual([false, true, true]);
    for (const name of ['phase column', 'comparison dish 2']) expect(has(name), name).toEqual([false, false, true]);
  });
  it('gives a place to every option of the building, whatever its state', () => {
    for (const level of levels) for (const options of [{}, hurt, { item: '' }, { chart: null }, { workforce: 0 }, { active: false }, { workforce: 1, rate: 0.01 }, { patch: { status: 'constructing', upgradeTo: 3 } }] as Options[]) {
      const { plan, marks } = sceneOf(level, options);
      expect([...marks.keys()].sort(), `level ${level} ${JSON.stringify(options)}`).toEqual(plan.objects.map((o) => o.id).sort());
    }
  });
  it('tilts the bowl, slides the receiver and turns the comparison dishes, inside what the model allows', () => {
    const { part, tick } = sceneOf(3), bowl = part('Bowl'), feed = part('Receiver'), seen = { tilt: 0, slide: 0 }, sides = [part('Side dish 1'), part('Side dish 2')];
    for (let i = 1; i <= 240; i++) {
      tick(0.1, all);
      const tilt = 2 * Math.acos(Math.min(1, Math.abs(bowl.quaternion.w))); seen.tilt = Math.max(seen.tilt, tilt); seen.slide = Math.max(seen.slide, feed.position.length());
      sides.forEach((o, k) => { expect(o.rotation.y).toBeCloseTo(SIDE_DISHES[k]!.yaw + swingAt(k, i / 10), 4); });
    }
    expect(seen.tilt).toBeCloseTo(PITCH, 3); expect(seen.slide).toBeGreaterThan(0.05);
  });
  it('turns the dish as the one of the colony, and only while somebody serves', () => {
    const { part, tick } = sceneOf(1), rotor = part('Great dish');
    expect([rotor.position.x, rotor.position.z]).toEqual([MOUNT.x, MOUNT.z]);
    for (let i = 0; i < 50; i++) { const was = rotor.rotation.y; tick(0.1, all); expect(rotor.rotation.y - was).toBeCloseTo(0.1 * TELESCOPE_TURN, 6); }
  });
});

describe('the plotting table', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  /** The table alone, with a pen that keeps the words it writes. */
  const table = () => {
    const words: string[] = [], pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 0.06 }) : name === 'fillText' ? (s: string) => { words.push(s); } : () => ({ addColorStop: () => undefined })), set: () => true });
    vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
    return { words, ...skyTable(new T.Group()) };
  };
  it.each(levels)('level %i: holds the worlds of the chart within the range, and no other', (level) => {
    const { root, plan } = sceneOf(level), range = telescopeRangePc(level), chart = sampleChart();
    expect(plan.telescope!.range).toBeGreaterThan(0.9 * range);
    expect(worldsOf(root)).toEqual(chart.bodies.filter((b) => Math.hypot(b.x - 400, b.y - 300) <= plan.telescope!.range).map((b) => b.id).sort());
  });
  it('loses its far worlds as the crew gets short, and is dark with nobody', () => {
    const full = worldsOf(sceneOf(2).root), short = worldsOf(sceneOf(2, { workforce: 40, rate: 0.4 }).root);
    expect(short.length).toBeLessThan(full.length);
    for (const id of short) expect(full).toContain(id);
    const none = sceneOf(2, { workforce: 0 });
    expect(worldsOf(none.root)).toEqual([]); expect(none.part('Sky table').visible).toBe(false);
  });
  it('puts each world at its place, inside the rim', () => {
    const { root, plan } = sceneOf(3), { reach } = plan.telescope!, k = scaleOf({ reach });
    for (const { body, x, y } of plan.telescope!.table!.bodies) {
      const at = root.getObjectByName('World ' + body.id)!.position;
      expect([at.x, at.z]).toEqual([x * k, y * k]);
      expect(Math.hypot(at.x, at.z)).toBeLessThan(TABLE.radius);
    }
    expect(sizeOf(660)).toBeLessThan(sizeOf(60));
  });
  it('writes the names of the chart and nothing else: no number, no word about what is hidden', () => {
    const { words, read } = table(), { telescope } = sampleTelescope(2);
    expect(read(telescope!)).toBe(true);
    const names = telescope!.table!.bodies.map((b) => b.body.name);
    expect(words.length).toBeGreaterThan(names.length / 2);
    for (const word of words) expect(names).toContain(word);
    expect(read(telescope!)).toBe(false);
  });
  it('writes no name over another name or another world', () => {
    const spots = Array.from({ length: 30 }, (_, i) => ({ x: ((i * 37) % 29) / 12 - 1.2, y: ((i * 53) % 31) / 13 - 1.2, r: 0.05, name: 'Long name ' + i })), wide = (s: string) => s.length * 0.06, at = namesOf(spots, wide);
    const boxes = at.flatMap((p, i) => (p ? [{ ...p, w: wide(spots[i]!.name) }] : []));
    expect(boxes.length).toBeGreaterThan(3);
    boxes.forEach((a, i) => { boxes.slice(i + 1).forEach((b) => { expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= 0.12).toBe(true); }); });
  });
  it('follows the chart, the hour and the weather, and builds nothing again', () => {
    const { root, read, plan, people, part } = sceneOf(1), before = [...root.children], crew = people();
    expect(read!(plan)).toBe(false);
    const next = sampleTelescope(1, { chart: sampleChart({ bodies: [...sampleChart().bodies, charted('new', 40, 90, { name: 'Dawn' })] }), outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } } });
    expect(contentSignature(next)).toBe(contentSignature(plan));
    const day = () => ((part('Sky') as T.Mesh).material as T.ShaderMaterial).uniforms.day!.value as number, light = day();
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
    expect(read!(next)).toBe(true);
    expect(worldsOf(root)).toContain('new');
    expect(part('Fall rain').visible).toBe(true); expect(part('Stars').visible).toBe(false); expect(day()).toBeLessThan(light);
    expect(people()).toEqual(crew); expect(root.children).toEqual(before);
    read!(sampleTelescope(1, { outside: { daylight: 0, fall: null } }));
    expect(part('Fall rain').visible).toBe(false); expect(part('Stars').visible).toBe(true); expect(worldsOf(root)).not.toContain('new');
  });
});

describe('the weather', () => {
  it.each(levels.flatMap((level) => (['rain', 'snow', 'dust'] as const).map((kind) => ({ level, kind }))))('level $level: $kind falls in the open, never under a roof nor under the bowl', ({ level, kind }) => {
    const { part, tick } = sceneOf(level, { outside: { daylight: 0.6, fall: { kind, strength: 1 } } }), drops = part('Fall ' + kind) as T.InstancedMesh, rotor = part('Great dish'), bowl = part('Bowl'), m = new T.Matrix4(), axle = new T.Vector3();
    let open = 0, onRoof = 0;
    for (let i = 0; i < 40; i++) {
      tick(0.25, all);
      const angle = 2 * Math.atan2(axle.set(bowl.quaternion.x, bowl.quaternion.y, bowl.quaternion.z).length(), bowl.quaternion.w), sign = Math.sign(Math.sin((Math.PI * (i + 1) * 0.25) / 10)) || 1;
      for (let j = 0; j < drops.count; j++) {
        drops.getMatrixAt(j, m);
        if (m.getMaxScaleOnAxis() < 0.01) continue;
        const [x, y, z] = [m.elements[12]!, m.elements[13]!, m.elements[14]!], roof = roofOver(level, x, z), dx = x - MOUNT.x, dz = z - MOUNT.z;
        if (roof !== null) { expect(y).toBeGreaterThan(roof); onRoof++; } else if (Math.hypot(dx, dz) < SWEEP.radius) { const over = mirrorOver(dx, dz, rotor.rotation.y, sign * angle); if (over !== null) expect(y).toBeGreaterThan(over - 0.05); }
        else open++;
      }
    }
    expect(open).toBeGreaterThan(2000); expect(onRoof).toBeGreaterThan(500);
  });
});

describe('the bench', () => {
  it('holds the article of the order, and its arm works only while the order advances', () => {
    const travel = (options: Options) => { const { tick, part, named } = sceneOf(1, options), arm = part('Tool arm'), pose = () => { arm.updateMatrixWorld(true); const out: number[] = []; arm.traverse((o) => { out.push(...o.matrixWorld.elements); }); return out; }, was = pose(); for (let i = 0; i < 60; i++) tick(0.1, all); const now = pose(); return { articles: named('Article').length, moved: Math.max(...now.map((v, i) => Math.abs(v - was[i]!))) }; };
    expect(travel({})).toEqual({ articles: 1, moved: expect.closeTo(0.4, 0) }); expect(travel({}).moved).toBeGreaterThan(0.02);
    expect(travel({ order: 'paused' })).toEqual({ articles: 1, moved: 0 });
    expect(travel({ item: '' })).toEqual({ articles: 0, moved: 0 });
  });
});

describe('a telescope that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['closed', { active: false }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, unlit, silent and empty under its own sky: %s', (_, options) => {
    const { tick, heard, lamps, shafts, openings, people, named, root } = sceneOf(3, options), pose = () => { root.updateMatrixWorld(true); const out: number[] = []; root.traverse((o) => { out.push(...o.matrixWorld.elements); }); return out.join(); }, before = pose();
    expect([...people(), ...worldsOf(root)]).toEqual([]);
    expect([named('Yard').length, named('Sky').length, named('Great dish').length]).toEqual([1, 1, 1]);
    expect(lamps!.pools.length).toBeGreaterThan(3); expect([...lamps!.pools, ...lamps!.glows].every((g) => !g.power)).toBe(true);
    expect([...shafts, ...openings]).toEqual([]);
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(pose()).toBe(before);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
  });
  it('still has its rain, its night and its stars', () => {
    const wet = sceneOf(1, { workforce: 0, outside: { daylight: 0.5, fall: { kind: 'rain', strength: 1 } } }), drops = wet.part('Fall rain') as T.InstancedMesh, at = () => Array.from(drops.instanceMatrix.array.slice(0, 1600)).join(), was = at();
    expect(drops.visible).toBe(true); wet.tick(0.3, all); expect(at()).not.toBe(was);
    expect(sceneOf(1, { workforce: 0, outside: { daylight: 0, fall: null } }).part('Stars').visible).toBe(true);
  });
  it('is told apart from each other trouble at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }, hurt, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, options).join('\n'))).size).toBe(troubles.length);
  });
  it('misses a petal of the dish as long as one lies behind the barrier', () => {
    const count = (options: Options) => { const l = drawn(1, options); return [l.filter((x) => x.startsWith('part["loose petal"')).length, under(l, 'loose petal') === '']; };
    expect(count({})).toEqual([0, true]); expect(count(hurt)).toEqual([1, false]);
  });
});

describe('the sound of the telescope', () => {
  it('is quiet: the turn of the dish, the bench, steps, treads and a case', () => {
    const { heard, tick } = sceneOf(1), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < 1500; i++) { tick(0.1, all); for (const v of heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThan(0.45); } for (const s of heard!.strikes) hits.add(s.hit); }
    expect(clips).toContain('slide'); expect(clips).toContain('room/finish');
    expect([...hits].sort()).toEqual([...TELESCOPE_HITS].sort());
  });
  it('changes side with the view', () => {
    const { room, start, narrow } = rooms.telescope.place(1), view = new SideView(room, start, narrow);
    view.resize(1440, 780);
    const at = [MOUNT.x, MOUNT.deck, MOUNT.z] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
