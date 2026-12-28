/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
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
import { BASIN, bayOf, BEAM, DESK, pumpsAt, SERVICE, tanksAt, TANK } from './waterPlan';

type Options = Parameters<typeof sampleWater>[2];
const sceneOf = (level: number, pace: number, options: Options = {}) => {
  const plan = sampleWater(level, pace, options), scene = openRoom(rooms.waterworks.build, plan);
  scene.tick(0, () => true);
  const part = (name: string) => scene.root.getObjectByName(name)!;
  return { ...scene, plan, part, people: () => scene.root.children.filter((o) => o.name === 'Person') };
};
/** The places of everything that a machine moves. */
const machines = ['Beam', 'Plunger', 'Sampling bridge', 'Probe', 'Fan', 'Loading pipe', 'Meter needle', 'Valve wheel', 'Rake', 'Lance', 'Water'];
const pose = (root: T.Object3D) => root.children.filter((o) => machines.includes(o.name)).map((o) => [o.name, ...o.position.toArray(), ...o.quaternion.toArray(),
  ...(o instanceof T.InstancedMesh ? Array.from({ length: Math.min(o.count, 10) }, (_, i) => Array.from(o.instanceMatrix.array as Float32Array).slice(i * 16, i * 16 + 16)).map((m) => (m[0] || m[1] || m[2] ? m.join() : 'none')) : [])].join(' '));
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
/** Every kind of named solid of the hall. */
const parts = (root: T.Object3D) => { const all = new Set<string>(); root.traverse((o) => { if (o.name) all.add(o.name); }); return all; };

const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [966, 480, 0], [915, 330, 314], [601, 330, 0], [740, 340, 314], [1024, 640, 314]] as const;

describe('inside the water plant', () => {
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
  it('grows with its level and keeps what it had', () => {
    const at = [1, 2, 3].map((level) => { const { root } = sceneOf(level, 0); return { names: parts(root), beams: root.children.filter((o) => o.name === 'Beam').length }; });
    for (const level of [1, 2]) for (const name of at[level - 1]!.names) expect(at[level]!.names, name).toContain(name);
    expect(at.map((a) => a.beams)).toEqual([1, 2, 2]);
    expect(at.map((a) => a.names.has('Meter needle'))).toEqual([false, false, true]);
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

describe('the hall follows the readings', () => {
  it('moves only its glasses and its pace, without a new person or machine', () => {
    const { part, root, read, plan, tick, people } = sceneOf(2, 1), crew = people(), beam = part('Beam');
    for (let i = 0; i < 60; i++) tick(0.1, () => true);
    expect(read!(plan)).toBe(false);
    const next = sampleWater(2, 0.2, { stock: { hydrogen: 5, water: 260 } }), was = { feed: part('Contents 1').scale.y, tank: part('Contents 3').scale.y, basin: part('Basin water').scale.y, at: beam.rotation.z };
    expect(read!(next)).toBe(true);
    expect(read!(next)).toBe(false);
    expect(part('Contents 1').scale.y).toBeCloseTo(next.water!.feeds[0]!.share);
    expect(part('Contents 1').scale.y).toBeLessThan(was.feed);
    for (let i = 0; i < tanksAt(2).length; i++) expect(part('Contents ' + (i + 3)).scale.y).toBeCloseTo(next.water!.product.share);
    expect(part('Contents 3').scale.y).toBeGreaterThan(was.tank);
    expect(part('Basin water').scale.y).toBeLessThan(was.basin);
    expect(beam.rotation.z).toBe(was.at);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
    expect(part('Beam')).toBe(beam);
    expect(root.getObjectByName('Contents 2')!.visible).toBe(true);
  });
  it('turns twice as fast at twice the pace, and the whole line stands at zero', () => {
    const sweep = (pace: number) => {
      const { part, tick } = sceneOf(1, pace), fan = part('Fan'), from = fan.rotation.y;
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
  it('slows down like a flywheel, without a jump, when the player pauses it', () => {
    const { part, tick, read } = sceneOf(1, 1), beam = part('Beam');
    for (let i = 0; i < 50; i++) tick(0.05, () => true);
    let last = beam.rotation.z;
    tick(0.05, () => true);
    let speed = beam.rotation.z - last;
    last = beam.rotation.z;
    read!(sampleWater(1, 0));
    for (let i = 0; i < 400; i++) {
      tick(0.05, () => true);
      const now = beam.rotation.z - last;
      expect(Math.abs(now - speed)).toBeLessThan(0.0035);
      speed = now; last = beam.rotation.z;
    }
    expect(speed).toBe(0);
  });
});

describe('the hall while its line stands', () => {
  const stops = [['paused', { patch: { runPct: 0, limiting: 'paused' } }], ['full', { patch: { limiting: 'storage_full', runPct: 100 } }], ['missing', { patch: { limiting: 'input:hydrogen', runPct: 100 } }]] as [string, Options][];
  const under = (p: T.Object3D) => Math.hypot(p.position.x - SERVICE.lamp.x, p.position.z - SERVICE.lamp.z);
  it.each(stops)('%s from the first look: one service lamp, the crew under it, every machine and tool at rest', (state, options) => {
    const { root, people, tick, service, shafts, plan, heard, part, ...rest } = sceneOf(2, 0, options), before = pose(root);
    expect(plan.water!.state).toBe(state);
    // One lamp near the pump desk, over the head of whoever waits.
    expect(Math.abs(service!.at.x - DESK.x)).toBeLessThan(1.5);
    const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
    expect(light.pools).toHaveLength(1);
    expect(light.pools[0]!.at).toBe(service!.at);
    expect(light.openings).toEqual([]);
    const floor = people().filter((p) => p.position.y < 0.05);
    expect(floor.length).toBeGreaterThanOrEqual(people().length - 1);
    for (const p of floor) expect(under(p)).toBeLessThan(11);
    for (let i = 0; i < 200; i++) { tick(0.1, () => true); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
    expect(pose(root)).toEqual(before);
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
  it('names the cause with a beacon, and marks its doors in red with lamps that burn only then', () => {
    const lines = drawn(1, {}).split('\n');
    expect(lines.filter((l) => l.startsWith('rod["beacon"'))).toHaveLength(4);
    // The mark of each column of the cut, and the service lamp.
    expect(lines.filter((l) => l.startsWith('box["standby"')).length).toBeGreaterThanOrEqual(3);
    expect(lines.filter((l) => l.startsWith('rod["standby"'))).toHaveLength(1);
  });
});

describe('a hall that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['refit', { patch: { status: 'retooling' } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }],
  ] as [string, Options][])('is still, dark and silent: %s', (_, options) => {
    const { root, tick, heard, shafts, glows, openings, part, people } = sceneOf(2, 1, options), before = pose(root);
    expect(people()).toHaveLength(0);
    expect(shafts.every((s) => !s.power) && glows.every((g) => !g.power)).toBe(true);
    expect(openings).toEqual([]);
    for (let i = 0; i < 300; i++) tick(0.1, () => true);
    expect(pose(root)).toEqual(before);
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
        if (v.id === 'beam-0') expect(v.at[0]).toBe(pumpsAt(3)[0]);
        if (v.id === 'draw') expect(v.at[0]).toBe(bayOf(3));
      }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    for (const clip of ['pump', 'sampler', 'fan', 'channel', 'return', 'draw', 'slide', 'wheel', 'jet', 'rake']) expect(clips, clip).toContain(clip);
    for (const clip of ['gate', 'irrigation']) expect(clips).not.toContain(clip);
    for (const hit of ['dip', 'coupling', 'release', 'step', 'lift', 'case']) expect(hits, hit).toContain(hit);
    // The basin is heard on the left once the view has gone to the arm.
    const basin = [(BASIN.from + BASIN.to) / 2, BASIN.low, BASIN.near] as const, first = hear(basin, near, room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(basin, view.shot(), room).x).toBeLessThan(first);
  });
  it('winds down with the machines when the line is paused, and leaves a silent hall', () => {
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
  it('has machines at the height of a person, not of a model', () => {
    expect(BEAM.pivot).toBeGreaterThan(2 * 1.8);
    expect(TANK.height).toBeGreaterThan(4 * 1.8);
  });
});
