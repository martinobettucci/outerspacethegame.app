/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { roomCrewSize, type SkyPart } from '@atg/shared';
import * as T from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RESEARCH_HITS } from '../../../interior/useRoomSound';
import { study } from '../architecture/stationCycles';
import { Kit } from './kit';
import { hear } from './microphone';
import { CYCLE, studyAt } from './research';
import { ARC, bandAt, CENTER, LENS, TOWER } from './researchPlan';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleResearch } from './sampleRoom';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';

type Options = NonNullable<Parameters<typeof sampleResearch>[1]>;
const all = () => true, levels = [1, 2, 3] as const;
const sceneOf = (level: number, options: Options = {}) => {
  const plan = sampleResearch(level, options), scene = openRoom(rooms.research_center.build, plan);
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
/** What is drawn under one name. */
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
/** The parts of a row of lamps, or of drops, that are really there. */
const shown = (o: T.Object3D) => { const m = new T.Matrix4(), i = o as T.InstancedMesh; let n = 0; for (let k = 0; k < i.count; k++) { i.getMatrixAt(k, m); if (m.getMaxScaleOnAxis() > 0) n++; } return n; };
const poseOf = (root: T.Object3D) => { root.updateMatrixWorld(true); const out: number[] = []; root.traverse((o) => { out.push(...o.matrixWorld.elements); }); return out.join(); };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;
const MOVING = ['Carousel', 'Lens', 'Band', 'File drawer', 'Heads', 'Arc light'];

describe('inside the research center', () => {
  it.each(levels)('level %i: each object of the list is found and picked on every screen', (level) => {
    const { plan, marks, people } = sceneOf(level, { item: 'survey_suite' });
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    expect(marks.has('table') && marks.has('bench') && marks.has('desk-shift')).toBe(true); expect(marks.has('desk-level')).toBe(level < 3);
    const { room, start, narrow } = rooms.research_center.place(level), view = new SideView(room, start, narrow);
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
  it('adds the archive at the second level and the comparison at the third, and never a bigger pyramid', () => {
    const lines = levels.map((level) => drawn(level, {})), has = (name: string) => lines.map((l) => under(l, name) !== '');
    for (const name of ['pyramid', 'band', 'table', 'carousel', 'lens', 'lens bridge', 'index', 'drawing table', 'book table', 'seat', 'lens bench', 'case stand', 'bench']) { expect(has(name), name).toEqual([true, true, true]); expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1); }
    for (const name of ['archive tower', 'cold store', 'file drawer']) { expect(has(name), name).toEqual([false, true, true]); expect(under(lines[1]!, name), name).toBe(under(lines[2]!, name)); }
    for (const name of ['arc', 'arc light', 'head post', 'comparison heads', 'monolith', 'comparison desk']) expect(has(name), name).toEqual([false, false, true]);
  });
  it('shows samples to look at and nothing about a study: only a level, a state or an order changes the hall', () => {
    const same = (planet: object) => drawn(2, { planet }).join('\n'), plain = same({});
    // A price, a crystal, a stock or a technology of the world is read by no part of the room.
    expect(same({ research: [{ key: 'x', cost: 5 }], technologies: ['a', 'b'], stocks: { crystal: 900 } })).toBe(plain);
  });
});

describe('the machines keep the clock of the colony', () => {
  it('turns the four samples in one cycle, a quarter at a time, and lowers the lens only while they stand', () => {
    for (let t = 0; t < CYCLE; t += 0.05) { const a = studyAt(t), b = studyAt(t + 0.02); if (a.lens > 0.01) expect(b.turn - a.turn, 'at ' + t).toBeCloseTo(0, 6); expect(a.turn / (Math.PI * 2)).toBeCloseTo(study.turn(t), 6); }
    for (const q of [0, 1, 2, 3, 4]) expect(studyAt(q * 4).turn).toBeCloseTo((q * Math.PI) / 2, 6);
    // The heads go the other way round, once in a cycle.
    expect(studyAt(CYCLE).heads).toBeCloseTo(-Math.PI * 2, 6); expect(studyAt(CYCLE / 4).heads).toBeCloseTo(-Math.PI / 2, 6);
    // No jump from one cycle to the next.
    expect(studyAt(CYCLE + 0.001).turn).toBeCloseTo(studyAt(CYCLE - 0.001).turn, 2);
  });
  it('opens one drawer while the other one shuts', () => {
    let opened = [0, 0];
    for (let t = 0; t < CYCLE; t += 0.05) { const [a, b] = [studyAt(t).drawer(0), studyAt(t).drawer(1)]; expect(a + b, 'at ' + t).toBeCloseTo(1, 5); opened = [Math.max(opened[0]!, a), Math.max(opened[1]!, b)]; }
    expect(opened).toEqual([1, 1]);
  });
  it.each([1, 0.5, 0.25])('at %d of the service: every machine is where the clock of the service puts it', (rate) => {
    const { named, part, tick } = sceneOf(3, { workforce: Math.max(1, 100 * rate), rate }), start = 6, dt = 0.1;
    let clock = start;
    for (let i = 0; i < 260; i++) {
      tick(dt, all); clock += dt * rate;
      const now = studyAt(clock), high = bandAt(now.scan);
      expect(part('Carousel').rotation.y).toBeCloseTo(now.turn, 5); expect(part('Heads').rotation.y).toBeCloseTo(now.heads, 5);
      expect(part('Lens').position.y).toBeCloseTo(LENS.low - LENS.travel * now.lens, 5);
      // Both bands and the light of the arc share one clock.
      expect(named('Band').map((o) => o.position.y)).toEqual([expect.closeTo(high.y, 5), expect.closeTo(high.y, 5)]);
      expect(part('Arc light').position.x).toBeCloseTo(CENTER.x + Math.sin(ARC.half * (1 - 2 * now.scan)) * ARC.radius, 5);
      expect(named('File drawer').map((o) => o.position.z)).toEqual([0, 1].map((k) => expect.closeTo(TOWER.z + TOWER.drawer.travel * now.drawer(k), 5)));
    }
  });
  it('moves nothing in a still picture', () => {
    const { root, tick } = sceneOf(3), before = poseOf(root); tick(0, all); expect(poseOf(root)).toBe(before);
  });
});

describe('the bench', () => {
  it('shows the article under way at its own size, and lights a lamp for each tenth that is done', () => {
    const { part, read, named } = sceneOf(1, { item: 'course_optimizer', done: 0.3 });
    expect(named('Article')).toHaveLength(1); expect(part('Article').scale.toArray()).toEqual([1, 1, 1]);
    expect(shown(part('Bench lamps'))).toBe(3); read!(sampleResearch(1, { item: 'course_optimizer', done: 0.8 })); expect(shown(part('Bench lamps'))).toBe(8);
    expect(sceneOf(1).named('Article')).toEqual([]);
  });
  it('holds the arm still over an order that waits', () => {
    const arm = (options: Options) => { const { root, tick, named } = sceneOf(1, { item: 'survey_suite', ...options }), at = () => { root.updateMatrixWorld(); return named('Tool arm').map((o) => o.matrixWorld.elements.join()).join(); }, before = at(); for (let i = 0; i < 20; i++) tick(0.1, all); return at() !== before; };
    expect(arm({})).toBe(true); expect(arm({ running: false })).toBe(false);
  });
});

describe('the stops of the center', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['closed', { active: false }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark, silent and empty: %s', (_, options) => {
    const { tick, heard, lamps, people, root, plan, named } = sceneOf(3, { item: 'survey_suite', ...options }), before = poseOf(root);
    expect(people()).toEqual([]); expect(shown(named('Desk lights')[0]!)).toBe(0);
    // The lamps of a site burn alone.
    expect(lamps!.pools.every((p) => !p.power)).toBe(true); expect(lamps!.glows.filter((g) => g.power).length).toBe(['works', 'repair'].includes(plan.research.state) ? 1 : 0);
    for (let i = 0; i < 60; i++) tick(0.1, all);
    expect(poseOf(root)).toBe(before); expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
  });
  it('tells each trouble apart at first sight', () => {
    const site = { hp: 5, maxHp: 9 }, troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { condition: { ...site, repairDueAt: 1 } } }, { patch: { condition: site } }, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, options).join('\n'))).size).toBe(troubles.length);
  });
  it('misses the front pane of the pyramid as long as one lies behind the barrier', () => {
    const look = (options: Options) => { const l = drawn(1, options); return [under(l, 'broken pane') !== '', under(l, 'new panes') !== '', under(l, 'pyramid')] as const; }, whole = look({});
    expect(whole.slice(0, 2)).toEqual([false, false]);
    const hurt = look({ patch: { condition: { hp: 5, maxHp: 9 } } }), works = look({ patch: { status: 'constructing', upgradeTo: 2 } });
    expect(hurt.slice(0, 2)).toEqual([true, false]); expect(works.slice(0, 2)).toEqual([false, true]);
    expect(hurt[2]).not.toBe(whole[2]);
  });
  it('works on while it is only damaged', () => {
    const { root, tick, people } = sceneOf(1, { patch: { condition: { hp: 5, maxHp: 9 } } }), before = poseOf(root);
    for (let i = 0; i < 20; i++) tick(0.1, all);
    expect(people().length).toBeGreaterThan(0); expect(poseOf(root)).not.toBe(before);
  });
  it('puts out desk lamps with a short crew, without building anything again', () => {
    const { root, read, plan, part, people } = sceneOf(3), before = [...root.children], crew = people();
    expect(shown(part('Desk lights'))).toBe(4);
    const next = sampleResearch(3, { rate: 0.5 });
    expect(contentSignature(next)).toBe(contentSignature(plan)); expect(read!(plan)).toBe(false); expect(read!(next)).toBe(true);
    expect(shown(part('Desk lights'))).toBe(2); expect(people()).toEqual(crew); expect(root.children).toEqual(before);
  });
});

describe('the sky of the world', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const part = (weather: SkyPart['weather'], strength = 1) => ({ weather, strength }) as SkyPart, sky = (height: number, ...parts: SkyPart[]) => ({ sky: { height, parts } as never });
  const light = (root: T.Object3D) => ((root.children.find((o) => o.name === 'Sky') as T.Mesh).material as T.ShaderMaterial).uniforms.day!.value as number;
  const falling = (root: T.Object3D) => { const m = new T.Matrix4(); return root.children.filter((o) => o.name === 'Weather').map((o) => { const s = o as T.InstancedMesh; for (let i = 0; i < s.count; i++) { s.getMatrixAt(i, m); if (m.getMaxScaleOnAxis() > 0) expect(m.elements[14]!).toBeLessThan(-14.2); } return shown(o); }); };
  it('has the hour of the colony, its stars and its clouds', () => {
    const day = sceneOf(1, sky(1)), night = sceneOf(1, sky(-1)), grey = sceneOf(1, sky(1, part('overcast')));
    expect(light(day.root)).toBe(1); expect(light(night.root)).toBe(0); expect(light(grey.root)).toBeLessThan(1);
    expect(day.part('Stars').visible).toBe(false); expect(night.part('Stars').visible).toBe(true);
    expect(night.openings[0]!.power).toBeLessThan(0.2 * day.openings[0]!.power);
  });
  it('lets rain, snow and dust fall behind the panes, also over a center that nobody serves', () => {
    expect(falling(sceneOf(1).root)).toEqual([0, 0, 0]);
    for (const workforce of [100, 0]) {
      const { root, tick } = sceneOf(1, { workforce, ...sky(1, part('thunderstorm')) }), rain = root.children.find((o) => o.name === 'Weather') as T.InstancedMesh, at = () => Array.from(rain.instanceMatrix.array.slice(0, 160)).join(), before = at();
      expect(falling(root)[0]).toBeGreaterThan(50); tick(0.1, all); expect(at()).not.toBe(before);
    }
    expect(falling(sceneOf(1, sky(1, part('blizzard'))).root)[1]).toBeGreaterThan(50);
  });
  it('follows a new hour and a new weather without building anything', () => {
    const { root, read, plan } = sceneOf(2, sky(1)), before = [...root.children], next = sampleResearch(2, sky(0.05, part('rain'))), was = light(root);
    expect(contentSignature(next)).toBe(contentSignature(plan)); read!(next);
    expect(light(root)).toBeLessThan(was); expect(falling(root)[0]).toBeGreaterThan(20); expect(root.children).toEqual(before);
  });
  it('lights the lamps outside when night falls during a visit', () => {
    const lamps = (height: number) => under(drawn(1, sky(height)), 'yard');
    expect(lamps(-1)).not.toBe(lamps(1));
    expect(contentSignature(sampleResearch(1, sky(-1)))).not.toBe(contentSignature(sampleResearch(1, sky(1))));
  });
  it('shows lightning as at most two soft pulses in a second, and none in a still picture', () => {
    const { root, tick } = sceneOf(1, sky(-1, part('thunderstorm')));
    let now = 1_000_000; vi.spyOn(Date, 'now').mockImplementation(() => now);
    const rises: number[] = []; let was = light(root), up = false, most = 0;
    for (let i = 0; i < 4000; i++) { now += 50; tick(0.05, () => false); const v = light(root); most = Math.max(most, v); if (v > was + 1e-6 && !up) { rises.push(now); up = true; } else if (v < was - 1e-6) up = false; was = v; }
    expect(most).toBeGreaterThan(0.2);
    for (let i = 2; i < rises.length; i++) expect(rises[i]! - rises[i - 2]!).toBeGreaterThan(1000);
    const still = light(root); now += 5000; tick(0, all); expect(light(root)).toBe(still);
  });
});

describe('the sound of the center', () => {
  const listen = (level: number, seconds: number, options: Options = {}) => {
    const { heard, tick } = sceneOf(level, options), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) { clips.add(v.clip); expect(v.power, v.id).toBeLessThan(0.45); } for (const s of heard!.strikes) hits.add(s.hit); }
    return { clips: [...clips].sort(), hits: [...hits].sort() };
  };
  it('is quiet: steps, a case, talk, keys, the table and its lens; the drawers with the archive', () => {
    const first = listen(1, 90); expect(first.hits).toEqual([...RESEARCH_HITS].sort()); expect(first.clips).toEqual(['room/keys', 'room/talk', 'slide', 'wheel']);
    expect(listen(2, 30).clips).toContain('tray');
    expect(listen(1, 30, { item: 'survey_suite' }).clips).toContain('room/finish');
  });
  it('changes side with the view', () => {
    const { room, start, narrow } = rooms.research_center.place(2), view = new SideView(room, start, narrow);
    view.resize(1440, 780);
    const at = [CENTER.x, 1, CENTER.z] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
