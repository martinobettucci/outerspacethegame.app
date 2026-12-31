/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Kit } from './kit';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleWater } from './sampleRoom';
import { sourcesOf } from './standby';
import { bringMark, pickMark } from './stage';
import { SideView } from './view';
import { ALOFT, BAY, CANAL, canalShare, cappedAt, DESK, NETS, PUMPS, REAR, SERVICE, tanksAt, WALK } from './waterPlan';

type Options = Parameters<typeof sampleWater>[2];
const sceneOf = (level: number, pace: number, options: Options = {}) => {
  const plan = sampleWater(level, pace, options), scene = openRoom(rooms.waterworks.build, plan);
  scene.tick(0, () => true);
  const part = (name: string) => scene.root.getObjectByName(name)!;
  return { ...scene, plan, part, people: () => scene.root.children.filter((o) => o.name === 'Person') };
};
/** The places of everything that a machine moves. */
const machines = ['Rotor', 'Stirrer', 'Sampling bridge', 'Probe', 'Loading pipe', 'Cabin needle', 'Meter needle', 'Valve wheel', 'Rake', 'Lance', 'Water'];
const pose = (root: T.Object3D) => root.children.filter((o) => machines.includes(o.name)).map((o) => [o.name, ...o.position.toArray(), ...o.quaternion.toArray(),
  ...(o instanceof T.InstancedMesh ? Array.from({ length: Math.min(o.count, 10) }, (_, i) => Array.from(o.instanceMatrix.array as Float32Array).slice(i * 16, i * 16 + 16)).map((m) => (m[0] || m[1] || m[2] ? m.join() : 'none')) : [])].join(' '));
const windy = (root: T.Object3D) => root.children.filter((o) => ['Sail', 'Net'].includes(o.name)).map((o) => [...o.quaternion.toArray(), ...o.scale.toArray()].join(' '));
const burning = (root: T.Object3D) => root.children.filter((o) => o.name.startsWith('Lamp ') && o.visible).map((o) => o.name).join();
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, options: Options) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type : v)))); return real.apply(this, a) as never; });
  });
  let lamps = '';
  try { const { root } = sceneOf(level, 0.5, options); lamps = burning(root); } finally { spies.forEach((s) => s.mockRestore()); }
  return [...lines, lamps].join('\n');
}
/** Every kind of named solid of the place. */
const parts = (root: T.Object3D) => { const all = new Set<string>(); root.traverse((o) => { if (o.name) all.add(o.name); }); return all; };

const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [966, 480, 0], [915, 330, 314], [601, 330, 0], [740, 340, 314], [1024, 640, 314]] as const;

describe('at the water plant', () => {
  it.each(([1, 2, 3] as const).flatMap((level) => (['water', 'heavy_water'] as const).map((recipe) => [level, recipe] as const)))('level %i, %s: each object of the list is found and picked on every screen', (level, recipe) => {
    const { plan, marks, people } = sceneOf(level, 1, { recipe });
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level) - 1);
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    expect(marks.has('desk-level')).toBe(level < 3);
    // The product stands in every tank, and leaves by the arm.
    expect(marks.get('bulk-' + recipe)!.pins).toHaveLength(tanksAt(level).length + 1);
    const { room, start, narrow } = rooms.waterworks.place(level), view = new SideView(room, start, narrow);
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
  it('shows the same options as before, each on something near the ground, and all of its desks apart', () => {
    for (const level of [1, 2, 3]) for (const recipe of ['water', 'heavy_water'] as const) {
      const { marks } = sceneOf(level, 1, { recipe }), goods = recipe === 'water' ? ['hydrogen', 'oxygen'] : ['water', 'deuterium'];
      expect([...marks.keys()].sort()).toEqual(['desk-shift', 'desk-pace', 'desk-recipe', ...(level < 3 ? ['desk-level'] : []), ...[...goods, recipe].map((g) => 'bulk-' + g)].sort());
      const firsts = [...marks].map(([id, m]) => [id, m.pins[0]!] as const);
      for (const [id, p] of firsts) expect(p.y, id).toBeLessThan(3.5);
      for (const [a, p] of firsts) for (const [b, q] of firsts) if (a < b) expect(p.distanceTo(q), a + ' and ' + b).toBeGreaterThan(1.2);
    }
  });
  it('grows with its level and keeps what it had', () => {
    const at = [1, 2, 3].map((level) => { const { root } = sceneOf(level, 0), many = (name: string) => root.children.filter((o) => o.name === name).length; return { names: parts(root), stirrers: many('Stirrer'), sails: many('Sail'), rotors: many('Rotor') }; });
    for (const level of [1, 2]) for (const name of at[level - 1]!.names) expect(at[level]!.names, name).toContain(name);
    expect(at.map((a) => a.stirrers)).toEqual([2, 4, 5]);
    expect(at.map((a) => a.sails)).toEqual([3, 6, 9]);
    expect(at.map((a) => a.rotors)).toEqual([2, 2, 2]);
    expect(at.map((a) => a.names.has('Meter needle'))).toEqual([false, false, true]);
  });
  it('covers each well in front that waits for its tank, and puts nothing under the arch that is empty outside', () => {
    const named = (level: number) => new Set([...drawn(level, {}).matchAll(/part\["((?:tank|capped well) \d)"/g)].map((m) => m[1]!));
    expect([1, 2, 3].map((level) => [...named(level)].filter((n) => n.startsWith('capped')).length)).toEqual([2, 1, 0]);
    expect([1, 2, 3].map((level) => cappedAt(level).length)).toEqual([2, 1, 0]);
    expect(tanksAt(1).map((t) => t.x).some((x) => Math.abs(x - tanksAt(2)[2]!.x) < 1)).toBe(false);
  });
  it('has the return bend and the lit deuterium for heavy water only', () => {
    const [water, heavy] = (['water', 'heavy_water'] as const).map((recipe) => drawn(1, { recipe }).split('\n'));
    expect(heavy!.filter((line) => !water!.includes(line)).length).toBeGreaterThan(20);
    expect(water).not.toEqual(heavy);
    // The bend is one closed arc over its two feet. The other recipe leaves the feet capped.
    const bend = (lines: string[]) => { const at = lines.findIndex((l) => l.startsWith('part["return bend"')), end = lines.findIndex((l, i) => i > at && l.startsWith('part[')); return lines.slice(at, end); };
    expect(bend(heavy!).filter((l) => l.includes('TorusGeometry'))).toHaveLength(1);
    expect(bend(water!).filter((l) => l.includes('TorusGeometry'))).toHaveLength(0);
    expect(bend(water!).length).toBeGreaterThan(4);
  });
});

describe('the place follows the readings', () => {
  it('moves only its glasses and its pace, without a new person or machine', () => {
    const { part, root, read, plan, tick, people } = sceneOf(2, 1), crew = people(), rotor = part('Rotor');
    for (let i = 0; i < 60; i++) tick(0.1, () => true);
    expect(read!(plan)).toBe(false);
    const next = sampleWater(2, 0.2, { stock: { hydrogen: 5, water: 260 } }), was = { feed: part('Contents 1').scale.y, tank: part('Contents 3').scale.y, canal: part('Canal water').scale.y, at: rotor.rotation.y };
    expect(read!(next)).toBe(true);
    expect(read!(next)).toBe(false);
    expect(part('Contents 1').scale.y).toBeCloseTo(next.water!.feeds[0]!.share);
    expect(part('Contents 1').scale.y).toBeLessThan(was.feed);
    for (let i = 0; i < tanksAt(2).length; i++) expect(part('Contents ' + (i + 3)).scale.y).toBeCloseTo(next.water!.product.share);
    expect(part('Contents 3').scale.y).toBeGreaterThan(was.tank);
    expect(part('Canal water').scale.y).toBeLessThan(was.canal);
    expect(part('Canal water').scale.y).toBeCloseTo(canalShare(0.2));
    // Its surface lies on it, and not on the ground.
    root.updateMatrixWorld();
    expect(part('Canal surface').matrixWorld.elements[13]).toBeCloseTo(CANAL.floor + 0.02 + (CANAL.rim - CANAL.floor - 0.06) * canalShare(0.2));
    expect(rotor.rotation.y).toBe(was.at);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
    expect(part('Rotor')).toBe(rotor);
    expect(root.getObjectByName('Contents 2')!.visible).toBe(true);
  });
  it('turns twice as fast at twice the pace, and the whole line stands at zero', () => {
    const sweep = (pace: number) => {
      const { part, tick } = sceneOf(1, pace), fan = part('Rotor'), from = fan.rotation.y;
      for (let i = 0; i < 100; i++) tick(0.1, () => false);
      return Math.abs(fan.rotation.y - from);
    };
    expect(sweep(1)).toBeCloseTo(2 * sweep(0.5), 4);
    expect(sweep(1)).toBeGreaterThan(20);
    expect(sweep(0)).toBe(0);
  });
  it('changes its lamps without building anything when the line stops', () => {
    const { root, read, tick } = sceneOf(2, 1), all = [...root.children];
    expect(burning(root)).toBe('Lamp running');
    for (const [patch, lamps] of [[{ limiting: 'input:hydrogen' }, 'Lamp missing,Lamp feed 1'], [{ limiting: 'storage_full' }, 'Lamp full'], [{ runPct: 0 }, 'Lamp paused'], [{}, 'Lamp running']] as const) {
      expect(read!(sampleWater(2, 1, { patch }))).toBe(true);
      expect(burning(root)).toBe(lamps);
      tick(0.1, () => true);
    }
    expect(root.children).toEqual(all);
    expect(burning(sceneOf(2, 1, { workforce: 0 }).root)).toBe('');
  });
  it('lives by the sky: another hour or a shower changes the light and the rain, and builds nothing', () => {
    const { root, read, part } = sceneOf(2, 1), all = [...root.children], day = () => ((part('Sky') as T.Mesh).material as T.ShaderMaterial).uniforms.day!.value as number;
    expect(day()).toBe(1);
    expect(part('Stars').visible).toBe(false);
    expect(read!(sampleWater(2, 1, { outside: { daylight: 0, fall: null } }))).toBe(true);
    expect([day(), part('Stars').visible]).toEqual([0, true]);
    expect(read!(sampleWater(2, 1, { outside: { daylight: 1, fall: { kind: 'rain', strength: 0.8 } } }))).toBe(true);
    expect(day()).toBeLessThan(0.8);
    expect(part('Fall rain').visible).toBe(true);
    expect(root.children).toEqual(all);
  });
  it('slows down like a flywheel, without a jump, when the player pauses it', () => {
    const { part, tick, read } = sceneOf(1, 1), rotor = part('Rotor');
    for (let i = 0; i < 50; i++) tick(0.05, () => true);
    let last = rotor.rotation.y;
    tick(0.05, () => true);
    let speed = rotor.rotation.y - last;
    last = rotor.rotation.y;
    read!(sampleWater(1, 0));
    for (let i = 0; i < 400; i++) {
      tick(0.05, () => true);
      const now = rotor.rotation.y - last;
      expect(Math.abs(now - speed)).toBeLessThan(0.026);
      speed = now; last = rotor.rotation.y;
    }
    expect(speed).toBe(0);
  });
});

describe('the place while its line stands', () => {
  const stops = [['paused', { patch: { runPct: 0, limiting: 'paused' } }], ['full', { patch: { limiting: 'storage_full', runPct: 100 } }], ['missing', { patch: { limiting: 'input:hydrogen', runPct: 100 } }]] as [string, Options][];
  const under = (p: T.Object3D) => Math.hypot(p.position.x - SERVICE.lamp.x, p.position.z - SERVICE.lamp.z);
  it.each(stops)('%s from the first look: one service lamp by the desk and one on the walkway, the crew under them, every machine and tool at rest', (state, options) => {
    const { root, people, tick, service, shafts, plan, heard, part, ...rest } = sceneOf(2, 0, options), before = pose(root), wind = windy(root);
    expect(plan.water!.state).toBe(state);
    // One lamp near the pump desk, over the head of whoever waits.
    expect(Math.abs(service!.at.x - DESK.x)).toBeLessThan(1.5);
    const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
    expect(light.pools.map((l) => l.at)).toEqual([service!.at, ...service!.also!]);
    expect(service!.also).toHaveLength(1);
    expect(service!.also![0]!.y - WALK.y).toBeCloseTo(ALOFT.lamp.y - 0.1);
    expect(light.openings).toEqual([]);
    const floor = people().filter((p) => p.position.y < 0.05);
    // Whoever works along the canal waits up there.
    expect(floor.length).toBeGreaterThanOrEqual(people().length - 4);
    for (const p of people()) if (!floor.includes(p)) expect(p.position.y).toBeCloseTo(WALK.y, 1);
    for (const p of floor) expect(under(p)).toBeLessThan(11);
    for (let i = 0; i < 200; i++) { tick(0.1, () => true); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
    expect(pose(root)).toEqual(before);
    // The wind blows whether the line runs or not.
    expect(windy(root)).not.toEqual(wind);
    expect(part('Lance')).toBeTruthy();
  });
  it('gathers its crew and sends it back, with the same people, machines and models', () => {
    const { root, read, tick, people } = sceneOf(1, 1), all = [...root.children], crew = people(), models: unknown[] = [];
    root.traverse((o) => { if (o instanceof T.Mesh) models.push(o.geometry, o.material); });
    for (let i = 0; i < 100; i++) tick(0.1, () => true);
    const far = () => Math.max(...people().filter((p) => p.position.y < 0.05).map(under)), working = far();
    expect(read!(sampleWater(1, 0))).toBe(true);
    for (let i = 0; i < 700; i++) tick(0.1, () => true);
    expect(far()).toBeLessThan(11);
    expect(far()).toBeLessThan(working);
    expect(read!(sampleWater(1, 1))).toBe(true);
    for (let i = 0; i < 700; i++) tick(0.1, () => true);
    expect(far()).toBeGreaterThan(11);
    expect(root.children).toEqual(all);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
    const now: unknown[] = [];
    root.traverse((o) => { if (o instanceof T.Mesh) now.push(o.geometry, o.material); });
    expect(now.every((v, i) => v === models[i])).toBe(true);
  });
  it('is there at once, both ways, when nothing may move', () => {
    const { root, read, tick, people } = sceneOf(2, 1);
    tick(0, () => true);
    expect(read!(sampleWater(2, 0), true)).toBe(true);
    tick(0, () => true);
    const rest = pose(root);
    for (const p of people().filter((p) => p.position.y < 0.05)) expect(under(p)).toBeLessThan(11);
    for (let i = 0; i < 50; i++) tick(0.1, () => true);
    expect(pose(root)).toEqual(rest);
    expect(read!(sampleWater(2, 1), true)).toBe(true);
    tick(0, () => true);
    expect(Math.max(...people().map(under))).toBeGreaterThan(14);
  });
  it('keeps its lamps and its work while something comes in', () => {
    const { heard, tick, people, plan } = sceneOf(1, 0.3, { patch: { limiting: 'input:hydrogen' } }), clips = new Set<string>();
    expect(plan.water!.state).toBe('missing');
    for (let i = 0; i < 300; i++) { tick(0.1, () => true); for (const v of heard!.voices) clips.add(v.clip); }
    expect(clips).toContain('pump');
    expect(Math.max(...people().map(under))).toBeGreaterThan(14);
  });
  it('names the cause with a beacon, and burns both service lamps only then', () => {
    const lines = drawn(1, {}).split('\n');
    expect(lines.filter((l) => l.startsWith('rod["beacon"'))).toHaveLength(4);
    expect(lines.filter((l) => l.startsWith('rod["standby"'))).toHaveLength(2);
  });
});

describe('a plant that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['refit', { patch: { status: 'retooling' } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }],
  ] as [string, Options][])('is still, dark and silent, under its own sky: %s', (_, options) => {
    const { root, tick, heard, shafts, glows, lamps, openings, part, people } = sceneOf(2, 1, options), before = pose(root), wind = windy(root);
    expect(people()).toHaveLength(0);
    expect([...shafts, ...glows, ...lamps!.pools, ...lamps!.glows].every((s) => !s.power)).toBe(true);
    expect(openings).toEqual([]);
    for (let i = 0; i < 300; i++) tick(0.1, () => true);
    expect(pose(root)).toEqual(before);
    expect(windy(root)).not.toEqual(wind);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
    // What the colony owns is still read on the glass.
    expect(part('Contents 1').visible).toBe(true);
  });
  it('is told apart from each other trouble at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { status: 'retooling' } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } },
      { patch: { condition: { hp: 5, maxHp: 9 } } }, { patch: { limiting: 'input:hydrogen' } }, { patch: { limiting: 'storage_full' } }];
    const seen = troubles.map((options) => drawn(1, options));
    expect(new Set(seen).size).toBe(seen.length);
  });
});

describe('the sound of the line', () => {
  it('comes from the machine that moves, and changes side with the view', () => {
    const { heard, tick, part } = sceneOf(3, 1, { recipe: 'heavy_water' }), { room, start, narrow } = rooms.waterworks.place(3), view = new SideView(room, start, narrow);
    view.resize(1440, 780);
    const near = view.shot(), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < 90 * 20; i++) {
      const was = part('Loading pipe').position.y;
      tick(0.05, () => true);
      for (const v of heard!.voices) {
        clips.add(v.clip);
        if (v.id === 'arm') expect(part('Loading pipe').position.y).not.toBe(was);
        if (v.id === 'pump-0') expect(v.at[0]).toBe(PUMPS.rotors[0]);
        if (v.id === 'draw') expect(v.at[0]).toBe(BAY);
      }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    for (const clip of ['pump', 'sampler', 'fan', 'channel', 'return', 'draw', 'slide', 'wheel', 'jet', 'rake']) expect(clips, clip).toContain(clip);
    for (const clip of ['gate', 'irrigation']) expect(clips).not.toContain(clip);
    for (const hit of ['dip', 'coupling', 'release', 'step', 'lift', 'case']) expect(hits, hit).toContain(hit);
    // The fall into the first tank is heard on the left once the view has gone to the arm.
    const fall = [tanksAt(1)[0]!.x, 4, REAR.z] as const, first = hear(fall, near, room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(fall, view.shot(), room).x).toBeLessThan(first);
  });
  it('winds down with the machines when the line is paused, and leaves a silent place', () => {
    const { heard, tick, read } = sceneOf(1, 1), run = (seconds: number) => { const clips = new Set<string>(), hits = new Set<string>(); for (let i = 0; i < seconds * 10; i++) { tick(0.1, () => true); for (const v of heard!.voices) clips.add(v.clip); for (const s of heard!.strikes) hits.add(s.hit); } return { clips, hits }; };
    expect(run(10).clips).toContain('pump');
    read!(sampleWater(1, 0));
    run(5);
    // The machines are quiet within five seconds. People still finish a gesture and walk to the lamp.
    const walk = run(60), wait = run(30);
    for (const clip of ['pump', 'sampler', 'fan', 'channel', 'return', 'draw']) expect(walk.clips, clip).not.toContain(clip);
    expect(walk.hits).toContain('step');
    expect([...wait.clips, ...wait.hits]).toEqual([]);
    read!(sampleWater(1, 1));
    expect(run(20).clips).toContain('pump');
  });
  it('is an aqueduct at its true size beside a person, not a model of one', () => {
    expect(CANAL.under).toBeGreaterThan(3 * 1.8);
    expect(CANAL.to - CANAL.from).toBeGreaterThan(8 * 1.8);
    expect(REAR.radius).toBeGreaterThan(0.8 * 1.8);
    expect(NETS.high - NETS.low).toBeGreaterThan(2 * 1.8);
  });
});
