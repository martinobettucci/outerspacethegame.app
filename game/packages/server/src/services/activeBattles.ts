/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
import { missionArrival } from '../sim/lineCourse.js';
import { fleetRotation, type CombatShip, type CombatWatch, type ShipContact } from '@atg/shared';
import { atmosphericState, fighters, exposed, hullRows } from './combatHulls.js';
import { combatMs, type CombatReader } from './combatRules.js';
import { localPlan } from './colonyPlan.js';
import { station } from './fleetTactics.js';
import { viewReport } from './combatReports.js';
import { duelOrders, surfaceForecast } from './combatRound.js';
import { ammoStore, ammoView } from './garrisonAmmo.js';

/** One authenticated projection per engagement, including garrison owners
 * without an aircraft. Apply scope before constructing any foreign slot. */
export async function activeBattles(
  c: CombatReader,
  player: string,
  when: number,
  ships: CombatShip[],
  contacts: ShipContact[],
  formations: import('@atg/shared').CommandFleet[],
  targets: import('@atg/shared').RaidWorld[] = [],
): Promise<CombatWatch[]> {
  const occupied = [...new Set(ships.flatMap((s) => (s.engagement?.id ? [s.engagement.id] : [])))];
  const { rows } = await c.query(
    `SELECT e.*,b.name AS site,b.owner_id AS host,b.climate,b.size,b.config @> '{"artificial":true}' AS artificial,b.tiles FROM combat_engagements e
 LEFT JOIN bodies b ON b.id=e.body_id
 WHERE e.id=ANY($1::uuid[]) OR (e.body_id IS NOT NULL AND (
   b.owner_id=$2 OR EXISTS (
     SELECT 1 FROM ground_units g WHERE g.body_id=e.body_id AND g.owner_id=$2
      AND g.powered AND g.status IN ('installed','returning')
      AND (e.mode='raid' OR e.initiator_id=$2)
   )
 )) ORDER BY e.next_at,e.id`,
    [occupied, player],
  );
  if (!rows.length) return [];
  const ids = rows.map((b) => b.id);
  const bodies = rows.flatMap((b) => (b.body_id ? [b.body_id] : []));
  const known = new Set(contacts.map((s) => s.id));
  const members = await hullRows(c, 'part.engagement_id=ANY($1::uuid[])', [ids]);
  const firing = await fighters(c, members.filter(exposed), when);
  const { rows: stations } = bodies.length
    ? await c.query(
        `SELECT g.id,g.body_id,g.unit_key,g.level,g.hp,g.posture
  FROM ground_units g WHERE g.body_id=ANY($1::uuid[]) AND g.owner_id=$2 AND g.powered
  AND g.status IN ('installed','returning') ORDER BY g.id`,
        [bodies, player],
      )
    : { rows: [] };
  const { rows: recent } = await c.query(
    `SELECT r.* FROM unnest($1::uuid[]) AS active(incident)
   JOIN LATERAL (SELECT id,incident_id,event_at,kind,title,detail,round_no,hits FROM combat_reports
     WHERE player_id=$2 AND incident_id=active.incident AND kind IN ('round','lost') AND event_at<=$3
     ORDER BY event_at DESC,id DESC LIMIT 1) r ON true`,
    [ids, player, new Date(when)],
  );
  const { rows: incoming } = await c.query(
    `SELECT id,battle_id,name,${missionArrival} AS due_at FROM fleet_expeditions
    WHERE owner_id=$1 AND battle_id=ANY($2::uuid[]) AND outcome='flying' ORDER BY due_at,id`,
    [player, ids],
  );
  const result: CombatWatch[] = [];
  for (const battle of rows) {
    const team = ships.filter((s) => s.engagement?.id === battle.id);
    const site = battle.body_id;
    const guns = site ? stations.filter((g) => g.body_id === site) : [];
    if (!team.length && battle.host !== player && !guns.length) continue;
    const side = team[0]?.engagement?.side ?? (battle.mode === 'screen' ? 'attack' : 'defense');
    const seen = members
      .filter((r) => r.engagement_id === battle.id && r.side !== side && known.has(r.id))
      .map((r) => r.id);
    const report = recent.find((r) => r.incident_id === battle.id);
    // The store as the coming round will find it. A guest learns no tonne.
    const store = guns.length
      ? (await ammoStore(c, site, Math.max(when, combatMs(battle.next_at)))).stock : {};
    const watch: CombatWatch = {
      id: battle.id,
      mode: battle.mode,
      side,
      round: battle.round_no,
      nextAt: combatMs(battle.next_at),
      ships: team.map((s) => s.id),
      contacts: seen,
      targets: [],
      ground: guns.map((g) => ({
        id: g.id,
        key: g.unit_key,
        level: g.level,
        hp: g.hp,
        ready: g.posture !== 'hold',
        ammo: ammoView(store, g.unit_key, g.level, battle.host === player),
      })),
      ...(site && { world: { id: site, name: battle.site } }),
      ...(report && { last: viewReport(report) }),
    };
    if (site && watch.world && battle.mode !== 'duel') {
      // Only a captain on the spot, the host or a deployed garrison can
      // recognize the ground. A distant observer gets a generic field.
      if (battle.host === player || guns.length || team.some((h) => h.bodyId === site)) {
        const survey = targets.find((t) => t.id === site)?.buildings;
        const plan =
          battle.host === player
            ? await localPlan(c, player, site)
            : survey && team.some((h) => h.bodyId === site)
              ? { kind: 'survey' as const, buildings: survey }
              : undefined;
        watch.world.terrain = {
          climate: battle.climate,
          size: battle.size,
          artificial: !!battle.artificial,
          ...(plan?.kind === 'local' && { plots: battle.tiles }),
          ...(plan && { plan }),
        };
      }
      // A landing order is private. Everyone else sees the publicly
      // observable berth, never a covert objective or a new contact.
      const heights = members
        .filter(
          (h) => h.engagement_id === battle.id && (watch.ships.includes(h.id) || seen.includes(h.id)),
        )
        .map((h) => {
          const state = atmosphericState(h, site);
          return state === 'landing' && h.owner_id !== player ? 'landed' : state;
        });
      if (heights.includes('landing')) watch.world.altitude = 'landing';
      else if (heights.includes('landed')) watch.world.altitude = 'landed';
      else if (heights.includes('hover')) watch.world.altitude = 'hover';
    }
    watch.formations = formations.flatMap((f) => {
      const list = f.members.filter((id) => watch.ships.includes(id));
      return list.length
        ? [
            {
              id: f.id,
              name: f.name,
              ships: list,
              ...(f.members[0] && list.includes(f.members[0]) && { leader: f.members[0] }),
            },
          ]
        : [];
    });
    watch.relief = incoming
      .filter((e) => e.battle_id === battle.id)
      .map((e) => ({ id: e.id, name: e.name, dueAt: e.due_at == null ? null : combatMs(e.due_at) }));
    if (battle.mode === 'duel') {
      const actors = firing.filter((s) => s.row.engagement_id === battle.id && !s.protected);
      const orders = await duelOrders(c, actors);
      const rotation = fleetRotation(orders, actors.map(station), battle.round_no + 1);
      const next = rotation.find((k) => watch.ships.includes(k));
      if (next) {
        watch.ready = next;
        watch.targets =
          orders
            .find((o) => o.source.id === next)
            ?.candidates.filter((o) => seen.includes(o.target.id))
            .map((t) => t.target.id) ?? [];
      }
    } else {
      const eligible = await surfaceForecast(
        c,
        battle,
        firing.filter((s) => s.row.engagement_id === battle.id),
        when,
      );
      for (const gun of watch.ground) gun.ready = eligible.includes(gun.id);
      watch.airTurn = watch.ships.find((id) => eligible.includes(id));
      if (battle.host === player) watch.protectedSite = watch.ground.length > 0;
    }
    result.push(watch);
  }
  return result;
}
