/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
import { CRYSTAL_RESOURCES, type CrystalResource, type ResourceId } from '@atg/shared';
import * as T from 'three';
import { cuts } from '../architecture/factoryCycles';
import type { Kit } from './kit';
import { hue, lamp } from './machines';
import type { Look } from './mineLooks';

/** The colours of the colony model: pearl shells, brass bands, frost and slate. */
export const tint = { pearl: 0xd5dad8, brass: 0xb08a3c, frost: 0x9db2bc, slate: 0x4a5a66, carbon: 0x2c3338, blue: 0x4aa8ff, red: 0xff3326, amber: 0xffa63a, stump: 0x6a6460 } as const;

/** The four crystals, drawn with the facets, the proportions and the colours of the colony model
 * (`cuts`): told apart by their shape, never by their colour alone. */
export const isCrystal = (r: ResourceId): r is CrystalResource => (CRYSTAL_RESOURCES as readonly ResourceId[]).includes(r);

/** One length of a crystal, from its foot at the origin upwards. Every facet is flat. */
export function facets(foot: number, top: number, height: number, sides: number, twist = 0): T.BufferGeometry {
  const round = new T.CylinderGeometry(top, foot, height, sides, 1).rotateY(twist).translate(0, height / 2, 0), flat = round.toNonIndexed();
  round.dispose();
  flat.computeVertexNormals();
  return flat;
}
/** Ends of the parts of a crystal for a half width of 1: the foot, the shoulder, the root of the point and its end. */
export const profile = (kind: CrystalResource) => { const { slim } = cuts[kind]; return { foot: 0.8 * slim, shoulder: slim, root: 0.94 * slim, end: (kind === 'crystal_nox' ? 0.3 : 0.05) * slim }; };

/** A whole crystal standing at the origin of `at`. */
export function gem(k: Kit, kind: CrystalResource, at: T.Matrix4, r: number, height: number) {
  const { body, tip, sides, cap, twist } = cuts[kind], p = profile(kind), shaft = height * (1 - cap);
  k.add('tiles', body, facets(p.foot * r, p.shoulder * r, shaft, sides, twist).applyMatrix4(at));
  k.add('tiles', tip, facets(p.root * r, p.end * r, height * cap, sides, twist).translate(0, shaft, 0).applyMatrix4(at));
}
/** The turn of a crystal that lies along the room (`x`) or across it (`z`), its middle at `at`. */
export const lying = (along: 'x' | 'z', x: number, y: number, z: number, height: number) =>
  new T.Matrix4().makeTranslation(x, y, z).multiply(along === 'x' ? new T.Matrix4().makeRotationZ(-Math.PI / 2) : new T.Matrix4().makeRotationX(Math.PI / 2)).multiply(new T.Matrix4().makeTranslation(0, -height / 2, 0));

/** A cut piece that lies across its way: half width 1, one long. The matter of the room asks each corner for its colour and its edge. */
export function pieceGeometry(kind: CrystalResource): T.BufferGeometry {
  const { body, tip, sides, cap, twist } = cuts[kind], p = profile(kind), low = facets(p.foot, p.shoulder, 1 - cap, sides, twist), high = facets(p.root, p.end, cap, sides, twist).translate(0, 1 - cap, 0);
  const g = new T.BufferGeometry(), parts = [[low, body], [high, tip]] as const, n = low.getAttribute('position').count + high.getAttribute('position').count, colour = new Float32Array(n * 3), c = new T.Color();
  let i = 0;
  for (const [one, ink] of parts) { c.setHex(ink); for (let q = 0; q < one.getAttribute('position').count; q++) c.toArray(colour, 3 * i++); }
  for (const name of ['position', 'normal'] as const) g.setAttribute(name, new T.BufferAttribute(Float32Array.from(parts.flatMap(([one]) => [...(one.getAttribute(name).array as Float32Array)])), 3));
  g.setAttribute('color', new T.BufferAttribute(colour, 3)); g.setAttribute('edge', new T.BufferAttribute(new Float32Array(n), 1));
  low.dispose(); high.dispose();
  return g.translate(0, -0.5, 0).rotateX(Math.PI / 2);
}

/** The look of a crystal beside the twelve seams of a mine, for the room that asks for any resource. */
const looksOf = (kind: CrystalResource): Look => ({
  stone: cuts[kind].body, vein: cuts[kind].tip, store: 'bin', tilt: 0,
  block: (k) => { for (const [x, y, r, h, lean] of [[-0.2, 0.1, 0.17, 0.75, 0.2], [0.2, 0.16, 0.13, 0.6, -0.25], [0.04, -0.26, 0.15, 0.6, 0.05]] as const) gem(k, kind, new T.Matrix4().makeTranslation(x, y, -0.2).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(Math.PI / 2 - 0.2, 0, lean))), r, h); },
});
export const crystalLooks: Partial<Record<ResourceId, Look>> = Object.fromEntries(CRYSTAL_RESOURCES.map((r) => [r, looksOf(r)]));

const PAD = 0x8d9aa0, FRAME = 0xb9c1c4;
/** What leaves by the gate: two padded shelves in a closed frame, around its middle on the ground. Three crystals lie on each. */
export function cradle(k: Kit, kind: CrystalResource, on: number) {
  for (const s of [-1, 1]) for (const d of [-1, 1]) k.box('steel', FRAME, [s * 0.92, 0.78, d * 0.54], [0.06, 1.56, 0.06]);
  for (const y of [0.08, 1.54]) { for (const d of [-1, 1]) k.box('steel', FRAME, [0, y, d * 0.54], [1.78, 0.06, 0.06]); for (const s of [-1, 1]) k.box('steel', FRAME, [s * 0.92, y, 0], [0.06, 0.06, 1.02]); }
  for (const y of [0.3, 0.94]) {
    k.box('steel', 0x4a545a, [0, y - 0.06, 0], [1.76, 0.05, 1.02]);
    k.box('cloth', PAD, [0, y, 0], [1.72, 0.1, 0.98], { bevel: 0.035 });
    for (const x of [-0.55, 0, 0.55]) {
      // Each one lies in two soft saddles.
      for (const d of [-0.22, 0.24]) k.box('cloth', 0x6e7c84, [x, y + 0.09, d], [0.4, 0.12, 0.12], { bevel: 0.035 });
      gem(k, kind, lying('z', x, y + 0.27, 0, 0.8), 0.14, 0.8);
    }
  }
  lamp(k, cuts[kind].tip, 2.2 * on, [0.92, 1.3, 0.578], [0.05, 0.16, 0.01]); k.box('paint', hue.hazard, [0, 1.54, 0.576], [0.5, 0.05, 0.012], { bevel: 0 });
}
