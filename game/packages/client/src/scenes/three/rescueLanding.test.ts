/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
import { Box3, Scene } from 'three';
import { expect, it } from 'vitest';
import { APRON_DECK, groundAprons } from './groundCraft';
import { PlanCamera } from './orbit';
import { moorings } from './parcelLayout';
import { frameColony } from './surfaceFrame';
import { colonyGrid } from './planetRelief';
import { clearOf, quayRects } from './quay';
import { civilianLanding } from './rescueLanding';
import { settlementPlot } from './settlementPlot';

it.each([false, true])('lands the Civil hull beside the colony and leaves the original camera alone afterwards, orbital %s', orbital => {
  const grid = colonyGrid(12), plot = settlementPlot(grid, orbital);
  const shore = quayRects(grid, orbital ? 0 : 4);
  const scene = new Scene(), camera = new PlanCamera({ zoom: 2, x: -1, yaw: 80 });
  const held = groundAprons(grid, [{ id: 'existing', hullCategory: 'personal', hullSize: null }], [], [], plot, shore);
  const original = { ...camera.view };
  const landing = civilianLanding(scene, grid, plot, camera, held, [], shore);
  expect(scene.children).toEqual([landing.root]);
  const { pad, ship } = landing;
  expect(Math.hypot(pad.x - plot.x, pad.z - plot.z)).toBeGreaterThan(pad.radius + plot.reach);
  expect(Math.hypot(pad.x - held[0]!.x, pad.z - held[0]!.z)).toBeGreaterThan(pad.radius + held[0]!.radius);
  expect(clearOf(shore, pad.x, pad.z, pad.radius)).toBe(true);
  for (const [width, height] of [[1094, 800], [838, 630], [390, 350], [600, 245]] as const) {
    landing.frame(width, height);
    const at = camera.project(pad.x, pad.z, APRON_DECK);
    expect(at.x).toBeCloseTo(width / 2);
    expect(at.y).toBeGreaterThan(0.42 * height);
    expect(at.y).toBeLessThan(0.73 * height);
    expect(pad.radius * camera.scale).toBeGreaterThan(34);
  }
  let y = Infinity;
  for (const ms of [100, 400, 900, 1200, 1700, 2800]) {
    landing.tick(ms, false);
    const bottom = new Box3().setFromObject(ship).min.y;
    expect(bottom).toBeLessThan(y);
    expect(bottom).toBeGreaterThanOrEqual(APRON_DECK - 1e-8);
    y = bottom;
  }
  expect(y).toBeCloseTo(APRON_DECK, 7);
  landing.dispose();
  expect(scene.children).toHaveLength(0);
  expect(camera.view).toEqual(original);
});

it('holds the landed position when motion is reduced, even on a later change', () => {
  const grid = colonyGrid(8);
  const landing = civilianLanding(new Scene(), grid, settlementPlot(grid), new PlanCamera(), [], [], []);
  landing.tick(0, true);
  expect(new Box3().setFromObject(landing.ship).min.y).toBeCloseTo(APRON_DECK, 7);
  const position = landing.ship.position.clone();
  landing.tick(500, false);
  expect(landing.ship.position).toEqual(position);
  landing.dispose();
});

it.each([false, true])('frames the whole hull with busy banks and a bounded camera, orbital %s', orbital => {
  const grid = colonyGrid(16), plot = settlementPlot(grid, orbital);
  const shore = quayRects(grid, orbital ? 0 : 6), piers = moorings(grid, orbital, 2);
  const fleet = Array.from({ length: 14 }, (_, i) =>
    ({ id: 'craft' + i, hullCategory: 'civil' as const, hullSize: 'l' as const }));
  const pads = groundAprons(grid, fleet, [], piers, plot, shore);
  const bounds = { minX: -grid.cols / 2, maxX: grid.cols / 2, minZ: -grid.rows / 2, maxZ: grid.rows / 2 };
  const camera = new PlanCamera({ bounds, minTilt: 22, maxTilt: 74, yaw: -64, x: -0.75, z: 1.24, zoom: 2.4 });
  frameColony(camera, grid, plot, piers, 1094, 800, 61);
  const before = camera.project(plot.x, plot.z, plot.radius);
  const landing = civilianLanding(new Scene(), grid, plot, camera, pads, piers, shore);
  const { pad } = landing;
  expect(pads.every(p => Math.hypot(pad.x - p.x, pad.z - p.z) > pad.radius + p.radius)).toBe(true);
  expect(piers.every(p => Math.hypot(pad.x - p.x, pad.z - p.z) > pad.radius + 0.6)).toBe(true);
  for (const ms of [0, 500, 1400, 2100]) {
    landing.tick(ms, false);
    const { min, max } = new Box3().setFromObject(landing.ship);
    for (const [width, height] of [[1094, 800], [838, 630], [390, 350], [600, 245]] as const) {
      landing.frame(width, height);
      expect(camera.bounds).toEqual(bounds);
      const points = [min.x, max.x].flatMap(x => [min.z, max.z].flatMap(z =>
        [min.y, max.y].map(y => camera.project(x, z, y))));
      expect(Math.min(...points.map(p => p.x))).toBeGreaterThan(0);
      expect(Math.max(...points.map(p => p.x))).toBeLessThan(width);
      expect(Math.min(...points.map(p => p.y))).toBeGreaterThan(0);
      expect(Math.max(...points.map(p => p.y))).toBeLessThan(height * 0.8);
    }
  }
  landing.dispose();
  frameColony(camera, grid, plot, piers, 1094, 800, 61);
  expect(camera.project(plot.x, plot.z, plot.radius)).toEqual(before);
});
