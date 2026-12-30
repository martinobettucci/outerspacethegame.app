/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import { worldSky } from '@atg/shared';
import { expect, it } from 'vitest';
import { yardKeys } from './architecture/yardOrders';
import { sectionReading } from './sectionReading';
import { yardPlant, yardWorld } from './yardCases';
import { mechanismFor } from './worksite/site';

it.each(yardKeys)('uses the service proof on both meshes of %s at the received instant', async key => {
  for (const active of [true,false]) {
    const b = yardPlant(key);
    if (!active) b.workforce = 0;
    const world = yardWorld(b), sky = worldSky({ id: world.id, seed: 'yard', climate: 'temperate', artificial: false }, world.serverNowMs, 1);
    const row = await sectionReading(world,b,1,sky);
    expect(row).toMatchObject({
      mechanism: mechanismFor(b), equipped: true, match: { copy: false }, faults: [],
      inspection: row.load, shaft: row.load, held: true, mapHeld: true, voiced: active,
      working: active, mapWorking: active, machineLights: active, mapLights: active,
    });
  }
});
