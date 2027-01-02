/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { ALL_RESOURCE_IDS, roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { gauges, vesselsAt, WEIGH } from './depotPlan';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleRoom } from './sampleRoom';
import { bringMark, pickMark } from './stage';
import { SideView } from './view';

const sceneOf = (level: number, fill: number, staff = {}) => {
  const plan = sampleRoom('depot', level, fill, staff);
  const scene = openRoom(rooms.depot.build, plan);
  scene.tick(0, () => true);
  return { ...scene, plan, part: (name: string) => scene.root.getObjectByName(name)! };
};

describe('inside the depot', () => {
  it.each([1, 2, 3])('hangs one working sign per action at level %i, including the empty goods', (level) => {
    const { plan, marks, root } = sceneOf(level, 0);
    expect(root.children.filter(o => o.name === 'Person')).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map(o => o.id)));
    expect(marks.has('desk-level')).toBe(level < 3);
    const places = vesselsAt(level);
    for (const resource of ALL_RESOURCE_IDS) {
      const mark = marks.get('bulk-' + resource)!;
      expect(mark.pins).toHaveLength(places.filter(p => p.resource === resource).length);
      expect(mark.pins.every((pin, i) => mark.boxes[i]!.containsPoint(pin))).toBe(true);
    }
    // A sight glass must not select the loading line or a different tank.
    const { room, start } = rooms.depot.place(level), view = new SideView(room, start);
    for (const [w, h, aside] of [
      [1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0],
      [1280, 480, 314], [966, 480, 0], [915, 330, 314], [601, 330, 0],
      [740, 340, 314], [1024, 640, 314],
    ] as const) {
      view.aside = aside;
      const top = w === 601 ? 136 : 92;
      view.resize(w, h);
      view.home();
      // The first tank remains in reach with the side panel open and the
      // keeper on a second row, even before a key has moved the view.
      const water = marks.get('bulk-water')!.pins[0]!, first = view.shot();
      const depth = first.distance / (first.distance - water.z);
      const row = h * (0.5 - (first.eye + (water.y - first.eye) * depth - first.middle) / first.tall);
      expect(row).toBeGreaterThan(top - 22);
      for (const resource of ALL_RESOURCE_IDS) for (const pin of marks.get('bulk-' + resource)!.pins) {
        const id = 'bulk-' + resource;
        bringMark(view, marks.get(id)!, pin, top);
        const s = view.shot(), origin = new T.Vector3(s.x, s.eye, s.distance);
        const k = s.distance / (s.distance - pin.z);
        const x = w / 2 + (pin.x - s.x) * k * h / s.tall;
        const y = h / 2 - (s.eye + (pin.y - s.eye) * k - s.middle) * h / s.tall;
        expect(x, id).toBeGreaterThan(0);
        expect(y, id).toBeLessThan(h);
        expect(y, id + ' below plate').toBeGreaterThanOrEqual(top - 1e-6);
        expect(x, id + ' clear of camera').toBeLessThan(w - view.aside - 15);
        const ray = new T.Ray(origin, pin.clone().sub(origin).normalize());
        expect(pickMark(marks, ray), resource + ' ' + w).toBe(id);
      }
    }
  });

  it('updates all instances of a glass and both parts of the gauge during the same weighing', () => {
    const { part, root, tick, read, plan } = sceneOf(3, 0.5);
    const load = part('Lot'), head = part('Lifting head'), people = root.children.filter(o => o.name === 'Person');
    expect(read!(plan)).toBe(false);
    for (let i = 0; i < 130; i++) tick(0.1, () => false);
    const at = head.position.y;
    expect(load.position.y).toBeGreaterThan(WEIGH.deck);
    const full = sampleRoom('depot', 3, 1);
    expect(read!(full)).toBe(true);
    expect(read!(full)).toBe(false);
    expect(part('Ready stock').scale.y).toBeCloseTo(0.9);
    expect(part('Market pools').scale.y).toBeCloseTo(0.1);
    const { fill } = gauges(full);
    root.updateMatrixWorld(true);
    vesselsAt(3).forEach(({ resource }, i) => {
      const bar = part('Contents ' + (i + 1));
      expect(bar.visible).toBe(true);
      expect(bar.matrixWorld.elements[5]).toBeCloseTo(fill.get(resource)!);
    });
    expect(part('Lifting head').position.y).toBe(at);
    tick(0.1, () => true);
    expect(head.position.y).toBeGreaterThan(at);
    expect(part('Lot')).toBe(load);
    expect(root.children.filter(o => o.name === 'Person').every((p, i) => p === people[i])).toBe(true);
    const held = load.position.clone(), grip = head.position.clone();
    expect(read!(sampleRoom('depot', 3, 0))).toBe(true);
    expect(load.visible).toBe(true);
    for (let i = 0; i < 320; i++) {
      tick(0.1, () => false);
      expect(head.position.equals(grip) && load.position.equals(held)).toBe(true);
    }
    expect(root.children.filter(o => o.name.startsWith('Contents ')).every(o => !o.visible)).toBe(true);
    expect(read!(plan)).toBe(true);
    expect(load.visible).toBe(true);
    expect(load.position.equals(held)).toBe(true);
    tick(0.1, () => true);
    expect(head.position.y).toBeGreaterThan(grip.y);
  });

  it.each([{ workforce: 0 }, { active: false }])('keeps the goods in the dark with no crew, %o', staff => {
    const { root, tick, part, heard, shafts, openings, glows } = sceneOf(2, 1, staff);
    expect(root.getObjectByName('Person')).toBeUndefined();
    expect(part('Contents 1').visible).toBe(true);
    expect(shafts.every(s => !s.power) && glows.every(g => !g.power)).toBe(true);
    expect(openings).toEqual([]);
    for (let i = 0; i < 340; i++) tick(0.1, () => true);
    expect(heard!.strikes).toEqual([]);
    expect(heard!.voices).toEqual([]);
    expect(part('Lot').position.x).toBe(WEIGH.from);
    expect(part('Lifting head').position.y).toBe(WEIGH.high);
  });
});

describe('the sound that belongs to a movement', () => {
  it('comes from the load, at lock, landing and release, and moves with the view', () => {
    const { heard, tick, part } = sceneOf(3, 0.5);
    const { room, start } = rooms.depot.place(3), view = new SideView(room, start);
    view.resize(1440, 780);
    const left = view.shot();
    view.key('ArrowRight');
    view.key('ArrowRight');
    const right = view.shot(), hits: string[] = [], clips = new Set<string>();
    const head = part('Lifting head'), load = part('Lot');
    const steps = new Set<string>();
    for (let i = 0; i < WEIGH.seconds * 30; i++) {
      const was = head.position.y, before = load.position.x;
      tick(1 / 30, () => true);
      for (const v of heard!.voices) {
        clips.add(v.clip);
        if (v.clip === 'room/rollers') {
          expect(load.position.x).not.toBe(before);
          expect(v.at).toEqual([load.position.x, WEIGH.deck - WEIGH.radius, WEIGH.z]);
          expect(v.rate).toBeGreaterThan(.82);
        }
        if (v.clip === 'room/hoist') {
          expect(head.position.y).not.toBe(was);
          expect(v.at).toEqual([WEIGH.scale, WEIGH.winch, WEIGH.z]);
        }
      }
      for (const s of heard!.strikes) {
        if (s.hit === 'step' || s.hit === 'tread') { steps.add(s.hit); continue; }
        hits.push(s.hit);
        if (s.hit === 'scale') {
          expect((i + 1) / 30).toBeCloseTo(14.5, 1);
          expect(s.at).toEqual(part('Needle').position.toArray());
          expect(load.position.y).toBeCloseTo(WEIGH.deck + 1.15);
          continue;
        }
        expect(s.at).toEqual([load.position.x, s.hit === 'rest' ? WEIGH.deck : head.position.y, load.position.z]);
        expect(hear(s.at, left, room).x).toBeGreaterThan(0);
        expect(hear(s.at, right, room).x).toBeLessThan(0);
      }
    }
    expect(hits).toEqual(['hook', 'scale', 'rest', 'release']);
    expect(steps).toEqual(new Set(['step', 'tread']));
    expect(clips).toEqual(new Set(['room/rollers', 'room/hoist', 'room/keys', 'room/talk']));
    tick(0, () => true);
    expect(heard!.voices).toEqual([]);
    expect(heard!.strikes).toEqual([]);
  });
  it('has a watch but no winch, grip or conversation on a short shift without stock', () => {
    const { root, heard, tick, part } = sceneOf(1, 0, { workforce: 10 });
    expect(root.children.filter(o => o.name === 'Person')).toHaveLength(2);
    expect(part('Lot').position.x).toBe(WEIGH.from);
    const sounds = new Set<string>();
    for (let i = 0; i < 650; i++) {
      tick(0.1, () => true);
      for (const v of heard!.voices) sounds.add(v.clip);
      for (const s of heard!.strikes) sounds.add(s.hit);
    }
    expect(sounds).toEqual(new Set(['room/keys', 'step']));
  });
});
