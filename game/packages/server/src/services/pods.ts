/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_GUIDE.md §11.4 | docs/DAT.md §14.195 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { gameNow, reachedAt, wallAt, worldAtWall } from '../sim/devClock.js';
import { followWorks } from './works.js';
/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §13 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DAT.md §14.101 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { notices } from '../messages/catalogue.js';
import { orderTransaction } from './orderTransaction.js';
import { worlds } from '../messages/catalogue.js';
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { observe } from '../observatory/journal.js';
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P4 “Recruitment pods”; docs/GAME_BOOK.md §12/§13/§19; docs/DESIGN_GUIDE.md §11.4. */
/**
 * Pods de recrutement (GB §12/§13, DG §11.4) — le puits de ressources
 * qui produit les PNJ. Prix dérivés du DERNIER census et fixes jusqu'au
 * suivant ; le prix d'avant est encore payé une minute réelle après un
 * recensement ; cap quotidien et âge de compte appliqués côté serveur
 * (CLAUDE.md §10) ; contenu roulé par RNG SEEDÉ au moment de l'ouverture
 * (déterminisme DG §1 : seed = universe:pod:joueur:index).
 */
import {
  ALL_RESOURCE_IDS,
  GAME_DAY_SECONDS,
  POD_DAILY_CAP,
  POD_MIN_ACCOUNT_AGE_DAYS,
  podEligibleAtMs,
  POD_NPC_ACCOUNT_BIND_DAYS,
  POD_COUNT_GRACE_MS,
  podPrices,
  rollPodNpc,
  SeededStream,
  type ResourceId,
  drawLook,
  type Look,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { evalLazy } from '../sim/lazy.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { CommandError } from './planets.js';

export interface PodPricing {
  /** Count the prices come from, on the game calendar. */
  censusTakenAt: string;
  /** Next count, on the game calendar. Null when none is queued. */
  nextCensusAt: string | null;
  /** Barème EXHAUSTIF : tonnes de `r` pour un pod, par ressource. */
  prices: Record<ResourceId, number>;
}

export interface PodDay {
  cap: number;
  /** Pods left in the last 24 real hours. */
  left: number;
  /** Real time until the oldest of them leaves the window. Null without one. */
  freeInMs: number | null;
}

export interface PodEligibility {
  /** Projection informative pour le joueur authentifié — jamais une autorité. */
  eligible: boolean;
  minAccountAgeDays: number;
  eligibleAt: string;
}

/**
 * Éligibilité d'âge du joueur courant. `lock` n'est utilisé que dans la
 * transaction d'ouverture : le GET reste une projection, le POST sérialise
 * et revérifie la même ligne au moment exact de la commande.
 */
export async function podEligibility(
  db: pg.Pool | pg.PoolClient,
  playerId: string,
  nowMs = gameNow(),
  options: { lock?: boolean } = {},
): Promise<PodEligibility> {
  const { rows } = await db.query(
    `SELECT created_at FROM players WHERE id = $1${
      options.lock ? ' FOR UPDATE' : ''
    }`,
    [playerId],
  );
  if (!rows[0]) throw new CommandError('not_found', notices.sovereignNotFound);
  const eligibleAtMs = podEligibleAtMs(worldAtWall(new Date(rows[0].created_at).getTime()), config.TIME_SCALE);
  return {
    eligible: nowMs >= eligibleAtMs,
    minAccountAgeDays: POD_MIN_ACCOUNT_AGE_DAYS,
    eligibleAt: new Date(eligibleAtMs).toISOString(),
  };
}

/**
 * The two latest counts and the next one, in one statement: the prices served
 * and the time of the next count always belong to the same instant.
 */
async function latestCounts(db: pg.Pool | pg.PoolClient) {
  const { rows } = await db.query(
    `SELECT taken_at, totals,
       (SELECT min(due_at) FROM events
         WHERE kind = 'census_run' AND processed_at IS NULL) AS next_at
     FROM census_snapshots ORDER BY taken_at DESC, id DESC LIMIT 2`,
  );
  if (!rows[0]) {
    throw new CommandError(
      'not_available',
      notices.firstCensusPendingTryAgain,
    );
  }
  const pricesOf = (totals: unknown) => {
    const supplies: Partial<Record<ResourceId, number>> = {};
    for (const r of ALL_RESOURCE_IDS) {
      supplies[r] = Number((totals as Record<string, { totalT?: number }>)[r]?.totalT ?? 0);
    }
    return podPrices(supplies);
  };
  const takenAtMs = new Date(rows[0].taken_at).getTime();
  return {
    takenAtMs,
    current: {
      censusTakenAt: new Date(takenAtMs).toISOString(),
      nextCensusAt: rows[0].next_at ? new Date(rows[0].next_at).toISOString() : null,
      prices: pricesOf(rows[0].totals),
    } satisfies PodPricing,
    before: rows[1] ? pricesOf(rows[1].totals) : null,
  };
}

/**
 * Barème courant : celui du dernier census, sans les achats faits depuis.
 * Client optionnel : les écritures le passent pour lire DANS leur transaction.
 */
export async function podPricing(
  db: pg.Pool | pg.PoolClient,
): Promise<PodPricing> {
  return (await latestCounts(db)).current;
}

/** The limit of the day, over the last 24 real hours. */
export async function podDay(
  db: pg.Pool | pg.PoolClient,
  playerId: string,
  nowMs = gameNow(),
): Promise<PodDay> {
  const wall = wallAt(nowMs);
  const { rows } = await db.query(
    `SELECT count(*)::int AS n, min(opened_at) AS first FROM pod_openings
     WHERE player_id = $1 AND opened_at > to_timestamp($2 / 1000.0) - interval '24 hours'`,
    [playerId, wall],
  );
  return {
    cap: POD_DAILY_CAP,
    left: Math.max(0, POD_DAILY_CAP - rows[0].n),
    freeInMs: rows[0].first
      ? Math.max(0, new Date(rows[0].first).getTime() + 86_400_000 - wall)
      : null,
  };
}

export interface OpenedPod {
  npc: Look & {
    id: string;
    people: string;
    role: string;
    rarity: string;
    statRolls: Record<string, number>;
    accountBoundUntil: string;
  };
  paid: { resource: ResourceId; tons: number };
  pricing: PodPricing;
}

/**
 * Ouvre un pod : payé en `resource` depuis le stock d'un monde POSSÉDÉ
 * (co-location physique — le puits retire de vraies tonnes). Verrou du
 * joueur d'abord : sérialise cap quotidien et index de seed.
 */
export async function openPod(
  pool: pg.Pool,
  playerId: string,
  input: { planetId: string; resource: string; expected?: { maxT: number } },
  opts: { universeSeed: string; nowMs?: number } = { universeSeed: '' },
): Promise<OpenedPod> {
  if (!ALL_RESOURCE_IDS.includes(input.resource as ResourceId)) {
    throw new CommandError('not_found', notices.unknownResource);
  }
  const resource = input.resource as ResourceId;
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    const eligibility = await podEligibility(client, playerId, nowMs, {
      lock: true,
    });
    // Âge de compte (GB : « accounts < 45 days cannot buy pods »).
    if (!eligibility.eligible) {
      throw new CommandError(
        'forbidden',
        notices.recruitmentAge(eligibility.minAccountAgeDays),
      );
    }
    // Plafond sur les dernières 24 heures réelles.
    if ((await podDay(client, playerId, nowMs)).left === 0) {
      throw new CommandError(
        'not_available',
        notices.dailyPodLimit(POD_DAILY_CAP),
      );
    }
    // Prix du dernier recensement, lu DANS la transaction.
    const counts = await latestCounts(client);
    const pricing = counts.current;
    let price = pricing.prices[resource];
    // The price read is a limit: a rise is refused, a fall profits the buyer.
    // For a short while after a count, the price of the count before is paid.
    if (input.expected && price > input.expected.maxT) {
      const before = wallAt(nowMs) - reachedAt(counts.takenAtMs) < POD_COUNT_GRACE_MS
        ? counts.before?.[resource]
        : undefined;
      if (before === undefined || before > input.expected.maxT) {
        throw new CommandError('not_available', notices.podPriceRose(price, resource));
      }
      price = before;
    }

    // Paiement physique depuis un monde possédé.
    const { rows: bodies } = await client.query(
      `SELECT id FROM bodies WHERE id = $1 AND owner_id = $2 AND NOT awaiting_founders FOR UPDATE`,
      [input.planetId, playerId],
    );
    if (!bodies[0]) {
      throw new CommandError('forbidden', notices.payPodSettledWorldOwn);
    }
    await requireWorldService(client,input.planetId,'staff',true);
    await followWorks(client, input.planetId, nowMs);
    const { rows: stockRows } = await client.query(
      `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
       WHERE body_id = $1 AND resource = $2 FOR UPDATE`,
      [input.planetId, resource],
    );
    const available = stockRows[0]
      ? evalLazy(
          {
            amount: Number(stockRows[0].amount_t),
            ratePerDay: Number(stockRows[0].rate_t_per_day),
            asOfMs: new Date(stockRows[0].as_of).getTime(),
          },
          nowMs,
          config.TIME_SCALE,
          { min: 0 },
        )
      : 0;
    if (available + 1e-9 < price) {
      throw new CommandError(
        'insufficient_resources',
        notices.podStock(Math.floor(available), price, resource),
      );
    }
    await client.query(
      `UPDATE planet_stock SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)
       WHERE body_id = $1 AND resource = $2`,
      [input.planetId, resource, available - price, nowMs],
    );
    await recomputePlanetRates(client, input.planetId, nowMs);

    // Index d'ouverture (verrouillé par la ligne joueur) → seed stable.
    const { rows: countRows } = await client.query(
      `SELECT count(*)::int AS n FROM pod_openings WHERE player_id = $1`,
      [playerId],
    );
    const podIndex = countRows[0].n + 1;
    const drawKey = `pod:${playerId}:${podIndex}`;
    const roll = rollPodNpc(new SeededStream(opts.universeSeed, drawKey));
    const look = drawLook(opts.universeSeed, drawKey);
    const boundUntil = new Date(
      wallAt(nowMs) + POD_NPC_ACCOUNT_BIND_DAYS * GAME_DAY_SECONDS * 1000,
    );
    const { rows: npcRows } = await client.query(
      `INSERT INTO npcs (owner_id, people, role, rarity, stat_rolls,
          account_bound_until, gender, face)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        playerId,
        roll.people,
        roll.role,
        roll.rarity,
        JSON.stringify(roll.statRolls),
        boundUntil,
        look.gender,
        look.face,
      ],
    );
    await client.query(
      `INSERT INTO pod_openings (player_id, resource, tons_paid, npc_id, opened_at)
       VALUES ($1, $2, $3, $4, to_timestamp($5 / 1000.0))`,
      [playerId, resource, price, npcRows[0].id, wallAt(nowMs)],
    );
    await observe(client,'personnel','pod:'+npcRows[0].id,nowMs,{kind:'pod',resource,tons:price});
    return {
      npc: {
        id: npcRows[0].id,
        people: roll.people,
        role: roll.role,
        rarity: roll.rarity,
        ...look,
        statRolls: roll.statRolls,
        accountBoundUntil: boundUntil.toISOString(),
      },
      paid: { resource, tons: price },
      pricing,
    };
  }, worlds.pending);
}
