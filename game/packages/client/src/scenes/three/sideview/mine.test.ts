/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { BASIC_RESOURCES, GENERIC_MINE, roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { MINE_HITS } from '../../../interior/useRoomSound';
import { Kit } from './kit';
import { hear } from './microphone';
import { blocksLeft, CAGE, DRUM, DUTY, FACES, galleriesOf, SHAFT, storesAt, surfaceOf } from './minePlan';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleMine } from './sampleRoom';
import { sourcesOf } from './standby';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';

type Options = Parameters<typeof sampleMine>[2];
const all = () => true, levels = [1, 2, 3] as const;
const sceneOf = (level: number, pace: number, options: Options = {}) => {
  const plan = sampleMine(level, pace, options), scene = openRoom(rooms.mine.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person') };
};
/** The places of everything that a machine moves. */
const machines = ['Drum', 'Skip', 'Rope', 'Sheave', 'Roll', 'Cage', 'Cage rope', 'Gate', 'Drill', 'Lumps', 'Water'];
const pose = (root: T.Object3D) => root.children.filter((o) => machines.includes(o.name) || o.name.startsWith('Tree wheel') || o.name.startsWith('Gate wheel')).map((o) => [o.name, ...o.position.toArray(), ...o.quaternion.toArray(),
  ...(o instanceof T.InstancedMesh ? Array.from((o.instanceMatrix.array as Float32Array).slice(0, 160)) : [])].join(' '));
const burning = (root: T.Object3D) => root.children.filter((o) => o.name.startsWith('Lamp ') && o.visible).map((o) => o.name).join();
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, options: Options) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type : v)))); return real.apply(this, a) as never; });
  });
  let lamps = '';
  try { lamps = burning(sceneOf(level, 0.5, options).root); } finally { spies.forEach((s) => s.mockRestore()); }
  return [...lines, lamps];
}
/** What is drawn under one name. */
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;
const looks = ['extract:ore', 'extract:gold', 'extract:hydrogen', 'extract:oxygen', 'extract:deuterium', 'generic_mine'];

describe('inside the mine', () => {
  it.each(looks.flatMap((recipe) => (recipe === 'generic_mine' ? [3] : levels).map((level) => [level, recipe] as const)))('level %i, %s: each object of the list is found and picked on every screen', (level, recipe) => {
    const { plan, marks, people } = sceneOf(level, 1, { recipe });
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    // Every face opens what the mine extracts. In a generic mine each opens the stock of what it cuts.
    if (recipe !== 'generic_mine') expect(marks.get(['hydrogen', 'oxygen', 'deuterium'].includes(recipe.slice(8)) ? 'desk-well' : 'desk-seam')!.pins).toHaveLength(3 * level);
    else for (const r of BASIC_RESOURCES) expect(marks.get('bulk-' + r)!.pins, r).toHaveLength(2);
    const { room, start, narrow, deep } = rooms.mine.place(level), view = new SideView(room, start, narrow, deep);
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
  it('digs deeper with its level: more faces, stores and drills, and the same machines', () => {
    const at = levels.map((level) => sceneOf(level, 0));
    expect(at.map((s) => s.named('Face').length)).toEqual([3, 6, 9]);
    expect(at.map((s) => s.named('Drill').length)).toEqual([3, 6, 9]);
    expect(at.map((s) => s.root.children.filter((o) => o.name.startsWith('Contents')).length)).toEqual(levels.map((l) => storesAt(l, 1).length));
    for (const name of ['Drum', 'Skip', 'Cage', 'Sheave']) expect(at.map((s) => s.named(name).length), name).toEqual([1, 1, 1]);
  });
  it('shows each extraction by its seam, its container and its care, not by its colour alone', () => {
    const shape = (s: string) => s.replace(/-?\d{4,}(?=[,\]])/g, '#'), all = BASIC_RESOURCES.map((r) => { const lines = drawn(1, { recipe: 'extract:' + r }); return { r, seam: shape(under(lines, 'seam')), box: shape(under(lines, 'container')), care: shape(under(lines, 'care')) + shape(under(lines, 'gas line')) }; });
    for (const part of ['seam', 'box'] as const) expect(new Set(all.map((a) => a[part])).size, part).toBe(BASIC_RESOURCES.length);
    expect(new Set(all.map((a) => a.care)).size).toBe(BASIC_RESOURCES.length);
    // The open tub of ore is its sign. Every other solid has something that handles it.
    expect(all.find((a) => a.r === 'ore')!.care).not.toContain('box');
  });
  it('holds no drill, belt or skip where gas comes up', () => {
    const { named } = sceneOf(2, 1, { recipe: 'extract:oxygen' });
    for (const name of ['Drill', 'Skip', 'Rope', 'Roll', 'Lumps']) expect(named(name), name).toHaveLength(0);
    expect(named('Drum')).toHaveLength(1);
  });
});

describe('the mine follows the readings', () => {
  it('keeps as many blocks in each face as the deposit has left, and builds nothing', () => {
    const { root, named, read, plan, tick, people } = sceneOf(2, 1, { left: 1 }), all0 = [...root.children], crew = people(), count = () => named('Face').map((f) => f.userData.shown as number);
    for (let i = 0; i < 40; i++) tick(0.1, all);
    expect(count()).toEqual(Array(6).fill(32));
    expect(read!(plan)).toBe(false);
    for (const left of [0.6, 0.1, 0]) {
      const next = sampleMine(2, left ? 1 : 0, { left, patch: left ? {} : { limiting: 'deposit_dry' } });
      expect(contentSignature(next)).toBe(contentSignature(plan));
      expect(read!(next)).toBe(true);
      expect(count()).toEqual(Array(6).fill(blocksLeft(left, 32)));
    }
    expect(root.children).toEqual(all0);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('fills its stores with the stock', () => {
    const { part, read } = sceneOf(1, 1, { stock: 50 }), was = part('Contents 1').scale.y, next = sampleMine(1, 1, { stock: 400 });
    expect(read!(next)).toBe(true);
    for (const i of [1, 2]) expect(part('Contents ' + i).scale.y).toBeCloseTo(next.mine!.goods[0]!.share);
    expect(part('Contents 1').scale.y).toBeGreaterThan(was);
  });
  it('moves and lights the separator galleries without people or a duty board', () => {
    const options = { recipe: GENERIC_MINE.recipe };
    const { plan, root, tick, marks, people, read, heard, part, glows } = sceneOf(3, 1, options);
    expect(plan.crew).toBe(0);
    expect(people()).toHaveLength(0);
    expect(marks.has('desk-shift')).toBe(false);
    expect(under(drawn(3, options), 'duty board')).toBe('');
    expect(glows.some(g => g.power > 0)).toBe(true);
    expect(burning(root)).toBe('Lamp running');
    const roll = () => part('Roll').rotation.z, start = roll();
    const voices = new Set<string>(), hits = new Set<string>();
    for (let n = 0; n < 180; n++) {
      tick(0.1, all);
      heard!.voices.forEach(v => voices.add(v.clip));
      heard!.strikes.forEach(h => hits.add(h.hit));
    }
    expect(roll()).not.toBe(start);
    for (const clip of ['crusher', 'belt', 'bottle', 'drill', 'cable']) expect(voices, clip).toContain(clip);
    expect(voices).not.toContain('room/cage');
    for (const hit of ['step', 'lift', 'case']) expect(hits).not.toContain(hit);
    const still = pose(root);
    tick(0, all);
    expect(pose(root)).toEqual(still);
    expect(heard!.voices).toEqual([]);
    read!(sampleMine(3, 0, options), true);
    for (let n = 0; n < 15; n++) tick(0.1, all);
    const idle = pose(root);
    tick(0.1, all);
    expect(pose(root)).toEqual(idle);
    expect(heard!.voices).toEqual([]);
    expect(burning(root)).toBe('Lamp paused');
    read!(sampleMine(3, 1, options), true);
    tick(0.1, all);
    expect(roll()).not.toBe(start);
    expect(heard!.voices.length).toBeGreaterThan(0);
    const stopped = sceneOf(3, 0, options);
    expect(stopped.glows.every(g => g.power === 0)).toBe(true);
    expect(stopped.people()).toHaveLength(0);
  });
  it('turns twice as fast at twice the pace, and stands at zero', () => {
    for (const recipe of ['extract:ore', 'extract:hydrogen']) {
      const [name] = recipe === 'extract:ore' ? ['Roll'] : ['Drum'];
      const sweep = (pace: number) => { const { part, tick } = sceneOf(1, pace, { recipe }), at = part(name!).rotation.z; for (let i = 0; i < 100; i++) tick(0.1, () => false); return Math.abs(part(name!).rotation.z - at); };
      expect(sweep(1)).toBeCloseTo(2 * sweep(0.5), 4);
      expect(sweep(1)).toBeGreaterThan(5);
      expect(sweep(0)).toBe(0);
    }
  });
  it('changes its lamps without building anything when the mine stops', () => {
    const { root, read, tick } = sceneOf(2, 1), before = [...root.children];
    expect(burning(root)).toBe('Lamp running');
    for (const [patch, lamps] of [[{ limiting: 'deposit_dry' }, 'Lamp dry'], [{ limiting: 'storage_full' }, 'Lamp full'], [{ runPct: 0 }, 'Lamp paused'], [{}, 'Lamp running']] as const) {
      expect(read!(sampleMine(2, 1, { patch }))).toBe(true);
      expect(burning(root)).toBe(lamps);
      tick(0.1, all);
    }
    expect(root.children).toEqual(before);
    expect(burning(sceneOf(2, 1, { workforce: 0 }).root)).toBe('');
  });
});

describe('the mine while it stands', () => {
  const lampOf = (p: T.Object3D, S: number) => { const l = Math.abs(p.position.y - S) < 0.1 ? DUTY.hall : DUTY.gallery; return Math.hypot(p.position.x - l.x, p.position.z - l.z); };
  const stops: [string, Options][] = [['paused', { patch: { runPct: 0, limiting: 'paused' } }], ['full', { patch: { limiting: 'storage_full', runPct: 100 } }], ['dry', { left: 0, patch: { limiting: 'deposit_dry', runPct: 100 } }]];
  it.each(stops)('%s from the first look: one lamp on each floor, the crew under it, every machine and tool at rest', (state, options) => {
    for (const recipe of ['extract:ore', 'extract:deuterium']) {
      const { root, people, tick, service, shafts, plan, heard, named, ...rest } = sceneOf(2, 0, { ...options, recipe }), before = pose(root);
      expect(plan.mine!.state).toBe(state);
      const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
      expect(light.pools).toHaveLength(3);
      expect(light.openings).toEqual([]);
      expect(new Set(light.pools.map((l) => Math.round(l.at.y * 10))).size).toBe(3);
      for (const p of people()) expect(lampOf(p, surfaceOf(2))).toBeLessThan(8);
      // A dry deposit is a bare face with nobody at it.
      if (state === 'dry') { expect(named('Face').every((f) => f.userData.shown === 0)).toBe(true); for (const p of people()) expect(p.position.z).toBeGreaterThan(-3.4); }
      for (let i = 0; i < 200; i++) { tick(0.1, all); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
      expect(pose(root)).toEqual(before);
    }
  });
  it('gathers everybody on their own floor and sends them back, with the same people and models', () => {
    const { root, read, tick, people } = sceneOf(2, 1), before = [...root.children], crew = people(), S = surfaceOf(2);
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(read!(sampleMine(2, 0))).toBe(true);
    let seconds = 0;
    const far = () => Math.max(...people().map((p) => lampOf(p, S)));
    while (far() > 8 && seconds < 150) { tick(0.1, all); seconds += 0.1; }
    // Nobody is waited for: the longest way is the one of the cage.
    expect(seconds).toBeLessThan(100);
    expect(read!(sampleMine(2, 1))).toBe(true);
    for (let i = 0; i < 400; i++) tick(0.1, all);
    expect(far()).toBeGreaterThan(8);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('is there at once, both ways, when nothing may move', () => {
    const { root, read, tick, people } = sceneOf(3, 1), S = surfaceOf(3);
    expect(read!(sampleMine(3, 0), true)).toBe(true);
    tick(0, all);
    const rest = pose(root);
    for (const p of people()) expect(lampOf(p, S)).toBeLessThan(8);
    for (let i = 0; i < 50; i++) tick(0.1, all);
    expect(pose(root)).toEqual(rest);
    expect(read!(sampleMine(3, 1), true)).toBe(true);
    tick(0, all);
    expect(Math.max(...people().map((p) => lampOf(p, S)))).toBeGreaterThan(8);
  });
});

describe('a mine that nobody serves', () => {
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
  it('is told apart from each other trouble at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { status: 'retooling' } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } },
      { patch: { condition: { hp: 5, maxHp: 9 } } }, { patch: { limiting: 'deposit_dry' } }, { patch: { limiting: 'storage_full' } }, { patch: { runPct: 0 } }, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, options).join('\n'))).size).toBe(troubles.length);
  });
});

describe('the cage', () => {
  it('is under the feet of whoever rides it, and opens a gate only in front of itself', () => {
    const { part, named, people, tick } = sceneOf(2, 1), floors = [surfaceOf(2), ...galleriesOf(2)], open = new Set<number>(), ridden: number[] = [];
    let high = part('Cage').position.y;
    for (let t = 0; t < 200; t += 1 / 15) {
      tick(1 / 15, all);
      const y = part('Cage').position.y;
      expect(Math.abs(y - high) * 15).toBeLessThan(1.3);
      high = y;
      for (const p of people()) if (Math.abs(p.position.x - CAGE.x) < 0.5 && p.position.z < CAGE.front - 0.3) { expect(Math.abs(p.position.y - y)).toBeLessThan(0.03); ridden.push(y); }
      named('Gate').forEach((g) => { if (Math.abs(g.position.x - CAGE.x) > CAGE.half / 2 + 0.05) { const floor = floors.findIndex((f) => Math.abs(f - g.position.y) < 0.1); open.add(floor); expect(Math.abs(y - floors[floor]!), `gate ${floor} at ${t.toFixed(1)} s`).toBeLessThan(0.05); } });
    }
    expect(open).toEqual(new Set([0, 2]));
    expect(Math.min(...ridden)).toBeLessThan(0.05);
    expect(Math.max(...ridden)).toBeGreaterThan(floors[0]! - 0.05);
    expect(SHAFT.wait).toBeGreaterThan(CAGE.front);
  });
});

describe('the sound of the mine', () => {
  it('follows the sliding leaves at their landing and the cage rope between floors', () => {
    const { heard, tick, named, part } = sceneOf(2, 1, { recipe: 'extract:oxygen' });
    const leaves = named('Gate').filter((_, i) => i % 2 === 0);
    const seen = new Set<string>();
    for (let i = 0; i < 1200; i++) {
      const was = leaves.map(o => o.position.x), height = part('Cage').position.y;
      tick(0.1, all);
      for (const v of heard!.voices) {
        seen.add(v.clip);
        if (v.clip === 'room/cage') {
          const index = Number(v.id.slice(5));
          expect(leaves[index]!.position.x).not.toBe(was[index]);
          expect(v.at[1]).toBeCloseTo(leaves[index]!.position.y + 1.195);
        }
        if (v.id === 'cage') {
          expect(v.clip).toBe('cable');
          expect(part('Cage').position.y).not.toBe(height);
        }
      }
    }
    expect(seen).toContain('room/cage');
    expect(seen).toContain('bottle');
    expect(seen).not.toContain('gate');
  });
  const listen = (level: number, recipe: string, seconds: number) => {
    const { heard, tick } = sceneOf(level, 1, { recipe }), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) {
      tick(0.1, all);
      for (const v of heard!.voices) {
        clips.add(v.clip);
        expect(v.power).toBeLessThan(1);
        if (recipe === 'extract:hydrogen' && v.clip === 'cable') expect(v.id).toBe('cage');
        if (v.id === 'winder') expect(v.at[0]).toBe(DRUM.x);
      }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    return { clips, hits };
  };
  it('comes from the drills, the belts, the crusher and the rope of a mine', () => {
    const { clips, hits } = listen(2, 'extract:ore', 120);
    for (const clip of ['drill', 'cable', 'crusher', 'belt', 'room/cage', 'wheel']) expect(clips, clip).toContain(clip);
    for (const clip of ['compressor', 'separator', 'gate', 'platform', 'bottle']) expect(clips).not.toContain(clip);
    for (const hit of ['step', 'lift', 'case', 'tip']) expect(hits, hit).toContain(hit);
    // The page loads these recordings and no other: one that is missing there would be silent.
    for (const hit of hits) expect(MINE_HITS, hit).toContain(hit);
  });
  it('comes from the compressor and the separator of a well', () => {
    const { clips, hits } = listen(1, 'extract:hydrogen', 60);
    for (const hit of hits) expect(MINE_HITS, hit).toContain(hit);
    for (const clip of ['compressor', 'separator', 'wheel', 'bottle', 'cable']) expect(clips, clip).toContain(clip);
    for (const clip of ['drill', 'crusher', 'belt', 'gate']) expect(clips).not.toContain(clip);
  });
  it('winds down when the mine is paused, and changes side with the view', () => {
    const { heard, tick, read } = sceneOf(1, 1), run = (seconds: number) => { const clips = new Set<string>(); for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) clips.add(v.clip === 'cable' ? v.id : v.clip); } return clips; };
    expect(run(10)).toContain('belt');
    read!(sampleMine(1, 0));
    run(6);
    const walk = run(90);
    for (const clip of ['belt', 'winder', 'crusher']) expect(walk, clip).not.toContain(clip);
    expect([...run(20)]).toEqual([]);
    const { room, start, narrow, deep } = rooms.mine.place(1), view = new SideView(room, start, narrow, deep);
    view.resize(1440, 780);
    const at = [FACES[0], 1.2, -6] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
