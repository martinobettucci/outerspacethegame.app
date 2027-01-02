/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { gameNow } from '../sim/devClock.js';
import { lockDiplomaticGround, requireHeld, workshopAccounts, type DiplomaticGround } from './diplomaticGround.js';
import { refreshTracking } from './pursuitWatch.js';
import { notices } from '../messages/catalogue.js';
import { stored } from '../observatory/clocks.js';
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §3–§5 | docs/DESIGN_GUIDE.md §4.1/§6/§8.6/§9.4. */
import type pg from 'pg';
import {
  DOCK_DWELL_HOURS_DEFAULT, DOCK_DWELL_HOURS_MAX, DOCK_DWELL_HOURS_MIN,
  DOCK_RESERVED_SELF_MAX,
  LANDING_MODES,
  WORKSHOP_MODES,
  type AccessDossier,
  type FacilityPolicy, type AccessOrder,
  type Hostility,
} from '@atg/shared';
import { CommandError, governingArchetypes } from './planets.js';
import {
  asBanner, diplomaticCommand, hasContact, lockSovereigns, privilegesAt, requireContact, requireWorld, signalBudget, type Db,
} from './diplomacyCore.js';
import { visibleBodies } from './world.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { isSanctuary } from './combatRules.js';

export interface VisitorPrivileges extends FacilityPolicy {
  ownerId: string | null;
  owner: boolean;
  ally: boolean;
  affiliated: boolean;
  banned: boolean;
  hostile: boolean;
  excluded: boolean;
  combat: boolean;
  canRepair: boolean;
}

/** One relational lookup for an entire landing bay. The retired banner
 * projection is deliberately kept out of this permission query. */
export async function visitorRules(db: Db, bodyId: string, ids: string[]) {
  const result = new Map<string, VisitorPrivileges>();
  if (!ids.length) return result;
  const { rows } = await db.query(
    `SELECT b.owner_id, candidate.id, f.parking, f.garrison, f.repairs,
            p.ally, p.banned, p.combat, h.player_a IS NOT NULL AS hostile,
            mine.faction_id IS NOT NULL AND mine.faction_id = peer.faction_id AS affiliated
       FROM bodies b CROSS JOIN unnest($2::uuid[]) AS candidate(id)
       LEFT JOIN planet_facilities f ON f.body_id=b.id
       LEFT JOIN planet_permits p ON p.body_id=b.id AND p.guest_id=candidate.id
       LEFT JOIN faction_members mine ON mine.player_id=b.owner_id AND mine.role IN ('owner','moderator','member')
       LEFT JOIN faction_members peer ON peer.player_id=candidate.id AND peer.role IN ('owner','moderator','member')
       LEFT JOIN hostilities h ON h.player_a=LEAST(b.owner_id,candidate.id)
                              AND h.player_b=GREATEST(b.owner_id,candidate.id)
      WHERE b.id=$1 AND b.body_type='planet'`,
    [bodyId, [...new Set(ids)]],
  );
  for (const r of rows) {
    const owner = r.id === r.owner_id;
    const excluded = !owner && (!!r.banned || !!r.hostile);
    const affiliated = !owner && !!r.affiliated;
    const ally = !!r.owner_id && !owner && !excluded && (affiliated || !!r.ally);
    const repairs = r.repairs ?? 'self';
    result.set(r.id, {
      ownerId: r.owner_id, owner, excluded, ally, affiliated, repairs,
      parking: ally && !!r.parking,
      garrison: ally && !!r.garrison,
      banned: !!r.banned, hostile: !!r.hostile,
      combat: !excluded && !!r.combat,
      canRepair: owner || (!!r.owner_id && !excluded &&
        (repairs === 'everyone' || (repairs === 'friends' && ally))),
    });
  }
  return result;
}

export async function visitorRule(db: Db, bodyId: string, playerId: string) {
  const rule = (await visitorRules(db, bodyId, [playerId])).get(playerId);
  if (!rule) throw new CommandError('not_found', notices.noKnownPortHere);
  return rule;
}

export async function isPlanetAlly(db: Db, bodyId: string, playerId: string): Promise<boolean> {
  return (await visitorRules(db, bodyId, [playerId])).get(playerId)?.ally ?? false;
}

export async function isPlayerAlly(db: Db, ownerId: string, playerId: string): Promise<boolean> {
  if (!playerId || !ownerId || playerId === ownerId) return false;
  const { rows } = await db.query(
    `SELECT 1 FROM faction_members mine JOIN faction_members peer USING (faction_id)
      WHERE mine.player_id=$1 AND peer.player_id=$2
        AND mine.role IN ('owner','moderator','member')
        AND peer.role IN ('owner','moderator','member')
        AND NOT EXISTS (SELECT 1 FROM hostilities WHERE player_a=LEAST($1::uuid,$2::uuid)
                         AND player_b=GREATEST($1::uuid,$2::uuid))`,
    [ownerId, playerId],
  );
  return !!rows[0];
}

export async function isExcluded(db: Db, bodyId: string, playerId: string) {
  return (await visitorRule(db, bodyId, playerId)).excluded;
}

export async function mayInstallAlly(db: Db, bodyId: string, playerId: string) {
  return (await visitorRules(db, bodyId, [playerId])).get(playerId)?.garrison ?? false;
}

export async function mayLandCombat(db: Db, bodyId: string, playerId: string) {
  return (await visitorRules(db, bodyId, [playerId])).get(playerId)?.combat ?? false;
}

/** Ship ownership, orbital presence and public stock are checked by trade. */
export async function canBrowseFromOrbit(db: Db, bodyId: string, playerId: string) {
  if (!(await isPlanetAlly(db, bodyId, playerId))) return false;
  const { rows } = await db.query(
    `SELECT 1 FROM active_planet_shares WHERE body_id=$1 AND guest_id=$2 AND kind='planet'`,
    [bodyId, playerId],
  );
  return !!rows[0];
}

/** Boarding does not establish a pair channel. A real admitted berth is
 * sufficient for local commerce. A subsequent exclusion still wins. */
export async function canUseTrade(
  db: Db, bodyId: string, playerId: string, mode: 'local' | 'correspondence' = 'local',
) {
  const rule = await visitorRule(db, bodyId, playerId);
  if (!rule.ownerId || rule.excluded) return false;
  if (rule.owner || rule.ally) return true;
  if (mode === 'correspondence') {
    // A real visit substitutes for today's berth or contact only on this channel.
    return !!(await db.query('SELECT FROM bourse_visits WHERE body_id=$1 AND player_id=$2', [bodyId, playerId])).rowCount;
  }
  const { rows } = await db.query(
    `SELECT 1 FROM ships WHERE docked_body_id=$1 AND owner_id=$2
        AND status='docked' AND hull_category IN ('cargo','civil')
     UNION ALL SELECT 1 FROM buildings WHERE body_id=$1 AND key='spaceport'
        AND status='active' AND config->>'landing'='everyone' LIMIT 1`,
    [bodyId, playerId],
  );
  return !!rows[0] || await hasContact(db, rule.ownerId, playerId)
    || (await privilegesAt(db, bodyId, rule.ownerId)).neutralGround;
}

/** Settle a loss of workshop permission at the same instant as a change
 * to the orders of an installed garrison. */
export async function refreshDiplomaticRights(
  client: pg.PoolClient, players: string[], nowMs = gameNow(), ground?: DiplomaticGround,
) {
  const held = ground ?? await lockDiplomaticGround(client, players);
  requireHeld(players, held.players);
  const { refreshAllyUnits } = await import('./combatGround.js');
  await refreshAllyUnits(client, players, nowMs, held.worlds);
  await stored(client, nowMs, { players });
  for (const id of await workshopAccounts(client, held)) await recomputePlanetRates(client, id, nowMs);
}

export async function declareHostility(
  client: pg.PoolClient, attackerId: string, defenderId: string, nowMs = gameNow(), ground?: DiplomaticGround,
): Promise<void> {
  if (!attackerId || !defenderId || attackerId === defenderId) return;
  const players = [attackerId, defenderId];
  const held = ground ?? await lockDiplomaticGround(client, players);
  requireHeld(players, held.players);
  await lockSovereigns(client, players);
  const { rowCount } = await client.query(
    `INSERT INTO hostilities(player_a,player_b,begun_at)
       VALUES (LEAST($1::uuid,$2::uuid), GREATEST($1::uuid,$2::uuid),to_timestamp($3/1000.0))
       ON CONFLICT (player_a,player_b) DO UPDATE SET truce_by=NULL
         WHERE hostilities.truce_by IS NOT NULL`,
    [attackerId, defenderId, nowMs],
  );
  if (rowCount) await refreshDiplomaticRights(client, players, nowMs, held);
}

export async function listHostilities(db: Db, playerId: string): Promise<Hostility[]> {
  const { rows } = await db.query(
    `SELECT p.id,p.display_name AS name,h.truce_by FROM hostilities h
       JOIN players p ON p.id=CASE WHEN h.player_a=$1 THEN h.player_b ELSE h.player_a END
      WHERE $1 IN (h.player_a,h.player_b) ORDER BY h.begun_at DESC`,
    [playerId],
  );
  return rows.map((r) => ({ id: r.id, name: r.name,
    proposal: !r.truce_by ? null : r.truce_by === playerId ? 'mine' : 'theirs' }));
}

export async function respondHostility(
  pool: pg.Pool, playerId: string, peerId: string, action: 'war' | 'propose' | 'accept' | 'refuse',
) {
  return diplomaticCommand(pool, async (client) => {
    if (peerId === playerId) throw new CommandError('not_available', notices.chooseAnotherSovereign);
    const ground = action === 'war' || action === 'accept'
      ? await lockDiplomaticGround(client, [playerId, peerId]) : undefined;
    await lockSovereigns(client, [playerId, peerId]);
    const { rows } = await client.query(
      `SELECT * FROM hostilities WHERE player_a=LEAST($1::uuid,$2::uuid)
        AND player_b=GREATEST($1::uuid,$2::uuid) FOR UPDATE`, [playerId, peerId],
    );
    const war = rows[0];
    if (action === 'war') {
      await requireContact(client, playerId, peerId);
      if (war) throw new CommandError('not_available', notices.theseWorldsAreAlreadyWar);
      await declareHostility(client, playerId, peerId, gameNow(), ground);
      return;
    }
    if (!war) throw new CommandError('not_available', notices.noActiveHostilities);
    if (action === 'accept') {
      if (war.truce_by !== peerId) {
        throw new CommandError('forbidden', notices.otherPartyAcceptOfferedTruce);
      }
      await client.query('DELETE FROM hostilities WHERE player_a=$1 AND player_b=$2',
        [war.player_a, war.player_b]);
      await refreshTracking(client,playerId,gameNow())
      await refreshDiplomaticRights(client, [playerId, peerId], gameNow(), ground);
      return;
    }
    if ((action === 'propose') === !!war.truce_by) {
      throw new CommandError('not_available', notices.truceProposalChangedCheckCurrent);
    }
    await client.query('UPDATE hostilities SET truce_by=$3 WHERE player_a=$1 AND player_b=$2',
      [war.player_a, war.player_b, action === 'propose' ? playerId : null]);
  });
}

async function knownVisitors(db: Db, bodyId: string, ownerId: string) {
  const nearby = (await visibleBodies(db, ownerId)).flatMap((b) =>
    b.ownerId && b.ownerId !== ownerId ? [b.ownerId] : []);
  return (await db.query(
    `WITH candidates AS (
       SELECT unnest($3::uuid[]) AS id
       UNION SELECT CASE WHEN player_a=$2 THEN player_b ELSE player_a END
         FROM channels WHERE $2 IN (player_a,player_b)
       UNION SELECT guest_id FROM planet_permits WHERE body_id=$1
       UNION SELECT owner_id FROM ships WHERE docked_body_id=$1 AND status='docked'
       UNION SELECT peer.player_id FROM faction_members mine JOIN faction_members peer USING(faction_id)
        WHERE mine.player_id=$2 AND mine.role IN ('owner','moderator','member')
          AND peer.role IN ('owner','moderator','member')
     )
     SELECT p.id,p.display_name, to_jsonb(fb) AS banner, v.ally, v.combat
       FROM candidates c JOIN players p ON p.id=c.id AND p.id<>$2
       LEFT JOIN faction_banners fb ON fb.player_id=p.id
       LEFT JOIN planet_permits v ON v.guest_id=p.id AND v.body_id=$1
      ORDER BY p.display_name,p.id`,
    [bodyId, ownerId, nearby],
  )).rows;
}

export async function accessDossier(db: Db, playerId: string, bodyId: string): Promise<AccessDossier> {
  const { rows } = await db.query(
    `SELECT b.id,b.name,f.repairs,f.garrison,f.parking FROM bodies b
       LEFT JOIN planet_facilities f ON f.body_id=b.id WHERE b.id=$1 AND b.owner_id=$2`,
    [bodyId, playerId],
  );
  const world = rows[0];
  if (!world) throw new CommandError('forbidden', notices.ownerInspectPortPolicy);
  const known = await knownVisitors(db, bodyId, playerId);
  const rules = await visitorRules(db, bodyId, known.map((p) => p.id));
  const { rows: facilities } = await db.query(
    `SELECT id,level,tile_index,key,config FROM buildings
       WHERE body_id=$1 AND key IN ('warehouse','spaceport','workshop') AND status='active'
       ORDER BY tile_index,id`, [bodyId],
  );
  const { rows: gates } = await db.query(
    `SELECT g.id,other.name,
       ARRAY(SELECT guest_id FROM gate_permits WHERE gate_id=g.id ORDER BY guest_id) AS allowed,
       g.restricted FROM stargates g JOIN bodies other ON other.id=CASE
         WHEN g.a_body_id=$1 THEN g.b_body_id ELSE g.a_body_id END
       WHERE $1 IN (g.a_body_id,g.b_body_id) AND g.owner_id=$2 AND g.status='active'
       ORDER BY other.name,g.id`, [bodyId, playerId],
  );
  return {
    id: world.id, name: world.name, parking: !!world.parking, garrison: !!world.garrison,
    repairs: world.repairs ?? 'self', archetypes: await governingArchetypes(db, bodyId, playerId),
    sanctuary: await isSanctuary(db, bodyId),
    workshop: Math.max(0, ...facilities.filter((b) => b.key === 'workshop').map((b) => Number(b.level))),
    candidates: known.map((p) => {
      const flags = rules.get(p.id)!;
      return { id: p.id, name: p.display_name, banner: asBanner(p.banner), ally: !!p.ally,
        banned: flags.banned, combat: !!p.combat, affiliated: flags.affiliated, hostile: flags.hostile };
    }),
    warehouses: facilities.filter((b) => b.key === 'warehouse').map((b) => ({
      id: b.id, level: b.level, tile: b.tile_index, accepts: b.config?.guestParking === true,
      public: b.config?.visibility === 'public',
    })),
    ports: facilities.filter((b) => b.key === 'spaceport').map((p) => ({
      id: p.id, level: p.level, tile: p.tile_index, mode: p.config?.landing ?? 'self',
      selfReserved: Number(p.config?.reservedForSelf ?? 0),
      allyReserved: Number(p.config?.reservedForAllies ?? 0),
      dwellHours: Number(p.config?.dwellHours ?? DOCK_DWELL_HOURS_DEFAULT),
    })),
    gates: gates.map((g) => ({ id: g.id, name: g.name, private: g.restricted, allowed: g.allowed })),
  };
}

export async function configureAccess(
  pool: pg.Pool, playerId: string, bodyId: string, order: AccessOrder,
) {
  return diplomaticCommand(pool, async (client) => {
    const ground = order.kind === 'permit' || order.kind === 'facilities'
      ? await lockDiplomaticGround(client, [order.kind === 'permit' ? order.guestId : playerId], { worlds: [bodyId] })
      : undefined;
    await requireWorld(client, playerId, bodyId);
    if (order.kind === 'permit') {
      const { guestId, settings: { ally, banned, combat } } = order;
      if (playerId === guestId || !(await knownVisitors(client, bodyId, playerId)).some((p) => p.id === guestId)) {
        throw new CommandError('forbidden', notices.selectContactOrKnownVisitor);
      }
      if (banned && (ally || combat)) throw new CommandError('not_available', notices.clearGrantsBanningVisitor);
      await client.query(
        `INSERT INTO planet_permits(body_id,guest_id,ally,banned,combat) VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (body_id,guest_id) DO UPDATE SET ally=excluded.ally,
             banned=excluded.banned,combat=excluded.combat`,
        [bodyId, guestId, ally, banned, combat],
      );
      await refreshDiplomaticRights(client, [guestId], gameNow(), ground);
      return;
    }
    if (order.kind === 'facilities') {
      const { garrison, parking, repairs } = order.settings;
      if (!WORKSHOP_MODES.includes(repairs)) throw new CommandError('not_available', notices.chooseWorkshopPolicy);
      await client.query(
        `INSERT INTO planet_facilities(body_id,parking,garrison,repairs) VALUES ($1,$2,$3,$4)
           ON CONFLICT (body_id) DO UPDATE SET parking=excluded.parking,
             garrison=excluded.garrison, repairs=excluded.repairs`,
        [bodyId, parking, garrison, repairs],
      );
      await refreshDiplomaticRights(client, [playerId], gameNow(), ground);
      return;
    }
    if (order.kind === 'gate') {
      await lockSovereigns(client, [playerId]);
      const state = await client.query(
        `SELECT id FROM stargates WHERE id=$1 AND owner_id=$2 AND $3 IN (a_body_id,b_body_id)
           AND status='active' FOR UPDATE`,
        [order.id, playerId, bodyId],
      );
      if (!state.rowCount) throw new CommandError('forbidden', notices.routeOwnerChangeGate);
      const ids = order.private ? [...new Set(order.allowed)] : [];
      if (ids.length) {
        const { rows } = await client.query(
          `SELECT count(*)::int AS n FROM channels WHERE
             (player_a=$1 AND player_b=ANY($2::uuid[])) OR
             (player_b=$1 AND player_a=ANY($2::uuid[]))`, [playerId, ids],
        );
        if (rows[0]?.n !== ids.length) throw new CommandError('forbidden', notices.gatePassesRequireEstablishedContact);
        const { rows: previous } = await client.query(
          'SELECT guest_id FROM gate_permits WHERE gate_id=$1', [order.id],
        );
        const former = new Set(previous.map((r) => r.guest_id));
        if (ids.some((id) => !former.has(id))) {
          const quota = await signalBudget(client, playerId);
          if (quota.shares - former.size + ids.length > quota.maxShares) {
            throw new CommandError('not_available', notices.freeSlotPerPrivatePass);
          }
        }
      }
      await client.query('UPDATE stargates SET restricted=$2 WHERE id=$1', [order.id, order.private]);
      await client.query('DELETE FROM gate_permits WHERE gate_id=$1', [order.id]);
      await client.query('INSERT INTO gate_permits(gate_id,guest_id) SELECT $1,unnest($2::uuid[])', [order.id, ids]);
      return;
    }
    const key = order.kind === 'port' ? 'spaceport' : 'warehouse';
    const { rows } = await client.query(
      `SELECT level,config FROM buildings WHERE id=$1 AND body_id=$2 AND key=$3 AND status='active' FOR UPDATE`,
      [order.id, bodyId, key],
    );
    if (!rows[0]) throw new CommandError('forbidden', notices.selectActiveFacilityWorld);
    if (order.kind === 'port') {
      const own = order.selfReserved ?? Number(rows[0].config?.reservedForSelf ?? 0);
      const dwell = order.dwellHours ?? Number(rows[0].config?.dwellHours ?? DOCK_DWELL_HOURS_DEFAULT);
      if (!LANDING_MODES.includes(order.mode) || !Number.isInteger(dwell) ||
          dwell < DOCK_DWELL_HOURS_MIN || dwell > DOCK_DWELL_HOURS_MAX ||
          ![own, order.allyReserved].every((n) => Number.isInteger(n) && n >= 0 && n <= DOCK_RESERVED_SELF_MAX) ||
          own + order.allyReserved > 2 * rows[0].level) {
        throw new CommandError('not_available', notices.chooseValidLandingRuleReserve);
      }
    }
    const update = order.kind === 'port'
      ? { landing: order.mode, reservedForAllies: order.allyReserved,
        reservedForSelf: order.selfReserved, dwellHours: order.dwellHours }
      : { guestParking: order.accepts };
    await client.query('UPDATE buildings SET config=config || $2::jsonb WHERE id=$1', [order.id, JSON.stringify(update)]);
  });
}
