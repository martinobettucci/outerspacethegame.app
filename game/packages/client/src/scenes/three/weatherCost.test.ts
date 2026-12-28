/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import { expect, it } from 'vitest';
import { DataTexture, Group, OrthographicCamera, Scene, Texture } from 'three';
import { worldSky } from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';
import { disposeTree, lights, seedOf } from './atelier';
import { harbour } from './harbour';
import { coastline } from './landscape';
import { ocean } from './ocean';
import { colonyGrid, reliefField } from './planetRelief';
import { cost, measure } from './plantCost';
import { airPass } from './sky/airPass';
import { sceneSky } from './sky/sceneSky';
import { weathering } from './sky/weathering';
import { lightWeather } from './sky/wind';
import { streetLife } from './streetLife';
import { downpour } from './weather';
import { windPennants } from './windPennants';

// CPU updates and submitted geometry. The same sixteen-plot extent, terrain,
// branch geometry, road network and traffic. No residents on the poison shore.
// No building meshes, texture decoding, drawing or raster time here. The last
// four columns are the earlier colour and shadow calls and triangles.
for (const [climate, kind, colour, shadows, faces, depth] of [
  ['temperate', 'thunderstorm', 34, 3, 345404, 93216],
  ['cold', 'blizzard', 29, 3, 356644, 117696],
  ['hot', 'sandstorm', 23, 3, 344450, 122976],
  ['poison', 'acid_rain', 14, 3, 296172, 189216],
] as const) it.each([[1440, 900], [844, 390]] as const)('budgets ' + kind + ' at %i × %i', (width, height) => {
  const root = new Group(), scene = new Scene(), rig = lights(scene, true);
  root.add(scene);
  const camera = new OrthographicCamera(-width / height, width / height, 1, -1, .1, 200);
  camera.position.set(6, 5, 6);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const id = 'rainy-port', seed = seedOf(id);
  const world = { id, seed: id, climate, artificial: false } as const;
  const grid = colonyGrid(16);
  const foliage = climate === 'temperate' || climate === 'cold' ? new Texture() : undefined;
  const atlas = { ground: { sample: () => .42, color: new Texture(), normal: new DataTexture() }, foliage };
  const light = lightWeather(width, height, 12);
  const land = coastline(grid, climate, seed, atlas, undefined, light);
  const water = ocean(climate, light), field = reliefField(grid, seed);
  water.chart(grid.cols + 6.65, field.height);
  const docks = harbour(scene, grid, seed, climate, water.sea.position.y);
  const streets = streetLife(scene, grid.sites, seed, undefined, true, light);
  const buildings = climate === 'poison' ? [] : grid.sites.map((_, tileIndex) => ({
    ...specimen('residential', climate, null, 2, 1).building, id: 'lot-' + tileIndex, tileIndex,
  }));
  const reading = { id, name: id, tiles: 16, climate, population: climate === 'poison' ? 0 : 900, popCap: 900, colonizedAt: null,
    planetEfficiency: 1, workforceAssigned: 0, workforceAssignable: 0, buildings } as const;
  streets.reconcile(reading);
  docks.reconcile(reading);
  docks.coast(field.height);
  const flags = windPennants(grid.cols, grid.rows);
  const fall = downpour(grid.cols, grid.rows, seed, climate);
  scene.add(land.scenery, water.sea, flags.root, fall.root);
  const air = airPass(grid.cols / 2);
  const over = sceneSky(scene, world, rig, { sun: 5.3, rim: 1.84, fill: 1.16, probe: .76 }, { air });
  const ground = weathering(air.uniforms.airNoise);
  ground.dress(scene);
  let sky = worldSky(world, 0, 1);
  for (let h = 1; h < 4000 && (sky.weather !== kind || sky.strength < .8); h++)
    sky = worldSky(world, h * 3600000, 1);
  expect(sky.weather).toBe(kind);
  const step = (t: number) => {
    const look = over.apply(sky, t, false), { heading } = sky.wind;
    ground.apply(look, t);
    land.weather(look, t, t, false);
    fall.set(look.fall, heading, look.ambient, look.gale);
    fall.tick(t, false, over.seconds);
    water.weather(look);
    water.update(t, camera, rig.sun);
    streets.tick(t, false, look, t);
    docks.tick(t, look.roadLights, false, water.surface);
    flags.tick(t, false);
    air.see(camera);
  };
  try {
    const { p50, p95 } = measure(step);
    const counts = cost(root);
    console.info('Weather field', climate, width, height, counts, 'CPU ms', { p50, p95 });
    expect(counts.colour).toBeLessThanOrEqual(colour + 5);
    expect(counts.shadow).toBeLessThanOrEqual(shadows + 3);
    expect(counts.faces).toBeLessThanOrEqual(faces + (light ? 12_000 : 64_000));
    expect(counts.depth).toBeLessThanOrEqual(depth + (light ? 1_000 : 36_000));
  } finally {
    docks.dispose();
    land.sway?.dispose();
    air.dispose();
    disposeTree(root);
  }
});
