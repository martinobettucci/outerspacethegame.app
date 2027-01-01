/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
import type { UnitKey } from '@atg/shared';
import * as T from 'three';
import type { Lot, MarketFacts } from '../../../interior/market';
import { buildUnit } from '../colonyModels';
import { buildGear } from '../props';
import { buildVessel } from '../vessels';
import { bake } from './bake';
import { Kit, type V3 } from './kit';
import { rail } from './labShell';
import { lamp, stand } from './machines';
import { BELL, smallBell } from './marketCounter';
import { BENCH, benchesAt, COUNTER, DAIS, GLOBE, HOIST, LECTERN, ROSTRUM, stands, tall } from './marketPlan';
import { awnings, shine, tone } from './marketShell';
import type { Matter } from './matter';
import type { Stage } from './stage';
import { STAND_TOP } from './storeCrew';

/** Metres of one unit of the models of the game, as in the bays of the warehouse. Articles are already in metres. */
const METRES = { unit: { s: 3.7, m: 6, l: 5.6 }, ship: { s: 2.4, m: 3.8, l: 6 } } as const;

/** Lands round the globe: angle round the axis, angle up, size as a share of the radius. */
const COAST = [[-0.75, 0.55, 0.24], [-0.5, 0.42, 0.28], [-0.25, 0.5, 0.2], [-0.42, 0.18, 0.19], [-0.3, -0.05, 0.13], [-0.2, -0.3, 0.17], [-0.12, -0.52, 0.2], [-0.05, -0.75, 0.12], [0.42, 0.62, 0.2], [0.65, 0.48, 0.26], [0.95, 0.36, 0.24], [0.7, 0.2, 0.17], [0.9, -0.35, 0.15], [1.08, -0.45, 0.17], [0.38, -0.1, 0.07]] as const;
const LANDS = [0, 1, 2].flatMap((i) => COAST.map(([a, b, s]) => [a + i * 2.1, i % 2 ? -b * 0.9 : b, s * (1.35 - i * 0.1)] as const));

/** The foot and the ring of the globe, and the desk of whoever answers there. */
export function lectern(k: Kit, on: number) {
  const { x, z, width: w, depth: d, top } = LECTERN, g = GLOBE;
  k.part('globe desk', () => {
    k.box('panel', tone.pearl, [x, (top - 0.06) / 2, z], [w - 0.14, top - 0.06, d - 0.12], { bevel: 0.05 }); k.box('panel', tone.cobalt, [x, 0.55, z + d / 2 - 0.05], [w - 0.4, 0.5, 0.03], { bevel: 0.01 });
    k.box('steel', tone.brass, [x, top - 0.03, z], [w, 0.06, d], { bevel: 0.02 }); lamp(k, 0x5fb4ff, 3 * on, [x, top - 0.1, z + d / 2 - 0.05], [w - 0.3, 0.03, 0.02]);
  });
  k.part('globe', () => {
    const { x: X, y: Y, z: Z, radius: R, ring, foot } = g;
    // A stone foot on its step, a brass stem and a pearl plate with a line of light.
    k.rod('concrete', 0x9b978c, [X, 0, Z], [X, 0.22, Z], foot + 0.15, foot + 0.1, 40); k.rod('concrete', 0x8b887f, [X, 0.22, Z], [X, tall(0.132), Z], foot, 0.99, 40); k.rod('steel', tone.brass, [X, tall(0.132), Z], [X, tall(0.137), Z], 1.05, 1.05, 40);
    k.rod('steel', tone.brass, [X, tall(0.137), Z], [X, tall(0.192), Z], 0.48, 0.84, 32); k.rod('panel', tone.pearl, [X, tall(0.192), Z], [X, tall(0.204), Z], 1.08, 1.14, 40); k.rod('lamp', shine(tone.blue, 3.4 * on), [X, tall(0.204), Z], [X, tall(0.2085), Z], 0.52, 0.52, 32); k.rod('steel', tone.brass, [X, tall(0.206), Z], [X, Y - R - 0.02, Z], 0.2, 0.3, 20);
    k.add('steel', tone.brass, new T.TorusGeometry(ring, 0.09, 10, 64).rotateX(Math.PI / 2 - 0.22).rotateZ(0.22).translate(X, Y, Z));
    // Two arms hold the ring from the plate.
    for (const s of [-1, 1]) k.hose('steel', tone.brass, [[X + s * 0.9, tall(0.2), Z], [X + s * 1.7, tall(0.21), Z], [X + s * 2.14, Y - 0.6, Z], [X + s * ring * Math.cos(0.22), Y + s * ring * Math.sin(0.22), Z]], 0.06, 24, 8);
  });
  for (const s of stands) k.part('stand', () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP)));
}

/** The mint ball with its brass continents, round its own middle. It turns once in `TURN` seconds while somebody serves. [TUNE] */
export const TURN = 40;
export function ball(k: Kit) {
  const R = GLOBE.radius;
  k.part('globe', () => {
    k.add('panel', tone.mint, new T.SphereGeometry(R, 40, 24));
    // Continents of no known world: low plates of brass that run into each other.
    for (const [a, b, size] of LANDS) {
      const w = size * R, out = (r: number): V3 => [Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r, Math.cos(a) * Math.cos(b) * r], over = (k: number, more: number) => out(Math.sqrt(R * R - (k * w) ** 2) + more);
      k.rod('steel', tone.brass, over(1, -0.01), over(0.7, 0.014), w, w * 0.7, 18); k.rod('steel', tone.brass, over(0.7, 0.014), over(0.2, 0.018), w * 0.7, w * 0.2, 18);
    }
  });
}

/** The auction floor, from the level that opens auctions: rostrum, round dais, seats and the great bell. */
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
}

/** The panoramic lift of the third level: its glass shaft, and the short way from its cabin to the gallery. */
export function hoist(k: Kit) {
  const { x, z, radius: r, landing: y } = HOIST;
  k.part('panoramic lift', () => {
    k.rod('panel', tone.slate, [x, 0, z], [x, 0.06, z], r + 0.15, r + 0.15, 48); k.rod('steel', tone.brass, [x, 0.06, z], [x, 0.1, z], r + 0.08, r + 0.08, 48);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; k.rod('steel', tone.brass, [x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r], [x + Math.cos(a) * r, y + 2.7, z + Math.sin(a) * r], 0.06, 0.06, 12); }
    k.add('glass', 0xdce9ef, new T.CylinderGeometry(r - 0.1, r - 0.1, y + 2.5, 40, 1, true).translate(x, 0.1 + (y + 2.5) / 2, z));
    for (const at of [2.6, y - 0.05]) k.add('steel', tone.brass, new T.TorusGeometry(r, 0.05, 8, 48).rotateX(Math.PI / 2).translate(x, at, z));
    k.rod('panel', tone.cobalt, [x, y + 2.62, z], [x, y + 2.8, z], r + 0.08, r - 0.3, 40);
  });
  k.part('lift landing', () => {
    const [x0, x1, z0, z1] = [18.55, 20.25, -13.81, -12.6], h = y - 0.09;
    k.box('machine', tone.slate, [(x0 + x1) / 2, h, (z0 + z1) / 2], [x1 - x0, 0.14, z1 - z0]); rail(k, y - 0.02, [x0 + 0.05, z0 + 0.05], [x0 + 0.05, z1 - 0.05]); rail(k, y - 0.02, [x0 + 0.05, z1 - 0.05], [x1 - 0.2, z1 - 0.05]);
  });
}
/** The cabin, its floor at 0. */
export function cabin(k: Kit, on: number) {
  const r = HOIST.radius - 0.2;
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
