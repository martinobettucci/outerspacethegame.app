/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { ALL_GEAR_KEYS, GEAR, roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { WORKSHOP_HITS } from '../../../interior/useRoomSound';
import { buildGear } from '../props';
import { Kit } from './kit';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleWorkshop } from './sampleRoom';
import { sourcesOf } from './standby';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';
import { bars, BENCH, benchesAt, CARRY, COUCH, couchesAt, lampsAt, shelved, shownOf } from './workshopPlan';

type Options = Parameters<typeof sampleWorkshop>[2];
const all = () => true, levels = [1, 2, 3] as const, none = { order: 0, overhauls: 0, recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } };
const apart = { ...none, recycle: { order: 9, today: { worn: 2, inService: 1 }, posts: 0 } }, overhaul = { ...none, overhauls: 3 }, fresh = { ...none, order: 60 };
const sceneOf = (level: number, pace: number, options: Options = {}) => {
  const plan = sampleWorkshop(level, pace, options), scene = openRoom(rooms.workshop.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person') };
};
/** The places of everything that a machine moves. */
const pose = (root: T.Object3D) => root.children.flatMap((o) => {
  const copies = o instanceof T.InstancedMesh;
  return copies || /^(Care arm|Tool arm|Hood|Trolley|Rope|Hook)/.test(o.name) ? [[o.name, ...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), ...(copies ? Array.from((o.instanceMatrix.array as Float32Array).slice(0, 320)) : [])].join(' ')] : [];
});
const burning = (root: T.Object3D) => root.children.filter((o) => /^(Lamp|Light) /.test(o.name) && o.visible).map((o) => o.name).sort().join();
/** How many pieces a draw shows now. */
const count = (o: T.Object3D) => { const m = o as T.InstancedMesh; let n = 0; for (let i = 0; i < m.count; i++) if (Math.abs((m.instanceMatrix.array as Float32Array)[i * 16]!) > 0.5) n++; return n; };
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, options: Options, pace = 0.5) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type : v)))); return real.apply(this, a) as never; });
  });
  let lamps = '';
  try { lamps = burning(sceneOf(level, pace, options).root); } finally { spies.forEach((s) => s.mockRestore()); }
  return [...lines, lamps];
}
/** What is drawn under one name. */
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;

describe('inside the workshop', () => {
  it.each(levels)('level %i: each object of the list is found and picked on every screen', (level) => {
    const { plan, marks, people } = sceneOf(level, 1);
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    const { room, start, narrow } = rooms.workshop.place(level), view = new SideView(room, start, narrow);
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
  it('adds a couch at each level, the benches and the crane at the second, the walk and the mint tank at the third', () => {
    const lines = levels.map((level) => drawn(level, { shop: fresh })), has = (name: string) => lines.map((l) => under(l, name) !== '');
    expect(has('couch 1')).toEqual([true, true, true]);
    expect(has('couch 2')).toEqual([false, true, true]);
    expect(has('couch 3')).toEqual([false, false, true]);
    expect(has('crane frame')).toEqual([false, true, true]);
    expect(has('bench 3')).toEqual([false, false, true]);
    for (const name of ['catwalk', 'lime tank', 'mint tank']) expect(has(name), name).toEqual([false, false, true]);
    // The furniture of a level is the same at the next one: never bigger.
    for (const name of ['couch 1', 'console couch 1', 'arm post 1', 'steel rack', 'cell shelf', 'silo 1']) expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1);
  });
  it('lays one whole body on each couch that has a job, and none on the others', () => {
    for (const level of levels) {
      const { named } = sceneOf(level, 1), sleepers = named('Sleeper');
      expect(sleepers.map((s) => Math.round(s.position.x - couchesAt(level)[sleepers.indexOf(s)]!))).toEqual(levels.slice(0, level).map(() => 1));
      for (const s of sleepers) { expect(s.position.z).toBe(COUCH.z); let skins = 0; s.traverse((o) => { if (o instanceof T.SkinnedMesh) skins++; }); expect(skins).toBe(1); }
    }
    expect(sceneOf(3, 1, { shop: none }).named('Sleeper')).toHaveLength(0);
    expect(sceneOf(3, 0, { shop: { ...fresh, hold: 'steel_l' }, stock: { steel_l: 0 } }).named('Sleeper')).toHaveLength(3);
  });
  it('keeps every body still while the arms work', () => {
    const { named, tick } = sceneOf(3, 1), at = () => named('Sleeper').map((s) => { s.updateMatrixWorld(true); const out: number[] = []; s.traverse((o) => { out.push(...o.matrixWorld.elements); }); return out.join(); });
    const before = at();
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(at()).toEqual(before);
  });
  it('puts each article on its bench in its own shape and at its own size, and nothing on a free bench', () => {
    const keys = ALL_GEAR_KEYS.filter((k) => GEAR[k]!.fabricator === 'workshop'), size = (o: T.Object3D) => new T.Box3().setFromObject(o).getSize(new T.Vector3()).toArray().map((v) => +v.toFixed(3));
    const shapes = new Set<string>();
    for (const key of keys) {
      const { named, root } = sceneOf(3, 1, { shop: none, items: [key] });
      root.updateMatrixWorld(true);
      const [article, ...others] = [1, 2, 3].flatMap((n) => named('Article ' + n)), box = new T.Box3().setFromObject(article!);
      expect(others, key).toEqual([]);
      expect(size(article!), key).toEqual(size(buildGear(key)));
      expect(box.min.y, key).toBeCloseTo(BENCH.top, 1);
      expect(Math.abs((box.min.x + box.max.x) / 2 - benchesAt(3)[0]!), key).toBeLessThan(0.1);
      let points = ''; article!.traverse((o) => { if (o instanceof T.Mesh) { const p = o.geometry.getAttribute('position').array as Float32Array; let sum = 0; for (let i = 0; i < p.length; i++) sum += p[i]! * ((i % 7) + 1); points += p.length + ':' + sum.toFixed(2) + ' '; } });
      shapes.add(points);
    }
    expect(shapes.size).toBe(keys.length);
  }, 60_000);
});

describe('the workshop follows the readings', () => {
  it('shows the three stocks in their racks and silo, and builds nothing', () => {
    const { root, named, read, plan, tick, people } = sceneOf(2, 1), before = [...root.children], crew = people(), shown = (name: string) => named(name)[0]!.userData.shown as number;
    for (let i = 0; i < 40; i++) tick(0.1, all);
    expect(read!(plan)).toBe(false);
    for (const stock of [{ steel_l: 1e5, silicon: 1e5, fuel_cells: 1e5 }, { steel_l: 0.5, silicon: 0.2, fuel_cells: 0.3 }, { steel_l: 0, silicon: 0, fuel_cells: 0 }]) {
      const next = sampleWorkshop(2, 1, { stock }), { feeds } = next.workshop!;
      expect(contentSignature(next)).toBe(contentSignature(plan));
      expect(read!(next)).toBe(true);
      expect(shown('Steel bars')).toBe(shownOf(feeds[0]!.share, bars.length));
      expect(shown('Fuel cells')).toBe(shownOf(feeds[2]!.share, shelved.length));
    }
    expect([shown('Steel bars'), shown('Fuel cells')]).toEqual([0, 0]);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('puts the shell on, or takes it off, one piece at a time, in as much time as the pace asks', () => {
    const run = (shop: object, pace: number, seconds: number) => { const { part, tick } = sceneOf(1, pace, { shop }), seen: number[] = []; for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); const n = count(part('Plates')) + count(part('Boards')); if (n !== seen.at(-1)) seen.push(n); } return seen; };
    const steps = (list: number[]) => list.slice(1).map((n, i) => n - list[i]!);
    // A whole lap: the hood hides the only change of more than one piece.
    const up = run(fresh, 1, 130), down = run(apart, 1, 130);
    expect(steps(up).filter((d) => d > 0).every((d) => d === 1)).toBe(true);
    expect(up).toContain(8); expect(Math.min(...up)).toBe(0);
    expect(steps(down).filter((d) => d < 0).every((d) => d === -1)).toBe(true);
    expect(Math.min(...down)).toBe(0); expect(down).toContain(8);
    expect(run(fresh, 0.25, 130).length).toBeLessThan(up.length / 2);
    // An overhaul keeps the shell on and changes three places of it.
    const parts = run(overhaul, 1, 60);
    expect(Math.min(...parts)).toBe(5); expect(Math.max(...parts)).toBe(8);
  });
  it('lights only the places where something goes on, and names a missing good by its frame', () => {
    const { root, read, tick, glows } = sceneOf(2, 1, { shop: fresh }), before = [...root.children], lit = () => glows.slice(-4).map((g) => g.power > 0);
    expect(burning(root)).toBe('Lamp running,Light bench 1,Light bench 2,Light couch 1,Light couch 2');
    expect(lit()).toEqual([true, true, true, true]);
    const go = (pace: number, options: Options) => { read!(sampleWorkshop(2, pace, options)); tick(0.1, all); return burning(root); };
    // The order of Forged waits for silicon: its couches go dark while the benches go on.
    expect(go(1, { shop: { ...fresh, hold: 'silicon' }, stock: { silicon: 0 } })).toBe('Lamp missing,Lamp silicon,Light bench 1,Light bench 2');
    expect(lit()).toEqual([false, false, true, true]);
    expect(go(0, { shop: { ...fresh, hold: 'steel_l' }, stock: { steel_l: 0 } })).toBe('Lamp missing,Lamp steel_l');
    expect(go(0, { shop: { ...fresh, hold: 'fuel_cells' }, stock: { fuel_cells: 0 } })).toBe('Lamp fuel_cells,Lamp missing');
    expect(go(0, { shop: { ...fresh, hold: 'room' }, status: 'suspended' })).toBe('Lamp full');
    expect(go(0, { shop: { ...fresh }, status: 'suspended' })).toBe('Lamp paused');
    expect(go(1, { shop: fresh })).toBe('Lamp running,Light bench 1,Light bench 2,Light couch 1,Light couch 2');
    expect(root.children).toEqual(before);
    expect(burning(sceneOf(2, 1, { workforce: 0 }).root)).toBe('');
    // Nothing asked for: no lens burns.
    expect(burning(sceneOf(2, 0, { shop: none, items: [] }).root)).toBe('');
  });
  it('moves the crane only for the benches', () => {
    const way = (options: Options) => { const { part, tick } = sceneOf(2, 1, options); let far = 0, was = part('Trolley').position.x; for (let i = 0; i < 300; i++) { tick(0.1, () => false); far += Math.abs(part('Trolley').position.x - was); was = part('Trolley').position.x; } return far; };
    expect(way({})).toBeGreaterThan(4);
    expect(way({ items: [] })).toBe(0);
  });
  it('never shows a spark or a flash over a body: nothing falls from the arms of the couches', () => {
    const { root, tick } = sceneOf(1, 1);
    for (let i = 0; i < 600; i++) tick(0.1, all);
    expect(root.children.filter((o) => o instanceof T.InstancedMesh).map((o) => o.name).filter((n) => n !== 'Plates' && n !== 'Boards')).toEqual([]);
    // Whatever changes its light does so on a reading, never on the clock.
    const { root: hall, tick: go } = sceneOf(3, 1), before = burning(hall);
    for (let i = 0; i < 300; i++) { go(0.1, all); expect(burning(hall)).toBe(before); }
  });
});

describe('the workshop while it stands', () => {
  const lampOf = (p: T.Object3D, level: number) => { const { front, back } = lampsAt(level), rear = p.position.z < -9; return Math.min(...(rear ? [back] : front).map((l) => Math.abs(p.position.x - l.x))); };
  const stops: [string, Options][] = [['room', { shop: { ...fresh, hold: 'room' }, items: [] }], ['missing', { shop: { ...fresh, hold: 'silicon' }, stock: { silicon: 0 } }], ['suspended', { shop: none, status: 'suspended' }], ['idle', { shop: none, items: [] }]];
  it.each(stops)('%s from the first look: the crew under its lamps, every machine at rest', (state, options) => {
    for (const level of state === 'suspended' ? [2, 3] : [1, 3]) {
      const { root, people, tick, service, shafts, plan, heard, named: _, part: __, ...rest } = sceneOf(level, 0, options), before = pose(root);
      expect(plan.workshop!.state).toBe(state);
      const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
      expect(light.pools).toHaveLength(lampsAt(level).front.length + 1);
      expect(light.openings).toEqual([]);
      for (const p of people()) expect(lampOf(p, level)).toBeLessThan(6.5);
      for (let i = 0; i < 200; i++) { tick(0.1, all); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
      expect(pose(root)).toEqual(before);
    }
  });
  it('gathers everybody and sends them back, with the same people, bodies and models', () => {
    const { root, read, tick, people } = sceneOf(2, 1), before = [...root.children], crew = people();
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(read!(sampleWorkshop(2, 0))).toBe(true);
    const front = () => people().filter((p) => p.position.z > -9);
    let seconds = 0;
    while (Math.min(...front().map((p) => p.position.z)) < -2.6 && seconds < 120) { tick(0.1, all); seconds += 0.1; }
    expect(seconds).toBeLessThan(60);
    expect(read!(sampleWorkshop(2, 1))).toBe(true);
    for (let i = 0; i < 400; i++) tick(0.1, all);
    expect(Math.min(...front().map((p) => p.position.z))).toBeLessThan(-4);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('is there at once, both ways, when nothing may move', () => {
    const { root, read, tick, people } = sceneOf(3, 1);
    expect(read!(sampleWorkshop(3, 0), true)).toBe(true);
    tick(0, all);
    const rest = pose(root);
    for (const p of people()) expect(lampOf(p, 3)).toBeLessThan(6.5);
    for (let i = 0; i < 50; i++) tick(0.1, all);
    expect(pose(root)).toEqual(rest);
    expect(read!(sampleWorkshop(3, 1), true)).toBe(true);
    tick(0, all);
    expect(Math.min(...people().filter((p) => p.position.z > -9).map((p) => p.position.z))).toBeLessThan(-4);
  });
});

describe('a workshop that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark, silent and empty: %s', (_, options) => {
    const { root, tick, heard, shafts, glows, openings, people, named, part } = sceneOf(2, 1, options), before = pose(root);
    expect([...people(), ...named('Sleeper'), ...named('Article 1')]).toEqual([]);
    expect(shafts.every((s) => !s.power) && glows.every((g) => !g.power)).toBe(true);
    expect(openings).toEqual([]);
    for (let i = 0; i < 200; i++) tick(0.1, all);
    expect(pose(root)).toEqual(before);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
    expect(part('Steel bars').userData.shown).toBeGreaterThan(0);
  });
  it('is told apart from each other trouble at first sight', () => {
    const troubles: [Options, number?][] = [[{}], [{ patch: { status: 'constructing', upgradeTo: 2 } }], [{ patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], [{ patch: { condition: { hp: 5, maxHp: 9 } } }],
      [{ shop: { ...fresh, hold: 'silicon' }, stock: { silicon: 0 } }, 0], [{ shop: { ...fresh, hold: 'steel_l' }, stock: { steel_l: 0 } }, 0], [{ shop: { ...fresh, hold: 'room' } }, 0], [{ shop: fresh, planet: { machining: [] } }, 0], [{ shop: none, items: [] }, 0], [{ workforce: 0 }]];
    expect(new Set(troubles.map(([options, pace]) => drawn(1, options, pace).join('\n'))).size).toBe(troubles.length);
  });
});

describe('the sound of the workshop', () => {
  const listen = (level: number, options: Options, seconds: number) => {
    const { heard, tick } = sceneOf(level, 1, options), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) {
      tick(0.1, all);
      for (const v of heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThan(0.5); if (v.id.startsWith('couch 0')) expect(v.at[1]).toBeLessThan(CARRY + 0.1); }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    return { clips, hits };
  };
  it('comes from the soft arms of the couch and from the crew, with no saw, drill or arc near a body', () => {
    const { clips, hits } = listen(1, {}, 130);
    expect(clips).toContain('room/servo');
    for (const clip of ['saw', 'drill', 'arc', 'gate', 'crusher', 'room/crane']) expect(clips, clip).not.toContain(clip);
    for (const hit of ['coupling', 'clip', 'hood', 'step', 'lift', 'case']) expect(hits, hit).toContain(hit);
    // The page loads these recordings and no other: one that is missing there would be silent.
    for (const hit of hits) expect(WORKSHOP_HITS, hit).toContain(hit);
  });
  it('lays parts in bins only when taking a body apart', () => {
    const { hits } = listen(1, { shop: apart }, 45);
    expect(hits).toContain('bin');
    expect(hits).not.toContain('clip');
  });
  it('adds the benches and the crane where they are', () => {
    const { clips, hits } = listen(3, {}, 60);
    for (const clip of ['room/finish', 'room/crane', 'room/hoist']) expect(clips, clip).toContain(clip);
    expect(hits).toContain('hook');
    for (const hit of hits) expect(WORKSHOP_HITS, hit).toContain(hit);
  });
  it('winds down when the workshop stops, and changes side with the view', () => {
    const { heard, tick, read } = sceneOf(1, 1), run = (seconds: number) => { const clips = new Set<string>(); for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) clips.add(v.clip); } return clips; };
    expect(run(20)).toContain('room/servo');
    read!(sampleWorkshop(1, 0));
    run(6);
    expect(run(60)).not.toContain('room/servo');
    expect([...run(20)]).toEqual([]);
    const { room, start, narrow } = rooms.workshop.place(1), view = new SideView(room, start, narrow);
    view.resize(1440, 780);
    const at = [couchesAt(1)[0]!, 2, COUCH.z] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
