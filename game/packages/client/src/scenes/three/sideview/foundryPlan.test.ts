/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { expect, it } from 'vitest';
import { buildFoundry } from './foundry';
import {
  BENCH_X, DECK, DEPTH, FURNACE, gaugeAt, HALL, LENGTH, MAST, MID, PORTAL, roofOver, SKID, TEETH, WHEEL,
} from './foundryPlan';
import { castingRoof, furnace, portal } from './foundryShell';
import { foundryShift } from './foundryCrew';
import { ordered } from './foundryLine';
import { Kit } from './kit';
import { openRoom } from './roomCheck';
import { sampleFoundry } from './sampleRoom';
import { BENCH } from './workshopPlan';

it('keeps the whole suspended frame clear of both legs of the portal, the roof and the skid', () => {
  expect(TEETH).toHaveLength(3);
  expect(gaugeAt(0).x).toBeCloseTo(MID - PORTAL.travel);
  expect(gaugeAt(4).x).toBeCloseTo(MID + PORTAL.travel);
  expect(gaugeAt(8).x).toBeCloseTo(gaugeAt(0).x);
  let min = Infinity, peak = 0;
  let previous = gaugeAt(0);
  for (let frame = 1; frame <= 480; frame++) {
    const now = gaugeAt(frame / 60);
    peak = Math.max(peak, Math.hypot(now.x - previous.x, now.y - previous.y) * 60);
    min = Math.min(min, now.x - 1.14 - PORTAL.left, PORTAL.right - now.x - 1.14,
      SKID.z - 2.8 - HALL.near, now.y - 3.58 - SKID.top, PORTAL.low - 2 - now.y);
    previous = now;
  }
  expect(min).toBeGreaterThan(0.5);
  expect(peak).toBeGreaterThan(5);
  expect(peak).toBeLessThan(6);
});

it('keeps the lowest point of the measuring drum over every collar and the jaws outside the lugs', () => {
  for (const item of ['weapon_l2', 'weapon_l3']) for (const stage of [1, 2, 3] as const) {
    const k = new Kit(), bounds = new T.Box3();
    ordered(k, { item, board: false, stage });
    for (const [, geometry] of k.geometries()) {
      geometry.computeBoundingBox();
      bounds.union(geometry.boundingBox!);
      geometry.dispose();
    }
    expect(bounds.min.y).toBeCloseTo(SKID.top + 0.003);
    expect(gaugeAt(2).y - 0.65 - bounds.max.y).toBeGreaterThan(0.15);
    expect(Math.max(bounds.max.z - SKID.z, SKID.z - bounds.min.z)).toBeLessThan(2.56 - 0.24);
  }
});

it('shows the face of the board above its jig, with the fitter on the tool side', () => {
  const box = new T.Box3();
  for (const stage of [1, 2, 3] as const) {
    const k = new Kit();
    ordered(k, { item: 'salvo_router', board: true, stage });
    box.makeEmpty();
    for (const [, geometry] of k.geometries()) {
      geometry.computeBoundingBox();
      box.union(geometry.boundingBox!);
      geometry.dispose();
    }
    expect(box.max.y - box.min.y).toBeGreaterThan(0.5);
    expect(box.min.y).toBeGreaterThan(BENCH.top);
    expect(box.max.z).toBeLessThan(BENCH.z + BENCH.depth / 2);
    expect(box.min.z).toBeGreaterThan(BENCH.z - BENCH.depth / 2);
    expect(box.max.x).toBeLessThan(BENCH_X + BENCH.width / 2);
  }
  const { shift } = foundryShift(sampleFoundry(1, { item: 'salvo_router' }));
  for (const stop of shift.walkers[0]!.stops) expect(stop.x).toBeGreaterThan(box.max.x + 0.1);
});

it.each([1, 2, 3])('level %i intercepts weather above the actual roof, truss, flues and tie rods', level => {
  const k = new Kit();
  castingRoof(k, level, 1);
  portal(k, level, 1);
  furnace(k, level, new Kit());
  let clearance = Infinity;
  for (const [, geometry] of k.geometries()) {
    const p = geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const height = roofOver(level, p.getX(i), p.getZ(i)) ?? 0;
      clearance = Math.min(clearance, height - p.getY(i));
    }
    geometry.dispose();
  }
  expect(clearance).toBeGreaterThanOrEqual(-1e-5);
});

it.each([1, 2, 3])('level %i keeps the sky over the yard and a roof above every indoor station', level => {
  expect(roofOver(level, FURNACE.x, FURNACE.z)).toBe(FURNACE.stack);
  expect(roofOver(level, MAST.x, MAST.z) === MAST.top).toBe(level === 3);
  expect(roofOver(level, WHEEL.x, WHEEL.z)).toBe(DECK);
  expect(roofOver(level, 1, -3)).toBe(DECK);
  for (const x of TEETH) expect(roofOver(level, x, HALL.far)).toBeGreaterThan(HALL.eave);
  expect(roofOver(level, BENCH_X, BENCH.z)).toBeGreaterThan(BENCH.top);
  const scene = openRoom(buildFoundry, sampleFoundry(level, { workforce: 0 }));
  const sky = scene.root.getObjectByName('Sky') as T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  const matrix = new T.Matrix4(), pos = new T.Vector3();
  for (const kind of ['rain', 'snow', 'dust'] as const) {
    scene.read!(sampleFoundry(level, { workforce: 0, outside: { daylight: 0.6, fall: { kind, strength: 1 } } }));
    expect(sky.material.uniforms.day!.value).toBeGreaterThan(0);
    const layers = scene.root.children.filter(o => o.name === 'Weather');
    expect(layers).toHaveLength(2);
    let above = 0, outside = 0, below = 0;
    for (let frame = 0; frame < 40; frame++) {
      scene.tick(1 / 30, () => true);
      for (const layer of layers) {
        const drops = layer.getObjectByName('Fall ' + kind) as T.InstancedMesh<T.BoxGeometry>;
        expect(drops.visible).toBe(true);
        for (let i = 0; i < drops.count; i++) {
          drops.getMatrixAt(i, matrix);
          if (!matrix.elements[0]) continue;
          pos.setFromMatrixPosition(matrix).add(layer.position);
          const bottom = pos.y - drops.geometry.parameters.height / 2;
          if (pos.x < 0 || pos.x > LENGTH || pos.z < -DEPTH) continue;
          const roof = roofOver(level, pos.x, pos.z, drops.geometry.parameters.width / 2, drops.geometry.parameters.depth / 2);
          if (bottom < Math.max(DECK, roof ?? 0) - 1e-5) below++;
          if (bottom > MAST.top) above++;
          if (bottom < DECK + 1.8 && pos.z > -3) outside++;
        }
      }
    }
    expect({ below, kind }).toEqual({ below: 0, kind });
    expect(outside, kind).toBeGreaterThan(0);
    expect(above, kind).toBeGreaterThan(0);
  }
});
