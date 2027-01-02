/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { paint as p } from '../atelier';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { foundryShift } from './foundryCrew';
import { cradle, foundryLine, ordered } from './foundryLine';
import { DECK, foundryRoom, LAMPS, LENGTH, MID, roofOver, SKID, SOFFIT, TAP, WHEEL } from './foundryPlan';
import { castingRoof, foundation, furnace, portal } from './foundryShell';
import { fittings, marksOf, stores } from './foundryStores';
import { cutFrame, markings, Plates } from './frame';
import { Kit, settle } from './kit';
import { hue } from './machines';
import { grounds, sideOf, starField, tallSky, weather } from './openAir';
import type { Building, Place, Scene, Stage } from './stage';
import { standsBy } from './standby';
import { valveWheel } from './tools';
import { serviceLamp } from './waterWorks';

/** Frame the piece actually on order. On a short screen the right-hand
 * bench must clear the camera keys even with the panel folded away. */
export function foundryPlace(level: number, plan?: RoomPlan): Place {
  const piece = plan?.foundry?.piece;
  return { room: foundryRoom(level), start: piece?.board ? 24.3 : 21.05, narrow: piece?.board ? 25.9 : 23.88,
    deep: piece && !piece.board ? SKID.top : DECK };
}
const upper = [2.83, 10.12, 17.86, 23.06, 30.87];
const at = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/** A trestle and striped barrier at the front of the work, or an isolation
 * cross and a loose cladding panel where the structure has been hit. */
function condition(k: Kit, plan: RoomPlan) {
  const { damaged, state } = plan.foundry!;
  k.part('site', () => {
    if (damaged || state === 'abandoned') {
      k.box('machine', p.joint, [21, DECK + 0.1, -6.82], [3.3, 0.19, 0.5]);
      for (let i = 0; i < 7; i++) k.box('steel', i % 2 ? p.carbon : p.steel, [20 + i * 0.34, DECK + 0.32, -6.83], [0.49, 0.21, 0.35], { rot: [0, i, 0.54 * Math.sin(i)] });
      k.box('paint', p.terra, [21.58, DECK + 1.17, -6.91], [1.32, 1.21, 0.1], { rot: [-0.32, 0, 0.12] });
      for (const s of [-1, 1]) k.box('paint', p.pearl, [21.58, DECK + 1.17, -6.79], [0.13, 1.16, 0.07], { rot: [-0.32, 0, s * 0.82] });
    }
    if (['works', 'upgrade', 'repair', 'abandoned', 'closed'].includes(state)) {
      for (const x of [18.1, 23.8]) {
        for (const s of [-1, 1]) {
          k.girder('paint', p.ochre, [x, DECK + 0.043, -1.61 + s * 0.44], [x, DECK + 1.14, -1.61], 0.13, 0.13);
          k.box('rubber', p.carbon, [x, DECK + 0.032, -1.61 + s * 0.44], [0.17, 0.064, 0.21]);
        }
      }
      k.box('paint', p.pearl, [20.95, DECK + 0.86, -1.52], [6.36, 0.39, 0.08]);
      for (let i = -6; i <= 6; i++) k.box('paint', state === 'repair' ? p.cobalt : p.terra, [20.95 + i * 0.47, DECK + 0.86, -1.46], [0.2, 0.39, 0.045], { rot: [0, 0, 0.46] });
      if (state === 'upgrade' || state === 'works') for (const x of [18.97, 22.93]) {
        for (const s of [-1, 1]) for (const z of [-2.24, -3.12])
          k.rod('steel', p.steel, [x + s * 1.18, DECK, z], [x + s * 1.18, DECK + 5.78, z], 0.053);
        for (const y of [2.4, 4.8]) {
          k.box('paint', p.ochre, [x, DECK + y, -2.68], [2.95, 0.15, 1.11]);
          for (const s of [-1, 1]) k.rod('steel', p.steel, [x - s * 1.18, DECK + y - 2.32, -3.12], [x + s * 1.18, DECK + y, -3.12], 0.039);
          for (const z of [-2.24, -3.12]) k.rod('paint', p.terra, [x - 1.18, DECK + y + 0.86, z], [x + 1.18, DECK + y + 0.86, z], 0.045);
        }
      }
    }
  });
}

export function* buildFoundry(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const m = stage.matter, { level, active } = plan, f = plan.foundry!, on = Number(active);
  const room = foundryRoom(level), side = sideOf(room), pot = !!f.piece && !f.piece.board;
  const paint = markings(room, g => {
    g.line('#c09a45', [0, -0.84], [LENGTH, -0.84], 0.09);
    g.line('#dbd1b3', [0, -2.05], [LENGTH, -2.05], 0.07, [1.11, 0.69]);
    g.hatch('#b79035', 7.1, -7.11, 18.52, 0.64, 0.67);
    for (let x = 1.2; x < LENGTH; x += 2.4) g.line('#313237', [x, -20], [x, 0], 0.03);
    for (let z = -2; z > -20; z -= 2) g.line('#313237', [0, z], [LENGTH, z], 0.025);
  });
  yield;
  yield* cutFrame(root, m, room, [], active, 22, true, true);
  const lower = new Kit();
  foundation(lower, side, on);
  root.add(m.mesh(lower, 'Two decks', paint));
  yield;
  const land = new Kit();
  grounds(land, room, stage.climate, MID, side);
  const yard = m.mesh(land, 'Yard'), sky = tallSky(stage, room, side), stars = starField(room);
  // Use one span of the sky on the wide apron, including its moon.
  sky.look.uniforms.wide!.value = 0.9;
  yard.position.y = DECK;
  yard.traverse(o => { o.castShadow = false; });
  root.add(yard, sky.mesh, stars);
  yield 'walls';

  const hall = new Kit();
  castingRoof(hall, level, on);
  root.add(m.mesh(hall, 'Casting hall'));
  yield;
  const forge = new Kit(), fire = new Kit();
  furnace(forge, level, fire);
  const hearth = m.mesh(fire, 'Hearth');
  root.add(m.mesh(forge, 'Furnace'), hearth);
  yield;
  const skid = new Kit();
  portal(skid, level, on);
  root.add(m.mesh(skid, 'Portal and skid'));
  if (f.piece) {
    const part = new Kit(); ordered(part, f.piece);
    root.add(m.mesh(part, f.piece.board ? 'Routing board' : 'Gun'));
  }
  yield;
  const posts = new Kit(), plates = new Plates();
  fittings(posts, plates, plan);
  cradle(posts);
  condition(posts, plan);
  root.add(m.mesh(posts, 'Controls'), plates.mesh(m.noise));
  yield;
  const stock = stores(m, root, on), marks = marksOf(plan);
  const under = new Kit();
  for (const x of upper) serviceLamp(under, { post: { x, z: -0.29 }, lamp: { x, z: -1.32, y: 2.63 } });
  const lampPosts = m.mesh(under, 'Duty lamps'); lampPosts.position.y = DECK; root.add(lampPosts);
  const signal = (name: string, draw: (k: Kit) => void) => {
    const k = new Kit(); k.part(name, draw);
    const g = m.mesh(k, name); root.add(g); return g;
  };
  const tickets = signal('Tickets', k => {
    for (let i = 0; i < 3; i++) k.box('panel', p.pearl, [3.4 + i * 0.26, 0.73, -4.54], [0.23, 0.37, 0.012]);
  });
  const blocked = signal('Store full', k => {
    for (let i = 0; i < 5; i++) k.box('paint', i % 2 ? p.pearl : p.terra, [19.08 + i * 0.54, 2.54, -5.3], [0.54, 0.24, 0.12]);
  });
  yield;
  const bed = (x: number, z: number, dx: number, dz: number) => roofOver(level, x, z, dx, dz);
  const falls = [weather(room, bed), weather(room, (x, z, dx, dz) => (bed(x, z, dx, dz) ?? 0) - 16)];
  falls[1]!.group.position.y = 16;
  root.add(...falls.map(w => w.group));
  // A frozen parent would leave even a busy line at its first pose.
  settle(root);
  yield;
  const heard = new Chorus(), move = foundryLine(m, root, heard, level, f.piece, on);
  const tools = new Map([['tap', valveWheel(m, root, heard, 'Tap wheel', WHEEL)]]);
  const pools = LAMPS.map(x => at(x, SOFFIT - 0.27, -3.58));
  const glows = LAMPS.map(x => ({ at: at(x, 1.93, -3.82), color: hue.warm, power: 18 }));
  const hot = { at: at(TAP.x, TAP.bottom + 0.96, TAP.z + 1.44), color: 0xff7019, power: 0 };
  glows.unshift(hot);
  const lamps = { pools: [7.6, MID, 24.15].map(x => ({
    at: at(x, DECK + 9.25, -7.38), color: new T.Color(0xffdfae), power: on * 240,
  })), glows: [] };
  const duty = [...LAMPS.map(x => at(x, SOFFIT - 0.2, -1.32)), ...upper.map(x => at(x, DECK + 2.51, -1.32))];
  yield;
  const { shift, roles } = foundryShift(plan);
  const crew = plan.crew ? yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk,
    () => { throw new Error('No vehicle on the casting floor'); }, heard, tools, roles) : null;
  let time = 0, pace = 0, air = '';
  function pose(dt: number) {
    time += dt;
    for (const fall of falls) fall.pose(time);
    move(dt, pace);
  }
  function read(next: RoomPlan, direct = false) {
    const facts = next.foundry!, now = JSON.stringify(facts.outside);
    const speedChanged = pace !== facts.pace;
    let changed = stock(facts) || speedChanged || tickets.visible !== facts.queue || blocked.visible !== facts.full;
    tickets.visible = facts.queue;
    blocked.visible = facts.full;
    pace = facts.pace;
    hearth.visible = pot && pace > 0;
    hot.power = pot ? 74 * Math.sqrt(pace) : 0;
    if (air !== now) {
      air = now; changed = true;
      const { daylight, fall } = facts.outside, veil = (fall?.strength ?? 0) * 0.45;
      sky.look.uniforms.day!.value = daylight * (1 - veil);
      stars.visible = daylight < 0.3 && veil < 0.2;
      for (const w of falls) w.read(fall, time);
    }
    changed = !!crew?.traffic.rest(standsBy(next), direct) || changed;
    // A held picture need not get a next frame. Shut the tap and its
    // voices as soon as the stop reaches the room, preserving the stroke.
    if (direct || speedChanged) {
      heard.begin(0);
      pose(0);
    }
    return changed;
  }
  read(plan, true);
  const tick: Scene['tick'] = (dt, visible) => {
    crew?.tick(dt, visible);
    pose(dt);
    if (!pace) heard.begin(0);
  };
  return { marks, shafts: [], openings: [], pools, glows, lamps, heard, tick, read,
    service: active ? { at: duty[0]!, color: hue.warm, power: 41, also: duty.slice(1) } : undefined };
}
