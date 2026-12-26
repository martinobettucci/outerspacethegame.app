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

const schema = z.object({
  ATG_LOCAL_REGISTRY: z.string().optional().transform(value=>value==='1'),
  /** @spec docs/BACKLOG.md#O6 | docs/DIPLOMACY.md §8 */
  ATG_OPENING_INDEX: z.coerce.number().int().nonnegative().safe().default(0),
  DATABASE_URL: z
    .string()
    .url()
    .default('postgres://atg:atg@localhost:55432/atg'),
  API_PORT: z.coerce.number().int().positive().default(8080),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  SESSION_SECRET: z
    .string()
    .min(32)
    .default('dev-only-secret-change-me-0123456789abcdef'),
  UNIVERSE_SEED: z.string().min(1).default('atg-dev-universe-0001'),
  /**
   * Poivre secret du tirage de pocket-luck (§2.2b, Balance Round 10 PATCH
   * 10-5). La chance multi-starter est tirée de HMAC(LUCK_PEPPER, email),
   * PAS du seed d'univers : le farming hors-ligne devient impossible sans
   * le secret, et une fuite est rattrapable par ROTATION (les poches déjà
   * nées ne bougent pas — seule la géométrie reste sur UNIVERSE_SEED). En
   * dev/test : valeur par défaut ; en prod : variable dédiée, jamais commit.
   */
  LUCK_PEPPER: z
    .string()
    .min(16)
    .default('dev-only-luck-pepper-change-me-0123456789'),
  TICK_MS: z.coerce.number().int().positive().default(60_000),
  /**
   * Horloge du jeu : secondes de jeu par seconde réelle. Staging et production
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

/** NODE_ENV values of a deployment. Its universe keeps one clock. */
const DEPLOYED = new Set(['staging', 'production']);

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const deployed = DEPLOYED.has(env.NODE_ENV ?? '');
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
  return parsed.data;
}

export const config = loadConfig();
