/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 (cultured meals feed Humans by half: larger harvests) */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import {DOCK_DWELL_HOURS_MAX} from '@atg/shared'
import {setBuildingSettings} from '../services/planets.js'
import type { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { custodyInventory, packSubject } from '../custody/deposit.js';
import { warehouseShip, moveShip, landShip } from '../services/ships.js';
import { garrisonWorld } from '../services/combatIntel.js';
import { combatCommand } from '../services/combatOrders.js';
import { assignDisplay } from '../services/exchangeInventory.js';
import { registerPlayer } from '../services/players.js';
import { bestCrew, seedIndustry, LOCAL_CAREER_PASSWORD } from './proofIndustry.js';

/** In a fresh loopback career, finance a real private berth and teach
 * a military line to manufacture a weapon. Run exactly one opening. */
export async function seedReserves(pool: Pool, mature: boolean) {
  const timeScale = config.TIME_SCALE;
  if (mature && timeScale !== 1) throw Error('Use calendar time for historical visitor pickup.');
  const end = Date.now(),
    days = (n: number) => gameDaysToRealMs(n, timeScale);
  const host = await seedIndustry(pool, 'combat', end - days(mature ? 84 : 5), 'returning-local');
  const { playerId, bodyId, spawn } = host;
  const port = (await host.detail()).buildings.find((b) => b.key === 'warehouse' && b.status === 'active');
  if (!port) throw Error('Missing private warehouse');
  const options = () => ({ nowMs: host.nowMs, timeScale });
  const closed = await warehouseShip(pool, playerId, spawn.cargoShipId, {
    ...options(),
    warehouseId: port.id,
  });
  if (!closed.crewReleased) throw Error('The pilot was absent.');
  await bestCrew(pool, host, 'military_district');
  const ground = () => garrisonWorld(pool, playerId, bodyId, host.nowMs);
  const site = await ground(),
    key = 'turret_light';
  const card = site.cards.find((x) => x.key === key),
    line = site.lines.find((x) => !!x.durationMs);
  if (!card || !line) throw Error('Missing unit assembly.');
  if (!card.unlocked)
    await combatCommand(pool, playerId, { action: 'unit_unlock', bodyId, key }, host.nowMs);
  await combatCommand(
    pool,
    playerId,
    { action: 'unit_build', bodyId, key, districtId: line.id, level: 1 },
    host.nowMs,
  );
  const ready = (await ground()).lines.find((l) => l.id === line.id)?.jobs[0]?.readyAt;
  if (!ready || ready > end) throw Error('Missing completion date.');
  await host.tick(ready);
  const unit = (await ground()).units.find((v) => v.status === 'stored' && v.key === key);
  if (!unit) throw Error('Missing paid vehicle.');
  const read = async () => (await custodyInventory(pool, playerId, bodyId, host.nowMs)).reserves;
  if ((await read()).find((r) => r.id === unit.id)?.warehouseTile === null)
    await assignDisplay(
      pool,
      playerId,
      { assetId: unit.id, bodyId, kind: 'unit', warehouseId: port.id },
      host.nowMs,
    );
  const records = await read();
  console.info(
    JSON.stringify(
      records.map(({ kind, label, blocked, warehouseTile }) => ({ kind, label, blocked, warehouseTile })),
    ),
  );
  if (records.length !== 3 || records.some((r) => r.blocked))
    throw Error('Expected three distinct available records.');
  if (mature) {
    for (const item of records)
      await packSubject(
        pool,
        playerId,
        {
          requestId: randomUUID(),
          subjectId: item.id,
          kind: item.kind,
          hostId: item.kind === 'npc' ? playerId : bodyId,
        },
        { at: host.nowMs, scale: timeScale },
      );
    await host.tick(end - days(11));
    const landing=(await host.detail()).buildings.find(b=>b.key==='spaceport'&&b.status==='active')
    if(!landing)throw Error('Missing port.')
    await setBuildingSettings(pool,playerId,bodyId,landing.id,{landing:'everyone',dwellHours:DOCK_DWELL_HOURS_MAX,reservedForSelf:0},host.nowMs)
    const visitor = await registerPlayer(
      pool,
      {
        email: 'combat-watch@atg.local',
        displayName: 'Vanguard',
        password: LOCAL_CAREER_PASSWORD,
        politics: 'industrialist',
        universeSeed: config.UNIVERSE_SEED,
        luckPepper: config.LUCK_PEPPER,
      },
      host.nowMs,
    );
    const ship = visitor.spawn.cargoShipId;
    const outbound = await moveShip(pool, visitor.playerId, ship, { bodyId }, options());
    if (+outbound.arrivesAt > end) throw Error('Visitor cannot reach this world.');
    await host.tick(end - 1);
    await landShip(pool, visitor.playerId, ship, options());
  }
  await host.tick(end);
  const final = await read();
  if (
    final.length !== 3 ||
    final.some((r) =>
      mature ? r.receipt?.phase !== 'sealed' || Number(r.receipt?.unlockMs) > end : !!r.blocked,
    )
  )
    throw Error('The reserve did not survive the full history.');
  console.info(JSON.stringify({ port: site.name, count: final.length, mature }));
}
