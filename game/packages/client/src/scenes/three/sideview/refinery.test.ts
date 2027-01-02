/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { REFINERY_RECIPES } from '../../../interior/refinery';
import { REFINERY_HITS } from '../../../interior/useRoomSound';
import { Atelier, paint } from '../atelier';
import { build as buildPlot } from '../architecture/refinery';
import { processPose } from '../architecture/stroke';
import { Joint } from '../jointSkin';
import { Kit } from './kit';
import { hear } from './microphone';
import { BELT, BENCH_X, bulbsAt, COLUMN_A, cradles, DECK, FLARE, lampsAt, pilot, TEMPO, shelved, shownOf } from './refineryPlan';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleRefinery } from './sampleRoom';
import { sourcesOf } from './standby';
import { bringMark, contentSignature, pickMark } from './stage';
import { screens } from './refineryCheck';
import { SideView } from './view';

type Options = Parameters<typeof sampleRefinery>[2];
const all = () => true, levels = [1, 2, 3] as const;
const sceneOf = (level: number, pace: number, options: Options = {}) => {
  const plan = sampleRefinery(level, pace, options), scene = openRoom(rooms.refinery.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person') };
};
/** The places of everything that a machine moves. */
const machines = ['Cup', 'Bath crystal', 'Carriage', 'Filling heads', 'Press plate', 'Test arm', 'Trays', 'Charges', 'Caps', 'Cooler fan', 'Roof fan', 'Return pump', 'Bench tool'];
const pose = (root: T.Object3D) => {
  const out: string[] = [];
  for (const o of root.children) {
    const flakes = o instanceof T.InstancedMesh;
    if ((flakes && o.name !== 'Stars') || machines.includes(o.name) || /^(Valve|Inlet|Gauge) /.test(o.name)) out.push([o.name, ...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), ...(flakes ? Array.from((o.instanceMatrix.array as Float32Array).slice(0, 320)) : [])].join(' '));
  }
  return out;
};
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
/** The same without its colours. */
const shape = (s: string) => s.replace(/-?\d{4,}(?=[,\]])/g, '#').replace(/\{"isColor[^}]*\}/g, '#');

describe('inside the refinery', () => {
  it.each(levels.flatMap((level) => ['', 'ram_scoop'].map((item) => [level, item] as const)))('level %i, bench "%s": each object of the list is found and picked on every screen', (level, item) => {
    const { plan, marks, people } = sceneOf(level, 1, { recipe: 'cells_from_nox', item });
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    // Both columns and every bulb open what the refinery makes.
    expect(marks.get('desk-column')!.pins).toHaveLength(2 + level);
    const { room, start, narrow } = rooms.refinery.place(level), view = new SideView(room, start, narrow);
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
  it('adds a bulb at each level, the exchangers at the second, the flare and the upper deck at the third', () => {
    const lines = levels.map((level) => drawn(level, {})), has = (name: string) => lines.map((l) => under(l, name) !== '');
    expect(has('bulb 1')).toEqual([true, true, true]);
    expect(has('bulb 2')).toEqual([false, true, true]);
    expect(has('bulb 3')).toEqual([false, false, true]);
    for (const part of ['column A', 'column B', 'main gallery', 'flight', 'roof block', 'return pump']) expect(has(part), part).toEqual([true, true, true]);
    for (const part of ['second gallery', 'catwalk', 'trestle', 'cooler 1', 'cooler 2']) expect(has(part), part).toEqual([false, true, true]);
    for (const part of ['upper deck', 'ladder', 'beacon A', 'beacon B', 'flare stack']) expect(has(part), part).toEqual([false, false, true]);
    expect(under(lines[1]!, 'exchanger bed')).not.toBe(under(lines[2]!, 'exchanger bed'));
    // The furniture of a level is the same at the next one: never bigger.
    for (const name of ['column A', 'column B', 'bulb 1', 'bath', 'crystal rack', 'flight']) expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1);
  });
  it('tells the four crystals apart by their cut, not by their colour alone', () => {
    const cuts = REFINERY_RECIPES.map((recipe) => under(drawn(1, { recipe }), 'crystals'));
    expect(new Set(cuts).size).toBe(4);
    expect(new Set(cuts.map(shape)).size).toBe(4);
  });
  it('fills four cells on a tray with the crystal that gives four, and two with the others', () => {
    const { outputs } = { outputs: REFINERY_RECIPES.map((recipe) => sampleRefinery(1, 1, { recipe }).refinery!.cells) };
    expect(outputs).toEqual([2, 2, 2, 4]);
    for (const [i, recipe] of REFINERY_RECIPES.entries()) expect(under(drawn(1, { recipe }), 'filling heads').split('\n').filter((l) => l.includes('"gauge"'))).toHaveLength(outputs[i]!);
  });
  it('shows on the bench which accessory is made, and nothing when none is ordered', () => {
    const items = ['heat_recycler', 'heat_recycler_enhanced', 'ram_scoop', 'ram_scoop_enhanced'], articles = items.map((item) => under(drawn(1, { item }), 'article'));
    expect(new Set(articles.map(shape)).size).toBe(4);
    expect(under(drawn(1, {}), 'article')).toBe('');
    expect(sceneOf(1, 1).named('Bench tool')).toHaveLength(0);
  });
});

describe('the refinery follows the readings', () => {
  it('shows the stock in its silo, its cradles and its shelves, and builds nothing', () => {
    const { root, named, read, plan, tick, people } = sceneOf(2, 1, { recipe: 'cells_from_hot' }), before = [...root.children], crew = people(), count = (name: string) => named(name)[0]!.userData.shown as number;
    for (let i = 0; i < 40; i++) tick(0.1, all);
    expect(read!(plan)).toBe(false);
    for (const stock of [{ crystal_hot: 1e5, silicon: 1e5, fuel_cells: 1e5 }, { crystal_hot: 40, silicon: 30, fuel_cells: 20 }, { crystal_hot: 0, silicon: 0, fuel_cells: 0 }]) {
      const next = sampleRefinery(2, 1, { recipe: 'cells_from_hot', stock }), { feeds, product } = next.refinery!;
      expect(contentSignature(next)).toBe(contentSignature(plan));
      expect(read!(next)).toBe(true);
      expect(count('Crystals')).toBe(shownOf(feeds[0]!.share, cradles.length));
      expect(count('Cells')).toBe(shownOf(product.share, shelved.length));
    }
    expect([count('Crystals'), count('Cells')]).toEqual([0, 0]);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('turns twice as fast at twice the pace, and stands at zero', () => {
    const sweep = (pace: number) => { const { part, tick } = sceneOf(2, pace), at = part('Cooler fan').rotation.y; for (let i = 0; i < 100; i++) tick(0.1, () => false); return Math.abs(part('Cooler fan').rotation.y - at); };
    expect(sweep(1)).toBeCloseTo(2 * sweep(0.5), 4);
    expect(sweep(1)).toBeGreaterThan(5);
    expect(sweep(0)).toBe(0);
  });
  it('changes its lamps without building anything when the line stops, and names what is missing by its frame', () => {
    const { root, read, tick } = sceneOf(2, 1, { recipe: 'cells_from_hot' }), before = [...root.children];
    expect(burning(root)).toBe('Lamp running');
    const go = (patch: object, stock = {}) => { read!(sampleRefinery(2, 1, { recipe: 'cells_from_hot', patch, stock })); tick(0.1, all); return burning(root).split(',').sort().join(); };
    expect(go({ limiting: 'storage_full' })).toBe('Lamp full');
    expect(go({ runPct: 0 })).toBe('Lamp paused');
    expect(go({ limiting: 'input:silicon' }, { silicon: 0 })).toContain('Lamp silicon');
    expect(go({ limiting: 'input:silicon' }, { silicon: 0 })).not.toContain('Lamp crystal');
    expect(go({ limiting: 'input:crystal_hot' }, { crystal_hot: 0 })).toContain('Lamp crystal');
    expect(go({})).toBe('Lamp running');
    expect(root.children).toEqual(before);
    expect(burning(sceneOf(2, 1, { workforce: 0 }).root)).toBe('');
  });
});

describe('the refinery while it stands', () => {
  const lampOf = (p: T.Object3D, level: number) => Math.min(...Object.entries(lampsAt(level)).filter(([, l]) => Math.abs(l.floor - p.position.y) < 0.1).map(([, l]) => Math.hypot(p.position.x - l.x, p.position.z - l.z)));
  const stops: [string, Options][] = [['paused', { patch: { runPct: 0, limiting: 'paused' } }], ['full', { patch: { limiting: 'storage_full', runPct: 100 } }], ['missing', { stock: { silicon: 0 }, patch: { limiting: 'input:silicon', runPct: 100 } }]];
  it.each(stops)('%s from the first look: the crew under its lamps, every machine and tool at rest', (state, options) => {
    for (const level of [1, 3]) {
      const { root, people, tick, service, shafts, plan, heard, named: _, part: __, ...rest } = sceneOf(level, 0, options), before = pose(root);
      expect(plan.refinery!.state).toBe(state);
      const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
      expect(light.pools).toHaveLength(Object.keys(lampsAt(level)).length);
      expect(light.openings).toEqual([]);
      for (const p of people()) expect(lampOf(p, level)).toBeLessThan(8);
      for (let i = 0; i < 200; i++) { tick(0.1, all); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
      expect(pose(root)).toEqual(before);
    }
  });
  it('puts out the flare, the bubbles and the liquor that climbs with the line', () => {
    const shown = (pace: number) => { const { root, tick } = sceneOf(3, pace); for (let i = 0; i < 20; i++) tick(0.1, all); return root.children.filter((o): o is T.InstancedMesh => o instanceof T.InstancedMesh && o.name === 'Water').map((o) => { let n = 0; for (let i = 0; i < o.count; i++) if (Math.abs((o.instanceMatrix.array as Float32Array)[i * 16]!) > 1e-3) n++; return n; }); };
    const [run, halt] = [shown(1), shown(0)];
    expect(run).toHaveLength(3);
    for (const n of run) expect(n).toBeGreaterThan(20);
    expect(halt).toEqual([0, 0, 0]);
  });
  it('keeps the bench at work: an order does not wait for the line', () => {
    const { root, tick, part, people } = sceneOf(1, 0, { item: 'ram_scoop' }), bench = BENCH_X, at = part('Bench tool').position.x, before = pose(root).filter((l) => l.startsWith('Cup'));
    let far = 0;
    for (let i = 0; i < 100; i++) { tick(0.1, all); far = Math.max(far, Math.abs(part('Bench tool').position.x - at)); }
    expect(far).toBeGreaterThan(0.6);
    expect(pose(root).filter((l) => l.startsWith('Cup'))).toEqual(before);
    expect(people().filter((p) => Math.abs(p.position.x - bench) < 1.2 && p.position.z < -4)).toHaveLength(1);
  });
  it('gathers everybody on their own floor and sends them back, with the same people and models', () => {
    const { root, read, tick, people } = sceneOf(2, 1), before = [...root.children], crew = people(), floors = crew.map((p) => p.position.y > 1);
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(read!(sampleRefinery(2, 0))).toBe(true);
    const down = () => people().filter((p) => p.position.y < 1);
    let seconds = 0;
    while (Math.min(...down().map((p) => p.position.z)) < -3.2 && seconds < 120) { tick(0.1, all); seconds += 0.1; }
    expect(seconds).toBeLessThan(60);
    expect(people().map((p) => p.position.y > 1)).toEqual(floors);
    expect(read!(sampleRefinery(2, 1))).toBe(true);
    for (let i = 0; i < 400; i++) tick(0.1, all);
    expect(Math.min(...down().map((p) => p.position.z))).toBeLessThan(-4);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('is there at once, both ways, when nothing may move', () => {
    const { root, read, tick, people } = sceneOf(3, 1);
    expect(read!(sampleRefinery(3, 0), true)).toBe(true);
    tick(0, all);
    const rest = pose(root);
    for (const p of people()) expect(lampOf(p, 3)).toBeLessThan(8);
    for (let i = 0; i < 50; i++) tick(0.1, all);
    expect(pose(root)).toEqual(rest);
    expect(read!(sampleRefinery(3, 1), true)).toBe(true);
    tick(0, all);
    expect(Math.min(...people().filter((p) => p.position.y < 1).map((p) => p.position.z))).toBeLessThan(-4);
  });
});

describe('a refinery that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }], ['refit', { patch: { status: 'retooling' } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark and silent: %s', (_, options) => {
    const { root, tick, heard, shafts, glows, openings, people, part } = sceneOf(2, 1, { ...options, item: 'ram_scoop' }), before = pose(root);
    expect(people()).toHaveLength(0);
    expect(shafts.every((s) => !s.power) && glows.every((g) => !g.power)).toBe(true);
    expect(openings).toEqual([]);
    for (let i = 0; i < 200; i++) tick(0.1, all);
    expect(pose(root)).toEqual(before);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
    expect(part('Cells').userData.shown).toBeGreaterThan(0);
  });
  it('is told apart from each other trouble at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { status: 'retooling' } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }, { patch: { condition: { hp: 5, maxHp: 9 } } },
      { patch: { limiting: 'input:silicon' }, stock: { silicon: 0 } }, { patch: { limiting: 'input:crystal_cold' }, stock: { crystal_cold: 0 } }, { patch: { limiting: 'storage_full' } }, { patch: { runPct: 0 } }, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, options).join('\n'))).size).toBe(troubles.length);
  });
});

describe('the sound of the refinery', () => {
  it('fills only while the charge rises and seals once as the caps appear', () => {
    const { heard, tick } = sceneOf(1, 1);
    let seals = 0;
    for (let frame = 1; frame <= 320; frame++) {
      tick(0.05, all);
      const phase = (3 + frame * 0.05 * 0.75) % 12;
      if (Math.abs(phase - 3.9) > 0.001 && Math.abs(phase - 6.8) > 0.001)
        expect(heard!.voices.some(v => v.clip === 'room/fill')).toBe(phase > 3.9 && phase < 6.8);
      for (const strike of heard!.strikes) if (strike.hit === 'seal') {
        expect(Math.abs(phase - 3.9)).toBeLessThan(0.04);
        seals++;
      }
    }
    expect(seals).toBe(1);
  });
  const listen = (level: number, options: Options, seconds: number) => {
    const { heard, tick } = sceneOf(level, 1, options), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) {
      tick(0.1, all);
      for (const v of heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThan(1); if (v.id === 'liquor') expect(Math.abs(v.at[0] - COLUMN_A.x)).toBeLessThan(1.5); }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    return { clips, hits };
  };
  it('comes from the cup, the bath, the columns, the filling line and the crew', () => {
    const { clips, hits } = listen(1, {}, 90);
    for (const clip of ['cable', 'slide', 'belt', 'room/bath', 'room/liquor', 'room/fill', 'return', 'wheel', 'fan', 'pump']) expect(clips, clip).toContain(clip);
    for (const clip of ['flare', 'room/finish']) expect(clips, clip).not.toContain(clip);
    for (const hit of ['dip', 'seal', 'coupling', 'release', 'step', 'tread', 'lift', 'case']) expect(hits, hit).toContain(hit);
    // The page loads these recordings and no other: one that is missing there would be silent.
    for (const hit of hits) expect(REFINERY_HITS, hit).toContain(hit);
  });
  it('adds the fan, the flare and the bench where they are', () => {
    const { clips, hits } = listen(3, { item: 'heat_recycler' }, 40);
    for (const clip of ['fan', 'flare', 'room/finish']) expect(clips, clip).toContain(clip);
    for (const hit of hits) expect(REFINERY_HITS, hit).toContain(hit);
  });
  it('winds down when the refinery is paused, and changes side with the view', () => {
    const { heard, tick, read } = sceneOf(1, 1), run = (seconds: number) => { const clips = new Set<string>(); for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) clips.add(v.clip); } return clips; };
    expect(run(20)).toContain('room/bath');
    read!(sampleRefinery(1, 0));
    run(6);
    const walk = run(60);
    for (const clip of ['belt', 'cable', 'room/bath', 'room/liquor', 'room/fill', 'return']) expect(walk, clip).not.toContain(clip);
    expect([...run(20)]).toEqual([]);
    const { room, start, narrow } = rooms.refinery.place(1), view = new SideView(room, start, narrow);
    view.resize(1440, 780);
    const at = [bulbsAt(1)[0]!, BELT.y, BELT.z] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
    expect(DECK.y).toBeGreaterThan(4);
  });
});

describe('the drive of the refinery in the open', () => {
  it('uses the five blades of each fan, one ochre blade to show the turn', () => {
    const lines = drawn(3, {});
    for (const fan of ['roof fan', 'cooler fan']) {
      const blades = under(lines, fan).split('\n').filter((s) => s.startsWith('box['));
      expect(blades).toHaveLength(5);
      expect(blades.filter((s) => s.includes(',' + paint.ochre + ','))).toHaveLength(1);
    }
  });

  it('matches the map drive for fans, pump, inlets, levels and pilot, and quiets the flare when stopped', () => {
    const line = buildPlot(3, new Atelier());
    const joints = new Map([...line.sweeps.keys()].map((name) => [name, new Joint()] as const));
    const drive = line.bind(joints, processPose);
    const turns = [['hall', 'Roof fan', 'y'], ['exchanger', 'Cooler fan', 'y'], ['pump', 'Return pump', 'x']] as const;
    const shafts = turns.map(([joint, name, axis]) => ({ name, axis, turn: vi.spyOn(joints.get(joint)!, 'turn') }));
    const flame = vi.spyOn(joints.get('flame')!, 'transform');
    const receivers = bulbsAt(3).map((_, i) => ({
      valve: vi.spyOn(joints.get('valve-' + i)!, 'turn'),
      glass: vi.spyOn(joints.get('level-' + i)!, 'stretch'),
    }));
    const { tick, glows, part, read, heard } = sceneOf(3, 1);
    const fire = glows.find((g) => g.at.y > FLARE.height)!;
    expect(fire).toBeDefined();
    const seen: number[] = [];
    for (let frame = 1; frame <= 320; frame++) {
      tick(0.05, all);
      const seconds = 3 / TEMPO + frame * 0.05;
      drive({ seconds, phase: 0, activity: 1, pressure: 1, engaged: 1 }, 0, false, false);
      for (const { name, axis, turn } of shafts) expect(part(name).rotation[axis], name).toBeCloseTo(turn.mock.lastCall![2], 6);
      for (const [i, { valve, glass }] of receivers.entries()) {
        expect(part('Inlet ' + i).rotation.y).toBeCloseTo(valve.mock.lastCall![2], 6);
        expect(part('Gauge ' + i).scale.y).toBeCloseTo(glass.mock.lastCall![2], 6);
      }
      const size = flame.mock.lastCall![3];
      expect(pilot(seconds, 1)).toBeCloseTo(size, 6);
      expect(fire.power).toBeCloseTo(58 * size);
      const voice = heard!.voices.find((v) => v.id === 'flare')!;
      expect(voice.at).toEqual([FLARE.x, FLARE.height, FLARE.z]);
      expect(voice.power).toBeCloseTo(0.3 * Math.sqrt(size));
      seen.push(fire.power);
    }
    expect(Math.max(...seen)).toBeCloseTo(2 * Math.min(...seen));
    expect(Math.min(...seen)).toBeGreaterThan(0);
    read!(sampleRefinery(3, 0));
    for (let i = 0; i < 60; i++) tick(0.1, all);
    expect(fire.power).toBe(0);
    expect(heard!.voices.some((v) => v.id === 'flare')).toBe(false);
  });

  it('keeps the pilot at a low pace and only lights the tanks and columns with the selected crystal', () => {
    const colours = REFINERY_RECIPES.map((recipe) => {
      const { glows, tick } = sceneOf(3, 0.25, { recipe });
      tick(0.1, all);
      const fire = glows.find((g) => g.at.y > FLARE.height)!;
      expect(fire.power).toBeCloseTo(58 * 0.5 * 0.25);
      const process = glows.filter((g) => g !== fire);
      expect(process).toHaveLength(6);
      expect(process.every((g) => g.color === process[0]!.color && g.power > 0)).toBe(true);
      return process[0]!.color;
    });
    expect(new Set(colours).size).toBe(4);
  });

  it('changes the sky and weather in place even in reduced motion with no crew', () => {
    const { root, plan, read, tick, heard } = sceneOf(3, 0, { workforce: 0 });
    const stars = root.getObjectByName('Stars')!, flurry = root.getObjectByName('Fall snow') as T.InstancedMesh;
    const night = sampleRefinery(3, 0, { workforce: 0, outside: { daylight: 0, fall: null } });
    const snow = sampleRefinery(3, 0, { workforce: 0, outside: { daylight: 0, fall: { kind: 'snow', strength: 1 } } });
    expect(contentSignature(plan)).toBe(contentSignature(snow));
    expect(stars.visible).toBe(false);
    expect(read!(night, true)).toBe(true);
    expect(stars.visible).toBe(true);
    expect(read!(snow, true)).toBe(true);
    expect(stars.visible).toBe(false);
    expect(flurry.visible).toBe(true);
    const at = flurry.instanceMatrix.array.slice();
    tick(0, all);
    expect(flurry.instanceMatrix.array).toEqual(at);
    tick(1, all);
    expect(flurry.instanceMatrix.array).not.toEqual(at);
    expect(heard!.voices).toEqual([]);
    expect(read!(plan, true)).toBe(true);
    expect(flurry.visible).toBe(false);
  });
});
