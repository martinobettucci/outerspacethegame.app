/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { impulseBank } from './impulseBank';
import { serviceBelt } from './serviceBelt';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { Atelier, paint as p, TAU, type XYZ } from './atelier';
import { collectorWings } from './collectorWings';
import { liftRings } from './liftRings';
import { crowns } from './crowns';
import { transmitter } from './transmitter';
import { spireCity } from './spireCity';
import { cityRadiator } from './cityRadiator';
import { livingDeck } from './livingDeck';
import { terminator } from './terminator';
import { transferSkiff } from './transferSkiff';
import { keel } from './keel';
import { orbitalRail } from './orbitalRail';

function dressedRing(fine: boolean) {
  const drum = new Atelier(48, 1.3);
  drum.drum(p.slate, [0, -0.24, 0], 2.65, 0.22, 2.77, 96);
  drum.drum(p.joint, [0, -0.125, 0], 2.78, 0.19, 2.78, 96);
  for (const depth of [-0.035, -0.138, -0.25]) {
    drum.hoop(depth === -0.138 ? p.ochre : p.frost, [0, depth, 0], 2.775, 0.029);
  }
  const detail = new Atelier(12, 1.35);
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU;
    const x = Math.cos(a),
      z = Math.sin(a);
    const pos = (r: number, h: number): XYZ => [r * x, h, -r * z];
    const rot: XYZ = [0, a, 0];
    const column = i % 4 === 0;
    detail.box(
      column ? p.frost : p.slate,
      pos(2.777, -0.174),
      [column ? 0.116 : 0.065, column ? 0.285 : 0.217, 0.14],
      rot,
    );
    detail.lamp(
      i % 6 === 1 ? p.amber : p.ice,
      pos(2.793, -0.092),
      [0.019, 0.026, i % 3 ? 0.112 : 0.158],
      rot,
    );
    if (!fine) continue;
    if (column) {
      detail.box(p.carbon, pos(2.814, -0.2), [0.072, 0.2, 0.078], rot);
      detail.lamp(p.red, pos(2.856, -0.158), [0.012, 0.03, 0.033], rot);
      detail.beam(p.steel, pos(2.8, -0.275), pos(2.52, -0.65), 0.027);
    } else {
      detail.box(p.steel, pos(2.802, -0.241), [0.052, 0.065, 0.132], rot);
      detail.box(i % 2 ? p.cobalt : p.terra, pos(2.808, -0.177), [0.044, 0.049, 0.097], rot);
    }
  }
  const rim = drum.finish('Pressure decks');
  rim.add(detail.finish('Bay shutters'));
  return rim;
}
function cantilever(fine: boolean) {
  const t = new Atelier(fine ? 16 : 10, 1.3);
  t.hull(p.steel, [
    [2.46, -0.19, 0.13, 0.61],
    [2.99, -0.2, 0.17, 0.45],
    [3.36, -0.19, 0.18, 0.36],
    [4.43, -0.14, 0.28, 0.4],
    [4.89, -0.12, 0.13, 0.29],
  ]);
  t.hull(p.frost, [
    [3.04, -0.04, 0.04, 0.32],
    [3.76, 0.062, 0.1, 0.33],
    [4.1, 0.031, 0.067, 0.32],
    [4.5, 0.1, 0.075, 0.36],
    [4.96, -0.065, 0.127, 0.21],
  ]);
  t.box(p.carbon, [3.98, 0.134, 0], [1.37, 0.07, 0.33]);
  for (let i = 0; i < 8; i++) {
    const x = 3.24 + i * 0.156;
    t.box(i === 2 || i === 6 ? p.ochre : p.pearl, [x, 0.194, 0], [0.137, 0.087, 0.308]);
    t.lamp(p.ice, [x, 0.24, 0], [0.048, 0.01, 0.222]);
  }
  for (const sign of [-1, 1]) {
    const z = sign * 0.351;
    t.box(p.cobalt, [4.34, -0.063, z], [0.39, 0.24, 0.188]);
    t.box(p.carbon, [4.545, -0.072, z], [0.038, 0.195, 0.16]);
    t.lamp(p.amber, [4.57, -0.07, z], [0.015, 0.113, 0.082]);
    t.beam(p.brass, [3.12, 0.033, z], [4.13, 0.052, z], 0.05);
    t.beam(p.ice, [3.13, 0.047, z + sign * 0.044], [4.11, 0.066, z + sign * 0.044], 0.012, 0.012, true);
    if (!fine) continue;
    t.box(p.ochre, [4.314, 0.059, z], [0.069, 0.012, 0.182]);
    for (let i = 0; i < 7; i++) {
      const x = 3.05 + i * 0.148;
      t.box(p.steel, [x, -0.097, z], [0.036, 0.29, 0.098]);
      t.beam(p.frost, [x, -0.23, z], [x + 0.148, 0, z], 0.014);
      t.lamp(i % 2 ? p.amber : p.red, [x, 0.067, z], [0.024, 0.029, 0.035]);
    }
  }
  t.drum(p.slate, [3.888, 0.03, 0], 0.242, 0.286, 0.196, 24);
  t.drum(p.brass, [4.694, 0.069, 0], 0.209, 0.057, 0.175, 24);
  t.drum(p.glass, [4.694, 0.112, 0], 0.14, 0.05, 0.143, 24);
  t.hoop(p.blue, [4.694, 0.119, 0], 0.161, 0.015, undefined, true);
  return t.finish('Solar bearing');
}
/** The chart and factory use the same local coordinates as the living deck:
 * xz terrain at y=0, three cantilevered arms at 120 degrees. */
export function deckScale(cols: number, rows: number) {
  // Keep the entire corner of each square plot inside the first
  // capstan. The same tugs, trains and blackwater ring scale together.
  return (Math.hypot(cols, rows) * 0.5 + 0.05) / 1.99;
}

export function padSpur(ordinal: number, scale: number) {
  // Collector booms point to 0/120/240°. Sheltered gaps between them
  // carry the off-grid probe pads in opposing banks of tangent berths.
  const bank = Math.floor(ordinal / 3);
  const a = Math.PI / 3 + (TAU * (ordinal % 3)) / 3;
  const radius = 3.64 * scale + bank * 1.16;
  return { x: Math.cos(a) * radius, z: Math.sin(a) * radius };
}

export function padCollar(ordinal: number, scale: number) {
  const { x, z } = padSpur(ordinal, scale);
  const frame = new Atelier(24, 1.8);
  frame.drum(p.slate, [0, -0.103, 0], 0.676, 0.21, 0.53, 12);
  frame.drum(p.carbon, [0, -0.256, 0], 0.49, 0.14, 0.53, 20);
  frame.hoop(p.ochre, [0, -0.045, 0], 0.648, 0.035);
  frame.hoop(p.frost, [0, -0.217, 0], 0.502, 0.022);
  for (let j = 0; j < 12; j++) {
    const a = (j * TAU) / 12;
    frame.box(p.steel, [0.53 * Math.cos(a), -0.21, 0.53 * Math.sin(a)], [0.085, 0.137, 0.066], [0, -a, 0]);
    frame.lamp(
      j % 3 ? p.ice : p.amber,
      [0.652 * Math.cos(a), -0.067, 0.652 * Math.sin(a)],
      [0.045, 0.025, 0.037],
    );
  }
  // The cabin frame is fitted at 78% of a full tile. Couple subsequent
  // pads to the previous collar instead of extending duplicate beams.
  const run = (ordinal < 3 ? 0.94 * scale : 1.16) / 0.78;
  for (const side of [-0.119, 0.119]) {
    frame.beam(p.steel, [0.33, -0.286, side], [run, -0.487, side], 0.085);
    frame.beam(p.carbon, [0.33, -0.163, side], [run, -0.424, side], 0.042);
    for (let j = 0; j < 6; j++) {
      const f = j / 6;
      frame.box(
        j === 4 ? p.ochre : p.slate,
        [0.42 + (run - 0.4) * f, -0.243 - 0.204 * f, side],
        [0.084, 0.15, 0.13],
        [0, 0, -0.17],
      );
    }
  }
  const collar = frame.finish('Vacuum pad umbilical');
  collar.rotation.y = Math.atan2(z, -x);
  return collar;
}

export function platformRing(surface = false) {
  const root = dressedRing(surface);
  const arm = cantilever(surface);
  for (let i = 0; i < 3; i++) {
    const detail = i === 0 ? arm : arm.clone();
    detail.rotation.y = (TAU * i) / 3;
    root.add(detail);
  }
  return root;
}

export function orbitalPlatform(seed: number, surface = false) {
  const root = platformRing(surface);
  const collector = collectorWings(seed);
  collector.root.scale.setScalar(5.18);
  collector.root.position.y = 0.17;
  const radiator = cityRadiator(seed);
  radiator.root.scale.setScalar(5.15);
  radiator.root.position.y = 0.07;
  const drive = liftRings(seed);
  drive.root.scale.setScalar(2.72);
  drive.root.position.y = -1;
  const hull = keel(seed);
  const deck = livingDeck();
  const jets = surface ? impulseBank(seed) : null;
  if (jets) root.add(jets.root);
  const quays = serviceBelt(seed);
  root.add(quays.root);
  root.add(deck.mesh, collector.root, radiator.root, drive.root, hull.group);
  const rail = surface ? orbitalRail(seed) : undefined;
  const ferry = surface ? transferSkiff(seed) : undefined;
  const under = surface ? terminator(seed) : undefined;
  let roofs: ReturnType<typeof crowns> | undefined, dish: ReturnType<typeof transmitter> | undefined;
  let city: ReturnType<typeof spireCity> | undefined;
  if (rail && ferry && under) root.add(rail.group, ferry.group, under.root);
  else {
    city = spireCity(seed);
    roofs = crowns(city.lots.slice(1), seed);
    dish = transmitter(seed);
    dish.root.position.y = -0.024;
    city.root.add(roofs.root, dish.root);
    city.root.scale.setScalar(6.6);
    city.root.position.y = -0.517;
    root.add(city.root);
  }
  root.traverse((o) => {
    o.raycast = () => {};
  });
  function tick(t: number, duty: number, driveDemand: number, still: boolean, bearing = 0) {
    jets?.tick(t, driveDemand, bearing, still);
    quays.tick(t, duty, still);
    collector.tick(t, 0.94, still);
    city?.tick(t, duty, still);
    roofs?.tick(t, duty, still);
    dish?.tick(t, still);
    radiator.tick(t, Math.min(1, duty * 0.23 + driveDemand), still);
    drive.tick(t, Math.max(driveDemand, duty * 0.18), driveDemand, still);
    rail?.tick(t, duty, still);
    ferry?.tick(t, duty, still);
    under?.tick(t, still);
    hull.tick(t, driveDemand, still);
    deck.tick(still ? 0 : t);
  }
  tick(0, 0.35, 0, true);
  return { root, tick };
}
