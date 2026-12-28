/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DAT.md §14.101 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Monorepo/app scaffolding”; docs/DAT.md §6; README.md §Environment variables. */
/**
 * Configuration centralisée du serveur (CLAUDE.md §3 : configuration
 * centralisée, variables documentées dans game/.env.example).
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { PRODUCTION_TIME_SCALE } from '@atg/shared';

// Charge game/.env s'il existe (développement) ; les environnements
// staging/production injectent leurs variables directement.
const envFile = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../.env',
);
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

/** @spec docs/BACKLOG.md §P1 “Monorepo/app scaffolding” | docs/DAT.md §6 | docs/PROD_MIGRATIONS.md */
/**
 * Les trois secrets d'un univers : leur longueur minimale, la valeur que
 * prennent seuls le développement et les tests, et ce qu'un environnement
 * déployé doit fixer à la place (voir loadConfig).
 */
const SECRETS = {
  SESSION_SECRET: {
    min: 32,
    development: 'dev-only-secret-change-me-0123456789abcdef',
    expected: '32 caractères au moins',
  },
  UNIVERSE_SEED: {
    min: 1,
    development: 'atg-dev-universe-0001',
    expected: 'une graine propre à cet univers, fixée une fois',
  },
  LUCK_PEPPER: {
    min: 16,
    development: 'dev-only-luck-pepper-change-me-0123456789',
    expected: '16 caractères au moins',
  },
} as const;

/** @spec docs/BACKLOG.md §P1 “Monorepo/app scaffolding” | docs/DAT.md §6 */
function secret({ min, development }: { min: number; development: string }) {
  return z.string().min(min).default(development);
}

const schema = z.object({
  ATG_DEV_CLOCK: z.string().optional().transform(value => value === '1'),
  ATG_LOCAL_REGISTRY: z.string().optional().transform(value=>value==='1'),
  /** @spec docs/BACKLOG.md#O6 | docs/DIPLOMACY.md §8 */
  ATG_OPENING_INDEX: z.coerce.number().int().nonnegative().safe().default(0),
  DATABASE_URL: z
    .string()
    .url()
    .default('postgres://atg:atg@localhost:55432/atg'),
  API_PORT: z.coerce.number().int().positive().default(8080),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  SESSION_SECRET: secret(SECRETS.SESSION_SECRET),
  UNIVERSE_SEED: secret(SECRETS.UNIVERSE_SEED),
  /**
   * Poivre secret du tirage de pocket-luck (§2.2b, Balance Round 10 PATCH
   * 10-5). La chance multi-starter est tirée de HMAC(LUCK_PEPPER, email),
   * PAS du seed d'univers : le farming hors-ligne devient impossible sans
   * le secret, et une fuite est rattrapable par ROTATION (les poches déjà
   * nées ne bougent pas — seule la géométrie reste sur UNIVERSE_SEED). En
   * dev/test : valeur par défaut ; en prod : variable dédiée, jamais commit.
   */
  LUCK_PEPPER: secret(SECRETS.LUCK_PEPPER),
  TICK_MS: z.coerce.number().int().positive().default(60_000),
  /**
   * Base du calendrier. Sans cadran, secondes de jeu par seconde réelle.
   * Staging et production
   * tournent à PRODUCTION_TIME_SCALE, 4 en production, et refusent toute autre valeur (voir
   * loadConfig). Développement et tests choisissent la leur, 1 par défaut.
   * Divise les durées (construction, démolition…) au moment de la commande.
   */
  TIME_SCALE: z.coerce.number().positive().default(1),
  /**
   * Cadence du census global de l'offre (GB §13 « admin-configurable »,
   * DG §11.5) : snapshots par jour de jeu. Défaut 4 [TUNE] — pilotera
   * aussi le repricing des pods (chunk pods).
   */
  CENSUS_PER_DAY: z.coerce.number().int().positive().default(4),
  /**
   * Endpoints d'instrumentation de TEST (§15 : « un endpoint dédié à
   * l'environnement de test ») — grants de ressources pour rendre les
   * parcours E2E déterministes. JAMAIS activé en production ('1' requis).
   */
  ATG_TEST_ENDPOINTS: z
    .string()
    .optional()
    .transform((v) => v === '1'),
});

export type Config = z.infer<typeof schema>;

/** NODE_ENV values of a deployment. Its universe keeps one clock and its own secrets. */
const DEPLOYED = new Set(['staging', 'production']);

/**
 * A deployment never signs or draws with a value that anybody can read in the
 * repository. One message names every variable at fault and what to set, never
 * a value.
 */
/** @spec docs/BACKLOG.md §P1 “Monorepo/app scaffolding” | docs/DAT.md §6 | docs/PROD_MIGRATIONS.md */
function refuseDevelopmentSecrets(env: NodeJS.ProcessEnv): void {
  const faults = Object.entries(SECRETS).filter(([name, { min, development }]) => {
    const value = env[name]?.trim() ?? '';
    return value.length < min || value === development;
  });
  if (faults.length === 0) return;
  throw new Error(
    `Configuration invalide : ${faults.map(([name]) => name).join(', ')} — ${env.NODE_ENV} exige une valeur propre à cet environnement, jamais celle du développement. À définir : ${faults.map(([name, { expected }]) => `${name} (${expected})`).join(' ; ')}.`,
  );
}

/** @spec docs/BACKLOG.md §P1 “Seed contract” | docs/DAT.md §6 | docs/PROD_MIGRATIONS.md */
/**
 * A program that creates accounts with a password written in the repository
 * belongs to development and tests. It calls this before it opens a database;
 * secrets of its own change nothing.
 */
export function refuseDeployedAccounts(program: string, env: NodeJS.ProcessEnv = process.env): void {
  if (!DEPLOYED.has(env.NODE_ENV ?? '')) return;
  throw new Error(
    `${program} refusé : NODE_ENV=${env.NODE_ENV} — ce programme crée des comptes dont le mot de passe est écrit dans le dépôt. Il ne sert qu'au développement ; ici, chaque compte s'ouvre par l'inscription du jeu.`,
  );
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const deployed = DEPLOYED.has(env.NODE_ENV ?? '');
  if (deployed) refuseDevelopmentSecrets(env);
  const parsed = schema.safeParse(deployed && env.TIME_SCALE === undefined
    ? { ...env, TIME_SCALE: String(PRODUCTION_TIME_SCALE) } : env);
  if (!parsed.success) {
    throw new Error(
      `Configuration invalide : ${parsed.error.issues
        .map((i) => `${i.path.join('.')} — ${i.message}`)
        .join(' ; ')}`,
    );
  }
  if (deployed && parsed.data.TIME_SCALE !== PRODUCTION_TIME_SCALE) {
    throw new Error(
      `Configuration invalide : TIME_SCALE — ${env.NODE_ENV} exige ${PRODUCTION_TIME_SCALE} ; retirez la variable ou fixez TIME_SCALE=${PRODUCTION_TIME_SCALE}.`,
    );
  }
  // A test endpoint, an unset profile or a deployed switch cannot grant this.
  parsed.data.ATG_DEV_CLOCK &&= env.NODE_ENV === 'development';
  if (parsed.data.ATG_DEV_CLOCK && !Number.isSafeInteger(parsed.data.TIME_SCALE)) {
    throw new Error('TIME_SCALE — le cadran de développement exige une base entière positive.');
  }
  return parsed.data;
}

export const config = loadConfig();
