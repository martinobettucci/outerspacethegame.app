/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.6 | docs/CIVIL_ENGINEERING.md §3 */
/** Local development only. This colony first builds its own spaceport.
 * All materials, colonizers and credits come from play through the normal
 * services. The final research, worksite and commissioning are left open. */
import type pg from 'pg';
import {
  BUILDINGS,
  COLONIZER_ITEM_KEY,
  outstanding,
  type Contributions,
  type ResourceBundle,
} from '@atg/shared';
import { config } from '../config.js';
import { beginLocalCareer, crewService, Settlement } from './proofIndustry.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { deliverResearch, retoolBuilding, unlockNode } from '../services/planets.js';
import { fabricateGear } from '../services/gear.js';

export async function seedCivil(pool: pg.Pool) {
  const end = Date.now();
  const host = await beginLocalCareer(
    pool,
    { email: 'globe-3772@atg.local', displayName: 'Forester', politics: 'civic' },
    end,
    // Steel comes later since the homes and the depots take their crew first.
    1480,
  );
  const { bodyId, playerId } = host;
  // Reuse the industrial shifts and trace reserves of the gate career.
  const story = new Settlement(pool, host, 'gate', end, 'civil');
  const due = async () => outstanding((await story.world).civil.projects.terraformer);
  const pay = async (bundle: Partial<Contributions>) => {
    const { revision, total } = (await story.world).civil.projects.terraformer;
    const delivery = { steel: 0, cells: 0, crystal: 0, cores: 0, ...bundle };
    const r = await deliverResearch(
      pool,
      playerId,
      bodyId,
      { node: 'terraformer', total, revision, delivery },
      host.nowMs,
    );
    if (r.unlocked) throw Error('The review must be left open.');
    console.info(JSON.stringify({ day: story.age, delivery, remaining: await due() }));
  };
  const stock = async () => (await story.world).stock;
  // The heavy foundry asks for more hands than the works before it: the mayor
  // then keeps a larger town, within what its stores feed.
  let town = { low: 300, high: 552 };
  const housing = async () => {
    const { low, high } = town;
    const w = await story.world;
    const housed = w.buildings.some((b) => b.key === 'residential');
    if (housed && w.population > high) await story.close((b) => b.key === 'residential');
    if (!housed && w.population < low) await story.build(['residential']);
  };
  // Produce in shifts, keeping enough residents to reach the next cohort.
  const stockpile = async (resource: keyof ResourceBundle, target: number, step = 86) => {
    for (let j = 0; j < 90; j++) {
      const present = Math.floor((await stock())[resource]?.amount ?? 0);
      if (present >= target) return;
      await housing();
      await story.produce({
        ...(resource === 'food_3' ? { carbon: 35 } : {}),
        [resource]: Math.min(target, present + step),
        ore: 48,
      });
      if (j % 8 === 7) await story.mark('making ' + resource);
    }
    throw Error('Could not stock ' + resource);
  };
  try {
    const first = await story.world;
    console.info(
      JSON.stringify({
        name: first.name,
        quality: first.quality,
        gov: first.tech.maskAllowed.includes('terraformer'),
        bill: await due(),
        cost: first.colony.cost,
      }),
    );
    if (!first.tech.available.includes('terraformer') || !first.tech.maskAllowed.includes('terraformer'))
      throw Error('No mandate.');
    await story.start();
    await story.produce({ ore: 260, carbon: 85, steel_l: 153, crystal_temperate: 85, fuel_cells: 48 }, [
      'spaceport',
      'lab',
      'warehouse',
    ]);
    await story.upgrade((b) => b.recipe === 'extract:ore');
    await story.produce({ ore: 206, carbon: 45, steel_l: 115, fuel_cells: 60 });
    await unlockNode(pool, playerId, bodyId, 'colony_program', host.nowMs);
    await story.build(['spaceport'], ['warehouse']);
    await story.mark('first colonizer');
    for (let i = 1; i < 5; i++) {
      await housing();
      await story.produce({ ore: 258, carbon: 148 });
      await crewService(pool, host, 'workshop');
      const order = await fabricateGear(pool, playerId, bodyId, COLONIZER_ITEM_KEY, story.opts);
      await host.tick(+order.completesAt);
      await story.settleLine();
    }
    if ((await story.world).colony.stored !== 5) throw Error('Missing a colonizer.');
    await story.close((b) => b.key === 'spaceport');
    await story.produce({ ore: 175, carbon: 80, steel_l: 100 });
    await story.mark('five colonizers fabricated');
    await pay({ cores: 4 });
    for (let i = 0; i < 3; i++) {
      const { cells, crystal } = await due();
      const crate = { cells: Math.min(cells - 80, 500), crystal: Math.min(crystal - 40, 160) };
      await stockpile('fuel_cells', crate.cells);
      await stockpile('crystal_temperate', crate.crystal);
      await pay(crate);
    }
    const next = await due();
    const placement = BUILDINGS.terraformer.placementCost;
    await stockpile('fuel_cells', next.cells + placement.fuel_cells! + 5);
    await stockpile('crystal_temperate', next.crystal + placement.crystal_any! + 5);
    await story.mark('remaining refinery bill and placement secured');

    await story.close((b) => b.key === 'crystal_extractor' || b.key === 'refinery');
    await story.build(
      ['mine', 2, 'extract:hydrogen'],
      ['mine', 1, 'extract:oxygen'],
      ['waterworks', 1, 'water'],
    );
    // Alternate fresh drinking water and food, without starving the town.
    for (let i = 0; i < 2; i++) {
      await stockpile('water', 290);
      await stockpile('oxygen', 165);
      await stockpile('hydrogen', 165);
      await story.close((b) => b.recipe === 'extract:oxygen');
      await story.build(['farm', 1, 'food_3']);
      await stockpile('food_3', i ? 414 : 238);
      await story.close((b) => b.key === 'farm');
      await story.build(['mine', 1, 'extract:oxygen']);
    }
    await stockpile('water', 404);
    await story.produce({ ore: 214, carbon: 159 });
    await story.mark('stores for the heavy foundry');
    await story.close(
      (b) =>
        b.key === 'waterworks' ||
        b.recipe === 'extract:oxygen' ||
        b.recipe === 'extract:hydrogen' ||
        b.recipe === 'extract:carbon' ||
        b.recipe === 'extract:silicon',
    );
    await story.build(
      ['depot', 3],
      ['mine', 1, 'extract:uranium'],
      ['mine', 1, 'extract:uranium'],
      ['mine', 1, 'extract:uranium'],
      ['mine', 1, 'extract:uranium'],
    );
    const smelter = (await story.world).buildings.find((b) => b.key === 'smelter')!;
    const order = await retoolBuilding(pool, playerId, bodyId, smelter.id, 'steel_h', story.opts);
    if (order.completesAt) await host.tick(+order.completesAt);
    town = { low: 450, high: 700 };
    while ((await due()).steel > 100) {
      const n = Math.min(450, (await due()).steel - 100);
      await stockpile('steel_h', n, 46);
      await pay({ steel: n });
    }
    await story.mark('research awaiting final delivery');
    await stockpile('steel_h', (await due()).steel + placement.steel_h! + 2, 46);
    await story.close((b) => b.recipe === 'extract:uranium');
    await story.produce({ ore: 95 });
    while (host.nowMs < end) {
      await housing();
      await story.run(await story.world, {}, 1);
      await story.pass(Math.min(Math.round(gameDaysToRealMs(4, config.TIME_SCALE)), end - host.nowMs));
    }
    const final = await story.world;
    if (
      final.colony.stored !== 1 ||
      final.machining.length ||
      Object.keys(final.clockDeadlines).length ||
      final.tech.unlocked.includes('terraformer')
    )
      throw Error('World not ready.');
    await story.mark('ready to complete research');
    console.info(
      JSON.stringify({
        name: final.name,
        remaining: await due(),
        tiles: final.tiles - final.buildings.length,
        quality: final.quality,
        gradeCap: final.popCap,
        ready: true,
      }),
    );
  } catch (e) {
    await story.mark('stopped');
    const w = await story.world;
    console.log(
      JSON.stringify({
        day: story.age,
        sites: w.buildings.map((b) => b.recipe ?? b.key),
        items: w.colony.stored,
        clock: w.clockDeadlines,
        stock: w.stock.lithium?.amount,
        job: w.machining.length,
      }),
    );
    throw e;
  }
}
