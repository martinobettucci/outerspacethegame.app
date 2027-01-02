/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import { gameNow, wallAt } from '../sim/devClock.js';
import { chartInstant } from '../sim/events.js';
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§11.4 | docs/OVERHAUL.md §O6.34 | docs/DAT.md §14.101 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.3/§O6.10 | docs/COMBAT.md §10–10.1 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.6–§O6.7 | docs/MASTER_PLAN.md §W7 | docs/DESIGN_GUIDE.md §3/§5/§9.3/§17/§19 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–5 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Auth + account lifecycle”; docs/GAME_BOOK.md §19; docs/DAT.md §5. */
/**
 * Cycle de vie des comptes — inscription = création du joueur + spawn du
 * système starter, dans UNE transaction (GB §19 : chaque joueur démarre
 * gratuitement avec une planète et de quoi construire).
 *
 * Ce service est utilisé PAR L'API et PAR LE SEED de dev : les données de
 * démonstration passent par le vrai flux applicatif (CLAUDE.md §8).
 */
import type pg from 'pg';
import { orderTransaction } from './orderTransaction.js';
import { notices } from '../messages/catalogue.js';
import { GAME_DAY_SECONDS, POD_MIN_ACCOUNT_AGE_DAYS, type Archetype } from '@atg/shared';
import { SpawnSaturationError, spawnStarterSystem, type SpawnResult } from '../gen/spawn.js';
import { registration, type Notice } from '../messages/catalogue.js';
import { hashPassword } from './passwords.js';

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
  politics: Archetype;
  universeSeed: string;
  /** Secret du tirage de pocket-luck (§2.2b PATCH 10-5) : chaque appel passe
   * `LUCK_PEPPER` de la configuration, il n'existe aucune valeur de repli. */
  luckPepper: string;
}

export interface RegisterResult {
  playerId: string;
  spawn: SpawnResult;
}

export class RegistrationError extends Error {
  constructor(
    public readonly code: 'email_taken' | 'invalid_input' | 'universe_saturated',
    public readonly refusal: Notice,
  ) {
    super(refusal.en);
  }
}

export async function registerPlayer(
  pool: pg.Pool,
  input: RegisterInput,
  nowMs = gameNow(),
  history: 'fresh' | 'returning-local' = 'fresh',
): Promise<RegisterResult> {
  // @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.3
  // Only an isolated historical demonstration can separate registration
  // from sector entry. No public register input can select this path.
  let joinedAt = wallAt(nowMs);
  if (history === 'returning-local') {
    const source = new URL(pool.options.connectionString ?? 'about:blank');
    if (!['localhost', '127.0.0.1', '[::1]'].includes(source.hostname) ||
        source.protocol !== 'postgres:' || source.search ||
        !/^\/atg_dev_proof_(?:returning|voyage|gate|carrier|damage|orbital|nox|conquest)_[a-z0-9_]+$/.test(source.pathname) ||
        !input.email.endsWith('@atg.local') || nowMs > gameNow()) {
      throw new RegistrationError('invalid_input', registration.localCareer);
    }
    // Real days, on purpose: older than every delay of a new account at any clock.
    joinedAt -= POD_MIN_ACCOUNT_AGE_DAYS * GAME_DAY_SECONDS * 1000;
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email)) {
    throw new RegistrationError('invalid_input', registration.emailInvalid);
  }
  if (input.password.length < 10) {
    throw new RegistrationError(
      'invalid_input',
      registration.passwordShort(10),
    );
  }
  if (input.displayName.trim().length < 2) {
    throw new RegistrationError('invalid_input', registration.nameShort(2));
  }

  const passwordHash = await hashPassword(input.password);
  return orderTransaction(pool, async (client) => {
    await chartInstant(client, nowMs);
    const existing = await client.query(
      'SELECT 1 FROM players WHERE email = $1',
      [input.email.toLowerCase()],
    );
    if (existing.rowCount) {
      throw new RegistrationError('email_taken', registration.emailTaken);
    }
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO players (email, password_hash, display_name, politics, created_at)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [
        input.email.toLowerCase(),
        passwordHash,
        input.displayName.trim(),
        input.politics,
        new Date(joinedAt),
      ],
    );
    const playerId = rows[0]!.id;
    const spawn = await spawnStarterSystem(client, {
      playerId,
      nowMs,
      playerKey: input.email.toLowerCase(),
      universeSeed: input.universeSeed,
      luckPepper: input.luckPepper,
    });
    return { playerId, spawn };
  }, notices.changeArrivedNothingRecorded).catch((err: unknown) => {
    // R4 : univers saturé — état de jeu, erreur TYPÉE (le joueur
    // fantôme est annulé par le ROLLBACK de la transaction).
    if (err instanceof SpawnSaturationError) {
      throw new RegistrationError(
        'universe_saturated',
        registration.saturated,
      );
    }
    throw err;
  });
}
