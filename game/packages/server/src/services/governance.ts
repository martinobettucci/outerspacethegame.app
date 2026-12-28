/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { orderTransaction } from './orderTransaction.js';
import { worlds } from '../messages/catalogue.js';
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import {assertMovable} from '../custody/mobileGuard.js';
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import {chronicleGovernors} from './chronicle.js';
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Governance v1”; docs/GAME_BOOK.md §11/§21; docs/DESIGN_GUIDE.md §4.1. */
/**
 * Gouvernance v1 (GB §11/§21, DG §4.1) — installation PERMANENTE de
 * gouverneurs et préview canon-obligatoire.
 *
 * Règles d'accès ICI (CLAUDE.md §10) : monde possédé par l'appelant, PNJ
 * possédé, NON hébergé, de grade gouverneur (rareté ≥ rare, chunk R) ;
 * capacité par taille (S 0 / M 1 / L 3 — canon). L'installation est
 * IRRÉVERSIBLE : aucun chemin de retrait n'existe, par conception (« les
 * gouverneurs servent le MONDE » — une conquête les transfère, P5).
 */
import {
  effectiveMask,
  councilNode,
  governanceMultiplier,
  GOVERNORS_MAX,
  isGovernorGrade,
  RARITY_TIER_INDEX,
  ROLE_TO_ARCHETYPE,
  type Archetype,
  type NpcRole,
  type PlanetSize,
  type Rarity,
  type TechNodeKey,
  type Gender,
} from '@atg/shared';
import type pg from 'pg';
import { recomputePlanetRates } from '../sim/rebase.js';
import { CommandError } from './planets.js';

export interface GovernorView {
  id: string;
  role: NpcRole;
  rarity: Rarity;
  people: string;
  gender: Gender;
  face: number;
  archetype: Archetype;
  /** Read by the owner of the world only, like the rest of this view. */
  statRolls: Record<string, number>;
}

export interface GovernanceView {
  required: number;
  max: number;
  governors: GovernorView[];
  personalShipParked: boolean;
  meetingAway?: boolean;
  g: number;
  fullyGoverned: boolean;
}

/** État de gouvernance d'un monde (lecture partagée planetDetail/preview). */
export async function governanceOf(
  client: pg.Pool | pg.PoolClient,
  bodyId: string,
  size: PlanetSize,
  ownerId: string,
): Promise<GovernanceView> {
  const { rows: govRows } = await client.query(
    `SELECT id, role, rarity, people, gender, face, stat_rolls FROM npcs
     WHERE bound_host_type = 'planet' AND bound_host_id = $1
     ORDER BY created_at, id`,
    [bodyId],
  );
  const { rows: parked } = await client.query(
    `SELECT s.status='docked' AND s.docked_body_id=$2 AS parked,ms.meeting_id IS NOT NULL AS away
       FROM ships s LEFT JOIN meeting_sides ms ON ms.meeting_id=s.meeting_id AND ms.player_id=s.owner_id
          AND ms.home_id=$2 AND ms.passage IN ('away','returning')
      WHERE s.hull_category='personal' AND s.owner_id=$1
        AND ((s.status='docked' AND s.docked_body_id=$2) OR ms.meeting_id IS NOT NULL) LIMIT 1`,
    [ownerId, bodyId],
  );
  const governors: GovernorView[] = govRows.map((r) => ({
    id: String(r.id),
    role: r.role as NpcRole,
    rarity: r.rarity as Rarity,
    people: String(r.people),
    gender: r.gender as Gender,
    face: Number(r.face),
    archetype: ROLE_TO_ARCHETYPE[r.role as NpcRole],
    statRolls: r.stat_rolls ?? {},
  }));
  const result = governanceMultiplier({
    size,
    installedTiers: governors.map((g) => RARITY_TIER_INDEX[g.rarity] ?? 0),
    personalShipParked: !!parked[0]?.parked,
  });
  return {
    required: result.required,
    max: GOVERNORS_MAX[size],
    governors,
    personalShipParked: !!parked[0]?.parked,
    ...(parked[0]?.away && { meetingAway: true }),
    g: result.g,
    fullyGoverned: result.fullyGoverned,
  };
}

/**
 * Installe un gouverneur — PERMANENT (canon). Verrous : corps puis PNJ.
 * Le rebase suit : G change immédiatement les débits du monde.
 */
export async function installGovernor(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  npcId: string,
  nowMs = gameNow(),
): Promise<GovernanceView> {
  return orderTransaction(pool, async (client) => {
    const { rows: bodies } = await client.query(
      `SELECT id, owner_id, size FROM bodies
       WHERE id = $1 AND body_type = 'planet' AND NOT awaiting_founders FOR UPDATE`,
      [bodyId],
    );
    const body = bodies[0];
    if (!body) throw new CommandError('not_found', notices.planetNotFound);
    if (body.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.planetNotYours);
    }
    await requireWorldService(client,bodyId,'staff',true);
    const size = body.size as PlanetSize;
    const max = GOVERNORS_MAX[size];
    if (max === 0) {
      throw new CommandError(
        'not_available',
        notices.smallWorldsNoGovernorSeats,
      );
    }
    const { rows: npcs } = await client.query(
      `SELECT * FROM npcs WHERE id = $1 FOR UPDATE`,
      [npcId],
    );
    const npc = npcs[0];
    if (!npc) throw new CommandError('not_found', notices.characterNotFound);
    if (npc.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.chooseCharacterRoster);
    }
    await assertMovable(client,'npc',npcId);
    if (npc.bound_host_type) {
      throw new CommandError(
        'not_available',
        notices.characterAlreadyAssignedChooseSomeone,
      );
    }
    if (!isGovernorGrade(npc.rarity as Rarity)) {
      throw new CommandError(
        'not_available',
        notices.chooseRareEpicOrLegendary,
      );
    }
    const { rows: count } = await client.query(
      `SELECT count(*)::int AS n FROM npcs
       WHERE bound_host_type = 'planet' AND bound_host_id = $1`,
      [bodyId],
    );
    if (count[0].n >= max) {
      throw new CommandError(
        'not_available',
        notices.seatsOccupied(count[0].n, max),
      );
    }
    await client.query(
      `UPDATE npcs SET bound_host_type = 'planet', bound_host_id = $2
       WHERE id = $1`,
      [npcId, bodyId],
    );
    await chronicleGovernors(client, bodyId, [npcId], nowMs);
    await recomputePlanetRates(client, bodyId, nowMs);
    const view = await governanceOf(client, bodyId, size, playerId);
    return view;
  }, worlds.pending);
}

export interface GovernancePreview {
  archetypes: Archetype[];
  maskAllowed: TechNodeKey[];
  /** Nœuds permis AUJOURD'HUI qui seraient PERDUS par l'installation. */
  maskLost: TechNodeKey[];
  g: number;
  fullyGoverned: boolean;
}

/**
 * Préview canon-obligatoire : simule l'ensemble {gouverneurs actuels +
 * candidats} et rend masque résultant, nœuds perdus et G — LECTURE seule,
 * propriétaire seulement, candidats validés comme à l'installation.
 */
export async function previewGovernance(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  npcIds: string[],
): Promise<GovernancePreview> {
  const { rows: bodies } = await pool.query(
    `SELECT id, owner_id, size FROM bodies
     WHERE id = $1 AND body_type = 'planet' AND NOT awaiting_founders`,
    [bodyId],
  );
  const body = bodies[0];
  if (!body) throw new CommandError('not_found', notices.planetNotFound);
  if (body.owner_id !== playerId) {
    throw new CommandError('forbidden', notices.planetNotYours);
  }
  const size = body.size as PlanetSize;
  const current = await governanceOf(pool, bodyId, size, playerId);
  if (npcIds.length === 0) {
    throw new CommandError('not_available', notices.selectCandidatePreviewGovernanceMask);
  }
  if (current.governors.length + npcIds.length > GOVERNORS_MAX[size]) {
    throw new CommandError(
      'not_available',
      notices.seatLimit(current.governors.length, npcIds.length, GOVERNORS_MAX[size]),
    );
  }
  const { rows: candidates } = await pool.query(
    `SELECT id, owner_id, role, rarity, bound_host_type FROM npcs
     WHERE id = ANY($1::uuid[])`,
    [npcIds],
  );
  if (candidates.length !== new Set(npcIds).size) {
    throw new CommandError('not_found', notices.candidateNotFound);
  }
  for (const c of candidates) {
    if (c.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.chooseCharacterRoster);
    }
    if (c.bound_host_type) {
      throw new CommandError('not_available', notices.candidateAlreadyAssignedChooseAnother);
    }
    if (!isGovernorGrade(c.rarity as Rarity)) {
      throw new CommandError(
        'not_available',
        notices.chooseRareEpicOrLegendary,
      );
    }
  }
  const archetypes = [
    ...current.governors.map((g) => g.archetype),
    ...candidates.map((c) => ROLE_TO_ARCHETYPE[c.role as NpcRole]),
  ];
  const maskArchetypes = current.personalShipParked
    ? [...archetypes, await ownerPolitics(pool, playerId)]
    : archetypes;
  const allowed = effectiveMask(maskArchetypes);
  const currentMaskArchetypes = current.personalShipParked
    ? [
        ...current.governors.map((g) => g.archetype),
        await ownerPolitics(pool, playerId),
      ]
    : current.governors.map((g) => g.archetype);
  const currentAllowed = effectiveMask(currentMaskArchetypes);
  const g = governanceMultiplier({
    size,
    installedTiers: [
      ...current.governors.map((gv) => RARITY_TIER_INDEX[gv.rarity] ?? 0),
      ...candidates.map((c) => RARITY_TIER_INDEX[c.rarity as Rarity] ?? 0),
    ],
    personalShipParked: current.personalShipParked,
  });
  return {
    archetypes,
    maskAllowed: [...allowed].filter(councilNode).sort(),
    maskLost: [...currentAllowed].filter((k) => !allowed.has(k)).sort(),
    g: g.g,
    fullyGoverned: g.fullyGoverned,
  };
}

async function ownerPolitics(
  client: pg.Pool | pg.PoolClient,
  playerId: string,
): Promise<Archetype> {
  const { rows } = await client.query(
    `SELECT politics FROM players WHERE id = $1`,
    [playerId],
  );
  return rows[0]?.politics as Archetype;
}
