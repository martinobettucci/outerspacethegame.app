/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.238 | docs/ANIMATION.md §34 | docs/AUDIO_PLAN.md §13 */
/** Inside a building site: the building of the outside model at human size, cut open, with its yard in
 * front. One engine for every building: the outline, the footings, the stretches of the yard and what
 * lies on both sides come from the building itself. */
import type { BuildingKey } from '@atg/shared';
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import type { SiteFacts } from '../../../interior/site';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { Kit, settle } from './kit';
import { hue, sparks } from './machines';
import { grounds, sideOf, starField, tallSky, weather } from './openAir';
import { bodyOf, COURSES, footingsOf } from './siteBody';
import { siteShift } from './siteCrew';
import { extras, machineCovers } from './siteExtras';
import { earthOf, footingCourses, ground, openHoles } from './siteGround';
import { craneMast, digger, diggerAt, mixer, towerCrane, type Moving } from './siteMachines';
import { blocksOf, LIFT_HEIGHT, siteLayout, YARD } from './sitePlan';
import { blockKit, FLOOD, floodPosts, floods, goodsDeck, goodsLoads, scaffolds, seaKit, spots } from './siteYard';
import type { Building, Place, Scene, Stage } from './stage';
import { glide, standsBy, type Source } from './standby';
import { TORCH } from './crew';
import { rake, valveWheel, type Tool } from './tools';

/** The paint of the machines and of the hut, one of these for each yard. */
const COMPANY = [0xd59a1f, 0xc9581c, 0x2f6f8c, 0x3f7f5a, 0x8a3f34, 0x5d6f7c] as const;
/** The first view shows the part of the yard where most of the work is. */
export function sitePlace(key: BuildingKey, level: number, { recipe, stage }: Pick<SiteFacts, 'recipe' | 'stage'>): Place {
  const { room, middle, blocks } = siteLayout(key, level, recipe, stage), pit = blocks.find((b) => b.kind === 'P')!, x = (middle + (pit.from + pit.to) / 2) / 2;
  return { room, start: Math.min(room.length - 9, Math.max(9, x)), narrow: Math.min(room.length - 4, Math.max(4, (pit.from + pit.to) / 2)) };
}

export function* buildSite(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, facts = plan.site!, { stage: step, recipe } = facts, yard = siteLayout(plan.key, plan.level, recipe, step), { room, blocks } = yard, colour = COMPANY[yard.look.row.charCodeAt(2) % COMPANY.length]!, [soil] = earthOf(stage.climate);
  yield;
  const feet = step === 'grounds' ? footingsOf(yard, plan.key, plan.level, recipe) : [], floor = new Kit(), land = new Kit();
  ground(floor, yard, step, stage.climate, feet); root.add(m.mesh(floor, 'Soil'));
  yield;
  grounds(land, room, stage.climate, yard.middle, sideOf(room));
  const around = m.mesh(land, 'Yard'), sky = tallSky(stage, room, sideOf(room));
  around.traverse((o) => { o.castShadow = false; });
  root.add(around, sky.mesh);
  yield;
  // What the works have already built, then the eight courses of this stage.
  const body = step === 'grounds' ? null : yield* bodyOf(yard, plan.key, plan.level, recipe, step), { base, courses } = body ?? footingCourses(yard, feet);
  root.add(m.mesh(base, 'Building'));
  yield 'walls';
  const rising: { root: T.Object3D; up: number }[] = [];
  for (const { kit } of courses) { const o = m.mesh(kit, 'Building'); root.add(o); rising.push({ root: o, up: 0 }); yield; }
  const front = new Kit(), high = new Kit();
  for (const b of blocks) { blockKit(front, b, yard, step, colour, soil); if (b.pit === 'sea') root.add(m.mesh(seaKit(b), 'Sea')); }
  const store = blocksOf(yard, 'G')[0]!;
  goodsDeck(front, store, facts.goods);
  root.add(m.mesh(front, 'Stretches'));
  yield;
  craneMast(high, yard); scaffolds(high, yard, step); floods(high, yard);
  root.add(m.mesh(high, 'Scaffolds'));
  yield;
  const own = new Kit();
  extras(own, yard, step, colour);
  if (body && step === 'semi') machineCovers(own, yard, body.boxes);
  root.add(m.mesh(own, 'Own parts'));
  yield;

  const heard = new Chorus(), moving: Moving[] = [yield* towerCrane(m, root, heard, yard, step)];
  for (const b of blocksOf(yard, 'D')) { if (step === 'grounds') moving.push(digger(m, root, heard, diggerAt(b), colour)); if (step === 'structure') moving.push(mixer(m, root, heard, diggerAt(b), colour)); }
  const { shift, wheels, rakes, torches } = siteShift(yard, step, plan.id), tools = new Map<string, Tool>();
  for (const { name, post } of wheels) tools.set(name, valveWheel(m, root, heard, 'Pump wheel', post, 0xa33a20));
  for (const { name, post } of rakes) tools.set(name, rake(m, root, heard, post));
  const loads = goodsLoads(m, root, store, facts.goods), stars = starField(room), falls = weather(room, shelterOf(yard, step, body?.boxes ?? []));
  root.add(stars, falls.group);
  settle(root);
  // What moves is placed again.
  const still = new Set(['Building', 'Soil', 'Yard', 'Stretches', 'Scaffolds', 'Own parts', 'Sea', 'Stars']);
  for (const o of root.children) if (!still.has(o.name)) o.traverse((c) => { c.matrixAutoUpdate = true; });
  for (const { root: o } of rising) o.matrixAutoUpdate = true;
  yield;

  let seconds = 0, outside = '', work = 40, pace = 0, wanted = 0, crew: { rest(on: boolean, direct: boolean): boolean } | undefined;
  const pose = (dt: number) => { for (const f of moving) f(work, dt); };
  /** Courses up to the share of this stage. A new one comes down on the last. */
  const raise = (share: number, direct: boolean) => {
    const n = Math.round(share * COURSES);
    let changed = false;
    rising.forEach((r, i) => { const on = i < n; if (on !== r.root.visible) { r.root.visible = on; r.up = on && !direct ? DROP : 0; r.root.position.y = r.up; changed = true; } else if (direct && r.up) { r.up = 0; r.root.position.y = 0; changed = true; } });
    return changed;
  };
  /** Progress, goods, a stop, the hour and the weather. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.site!, now = JSON.stringify(f.outside), waits = standsBy(next), at_once = direct || !next.crew;
    let changed = raise(f.share, at_once);
    changed = loads(f.goods) || changed;
    wanted = waits ? 0 : 1;
    if (at_once) { changed = changed || pace !== wanted; pace = wanted; }
    changed = !!crew?.rest(waits, direct) || changed;
    if (direct && waits) for (const tool of tools.values()) tool.move(0, 9);
    if (now !== outside) {
      outside = now; changed = true;
      const { daylight, fall } = f.outside, veil = fall ? 0.45 * fall.strength : 0;
      sky.look.uniforms.day!.value = daylight * (1 - veil);
      stars.visible = daylight < 0.3 && veil < 0.2;
      falls.read(fall, seconds);
    }
    return changed;
  }
  raise(facts.share, true);
  read(plan, true);
  pose(0);
  for (const tool of tools.values()) tool.move(0, 9);
  yield;

  let tick: Scene['tick'] = (dt) => { seconds += dt; falls.pose(seconds); };
  if (plan.crew) {
    const team = yield* crewOf(stage, root, shift, crewShown(plan.crew, plan.level), plan.folk, () => { throw new Error('nobody drives on a site'); }, heard, tools);
    crew = { rest: (on, direct) => team.traffic.rest(on, direct) };
    const [tx, ty, tz] = TORCH.tip, arcs = torches.filter(({ by }) => by < team.team.length).map(({ x, y, z }) => { const arc = sparks(); arc.mesh.position.set(x - tx, y + ty + 0.02, z - tz); root.add(arc.mesh); return arc; });
    team.every((t, dt) => {
      seconds = t;
      pace = glide(pace, wanted, dt);
      work += dt * pace;
      pose(dt * pace);
      falls.pose(t);
      for (const r of rising) if (r.up > 0) { r.up = Math.max(0, r.up - dt * Math.max(0.12, r.up) * 0.9); r.root.position.y = r.up; }
      arcs.forEach((arc, i) => {
        const burn = dt > 0 && wanted && Math.sin(t * 0.9 + i) > -0.55 && Math.sin(t * 2.3 + 1 + i) > -0.8 ? 1 : 0;
        arc.tick(t, burn);
        if (burn) heard.voice({ id: 'arc-' + i, clip: 'repair', at: arc.mesh.position.toArray(), power: 0.5 });
      });
    });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }

  const warm = new T.Color(0xffe2b4), at = (x: number, y: number, z: number, power: number, color = warm): Source => ({ at: new T.Vector3(x, y, z), power, color }), hut = spots.duty(blocks.find((b) => b.kind === 'H')!), pits = openHoles(yard, step);
  return {
    marks: new Map(), shafts: [], pools: [], glows: [], openings: [], heard, tick, read,
    lamps: {
      pools: [...floodPosts(yard).map((x) => at(x, FLOOD.y, FLOOD.z + 0.2, 46)), ...yard.scaffolds.slice(0, 2).map((d) => at((d.from + d.to) / 2, d.levels * LIFT_HEIGHT + 3, YARD.scaffold.front + 0.6, 40))],
      glows: [at(hut.x - 1.2, 2.2, -1.7, 9), ...pits.slice(0, 2).map((h) => at((h.from + h.to) / 2, 0.4, -1.4, 12)), ...yard.scaffolds.map((d) => at((d.from + d.to) / 2, Math.max(2.4, d.levels * LIFT_HEIGHT), YARD.face - 1.4, 14))],
    },
    service: { at: new T.Vector3(hut.x - 0.32, hut.y, hut.z + 0.1), color: hue.warm, power: 60 },
  };
}
/** From how high a new course comes down, in metres. */
const DROP = 1.4;

/** What stops a drop: the hut, the boards of the scaffolds, a floor or a roof of the building. */
function shelterOf(yard: ReturnType<typeof siteLayout>, step: string, boxes: readonly T.Box3[]) {
  const CELL = 0.5, cells = new Map<string, number>(), key = (x: number, z: number) => Math.floor(x / CELL) + '/' + Math.floor(z / CELL);
  for (const { min, max } of boxes) {
    // Bars let the rain through. Floors and roofs do not.
    if ((max.x - min.x) * (max.z - min.z) < 1.2 || max.y - min.y > Math.min(max.x - min.x, max.z - min.z)) continue;
    for (let x = min.x; x < max.x; x += CELL) for (let z = min.z; z < max.z; z += CELL) cells.set(key(x, z), Math.max(cells.get(key(x, z)) ?? 0, max.y));
  }
  const hut = yard.blocks.find((b) => b.kind === 'H')!, { front, back } = YARD.scaffold;
  return (x: number, z: number) => {
    if (z > -4.5 && z < -2.4 && x > hut.from && x < hut.from + 3.6) return 2.72;
    if (step !== 'grounds' && z < front + 0.1 && z > back - 0.1) { const d = yard.scaffolds.find((s) => x > s.from && x < s.to); if (d) return d.levels * LIFT_HEIGHT; }
    return cells.get(key(x, z)) ?? null;
  };
}
