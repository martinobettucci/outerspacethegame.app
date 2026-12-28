/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
import { settleStore } from './shipWorks.js';
import {
  FLEET_RULES,
  RESOURCES,
  fleetAfter,
  fleetTactic,
  fleetVolley,
  type FleetStatus,
  type FiringStatus,
  type FireOrder,
  type CombatHit,
} from '@atg/shared';
import type pg from 'pg';
import type { Fighter } from './combatHulls.js';
import { damageHull } from './combatDamage.js';
import { depositJunkAt } from './junk.js';

/** These facts belong only to the ship owner and to the solver. Never
 * attach this record to a foreign contact or a public battle receipt. */
export function stationInfo(ship: Fighter): FiringStatus {
  const s = ship.row;
  return {
    roles: s.posts ?? [],
    mobile: ship.mobile,
    steelT: Number(s.cargo?.steel_l ?? 0),
    standing: fleetTactic(s.combat_tactic),
    fired: s.fired_round ?? null,
    stalled: s.stalled_round ?? null,
    guns: !!s.guns_hit,
    sensors: !!s.sensors_hit,
    ...(s.intent_round && {
      plan: {
        round: s.intent_round,
        tactic: fleetTactic(s.intent_tactic),
        ...(s.intent_target && { targetId: s.intent_target }),
      },
    }),
  };
}
export function station(ship: Fighter): FleetStatus {
  const s = stationInfo(ship);
  return {
    ...s,
    id: ship.id,
    side: ship.row.side,
    joined: Number(ship.row.joined_round),
    cohort: Number(ship.row.entry_cohort ?? 0),
    hp: ship.hp,
    maxHp: ship.maxHp,
    cargo: ship.fit.category === 'cargo',
    order: s.plan,
    fittings: ship.fit.accessories ?? [],
  };
}

/** Only loose, physical resources live in cargo. Fittings, units, sealed
 * exchange parcels and crew supplies have independent stores. */
function take(row: pg.QueryResultRow, key: string, tons: number) {
  const cargo = { ...row.cargo };
  const left = Number(cargo[key] ?? 0) - tons;
  if (!Number.isFinite(left) || left < 0) throw Error('Missing authorized tactical supply');
  if (left > 0) cargo[key] = left;
  else delete cargo[key];
  row.cargo = cargo;
}

export function looseLoss(cargo: Readonly<Record<string, unknown>>) {
  const first = Object.keys(cargo)
    .filter(
      (k) => Object.hasOwn(RESOURCES, k) && Number.isFinite(Number(cargo[k])) && Number(cargo[k]) > 0,
    )
    .sort((a, b) => Number(cargo[b]) - Number(cargo[a]) || (a < b ? -1 : 1))[0];
  return first ? { key: first, tons: Math.min(Number(cargo[first]), FLEET_RULES.breachT) } : null;
}

export type TacticalResult = ReturnType<typeof fleetVolley>;
export async function resolveShips(
  c: pg.PoolClient,
  battle: string,
  fleet: Fighter[],
  orders: FireOrder[],
  round: number,
  when: number,
) {
  for (const ship of fleet) await settleStore(c, ship.row, when);
  const statuses = fleet.map(station);
  const volley = fleetVolley(orders, statuses, round);
  // An order expires even on a vessel that became unavailable in the meantime.
  await c.query(
    `UPDATE combat_participants SET intent_round=NULL,intent_tactic=NULL,intent_target=NULL
   WHERE engagement_id=$1 AND intent_round IS NOT NULL AND intent_round<=$2`,
    [battle, round],
  );
  for (const ship of fleet) {
    const s = ship.row;
    const plan = volley.actions.find((a) => a.id === ship.id);
    const hit = volley.effects.find((e) => e.id === ship.id);
    if (!plan && !hit) continue;
    const next = fleetAfter(station(ship), round, volley);
    if (plan?.patch) {
      if (plan.patch.source === 'steel_l') {
        take(s, 'steel_l', FLEET_RULES.repairSteelT);
      } else {
        const i = s.accessories.indexOf('repair_cassette');
        if (i < 0) throw Error('Missing authorized repair cassette');
        s.accessories = [...s.accessories];
        s.accessories.splice(i, 1);
      }
      if (!volley.impacts.some((i) => i.id === ship.id)) await damageHull(c, ship.id, next.hp, when);
    }
    if (hit?.kind === 'breach') {
      const lost = looseLoss(s.cargo ?? {});
      if (lost) {
        take(s, lost.key, lost.tons);
        await depositJunkAt(c, ship.position.x, ship.position.y, lost.tons, when, null);
      }
    }
    if (plan?.patch || hit?.kind === 'breach') {
      // No propulsion or travel rate changes. This cannot alter a paid leg.
      await c.query('UPDATE ships SET cargo=$2,accessories=$3 WHERE id=$1', [
        ship.id,
        JSON.stringify(s.cargo ?? {}),
        JSON.stringify(s.accessories ?? []),
      ]);
      await settleStore(c, s, when);
    }
    await c.query(
      `UPDATE combat_participants SET fired_round=$3,stalled_round=$4,guns_hit=$5,sensors_hit=$6
     WHERE engagement_id=$1 AND ship_id=$2`,
      [battle, ship.id, next.fired, next.stalled, next.guns, next.sensors],
    );
  }
  return volley;
}

/** The commander can see what their own post actually did. No foreign
 * tactical decisions, crew posts, cargo contents or hull IDs are added. */
export function ownTacticReceipts(
  hits: CombatHit[],
  volley: TacticalResult,
  owner: string,
  fleet: Fighter[],
) {
  for (const [index, pair] of volley.pairs.entries()) {
    const hit = hits[index];
    if (!hit) continue;
    const own = (id: string) => fleet.some((s) => s.id === id && s.row.owner_id === owner);
    if (own(pair.sourceId)) {
      const action = volley.actions.find((a) => a.id === pair.sourceId);
      if (action)
        hit.action = {
          tactic: action.tactic,
          cover: action.cover,
          ...(action.patch && { patch: action.patch }),
        };
    }
    if (own(pair.targetId)) {
      const fault = volley.effects.find((e) => e.id === pair.targetId);
      if (fault) hit.fault = fault.kind;
    }
  }
}
