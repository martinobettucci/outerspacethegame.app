/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { expect, it } from 'vitest';
import { BufferAttribute, DoubleSide, Group, InstancedMesh, Line, Mesh, Sprite } from 'three';
import { ALL_HULL_KEYS } from '@atg/shared';
import { hull } from '../../testkit/fixtures';
import { assignBerths, berthGuests, portBerths, portLoads } from '../berthPlan';
import { disposeTree } from './atelier';
import { shipMarker } from './chartTraffic';
import { groundCraft } from './groundCraft';
import { colonyGrid } from './planetRelief';
import { PlanCamera } from './orbit';

// All visible submissions of the craft alone. Include the two draws of
// two-sided transparent surfaces, the selected reticle, lines and wakes.
// Count casters separately. The renderer may cull or skip a shadow pass.
function measure(label: string, root: Group, step: (seconds: number) => void) {
  const buffers = new Set<BufferAttribute>(), times: number[] = [];
  root.traverse(o => {
    if (o instanceof Mesh) for (const a of Object.values(o.geometry.attributes))
      if (a instanceof BufferAttribute) buffers.add(a);
  });
  for (let i = 0; i < 440; i++) {
    for (const a of buffers) a.clearUpdateRanges();
    const t = 10 + i / 35, start = performance.now();
    step(t);
    root.updateMatrixWorld(true);
    if (i >= 80) times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  let colour = 0, shadow = 0, faces = 0, depth = 0;
  root.traverseVisible(o => {
    if (o instanceof Sprite) { colour++; faces += 2; }
    if (o instanceof Line) colour++;
    if (!(o instanceof Mesh) || !o.material.visible) return;
    const g = o.geometry, copies = o instanceof InstancedMesh ? o.count : g.instanceCount ?? 1;
    const n = (g.index?.count ?? g.getAttribute('position').count) * copies / 3;
    const turns = o.material.transparent && o.material.side === DoubleSide && !o.material.forceSinglePass ? 2 : 1;
    colour += turns;
    faces += n * turns;
    if (o.castShadow) { shadow++; depth += n; }
  });
  // A loaded runner is no substitute for the device. Keep the timings
  // reproducible while enforcing the geometry and submission budgets.
  const result = { colour, shadow, faces, depth, p50: times[180], p95: times[342] };
  console.info(label, result);
  return result;
}

const keys = [...ALL_HULL_KEYS, 'personal', 'probe_1', 'probe_2', 'probe_3'];
it('keeps four flights of all thirteen designs in a 390 by 844 chart', () => {
  const chart = new Group(), rig = new PlanCamera({ yaw: 0, tilt: 60 });
  rig.resize(390, 844, 5);
  const ships = Array.from({ length: 52 }, (_, i) => {
    const [hullCategory, suffix] = keys[i % keys.length]!.split('_');
    const originX = (i % 4 - 1.5) * 16, originY = (Math.floor(i / 4) - 6) * 13;
    const automatic = hullCategory === 'probe' || hullCategory === 'personal';
    const ship = hull({
      id: 'm' + i, status: 'transit', hullCategory, hullSize: automatic ? null : suffix,
      probeLevel: hullCategory === 'probe' ? Number(suffix) : 1,
      crewCount: automatic ? 0 : 8, engineType: automatic ? null : 'cold',
      mission: { originX, originY, destX: originX + 8, destY: originY + 2, destBodyId: null,
        departedAt: new Date(0).toISOString(), arrivesAt: new Date(100000).toISOString() },
    });
    const m = shipMarker(ship, false);
    chart.add(m.root);
    return { m, ship };
  });
  try {
    const cost = measure('52 in flight', chart, t => {
      const occupied: typeof ships[number]['m']['hit'][] = [];
      for (const { m, ship } of ships) {
        m.tick(rig, t * 1000, ship, 0, occupied, 'm3');
        m.pose(ship, undefined, t * 1000, t, false);
      }
    });
    expect(ships.filter(({ m: { hit: { x, y } } }) => x >= 0 && x <= 390 && y >= 0 && y <= 844)).toHaveLength(52);
    expect(cost.colour).toBeLessThanOrEqual(330);
    expect(cost.shadow).toBeLessThanOrEqual(52);
    expect(cost.faces).toBeLessThanOrEqual(70_000);
    expect(cost.depth).toBeLessThanOrEqual(60_000);
  } finally { disposeTree(chart); }
}, 30_000);

it.each([1, 10])('measures every berth filled in %i level-three ports', n => {
  const ports = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, open: true, level: 3, x: i, z: 0 }));
  const docked = ports.flatMap(p => portBerths(p.level).map((size, i) =>
    hull({ id: p.id + '-' + i, hullCategory: i % 2 ? 'civil' : 'cargo', hullSize: size,
      status: 'docked', dockedBodyId: 'w', crewCount: 8 })));
  const plan = assignBerths(ports, berthGuests(docked, undefined));
  const root = new Group(), dock = groundCraft(root, colonyGrid(n), () => {});
  try {
    dock.reconcile({ ground: [], docked, plan, roster: [{ place: 'dock', craft: docked }], ports,
      loads: portLoads(plan, ports), stored: [], storeId: null }, ports, [], []);
    expect(dock.moored()).toHaveLength(6 * n);
    const cost = measure(6 * n + ' at berth', root, t => dock.light(.36, () => 1, t, false, 1000 * t));
    expect(cost.colour).toBeLessThanOrEqual(n === 1 ? 43 : 11);
    expect(cost.shadow).toBeLessThanOrEqual(n === 1 ? 37 : 1);
    expect(cost.faces).toBeLessThanOrEqual(n === 1 ? 300_000 : 105_000);
    expect(cost.depth).toBeLessThanOrEqual(n === 1 ? 250_000 : 90_000);
  } finally { dock.dispose(); }
}, 30_000);
