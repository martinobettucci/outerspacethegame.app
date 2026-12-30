/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
import type { UnitKey } from '@atg/shared';
import * as T from 'three';
import type { Lot, MarketFacts } from '../../../interior/market';
import { buildUnit } from '../colonyModels';
import { buildGear } from '../props';
import { buildVessel } from '../vessels';
import { bake } from './bake';
import { Kit, type V3 } from './kit';
import { lamp, stand } from './machines';
import { BELL, smallBell } from './marketCounter';
import { BENCH, benchesAt, COUNTER, DAIS, GLOBE, LECTERN, ROSTRUM, stands, TOWER } from './marketPlan';
import { arc, awnings, shine, tone } from './marketShell';
import type { Matter } from './matter';
import type { Stage } from './stage';
import { STAND_TOP } from './storeCrew';

/** Metres of one unit of the models of the game, as in the bays of the warehouse. Articles are already in metres. */
const METRES = { unit: { s: 3.7, m: 6, l: 5.6 }, ship: { s: 2.4, m: 3.8, l: 6 } } as const;

/** The mint globe of the colony with its brass continents, and the desk of whoever answers there. */
export function lectern(k: Kit, on: number) {
  const { x, z, width: w, depth: d, top } = LECTERN, g = GLOBE;
  k.part('globe desk', () => {
    k.box('panel', tone.pearl, [x, (top - 0.06) / 2, z], [w - 0.14, top - 0.06, d - 0.12], { bevel: 0.05 }); k.box('panel', tone.cobalt, [x, 0.55, z + d / 2 - 0.05], [w - 0.4, 0.5, 0.03], { bevel: 0.01 });
    k.box('steel', tone.brass, [x, top - 0.03, z], [w, 0.06, d], { bevel: 0.02 }); lamp(k, 0x5fb4ff, 3 * on, [x, top - 0.1, z + d / 2 - 0.05], [w - 0.3, 0.03, 0.02]);
  });
  k.part('globe', () => {
    for (const [r, y, h, c] of [[0.85, 0, 0.12, tone.slate], [0.72, 0.12, 0.08, tone.brass], [0.42, 0.2, 0.9, tone.carbon]] as const) k.rod('panel', c, [g.x, y, g.z], [g.x, y + h, g.z], r, r * 0.92, 36);
    k.rod('steel', tone.brass, [g.x, 1.1, g.z], [g.x, 1.44, g.z], 0.16, 0.34, 24);
    k.add('panel', tone.mint, new T.SphereGeometry(g.radius, 36, 24).translate(g.x, g.y - 0.08, g.z));
    // Continents of no known world: a few low shells of brass on the front.
    for (const [a, b, s] of [[0.2, 0.35, 0.34], [-0.55, 0.1, 0.27], [0.55, -0.3, 0.22], [-0.15, -0.45, 0.24], [-0.7, 0.6, 0.18], [0.9, 0.5, 0.2]] as const) {
      const at = new T.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)), shell = new T.SphereGeometry(s, 14, 10).scale(1, 0.72, 0.16).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), at));
      k.add('steel', tone.brass, shell.translate(g.x + at.x * g.radius, g.y - 0.08 + at.y * g.radius, g.z + at.z * g.radius));
    }
    k.add('steel', tone.brass, new T.TorusGeometry(g.radius + 0.16, 0.028, 8, 48).rotateX(Math.PI / 2 - 0.35).translate(g.x, g.y - 0.08, g.z));
  });
  for (const s of stands) k.part('stand', () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP)));
}

/** The auction floor, from the level that opens auctions: rostrum, round dais, seats, cobalt drapes, and the great bell. */
export function auctionFloor(k: Kit, sale: boolean, on: number) {
  const { x, z, radius: r, top, bell, high } = DAIS, p = ROSTRUM, wall = high - bell * 0.55;
  k.part('auction dais', () => {
    k.rod('panel', tone.slate, [x, 0, z], [x, 0.16, z], r, r, 56); k.rod('panel', tone.cobalt, [x, 0.16, z], [x, top - 0.05, z], bell + 0.12, bell + 0.06, 56); k.rod('steel', tone.brass, [x, top - 0.05, z], [x, top, z], bell + 0.14, bell + 0.14, 56);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.rod('steel', tone.brass, [x + Math.cos(a) * (bell + 0.12), 0.2, z + Math.sin(a) * (bell + 0.12)], [x + Math.cos(a) * (bell + 0.08), top - 0.07, z + Math.sin(a) * (bell + 0.08)], 0.016, 0.016, 6); }
    // The ring burns only while a sale runs.
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; k.box('lamp', shine(tone.amber, sale ? 6 * on : 0), [x + Math.cos(a) * (r - 0.08), 0.175, z + Math.sin(a) * (r - 0.08)], [0.09, 0.03, 0.09], { rot: [0, -a, 0], bevel: 0 }); }
  });
  k.part('great bell', () => {
    k.add('glass', 0xe2ecf0, new T.CylinderGeometry(bell, bell, wall, 56, 1, true).translate(x, top + wall / 2, z)); k.add('glass', 0xe2ecf0, new T.SphereGeometry(bell, 48, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(x, top + wall, z));
    k.add('steel', tone.brass, new T.TorusGeometry(bell, 0.03, 8, 56).rotateX(Math.PI / 2).translate(x, top + wall, z));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; k.rod('steel', tone.brass, [x + Math.cos(a) * (bell + 0.02), top, z + Math.sin(a) * (bell + 0.02)], [x + Math.cos(a) * (bell + 0.02), top + wall, z + Math.sin(a) * (bell + 0.02)], 0.022, 0.022, 8); }
    k.rod('steel', tone.brass, [x, top + high, z], [x, top + high + 0.14, z], 0.09, 0.04, 16); k.add('steel', tone.brass, new T.SphereGeometry(0.09, 14, 10).translate(x, top + high + 0.2, z));
  });
  k.part('rostrum', () => {
    k.box('panel', tone.cobalt, [p.x, (p.top - 0.06) / 2, p.z], [p.width - 0.12, p.top - 0.06, p.depth - 0.1], { bevel: 0.05 }); k.box('panel', tone.pearl, [p.x, p.top - 0.03, p.z], [p.width, 0.06, p.depth], { bevel: 0.02 });
    k.box('steel', tone.brass, [p.x, 0.62, p.z + p.depth / 2 - 0.045], [0.34, 0.34, 0.02], { rot: [0, 0, Math.PI / 4], bevel: 0.006 }); lamp(k, tone.amber, sale ? 4 * on : 0, [p.x, 0.62, p.z + p.depth / 2 - 0.02], [0.13, 0.13, 0.03]);
  });
  benchesAt.forEach((b, i) => k.part('seat', () => {
    k.box('cloth', [tone.cobalt, tone.terra][i % 2]!, [b.x, BENCH.height - 0.04, b.z], [0.62, 0.08, 0.5], { bevel: 0.03 }); for (const s of [-1, 1]) k.box('steel', tone.brass, [b.x + s * 0.24, (BENCH.height - 0.08) / 2, b.z], [0.05, BENCH.height - 0.08, 0.4]);
  }));
  // Drapes on the back wall: the lot stands in front of cloth, never of pipes.
  k.part('drapes', () => { for (let i = 0; i < 11; i++) k.rod('cloth', i % 2 ? tone.cobalt : 0x274f86, [x + (i - 5) * 0.52, 0.25, -13.1], [x + (i - 5) * 0.52, 4.7, -13.1], 0.2, 0.17, 12); k.rod('steel', tone.brass, [x - 3, 4.85, -13.1], [x + 3, 4.85, -13.1], 0.06, 0.06, 12); });
}

/** The panoramic lift of the third level: its glass shaft, its landing under the crescent, and the door behind. */
export function tower(k: Kit, on: number, top: number) {
  const { x, z, radius: r, landing: y } = TOWER;
  k.part('panoramic lift', () => {
    k.rod('panel', tone.slate, [x, 0, z], [x, 0.06, z], r + 0.35, r + 0.35, 48); k.rod('steel', tone.brass, [x, 0.06, z], [x, 0.1, z], r + 0.12, r + 0.12, 48);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; k.rod('steel', tone.brass, [x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r], [x + Math.cos(a) * r, y + 2.7, z + Math.sin(a) * r], 0.06, 0.06, 12); }
    k.add('glass', 0xdce9ef, new T.CylinderGeometry(r - 0.1, r - 0.1, y + 2.5, 40, 1, true).translate(x, 0.1 + (y + 2.5) / 2, z));
    for (const at of [2.6, y - 0.05]) k.add('steel', tone.brass, new T.TorusGeometry(r, 0.05, 8, 48).rotateX(Math.PI / 2).translate(x, at, z));
    k.rod('panel', tone.cobalt, [x, y + 2.62, z], [x, y + 2.8, z], r + 0.08, r - 0.3, 40);
  });
  k.part('lift landing', () => {
    k.box('machine', tone.slate, [x, y - 0.09, z - r - 1.15], [2.2, 0.14, 2]); for (const s of [-1, 1]) { k.rod('steel', tone.brass, [x + s * 1.05, y + 1, z - r - 0.25], [x + s * 1.05, y + 1, z - r - 2], 0.03, 0.03, 8); for (const q of [0.3, 1.15, 1.95]) k.rod('steel', tone.brass, [x + s * 1.05, y - 0.03, z - r - q], [x + s * 1.05, y + 1, z - r - q], 0.022, 0.022, 8); }
    k.box('panel', tone.black, [x, y + 1.15, z - r - 2.25], [1.5, 2.3, 0.12]); lamp(k, tone.ice, 3 * on, [x, y + 2.42, z - r - 2.16], [1.1, 0.09, 0.04]);
  });
  k.part('crescent', () => {
    // The crescent of the roof, brought down over the shaft.
    const at: V3 = [x, y + 3.85, z];
    arc(k, 'steel', tone.brass, at, 0.92, 0.09, -2.5, 1.0, 22); arc(k, 'panel', tone.pearl, [x + 0.14, y + 3.93, z], 0.74, 0.05, -2.3, 0.8, 20); k.rod('steel', tone.brass, [x, y + 2.8, z], [x, y + 2.83, z], 0.2, 0.12, 16);
    k.rod('steel', 0x2b3035, [x, y + 4.86, z], [x, top, z], 0.02, 0.02, 6);
  });
}
/** The cabin, its floor at 0. */
export function cabin(k: Kit, on: number) {
  const r = TOWER.radius - 0.2;
  k.rod('machine', tone.carbon, [0, -0.02, 0], [0, 0.06, 0], r, r, 40); k.rod('panel', tone.cobalt, [0, 2.24, 0], [0, 2.36, 0], r, r - 0.14, 40); k.rod('lamp', shine(tone.amber, 4 * on), [0, 2.215, 0], [0, 2.24, 0], r * 0.6, r * 0.6, 32);
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.rod('steel', tone.brass, [Math.cos(a) * (r - 0.06), 0.06, Math.sin(a) * (r - 0.06)], [Math.cos(a) * (r - 0.06), 2.24, Math.sin(a) * (r - 0.06)], 0.022, 0.022, 8); }
  k.add('steel', tone.brass, new T.TorusGeometry(r - 0.06, 0.025, 8, 40).rotateX(Math.PI / 2).translate(0, 1, 0));
}

/** Room under a bell: across the floor, and up. */
const UNDER = { small: { wide: (BELL.r - 0.05) * 2, high: 0.66 }, great: { wide: (DAIS.bell - 0.1) * 2, high: 2 } } as const;
export const lotName = (i: number) => 'Lot ' + (i + 1);
/** The lots on show, each in its own shape. No figure, no name and nobody: a person is a sealed contract. */
export function* lots(stage: Stage, root: T.Group, { counters, floor }: Pick<MarketFacts, 'counters' | 'floor'>, X: readonly number[]) {
  const { matter: m, library } = stage, bells = new Kit();
  for (const [i, c] of counters.entries()) {
    if (c.kind !== 'sale') continue;
    smallBell(bells, X[i]!, i);
    const great = floor === i, room = great ? UNDER.great : UNDER.small, model = modelOf(m, c.lot), h = new T.Group();
    if (model.metres) {
      const size = new T.Box3().setFromObject(model.root).getSize(new T.Vector3());
      // Its own size, reduced only when the bell is too small for it.
      model.root.scale.setScalar(Math.min(model.metres, room.wide / Math.hypot(size.x, size.z), room.high / size.y));
    } else model.root.scale.setScalar(great ? 1.5 : 0.56);
    model.root.rotation.y = c.lot.kind === 'ship' || c.lot.kind === 'unit' ? -0.6 : 0;
    const box = new T.Box3().setFromObject(model.root), mid = box.getCenter(new T.Vector3());
    model.root.position.set(-mid.x, 0.004 - box.min.y, -mid.z);
    h.add(model.root);
    h.name = lotName(i);
    if (great) h.position.set(DAIS.x, DAIS.top, DAIS.z); else h.position.set(X[i]! + BELL.dx, COUNTER.top + BELL.foot, COUNTER.z);
    h.updateMatrixWorld(true);
    yield;
    if (model.metres) { yield* bake(h); library.finish(h); }
    root.add(h);
  }
  if (bells.geometries().length) root.add(m.mesh(bells, 'Counter bells'));
}
function modelOf(m: Matter, lot: Lot): { root: T.Object3D; metres: number } {
  if (lot.kind === 'item') return { root: buildGear(lot.key), metres: 1 };
  if (lot.kind === 'unit') return { root: buildUnit(lot.key as UnitKey, lot.level ?? 1), metres: METRES.unit[lot.size ?? 's'] };
  if (lot.kind === 'ship' && lot.hull) return { root: buildVessel(lot.hull, true), metres: METRES.ship[lot.size ?? 's'] };
  const k = new Kit();
  // One metre high, for any bell.
  if (lot.kind === 'planet') k.part('lot globe', () => {
    k.rod('steel', tone.brass, [0, 0, 0], [0, 0.05, 0], 0.26, 0.24, 28); k.rod('steel', tone.brass, [0, 0.05, 0], [0, 0.2, 0], 0.05, 0.04, 14); k.add('panel', 0x4f8fa8, new T.SphereGeometry(0.38, 32, 22).translate(0, 0.58, 0));
    k.add('steel', tone.brass, new T.TorusGeometry(0.44, 0.014, 8, 48).rotateX(Math.PI / 2 - 0.4).translate(0, 0.58, 0)); for (const [a, b, s] of [[0.3, 0.3, 0.14], [-0.5, -0.1, 0.12], [0.1, -0.5, 0.1]] as const) k.add('panel', awnings[1], new T.SphereGeometry(s, 12, 8).scale(1, 0.7, 0.2).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)))).translate(Math.sin(a) * Math.cos(b) * 0.38, 0.58 + Math.sin(b) * 0.38, Math.cos(a) * Math.cos(b) * 0.38));
  });
  else k.part('sealed contract', () => {
    // A rolled sheet on its brass rests, closed by a wax seal.
    for (const s of [-0.26, 0.26]) { k.box('steel', tone.brass, [s, 0.1, 0], [0.05, 0.2, 0.3], { bevel: 0.01 }); k.box('steel', tone.brass, [s, 0.02, 0], [0.12, 0.04, 0.4], { bevel: 0.01 }); }
    k.rod('cloth', 0xeee4c8, [-0.4, 0.34, 0], [0.4, 0.34, 0], 0.14, 0.14, 26); for (const s of [-1, 1]) k.rod('steel', tone.brass, [s * 0.4, 0.34, 0], [s * 0.46, 0.34, 0], 0.15, 0.12, 24);
    k.rod('cloth', tone.cobalt, [-0.05, 0.34, 0], [0.05, 0.34, 0], 0.146, 0.146, 26); k.rod('paint', 0xb03324, [0, 0.36, 0.14], [0, 0.365, 0.175], 0.09, 0.08, 22);
  });
  return { root: m.mesh(k, lot.kind === 'planet' ? 'Lot globe' : 'Sealed contract'), metres: 0 };
}
