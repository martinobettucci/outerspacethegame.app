/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { CRYSTAL_RESOURCES, roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { EXTRACTOR_HITS } from '../../../interior/useRoomSound';
import { ALOFT, ARMS, BED, DUTY, dutyAt, GALLERY, laidIn, LAP, SPIRES } from './crystalPlan';
import { Kit } from './kit';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleExtractor } from './sampleRoom';
import { sourcesOf } from './standby';
import { cuts } from '../architecture/factoryCycles';
import { gem, pieceGeometry } from './crystalLooks';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';

type Options = Parameters<typeof sampleExtractor>[2];
const all = () => true, levels = [1, 2, 3] as const;
const sceneOf = (level: number, pace: number, options: Options = {}) => {
  const plan = sampleExtractor(level, pace, options), scene = openRoom(rooms.crystal_extractor.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person') };
};
/** The places of everything that a machine moves. */
const machines = ['Bed', 'Arm 1', 'Arm 2', 'Arm 3', 'Beam 1', 'Beam 2', 'Beam 3', 'Pieces', 'Fan', 'Coolant', 'Dish', 'Sight', 'Jet wheel', 'Water'];
const pose = (root: T.Object3D) => root.children.filter((o) => machines.includes(o.name)).map((o) => [o.name, ...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(),
  ...(o instanceof T.InstancedMesh ? Array.from(o.instanceMatrix.array as Float32Array) : [])].join(' '));
const burning = (root: T.Object3D) => root.children.filter((o) => o.name.startsWith('Lamp ') && o.visible).map((o) => o.name).join();
/** Everything that a builder asks to draw, one line for each solid. A shape of its own gives its number of corners, not its colour. */
function drawn(level: number, options: Options) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? [v.type, v.getAttribute('position').count] : v)))); return real.apply(this, a) as never; });
  });
  let lamps = '';
  try { lamps = burning(sceneOf(level, 0.5, options).root); } finally { spies.forEach((s) => s.mockRestore()); }
  return [...lines, lamps];
}
/** What is drawn under one name. */
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;

describe('inside the crystal extractor', () => {
  it.each(levels.flatMap((level) => (['crystal_hot', 'crystal_nox'] as const).map((crystal) => [level, crystal] as const)))('level %i, %s: each object of the list is found and picked on every screen', (level, crystal) => {
    const { plan, marks, people } = sceneOf(level, 1, { crystal });
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    // The options of the building are the same as ever: none is lost with the place, none is new.
    expect([...marks.keys()].sort()).toEqual(['bulk-' + crystal, 'desk-beams', ...(level < 3 ? ['desk-level'] : []), 'desk-shift', 'desk-spires']);
    expect(marks.get('desk-spires')!.pins).toHaveLength(1);
    const { room, start, narrow } = rooms.crystal_extractor.place(level), view = new SideView(room, start, narrow);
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
  it('grows as its outline does: one arm more a level, a second tower with its tank, then the dish and the emitters', () => {
    const at = levels.map((level) => sceneOf(level, 0)), count = (name: string) => at.map((s) => s.named(name).length);
    // Turret, both bars and the head of each arm.
    for (const [i, n] of [[1, [4, 4, 4]], [2, [0, 4, 4]], [3, [0, 0, 4]]] as const) { expect(count('Arm ' + i)).toEqual(n); expect(count('Beam ' + i)).toEqual(n.map((x) => x / 4)); }
    expect(count('Sight')).toEqual([1, 2, 3]);
    expect(count('Fan')).toEqual([1, 2, 2]);
    expect(count('Coolant')).toEqual([1, 2, 2]);
    expect(count('Dish')).toEqual([0, 0, 1]);
    expect(at.map((s) => s.root.children.filter((o) => o.name.startsWith('Contents')).length)).toEqual([1, 2, 3]);
    // Everything that stands at one level stands at the same place at the next one.
    const spots = (s: (typeof at)[number]) => s.root.children.filter((o) => /^(Arm|Fan|Coolant|Bed|Sight)/.test(o.name)).map((o) => [o.name, ...o.position.toArray().map((x) => x.toFixed(2))].join(' '));
    for (const i of [0, 1]) for (const one of spots(at[i]!)) expect(spots(at[i + 1]!), one).toContain(one);
    const emitters = levels.map((level) => under(drawn(level, {}), 'violet post').split('\n').length);
    expect(emitters[0]).toBe(emitters[1]);
    expect(emitters[2]).toBeGreaterThan(emitters[1]!);
  });
  it('tells the four crystals apart by their shape, not by their colour alone', () => {
    const shape = (s: string) => s.replace(/-?\d{4,}(?=[,\]])/g, '#'), all4 = CRYSTAL_RESOURCES.map((crystal) => { const lines = drawn(1, { crystal }); return { seam: shape(under(lines, 'seam')), rack: shape(under(lines, 'laid crystal')), box: shape(under(lines, 'container')) }; });
    for (const part of ['seam', 'rack', 'box'] as const) { expect(all4.every((a) => a[part].length > 40), part).toBe(true); expect(new Set(all4.map((a) => a[part])).size, part).toBe(CRYSTAL_RESOURCES.length); }
    // Whole crystals, lying crystals and pieces on the line all have the facets and the point of their model.
    for (const kind of CRYSTAL_RESOURCES) {
      const { sides, cap } = cuts[kind], seen: T.BufferGeometry[] = [];
      gem({ add: (_: string, __: number, g: T.BufferGeometry) => seen.push(g) } as unknown as Kit, kind, new T.Matrix4(), 1, 3);
      expect(seen.map((g) => g.getAttribute('position').count), kind).toEqual([12 * sides, 12 * sides]);
      seen[0]!.computeBoundingBox();
      expect(seen[0]!.boundingBox!.max.y, kind).toBeCloseTo(3 * (1 - cap));
      expect(pieceGeometry(kind).getAttribute('position').count, kind).toBe(24 * sides);
    }
    expect(new Set(CRYSTAL_RESOURCES.map((kind) => cuts[kind].sides)).size).toBe(CRYSTAL_RESOURCES.length);
  });
});

describe('the extractor follows the readings', () => {
  it('lowers its spires and fills its racks and stores, and builds nothing', () => {
    const { root, part, read, plan, tick, people } = sceneOf(2, 1, { left: 1, stock: 20 }), before = [...root.children], crew = people();
    for (let i = 0; i < 40; i++) tick(0.1, all);
    expect(read!(plan)).toBe(false);
    for (const [left, stock] of [[0.6, 200], [0.1, 500], [0, 900]] as const) {
      const next = sampleExtractor(2, left ? 1 : 0, { left, stock, patch: left ? {} : { limiting: 'deposit_dry' } });
      expect(contentSignature(next)).toBe(contentSignature(plan));
      expect(read!(next)).toBe(true);
      expect(part('Laid crystals').userData.shown).toBe(2 * laidIn(next.crystal!.share));
      for (const i of [1, 2]) expect(part('Contents ' + i).scale.y).toBeCloseTo(next.crystal!.share);
      expect(read!(next)).toBe(false);
    }
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('turns twice as fast at twice the output, and stands at zero', () => {
    const sweep = (pace: number) => { const { part, tick } = sceneOf(1, pace), at = part('Fan').rotation.y; for (let i = 0; i < 100; i++) tick(0.1, () => false); return Math.abs(part('Fan').rotation.y - at); };
    expect(sweep(1)).toBeCloseTo(2 * sweep(0.5), 4);
    expect(sweep(1)).toBeGreaterThan(5);
    expect(sweep(0)).toBe(0);
  });
  it('sends each piece to its drawer: as many as were cut, none left in the air', () => {
    const { part, tick, heard } = sceneOf(3, 1);
    let cut = 0, landed = 0, kept = 0;
    const pieces = part('Pieces') as T.InstancedMesh, m = new T.Matrix4(), size = new T.Vector3(), spot = new T.Vector3(), q = new T.Quaternion(), was = Array.from({ length: pieces.count }, () => false);
    for (let t = 0; t < 20 * LAP; t += 0.05) {
      tick(0.05, all);
      for (const s of heard!.strikes) { if (s.hit === 'chips' && s.at[1] > BED.deck - 0.1) landed++; if (s.hit === 'pad') kept++; }
      for (let i = 0; i < pieces.count; i++) { pieces.getMatrixAt(i, m); m.decompose(spot, q, size); const shown = size.x > 1e-6; if (shown && !was[i]) cut++; was[i] = shown; }
    }
    // Three pieces a stroke, one stroke of each of three arms a lap, and what is on its way at both ends.
    for (const n of [cut, landed, kept]) expect(Math.abs(n - 180)).toBeLessThanOrEqual(24);
    expect(Math.abs(landed - kept)).toBeLessThanOrEqual(24);
  });
  it('opens a beam once a stroke and never makes it blink', () => {
    const { part, tick } = sceneOf(1, 1);
    let opened = 0, was = 0, last = -Infinity;
    for (let t = 0; t < 10 * LAP; t += 0.05) { tick(0.05, all); const now = Number(part('Beam 1').scale.z > 0.3); if (now && !was) { opened++; expect(t - last).toBeGreaterThan(LAP - 1); last = t; } was = now; }
    expect(Math.abs(opened - 10)).toBeLessThanOrEqual(1);
  });
  it('changes its lamps without building anything when it stops', () => {
    const { root, read, tick } = sceneOf(2, 1), before = [...root.children];
    expect(burning(root)).toBe('Lamp running');
    for (const [patch, lamps] of [[{ limiting: 'deposit_dry' }, 'Lamp dry'], [{ limiting: 'storage_full' }, 'Lamp full'], [{ runPct: 0 }, 'Lamp paused'], [{}, 'Lamp running']] as const) {
      expect(read!(sampleExtractor(2, 1, { patch }))).toBe(true);
      expect(burning(root)).toBe(lamps);
      tick(0.1, all);
    }
    expect(root.children).toEqual(before);
    expect(burning(sceneOf(2, 1, { workforce: 0 }).root)).toBe('');
  });
});

describe('the extractor while it stands', () => {
  /** Whoever waits up at the bed has a lamp there. */
  const fromLamp = (p: T.Object3D, level: number) => p.position.y > 1 ? Math.hypot(p.position.x - ALOFT.x, p.position.y - GALLERY.y, p.position.z - ALOFT.z) : Math.min(...dutyAt(level).map((x) => Math.hypot(p.position.x - x, p.position.z - DUTY.z)));
  const stops: [string, Options][] = [['paused', { patch: { runPct: 0, limiting: 'paused' } }], ['full', { patch: { limiting: 'storage_full', runPct: 100 } }], ['dry', { left: 0, patch: { limiting: 'deposit_dry', runPct: 100 } }]];
  it.each(stops)('%s from the first look: beams off, arms aside, bed still, the crew under its lamps', (state, options) => {
    const { root, people, tick, service, shafts, plan, heard, named, part, ...rest } = sceneOf(3, 0, options), before = pose(root);
    expect(plan.crystal!.state).toBe(state);
    const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
    expect(light.pools).toHaveLength(dutyAt(3).length + 1);
    expect(light.openings).toEqual([]);
    for (const p of people()) expect(fromLamp(p, 3)).toBeLessThan(4.6);
    for (const [i, arm] of ARMS.entries()) {
      expect(part('Beam ' + (i + 1)).scale.z).toBeLessThan(0.001);
      // The head of an arm that waits stands well outside the crystal that it cuts.
      const head = named('Arm ' + (i + 1)).at(-1)!, spire = SPIRES[arm.spire]!;
      expect(Math.hypot(head.position.x - BED.x - spire.x, head.position.z - BED.z - spire.z)).toBeGreaterThan(1.8);
    }
    for (let i = 0; i < 200; i++) { tick(0.1, all); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
    expect(pose(root)).toEqual(before);
  });
  it('closes the beam before the arm leaves, lands what is in the air, then keeps still', () => {
    for (const lead of [2.6, 4, 5.8, 7.4, 9]) {
      const { root, part, named, read, tick } = sceneOf(2, 1);
      for (let t = 0; t < lead; t += 0.05) tick(0.05, all);
      expect(read!(sampleExtractor(2, 0))).toBe(true);
      let last = named('Arm 1').at(-1)!.position.clone();
      for (let t = 0; t < 14; t += 0.05) {
        tick(0.05, all);
        const head = named('Arm 1').at(-1)!.position;
        // The arm still ends its stroke with an open beam only on the line of its crystal.
        if (part('Beam 1').scale.z > 0.05) expect(head.distanceTo(last) / 0.05).toBeLessThan(0.05);
        last = head.clone();
      }
      const pieces = part('Pieces') as T.InstancedMesh, m = new T.Matrix4();
      for (let i = 0; i < pieces.count; i++) { pieces.getMatrixAt(i, m); const e = m.elements; if (Math.hypot(e[0]!, e[1]!, e[2]!) > 1e-3) expect(e[13]!).toBeLessThan(BED.deck + 0.3); }
      const still = pose(root).filter((l) => !/^(Sight|Jet wheel)/.test(l));
      for (let i = 0; i < 40; i++) tick(0.1, all);
      expect(pose(root).filter((l) => !/^(Sight|Jet wheel)/.test(l))).toEqual(still);
    }
  });
  it('gathers everybody and sends them back, with the same people and models', () => {
    const { root, read, tick, people } = sceneOf(2, 1), before = [...root.children], crew = people(), far = () => Math.max(...people().map((p) => fromLamp(p, 2)));
    for (let i = 0; i < 100; i++) tick(0.1, all);
    const spots = () => people().map((p) => p.position.clone());
    expect(read!(sampleExtractor(2, 0))).toBe(true);
    let seconds = 0, last = spots(), quiet = 0;
    while (quiet < 3 && seconds < 90) { tick(0.1, all); seconds += 0.1; const now = spots(); quiet = now.every((p, i) => p.distanceTo(last[i]!) < 1e-4) ? quiet + 0.1 : 0; last = now; }
    expect(seconds).toBeLessThan(60);
    expect(far()).toBeLessThan(4.6);
    expect(read!(sampleExtractor(2, 1))).toBe(true);
    for (let i = 0; i < 300; i++) tick(0.1, all);
    expect(spots().some((p, i) => p.distanceTo(last[i]!) > 2)).toBe(true);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('is there at once, both ways, when nothing may move', () => {
    const { root, read, tick, part, people } = sceneOf(3, 1);
    expect(read!(sampleExtractor(3, 0), true)).toBe(true);
    tick(0, all);
    const rest = pose(root);
    for (const p of people()) expect(fromLamp(p, 3)).toBeLessThan(4.6);
    expect(part('Beam 1').scale.z).toBeLessThan(0.001);
    for (let i = 0; i < 50; i++) tick(0.1, all);
    expect(pose(root)).toEqual(rest);
    expect(read!(sampleExtractor(3, 1), true)).toBe(true);
    tick(0, all);
    expect(pose(root)).not.toEqual(rest);
  });
});

describe('an extractor that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }], ['refit', { patch: { status: 'retooling' } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark and silent: %s', (_, options) => {
    const { root, tick, heard, shafts, glows, openings, people, part } = sceneOf(2, 1, options), before = pose(root);
    expect(people()).toHaveLength(0);
    expect(shafts.every((s) => !s.power) && glows.every((g) => !g.power)).toBe(true);
    expect(openings).toEqual([]);
    expect(part('Beam 1').scale.z).toBeLessThan(0.001);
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

describe('the sound of the extractor', () => {
  it('comes from the bed, the beams, the arms, the rollers and the washer, and only from recordings that the page loads', () => {
    const { heard, tick } = sceneOf(3, 1), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < 1200; i++) {
      tick(0.1, all);
      for (const v of heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThan(1); if (v.id === 'bed') expect(v.at[0]).toBe(BED.x); }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    for (const clip of ['shaker', 'room/beam', 'slide', 'belt', 'jet', 'pump', 'fan', 'wheel']) expect(clips, clip).toContain(clip);
    // One that is missing in the list would be silent, one too many would be loaded for nothing.
    for (const hit of ['crack', 'chips', 'pad']) expect(hits).toContain(hit);
    expect(hits).toEqual(new Set(EXTRACTOR_HITS));
  });
  it('winds down when the extractor is paused, and changes side with the view', () => {
    const { heard, tick, read } = sceneOf(1, 1), run = (seconds: number) => { const clips = new Set<string>(); for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) clips.add(v.clip); } return clips; };
    expect(run(10)).toContain('shaker');
    read!(sampleExtractor(1, 0));
    run(8);
    const walk = run(60);
    for (const clip of ['shaker', 'room/beam', 'belt', 'jet', 'pump']) expect(walk, clip).not.toContain(clip);
    expect([...run(20)]).toEqual([]);
    const { room, start, narrow } = rooms.crystal_extractor.place(1), view = new SideView(room, start, narrow);
    view.resize(1440, 780);
    const at = [BED.x, 1.2, BED.z] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
