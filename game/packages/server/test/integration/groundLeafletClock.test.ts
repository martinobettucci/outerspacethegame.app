/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §§29.3–6 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { LEAFLET } from '@atg/shared';
import { config } from '../../src/config.js';
import { enqueue, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool } from './helpers.js';
import { opposed } from './leafletFixtures.js';

let pool:pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it('drains two unconnected fronts through daily counts and duplicate expiry at the configured speed',async () => {
  const scale = config.TIME_SCALE;
  const clock = vi.spyOn(Date,'now').mockReturnValue(Date.now());
  try {
    const yes = await opposed(pool,'accept'), no = await opposed(pool);
    const drain = async (nowMs:number) => {
      clock.mockReturnValue(nowMs);
      expect((await processDueEvents(pool,baseHandlers(scale),{nowMs,batchSize:7})).failed).toBe(0);
    };
    const due = LEAFLET.first + LEAFLET.hours;
    expect(yes.touch).toBe(no.touch);
    await drain(yes.at(LEAFLET.first));
    for (const d of [yes,no]) {
      await d.offer();
      expect((await d.front()).leaflet_due_at).toEqual(new Date(d.at(due)));
      const duplicate = await d.s.edge('ground_hour',{id:d.id},false);
      await enqueue(pool,duplicate.kind,duplicate.dueAt,duplicate.payload);
      await enqueue(pool,'ground_hour',new Date(d.at(due)),{id:d.id,hour:due});
    }
    const before = (await yes.census())!.pop_as_of;
    await drain(yes.at(due)-1);
    expect((await yes.front()).battle.hour).toBe(due-1);
    expect((await yes.census())!.owner_id).toBe(yes.b);
    expect(+(await yes.census())!.pop_as_of).toBeGreaterThan(+before);
    await drain(yes.at(due));
    expect(await yes.front()).toMatchObject({phase:'taken',leaflet_phase:'surrendered',
      ended_at:new Date(yes.at(due)),next_at:null});
    expect(await no.front()).toMatchObject({phase:'fighting',leaflet_phase:'refused',
      next_at:new Date(no.at(due+1))});
    expect((await yes.census())!.owner_id).toBe(yes.a);
    expect((await no.census())!.owner_id).toBe(no.b);
    expect((await yes.front()).battle.attackDead).toEqual((await no.front()).battle.attackDead);
    expect((await yes.front()).battle.defenceDead).toEqual((await no.front()).battle.defenceDead);
    for (const d of [yes,no]) {
      expect(await d.s.count(`SELECT FROM combat_reports WHERE incident_id=$1 AND event_at=$2 AND kind='ground'`,
        [d.id,new Date(d.at(due))])).toBe(2);
      expect(await d.s.count(`SELECT FROM events WHERE kind='ground_hour' AND processed_at IS NULL
        AND payload->>'id'=$1`,[d.id])).toBe(d === yes ? 0 : 1);
    }
    await drain(no.at(due+1));
    expect((await no.front()).battle.hour).toBe(due+1);
  } finally { clock.mockRestore(); }
},180_000);
