/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** The pyramid of the colony over the table, with its bands. At level three the arc and the comparison heads. */
import * as T from 'three';
import { Kit, type V3 } from './kit';
import { lamp, shadeless } from './machines';
import type { Matter } from './matter';
import { ARC, bandAt, CENTER, halfAt, HEADS, heightAt, onArc, PYRAMID } from './researchPlan';
import { shine, tone } from './workshopLooks';

const { x: X, z: Z } = CENTER, S = PYRAMID.scale, TILT = Math.atan(PYRAMID.slope), BLUE = 0x59deff;
const TIERS = [tone.brass, tone.carbon, tone.pearl, tone.carbon, tone.pearl] as const;
/** The clear pane of the front: the one that damage breaks and that works bring new. */
export const PANE = { y: heightAt(0.595), width: 0.2 * S, height: 0.042 * S / Math.cos(TILT) } as const;

/** `lost`: the pane of the front is out of its place. */
export function pyramid(k: Kit, on: number, lost: boolean) {
  k.part('pyramid', () => {
    TIERS.forEach((color, i) => {
      const a = PYRAMID.low + 0.08 * i, b = a + 0.07, low = halfAt(a), high = halfAt(b);
      const tier = new T.CylinderGeometry(high * Math.SQRT2, low * Math.SQRT2, 0.07 * S, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
      // Four flat faces, not a round one.
      tier.computeVertexNormals();
      k.add('panel', color, tier.translate(X, heightAt((a + b) / 2), Z));
      if (i < 4) lamp(k, tone.amber, 0.1 + 1.7 * on, [X, heightAt(b + 0.005), Z], [2 * (high - 0.07), 0.18, 2 * (high - 0.07)]);
    });
    k.box('steel', tone.brass, [X, heightAt(0.716), Z], [0.364 * S, 0.2, 0.364 * S], { bevel: 0.03 }); k.box('paint', tone.carbon, [X, heightAt(0.727), Z], [0.33 * S, 0.18, 0.33 * S], { bevel: 0.03 });
    // Brass along the four edges.
    for (const s of [-1, 1]) for (const d of [-1, 1]) k.rod('steel', tone.brass, [X + s * halfAt(0.32), heightAt(0.32), Z + d * halfAt(0.32)], [X + s * halfAt(0.71), heightAt(0.71), Z + d * halfAt(0.71)], 0.07, 0.1, 10);
    k.rod('steel', tone.brass, [X, heightAt(0.33), Z], [X, heightAt(0.285), Z], 0.34, 0.07, 20);
    // Panes on the front and on the right, as on the colony.
    for (const front of [true, false]) {
      const face = (y: number, u: number, out: number): V3 => (front ? [X + u, heightAt(y), Z + halfAt(y) + out] : [X + halfAt(y) + out, heightAt(y), Z + u]), rot: V3 = front ? [TILT, 0, 0] : [0, 0, -TILT];
      const size = (w: number, h: number, t: number): V3 => (front ? [w, h, t] : [t, h, w]);
      for (const u of [-1, 0, 1]) { k.box('lamp', shine(tone.amber, 0.12 + 2.4 * on), face(0.515, u * 0.045 * S, 0.02), size(0.12, 0.86, 0.04), { rot, bevel: 0 }); k.box('lamp', shine(tone.amber, 0.12 + 2.4 * on), face(0.675, u * 0.09 * S, 0.02), size(0.15, 0.86, 0.04), { rot, bevel: 0 }); }
      const gone = front && lost;
      k.box(gone ? 'shade' : 'gauge', gone ? 0x05080a : shine(0x9fd4e6, 0.1 + 0.3 * on), face(0.595, 0, -0.03), size(PANE.width, PANE.height, 0.08), { rot, bevel: 0 });
      if (gone) { for (const s of [-1, 1]) k.box('steel', tone.brass, face(0.595, s * (PANE.width / 2 - 0.03), 0.03), size(0.07, PANE.height + 0.06, 0.08), { rot }); for (const [u, w] of [[-1.35, 0.62], [1.2, 0.8], [0.35, 0.3]] as const) k.box('panel', 0xaccbd4, face(0.595 - 0.014, u, 0.03), size(w, 0.24, 0.04), { rot, bevel: 0 }); }
      else k.box('glass', 0xd6e8ec, face(0.595, 0, 0.04), size(PANE.width, PANE.height, 0.03), { rot, bevel: 0 });
    }
  });
}
/** The two blue bands of the colony, just outside the panes. */
export function bands(m: Matter, root: T.Group, on: number) {
  const make = (front: boolean) => {
    const k = new Kit();
    k.part('band', () => k.box('gauge', shine(BLUE, 0.15 + 3 * on), [0, 0, 0], front ? [1.46, 0.2, 0.07] : [0.07, 0.2, 1.46], { rot: front ? [TILT, 0, 0] : [0, 0, -TILT], bevel: 0 }));
    const o = shadeless(m.mesh(k, 'Band'));
    root.add(o);
    return o;
  };
  const front = make(true), right = make(false);
  return (u: number) => { const { y, out } = bandAt(u); front.position.set(X, y, Z + out); right.position.set(X + out, y, Z); return y; };
}

/** The bronze arc round the pyramid, braced to its corners. */
export function arc(k: Kit, on: number) {
  k.part('arc', () => {
    const n = 20, at = (i: number) => onArc(-ARC.half + (2 * ARC.half * i) / n);
    for (let i = 0; i < n; i++) k.rod('steel', 0x9c6f3a, at(i), at(i + 1), 0.11, 0.11, 12);
    for (const o of [-ARC.half, ARC.half]) { const [x, y, z] = onArc(o); k.rod('steel', tone.brass, [x, y - 0.2, z], [x, y + 0.2, z], 0.17, 0.17, 16); k.rod('gauge', shine(tone.ice, 0.2 + 2 * on), [x, y + 0.2, z], [x, y + 0.26, z], 0.12, 0.12, 16); }
    // The braces leave the middle of each face to its band.
    for (const o of [-1.15, 0, 1.15]) { const [x, y, z] = onArc(o), r = halfAt(0.6) / Math.max(Math.abs(Math.sin(o)), Math.cos(o)) + 0.12, l = ARC.radius; k.rod('steel', 0x8a9498, [X + ((x - X) / l) * r, y, Z + ((z - Z) / l) * r], [x, y, z], 0.07, 0.05, 10); }
  });
}
/** The ice light that travels over the arc, clear of its two ends. */
export function arcLight(m: Matter, root: T.Group, on: number) {
  const k = new Kit();
  k.part('arc light', () => { k.rod('steel', tone.brass, [0, 0.31, 0], [0, 0.37, 0], 0.14, 0.14, 16); k.rod('gauge', shine(tone.ice, 0.3 + 3.6 * on), [0, 0.37, 0], [0, 0.6, 0], 0.11, 0.08, 16); });
  const o = shadeless(m.mesh(k, 'Arc light'));
  root.add(o);
  return (scan: number) => { const [x, y, z] = onArc(ARC.half * (1 - 2 * scan)); o.position.set(x, y, z); return x; };
}

/** The post behind the table, and the fixed ring from which the heads hang. */
export function headPost(k: Kit) {
  const { y, post } = HEADS, top = y + 0.32;
  k.part('head post', () => {
    k.rod('machine', tone.carbon, [X, 0, post], [X, 0.2, post], 0.34, 0.28, 24); k.rod('panel', tone.pearl, [X, 0.2, post], [X, top + 0.06, post], 0.13, 0.11, 20);
    for (const h of [0.2, 1.6, 3]) k.rod('steel', tone.brass, [X, h, post], [X, h + 0.07, post], 0.17, 0.17, 20);
    k.box('steel', 0x8a9498, [X, top, (post + Z - 0.44) / 2], [0.13, 0.14, Z - 0.44 - post], { bevel: 0.02 }); k.add('steel', tone.brass, new T.TorusGeometry(0.44, 0.07, 10, 36).rotateX(Math.PI / 2).translate(X, top, Z));
  });
}
/** Three heads that turn over the samples. The first has an amber lens. */
export function heads(m: Matter, root: T.Group, on: number) {
  const k = new Kit(), { count, reach, y, low } = HEADS;
  k.part('comparison heads', () => {
    k.add('steel', tone.brass, new T.TorusGeometry(0.44, 0.08, 10, 36).rotateX(Math.PI / 2).translate(0, y, 0)); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.rod('steel', 0x8a9498, [Math.sin(a) * 0.44, y, Math.cos(a) * 0.44], [Math.sin(a) * 0.44, y + 0.23, Math.cos(a) * 0.44], 0.02, 0.02, 7); }
    for (let i = 0; i < count; i++) k.at([0, 0, 0], (i / count) * Math.PI * 2, (a) => {
      a.box('paint', tone.carbon, [0, y, (0.5 + reach) / 2], [0.13, 0.12, reach - 0.3], { bevel: 0.02 }); a.rod('machine', 0x4a555c, [0, y + 0.1, reach], [0, low + 0.36, reach], 0.1, 0.13, 18);
      a.rod('steel', tone.brass, [0, low + 0.36, reach], [0, low + 0.28, reach], 0.19, 0.19, 24); a.rod('machine', tone.carbon, [0, low + 0.28, reach], [0, low + 0.05, reach], 0.17, 0.2, 24);
      a.rod('gauge', shine(i ? BLUE : tone.amber, 0.2 + 2.6 * on), [0, low + 0.05, reach], [0, low, reach], 0.16, 0.13, 24);
    });
  });
  const o = shadeless(m.mesh(k, 'Heads'));
  o.position.set(X, 0, Z); root.add(o);
  return (turn: number) => { o.rotation.y = turn; };
}
