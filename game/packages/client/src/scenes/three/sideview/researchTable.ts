/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** The reading table: a glass carousel with four reference samples, the lens on its bridge, the index. */
import * as T from 'three';
import { Kit } from './kit';
import { lamp, shadeless } from './machines';
import type { Matter } from './matter';
import { CENTER, HEADS, heightAt, INDEX, LENS, TABLE } from './researchPlan';
import { shine, tone } from './workshopLooks';

const { x: X, z: Z } = CENTER, FROST = 0xbcd6de, TAU = Math.PI * 2;
/** The bridge stands behind the axis of its lens, which slides on the front of it. */
const BRIDGE = LENS.z - 0.24;

/** Foot, bed and hub, the beam up to the pyramid, the bridge of the lens and the index in front. */
export function readingTable(k: Kit, on: number) {
  const { radius: r, top } = TABLE;
  k.part('table', () => {
    k.rod('machine', tone.carbon, [X, 0, Z], [X, 0.12, Z], 1.3, 1.24, 40); k.rod('panel', tone.pearl, [X, 0.12, Z], [X, top - 0.2, Z], 0.66, 1.18, 40);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; k.girder('steel', tone.brass, [X + Math.sin(a) * 0.78, 0.13, Z + Math.cos(a) * 0.78], [X + Math.sin(a) * 1.3, top - 0.2, Z + Math.cos(a) * 1.3], 0.1, 0.06); }
    k.rod('machine', 0x3c474f, [X, top - 0.2, Z], [X, top - 0.05, Z], r - 0.06, r, 56);
    k.add('steel', tone.brass, new T.TorusGeometry(r - 0.04, 0.05, 10, 72).rotateX(Math.PI / 2).translate(X, top - 0.04, Z));
    k.add('gauge', shine(0x9fd8e6, 0.06 + 0.32 * on), new T.RingGeometry(0.36, 1.26, 56).rotateX(-Math.PI / 2).translate(X, top - 0.046, Z));
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; k.box('gauge', shine(i % 6 ? tone.ice : tone.amber, 0.12 + 1.2 * on), [X + Math.sin(a) * 1.42, top - 0.044, Z + Math.cos(a) * 1.42], [i % 6 ? 0.03 : 0.07, 0.01, 0.12], { rot: [0, a, 0], bevel: 0 }); }
  });
  k.part('table hub', () => {
    k.rod('machine', tone.carbon, [X, top - 0.05, Z], [X, top + 0.14, Z], 0.3, 0.26, 28); k.rod('steel', tone.brass, [X, top + 0.14, Z], [X, top + 0.2, Z], 0.2, 0.17, 28);
    k.rod('gauge', shine(tone.ice, 0.12 + 1.7 * on), [X, top + 0.2, Z], [X, heightAt(0.285) - 0.01, Z], 0.075, 0.05, 18);
  });
  k.part('lens bridge', () => {
    for (const s of [-1, 1]) { const x = X + s * LENS.post; k.rod('machine', tone.carbon, [x, 0, BRIDGE], [x, 0.14, BRIDGE], 0.2, 0.16, 20); k.rod('steel', tone.brass, [x, 0.14, BRIDGE], [x, LENS.beam, BRIDGE], 0.065, 0.055, 16); k.rod('steel', tone.brass, [x, LENS.beam - 0.12, BRIDGE], [x, LENS.beam + 0.14, BRIDGE], 0.1, 0.1, 18); }
    k.box('paint', tone.carbon, [X, LENS.beam, BRIDGE], [LENS.post * 2 - 0.16, 0.18, 0.13], { bevel: 0.02 }); k.box('steel', tone.brass, [X, LENS.beam - 0.11, BRIDGE], [LENS.post * 2 - 0.3, 0.03, 0.09], { bevel: 0.006 });
    // The rail of the lens.
    k.box('steel', 0x9aa3a6, [X, LENS.beam - 0.12, BRIDGE + 0.09], [0.16, 0.82, 0.05], { bevel: 0.008 });
  });
  k.part('index', () => k.at([X, 0, INDEX.z], 0, (a) => {
    const { width: w, depth: d, top: t } = INDEX;
    a.box('panel', tone.pearl, [0, (t - 0.05) / 2, 0], [w - 0.16, t - 0.05, d - 0.08], { bevel: 0.03 }); a.box('steel', tone.brass, [0, 0.1, d / 2 - 0.036], [w - 0.2, 0.04, 0.02], { bevel: 0 });
    a.box('paint', tone.carbon, [0, t - 0.025, 0], [w, 0.05, d], { bevel: 0.012 });
    for (let i = 0; i < 8; i++) lamp(a, i % 4 ? tone.ice : tone.amber, 0.15 + 1.2 * on, [-0.42 + i * 0.12, t + 0.002, -0.09], [0.07, 0.006, 0.05], 'gauge');
  }));
}

/** The four samples of the inspected model: they stand for matter, never for a study. */
export function carousel(m: Matter, root: T.Group, on: number) {
  const k = new Kit(), { plate, samples, top } = TABLE, y = top + 0.02;
  k.part('carousel', () => {
    k.add('panel', 0xb4cdd4, new T.LatheGeometry([[0.36, 0], [plate, 0], [plate, 0.03], [0.36, 0.03], [0.36, 0]].map(([r, h]) => new T.Vector2(r, h)), 56).toNonIndexed().translate(0, y, 0));
    for (const r of [0.4, plate - 0.02]) k.add('steel', tone.brass, new T.TorusGeometry(r, 0.022, 8, 64).rotateX(Math.PI / 2).translate(0, y + 0.03, 0));
    for (let i = 0; i < 4; i++) k.at([0, 0, 0], (i / 4) * TAU, (a) => {
      const z = samples, base = y + 0.03;
      a.rod('machine', tone.carbon, [0, base, z], [0, base + 0.04, z], 0.24, 0.22, 28); a.rod('steel', tone.brass, [0, base + 0.04, z], [0, base + 0.06, z], 0.19, 0.19, 28);
      const s = base + 0.06, glow = 0.35 + 0.75 * on;
      if (i === 0) a.rod('gauge', shine(0xe89a2c, glow), [0, s, z], [0, s + 0.28, z], 0.15, 0.15, 6);
      else if (i === 1) a.box('panel', FROST, [0, s + 0.13, z], [0.25, 0.26, 0.25], { rot: [0, 0.5, 0], bevel: 0.03 });
      else if (i === 2) a.rod('panel', 0x5fb79a, [0, s, z], [0, s + 0.31, z], 0.16, 0.012, 28);
      else a.add('panel', tone.ochre, new T.SphereGeometry(0.15, 24, 16).translate(0, s + 0.145, z));
    });
  });
  const o = shadeless(m.mesh(k, 'Carousel'));
  o.position.set(X, 0, Z); root.add(o);
  return (turn: number) => { o.rotation.y = turn; };
}

/** The lens goes down over the sample in front, reads it, and goes up again. */
export function readingLens(m: Matter, root: T.Group, on: number) {
  const k = new Kit(), up = Math.min(HEADS.low - 0.12, LENS.beam + 0.2) - LENS.low;
  k.part('lens', () => {
    k.rod('steel', 0xb9c1c4, [0, 0.2, 0], [0, up, 0], 0.045, 0.045, 14); k.box('machine', tone.carbon, [0, 0.52, -0.06], [0.2, 0.18, 0.12], { bevel: 0.015 });
    k.rod('machine', tone.carbon, [0, 0.24, 0], [0, 0.1, 0], 0.1, 0.21, 28); k.rod('steel', tone.brass, [0, 0.1, 0], [0, 0.03, 0], 0.24, 0.24, 32); k.rod('gauge', shine(tone.ice, 0.15 + 2.8 * on), [0, 0.03, 0], [0, 0, 0], 0.19, 0.17, 28);
  });
  const o = shadeless(m.mesh(k, 'Lens'));
  o.position.set(X, LENS.low, LENS.z); root.add(o);
  return (down: number) => { o.position.y = LENS.low - LENS.travel * down; return o.position.y; };
}
