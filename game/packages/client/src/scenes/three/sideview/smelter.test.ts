/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { roomCrewSize, type ResourceId } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { SMELTER_HITS } from '../../../interior/useRoomSound';
import { Kit } from './kit';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleSmelter } from './sampleRoom';
import { bundleAt, steels } from './smelterLines';
import { bayAt, BUNDLER, DUTY, FEEDS, linesAt, MOULD, racksAt, SHED, TUG } from './smelterPlan';
import { dutyLamps } from './smelterWorks';
import { sourcesOf, standsBy } from './standby';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';

type Options = NonNullable<Parameters<typeof sampleSmelter>[2]>;
const all = () => true, levels = [1, 2, 3] as const, burns = ['ore', 'carbon', 'uranium', 'food_1', 'hydrogen', 'steel_l', 'steel_h'] as const satisfies readonly ResourceId[];
const sceneOf = (level: number, pace: number, options: Options = {}) => {
  const plan = sampleSmelter(level, pace, options), scene = openRoom(rooms.smelter.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  /** Everybody, and whoever drives. */
  const hands = () => { let n = 0; scene.root.traverse((o) => { n += Number(o.name === 'Person'); }); return n; };
  return { ...scene, plan, named, hands, part: (name: string) => named(name)[0]!, people: () => named('Person') };
};
const burning = (root: T.Object3D) => root.children.filter((o) => o.name.startsWith('Lamp ') && o.visible).map((o) => o.name).join();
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
/** Sizes and places without the colours. */
const uncoloured = (lines: string[]) => lines.map((l) => l.replace(/"r":[\d.e-]+,"g":[\d.e-]+,"b":[\d.e-]+/g, '#').replace(/\b\d{5,}\b/g, '#')).join('\n');
/** Where everything that a machine moves is: all but the people, who breathe. */
const pose = (root: T.Object3D) => { const out: string[] = [], look = (o: T.Object3D) => { if (o.name === 'Person') return; out.push([o.name, o.visible, ...[...o.position.toArray(), ...o.quaternion.toArray()].map((v) => v.toFixed(6)), ...(o instanceof T.InstancedMesh ? [o.count, ...Array.from((o.instanceMatrix.array as Float32Array).slice(0, 160))] : [])].join(' ')); o.children.forEach(look); }; look(root); return out; };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;

describe('inside the smelter', () => {
  it.each(levels.flatMap((level) => (['steel_l', 'steel_h', 'carbon'] as const).map((job) => [level, job] as const)))('level %i, %s: each object of the list is found and picked on every screen', (level, job) => {
    const { plan, marks, hands } = sceneOf(level, 1, { job });
    expect(hands()).toBe(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    expect(marks.has('desk-burner')).toBe(job === 'carbon');
    if (job !== 'carbon') expect(marks.get('bulk-' + job)!.pins).toHaveLength(level + 1);
    const { room, start, narrow, deep } = rooms.smelter.place(level), view = new SideView(room, start, narrow, deep);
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
  it('grows by whole lines: more ladles, racks and people, and one furnace, hoist and tug', () => {
    const at = levels.map((level) => sceneOf(level, 1));
    expect(at.map((s) => s.named('Ladle').length)).toEqual([1, 2, 3]);
    expect(at.map((s) => s.hands())).toEqual([12, 18, 24]);
    expect(levels.map((l) => racksAt(l).length)).toEqual([2, 3, 4]);
    for (const name of ['Bucket', 'Bell', 'Cart']) expect(at.map((s) => s.named(name).length), name).toEqual([1, 1, 1]);
  });
  it('tells the two steels apart by the shape of what leaves and by what goes in, not by a colour alone', () => {
    const [l, h] = (['steel_l', 'steel_h'] as const).map((job) => drawn(2, { job }));
    expect(uncoloured(l!)).not.toBe(uncoloured(h!));
    const shape = (s: 'steel_l' | 'steel_h') => JSON.stringify([steels[s].each, steels[s].size]);
    expect(shape('steel_l')).not.toBe(shape('steel_h'));
    // Uranium is handled behind its shield. Carbon is not.
    expect(h!.some((x) => x.startsWith('part["shield"'))).toBe(true);
    expect(l!.some((x) => x.startsWith('part["shield"'))).toBe(false);
  });
  it('is another job when it burns a stock: the flames stand in the burner and nothing is cast', () => {
    const cast = sceneOf(1, 1), burn = sceneOf(1, 1, { job: 'carbon' }), before = burn.named('Ladle').map((o) => o.position.toArray());
    for (let i = 0; i < 400; i++) burn.tick(0.1, all);
    expect(burn.named('Ladle').map((o) => o.position.toArray())).toEqual(before);
    expect(burn.part('Bucket').position.toArray()).toEqual(sceneOf(1, 0, { job: 'carbon' }).part('Bucket').position.toArray());
    expect(drawn(1, { job: 'carbon' }).join('\n')).not.toBe(drawn(1, {}).join('\n'));
    // The tug has no steel to take away: it stands, with nobody at its wheel.
    const tug = burn.part('Cart').position.toArray();
    for (let i = 0; i < 300; i++) burn.tick(0.1, all);
    expect(burn.part('Cart').position.toArray()).toEqual(tug);
    expect(cast.plan.objects.map((o) => o.id)).not.toContain('desk-burner');
  });
  it('shows whatever burns in the vessel that it has in every room', () => {
    expect(new Set(burns.map((job) => uncoloured(drawn(1, { job, burns: true })))).size).toBeGreaterThan(3);
    for (const job of burns) {
      const { marks, plan, named } = sceneOf(1, 0.5, { job, burns: true });
      expect(plan.smelter!.job).toBe('burn');
      expect(marks.has('bulk-' + job), job).toBe(true);
      expect(named('Drums').length, job).toBeGreaterThan(0); expect(named('Cast steel'), job).toEqual([]);
    }
  });
});

describe('the smelter follows the readings', () => {
  it('fills its glasses and its racks with the stock, and builds nothing', () => {
    const { root, part, read, plan } = sceneOf(2, 1, { stock: { ore: 60, steel_l: 40 } }), before = [...root.children], was = part('Contents 1').scale.y;
    expect(read!(plan)).toBe(false);
    const next = sampleSmelter(2, 1, { stock: { ore: 400, steel_l: 400 } });
    expect(contentSignature(next)).toBe(contentSignature(plan));
    expect(read!(next)).toBe(true);
    expect(part('Contents 1').scale.y).toBeGreaterThan(was);
    expect(root.children).toEqual(before);
  });
  it('turns twice as fast at twice the pace, and stands at zero', () => {
    const lift = (pace: number) => { const { part, tick } = sceneOf(1, pace), at: number[] = []; for (let i = 0; i < 3000; i++) { tick(0.1, () => false); at.push(part('Bucket').position.y); } return at.filter((y, i) => i && y > 5 && at[i - 1]! <= 5).length; };
    const slow = lift(0.5), fast = lift(1);
    expect(slow).toBeGreaterThan(2);
    expect(Math.abs(fast - 2 * slow)).toBeLessThanOrEqual(1);
    expect(lift(0)).toBe(0);
  });
  it('changes its lamps without building anything when the smelter stops', () => {
    const { root, read, tick } = sceneOf(2, 1), before = [...root.children];
    expect(burning(root)).toBe('Lamp running');
    for (const [patch, lamps] of [[{ limiting: 'input:carbon' }, 'Lamp missing,Lamp feed 2'], [{ limiting: 'storage_full' }, 'Lamp full'], [{ runPct: 0 }, 'Lamp paused'], [{}, 'Lamp running']] as const) {
      expect(read!(sampleSmelter(2, 1, { patch }))).toBe(true);
      expect(burning(root)).toBe(lamps);
      tick(0.1, all);
    }
    expect(root.children).toEqual(before);
    expect(burning(sceneOf(2, 1, { workforce: 0 }).root)).toBe('');
  });
});

describe('the smelter while it stands', () => {
  const lampOf = (p: T.Object3D, level: number) => Math.min(...dutyLamps(level).map(({ lamp }) => Math.hypot(p.position.x - lamp.x, p.position.z - lamp.z)));
  const stops: [string, Options][] = [['paused', { patch: { runPct: 0, limiting: 'paused' } }], ['full', { patch: { limiting: 'storage_full', runPct: 100 } }], ['missing', { patch: { limiting: 'input:carbon', runPct: 100 } }], ['paused', { job: 'carbon' }]];
  it.each(stops)('%s from the first look: the lamps on, the crew under them, every machine and tool at rest', (state, options) => {
    for (const level of [1, 3]) {
      const { root, people, tick, service, shafts, plan, heard, ...rest } = sceneOf(level, 0, options), before = pose(root);
      expect(plan.smelter!.state).toBe(state);
      expect(standsBy(plan)).toBe(true);
      const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
      expect(light.pools).toHaveLength(level + 2);
      expect(light.openings).toEqual([]);
      expect(light.shafts.filter((s) => s.power > 0)).toHaveLength(level + 2);
      for (const p of people()) expect(lampOf(p, level), `${p.position.x} ${p.position.z}`).toBeLessThan(7);
      for (let i = 0; i < 200; i++) { tick(0.1, all); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
      expect(pose(root)).toEqual(before);
    }
  });
  it('gathers everybody and sends them back, with the same people and models', () => {
    const { root, read, tick, people } = sceneOf(2, 1), before = [...root.children], crew = people();
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(read!(sampleSmelter(2, 0))).toBe(true);
    for (let i = 0; i < 1000; i++) tick(0.1, all);
    const still = people().map((p) => p.position.toArray());
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(people().map((p) => p.position.toArray())).toEqual(still);
    expect(read!(sampleSmelter(2, 1))).toBe(true);
    for (let i = 0; i < 400; i++) tick(0.1, all);
    expect(people().filter((p, i) => Math.hypot(p.position.x - still[i]![0]!, p.position.z - still[i]![2]!) > 0.5).length).toBeGreaterThan(8);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('is there at once, both ways, when nothing may move, and the tug stands at an end of its road', () => {
    const { root, read, tick, part } = sceneOf(3, 1), road = [TUG.z, TUG.z - TUG.way];
    // The order comes while the tug drives.
    for (let i = 0; i < 2000 && road.some((z) => Math.abs(part('Cart').position.z - z) < 2.5); i++) tick(0.1, all);
    expect(read!(sampleSmelter(3, 0), true)).toBe(true);
    tick(0, all);
    const rest = pose(root);
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(pose(root)).toEqual(rest);
    expect(read!(sampleSmelter(3, 1), true)).toBe(true);
  });
});

describe('a smelter that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }], ['refit', { patch: { status: 'retooling' } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark and silent: %s', (_, options) => {
    const { root, tick, heard, shafts, glows, openings, people, part } = sceneOf(2, 1, options), before = pose(root);
    expect(people()).toHaveLength(0);
    expect(shafts.every((s) => !s.power) && glows.every((g) => !g.power)).toBe(true);
    expect(openings).toEqual([]);
    for (let i = 0; i < 200; i++) tick(0.1, all);
    expect(pose(root)).toEqual(before);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
    expect(part('Contents 1').visible).toBe(true);
  });
  it('is told apart from each other trouble, and its sign stands in the first picture', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { status: 'retooling' } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } },
      { patch: { condition: { hp: 5, maxHp: 9 } } }, { patch: { limiting: 'input:ore' } }, { patch: { limiting: 'input:carbon' } }, { patch: { limiting: 'storage_full' } }, { patch: { runPct: 0 } }, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, options).join('\n'))).size).toBe(troubles.length);
  });
});

describe('what the crew carries and what leaves', () => {
  it('hides the bundle only inside the closed bundler or the closed shed', () => {
    const B = bayAt(1), shed = B + (SHED.from + SHED.to) / 2, lerp = (from: number) => () => from;
    const x = B + TUG.x;
    // It comes out of the bundler from inside, and ends inside the shed.
    expect(bundleAt({ x, z: TUG.z, tag: 'load', back: false }, B, lerp(0))).toMatchObject({ shown: true });
    expect(bundleAt({ x, z: TUG.z - TUG.way, tag: 'unload', back: false }, B, lerp(1))).toMatchObject({ x: shed, shown: true });
    const at = bundleAt({ x, z: TUG.z, tag: 'load', back: false }, B, lerp(0)), out = bundleAt({ x, z: TUG.z - TUG.way, tag: 'unload', back: false }, B, lerp(1));
    // With its half length, it is whole between the walls of each.
    for (const s of Object.values(steels)) {
      const half = (s.each * s.step) / 2;
      expect(at.x - half).toBeGreaterThan(B + BUNDLER.from); expect(at.x + half).toBeLessThan(B + BUNDLER.to);
      expect(at.z).toBeLessThan(BUNDLER.near); expect(at.z).toBeGreaterThan(BUNDLER.far);
      expect(out.x - half).toBeGreaterThan(B + SHED.from); expect(out.x + half).toBeLessThan(B + SHED.to);
      expect(out.z).toBeLessThan(SHED.near); expect(out.z).toBeGreaterThan(SHED.far);
    }
    expect(bundleAt({ x, z: -15, tag: '', back: false }, B, lerp(1)).shown).toBe(true);
    expect(bundleAt({ x, z: -15, tag: '', back: true }, B, lerp(1)).shown).toBe(false);
  });
  it('keeps the way of the duty lamps and of the moulds apart', () => {
    for (const level of levels) for (const x of linesAt(level)) expect(x + MOULD.first - MOULD.half).toBeGreaterThan(x + 1.9);
    expect(DUTY.hall.z).toBeGreaterThan(FEEDS[0].z + 3);
  });
});

describe('the sound of the smelter', () => {
  const listen = (level: number, job: ResourceId, seconds: number) => {
    const { heard, tick } = sceneOf(level, 1, { job }), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) {
      tick(0.1, all);
      for (const v of heard!.voices) { clips.add(v.clip); expect(v.power, v.id).toBeLessThan(1); }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    return { clips, hits };
  };
  it('comes from the furnace, the hoist, the blast and the line while it makes steel', () => {
    const { clips, hits } = listen(3, 'steel_l', 120);
    for (const clip of ['furnace', 'pour', 'belt', 'room/rail', 'fan', 'rolling', 'room/lance', 'room/steam']) expect(clips, clip).toContain(clip);
    expect(clips).not.toContain('flare');
    for (const hit of hits) expect(SMELTER_HITS, hit).toContain(hit);
    for (const hit of ['bar', 'strap', 'release', 'tip', 'step', 'lift', 'case']) expect(hits, hit).toContain(hit);
    expect(hits).not.toContain('slab');
    const heavy = listen(1, 'steel_h', 30);
    expect(heavy.hits).toContain('slab');
    expect(heavy.hits).not.toContain('bar');
  });
  it('comes from the burner alone while a stock burns', () => {
    const { clips, hits } = listen(2, 'carbon', 90);
    expect(clips).toContain('flare');
    expect(clips).toContain('room/drums');
    expect(hits).toContain('flap');
    for (const hit of ['bar', 'slab', 'strap']) expect(hits).not.toContain(hit);
    for (const clip of ['furnace', 'pour', 'room/rail', 'fan', 'rolling', 'room/lance', 'room/steam']) expect(clips, clip).not.toContain(clip);
    for (const hit of hits) expect(SMELTER_HITS, hit).toContain(hit);
  });
  it('winds down when the smelter is paused, and changes side with the view', () => {
    const { heard, tick, read } = sceneOf(1, 1), run = (seconds: number) => { const clips = new Set<string>(); for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) clips.add(v.clip); } return clips; };
    expect(run(20)).toContain('belt');
    read!(sampleSmelter(1, 0));
    run(8);
    const walk = run(90);
    for (const clip of ['belt', 'room/rail', 'room/steam', 'room/lance', 'furnace', 'pour', 'fan', 'rolling']) expect(walk, clip).not.toContain(clip);
    expect([...run(20)]).toEqual([]);
    const { room, start, narrow, deep } = rooms.smelter.place(1), view = new SideView(room, start, narrow, deep);
    view.resize(1440, 780);
    const at = [17, 3, -10] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
