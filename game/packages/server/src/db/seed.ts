/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 (accessories that the demo worlds can learn) */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2/11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Seed contract”; docs/GAME_BOOK.md §19; docs/DESIGN_GUIDE.md §2.2; CLAUDE.md §8. */
/**
 * Seed de développement — contrat maintenu (CLAUDE.md §8).
 * Passe par le VRAI flux applicatif (registerPlayer → spawn starter) :
 * aucune donnée fabriquée hors des services du jeu.
 *
 * Comptes de démonstration (documentés au README) :
 * - demo@atg.local / demo-password-1 (politique : industrialist)
 * - neighbor@atg.local / demo-password-2 (politique : mercantile) —
 *   spawn APRÈS le premier : matérialise la garantie du voisin 150–240 pc.
 * - lucky-N@atg.local / demo-password-3 (politique : civic) — N est
 *   BALAYÉ déterministiquement (même flux de luck que la prod, §2.2b)
 *   jusqu'au premier e-mail à ≥ 2 starters : le multi-starter est
 *   démontré par le vrai flux, jamais fabriqué.
 * - horizon@atg.local et meridian-N@atg.local, un canal et deux cargos prêts.
 * Idempotent : ne recrée pas les comptes existants.
 * Refusé en staging et en production : ces mots de passe sont publics.
 */
import { gameNow, withGameClock } from '../sim/devClock.js';
import { ACCESSORY_NODES, PROBE_SCAN_PC } from '@atg/shared';
import { buildProbe, sendProbe } from '../services/ships.js';
import { readProbeJournal } from '../services/probeJournal.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { processDueEvents } from '../sim/events.js';
import { baseHandlers, censusRun } from '../sim/handlers.js';
import { config, refuseDeployedAccounts } from '../config.js';
import { createPool } from './pool.js';
import { runMigrations } from './migrate.js';
import { registerPlayer } from '../services/players.js';
import { postAnnouncement } from '../services/announcements.js';
import { meetingPair } from './meetingPair.js';
import { setInnateOffers } from '../services/market.js';
import { setFuelRates } from '../services/fuelRates.js';
import { placeBuilding, planetDetail, setBuildingSettings } from '../services/planets.js';
import { pocketLuckStream, rollPocketLuck } from '../gen/rolls.js';

export const DEMO_ACCOUNTS = [
  {
    email: 'demo@atg.local',
    password: 'demo-password-1',
    displayName: 'Sovereign Demo',
    politics: 'industrialist',
  },
  {
    email: 'neighbor@atg.local',
    password: 'demo-password-2',
    displayName: 'Sovereign Neighbor',
    politics: 'mercantile',
  },
] as const;

/**
 * §2.2b : e-mail de démo « chanceux » — premier `lucky-N@atg.local` dont le
 * flux de poche (identique à la prod) tire ≥ 2 starters. Déterministe pour
 * un UNIVERSE_SEED donné : le seed reste un contrat reproductible (§8).
 */
export function findLuckyDemoEmail(luckPepper: string): string {
  for (let i = 0; i < 200_000; i++) {
    const email = `lucky-${i}@atg.local`;
    const luck = rollPocketLuck(pocketLuckStream(luckPepper, email));
    if (luck.starters >= 2) return email;
  }
  throw new Error('Seed : aucun e-mail chanceux trouvé (balayage 200k)');
}

export async function logDemoPyramid(
  pool: ReturnType<typeof createPool>,
  playerId: string,
  starterId: string,
  fresh: boolean,
): Promise<void> {
  const detail = await planetDetail(pool, playerId, starterId);
  const { children, actives, seniors } = detail.pyramid;
  const sum = children + actives + seniors;
  // À la NAISSANCE, la pyramide (cohortes entières) égale exactement la
  // population entière : contrat de spawn. Après simulation, `population`
  // devient continue (naissances/morts fractionnaires) et chaque cohorte
  // affichée est arrondie indépendamment (planets.ts : Math.round) ; leur
  // somme reste l'arrondi de la population (écart théorique < 1,5 = trois
  // arrondis de ±0,5), ce qui n'est PAS une incohérence. On n'exige donc
  // l'égalité stricte que sur un starter frais ; sinon on borne l'écart pour
  // détecter une vraie corruption sans casser un seed idempotent sur une base
  // déjà simulée (sinon `runDev` avorte au seed → API jamais démarrée).
  const tolerance = fresh ? 1e-6 : 1.5;
  if (Math.abs(sum - detail.population) > tolerance) {
    throw new Error(
      `Seed incohérent : pyramide ${sum} != population ${detail.population} (${starterId})`,
    );
  }
  if (fresh && (children !== 64 || actives !== 191 || seniors !== 95)) {
    throw new Error(
      `Seed incohérent : starter frais attendu C/A/S 64/191/95, reçu ${children}/${actives}/${seniors}`,
    );
  }
  console.log(
    `Seed : pyramide réelle ${starterId} — C/A/S ${children}/${actives}/${seniors} (P=${detail.population}).`,
  );
  // O2.41 : ce que l'ADN du monde permet d'apprendre, lu par le vrai service.
  // Un starter frais n'a pas d'acier : l'étude payée se joue avec la carrière
  // `prepareCareer.ts commerce`, qui en paie quatre avec sa production.
  const learnable = ACCESSORY_NODES.filter((key) => detail.tech.available.includes(key)).length;
  console.log(`Seed : accessoires ${starterId} — ${learnable} à apprendre, ${ACCESSORY_NODES.length - learnable} hors ADN.`);
}

/** Lucky's second world builds a pad and sends a scout beyond the launch
 * site's horizon. No journal entry, arrival or probe is inserted by hand. */
async function firstWatch(
  pool: ReturnType<typeof createPool>, player: string, world: string, start: number,
) {
  const timeScale = config.TIME_SCALE;
  const day = gameDaysToRealMs(1, timeScale);
  const handlers = { ...baseHandlers(timeScale),
    census_run: censusRun(day / config.CENSUS_PER_DAY, event => event.dueAt.getTime()) };
  async function advance(nowMs: number) {
    if (nowMs > gameNow()) throw new Error('Demonstration flight ahead of the clock');
    const result = await processDueEvents(pool, handlers, { nowMs });
    if (result.failed) throw new Error('Unsettled events during the first watch');
  }
  await placeBuilding(pool, player, world, 'probe_pad', null, { timeScale, nowMs: start });
  const nowMs = start + Math.floor(day / 3);
  await advance(nowMs);
  const { x, y } = await planetDetail(pool, player, world, nowMs);
  const built = await buildProbe(pool, player, world, { nowMs, timeScale, level: 1 });
  const flight = await sendProbe(pool, player, world, { x: x + PROBE_SCAN_PC * 1.15, y }, { nowMs, timeScale });
  await advance(flight.arrivesAt.getTime());
  const book = await readProbeJournal(pool, player, built.probeId);
  const home = book?.entries.find(row => row.id === world);
  if (!home || home.lastSeenMs >= flight.arrivesAt.getTime()) throw new Error('Missing departure reading');
}

export async function seed(databaseUrl?: string): Promise<void> {
  refuseDeployedAccounts('Seed');
  const pool = createPool(databaseUrl);
  const prepare = async () => {
    const accounts = [
      ...DEMO_ACCOUNTS,
      {
        email: findLuckyDemoEmail(config.LUCK_PEPPER),
        password: 'demo-password-3',
        displayName: 'Sovereign Lucky',
        politics: 'civic',
      } as const,
    ];
    for (const account of accounts) {
      const { rows: existing } = await pool.query(
        `SELECT p.id AS player_id, b.id AS starter_id
           FROM players p
           LEFT JOIN bodies b ON b.owner_id = p.id AND b.is_starter = true
          WHERE p.email = $1`,
        [account.email],
      );
      if (existing[0]) {
        console.log(`Seed : ${account.email} existe déjà — inchangé.`);
        if (existing[0].starter_id) {
          await logDemoPyramid(
            pool,
            existing[0].player_id,
            existing[0].starter_id,
            false,
          );
        }
        continue;
      }
      const start = gameNow() - (account.politics === 'civic' ? Math.ceil(gameDaysToRealMs(1, config.TIME_SCALE)) : 0);
      const result = await registerPlayer(pool, {
        ...account,
        universeSeed: config.UNIVERSE_SEED,
        luckPepper: config.LUCK_PEPPER,
      }, start);
      console.log(
        `Seed : ${account.email} créé — starter ${result.spawn.starterPlanetId} ` +
          `@ (${result.spawn.pocketCenter.x.toFixed(0)}, ${result.spawn.pocketCenter.y.toFixed(0)})` +
          (result.spawn.starterPlanetIds.length > 1
            ? ` — POCKET LUCK §2.2b : ${result.spawn.starterPlanetIds.length} starters`
            : '') +
          ` — ${result.spawn.bonusPlanetIds.length} monde(s) bonus latent(s)`,
      );
      await logDemoPyramid(
        pool,
        result.playerId,
        result.spawn.starterPlanetId,
        true,
      );
      // Le monde de Lucky montre un service en sous-effectif : un télescope posé et
      // réglé par les vraies commandes. Le worker l'achève, sa portée est réduite.
      if (account.politics === 'civic') {
        await firstWatch(pool, result.playerId, result.spawn.starterPlanetIds[1]!, start);
        const { buildingId } = await placeBuilding(pool, result.playerId, result.spawn.starterPlanetId, 'telescope', 0,
          { timeScale: config.TIME_SCALE });
        await setBuildingSettings(pool, result.playerId, result.spawn.starterPlanetId, buildingId, { workforce: 2 });
        console.log(`Seed : ${account.email} — télescope commandé avec 2 personnes (service réduit).`);
      }
      // Only new accounts post. A later seed respects withdrawal and expiry.
      if (account.politics === 'industrialist') {
        await postAnnouncement(pool, result.playerId, { kind: 'looking', good: 'fuel_cells', amount: 0.125, days: 3 });
      }
      if (account.politics === 'mercantile') {
        await postAnnouncement(pool, result.playerId, { kind: 'offering', good: 'water', amount: 2, days: 7 });
      }
      // Le monde marchand de démonstration publie son hospitalité (GB §9)
      // via la VRAIE commande — le seed démontre chaque fonctionnalité (§8).
      if (account.politics === 'mercantile') {
        await setInnateOffers(pool, result.playerId, result.spawn.starterPlanetId, [
          { sell: 'water', want: 'ore', price: 2, keepFloorT: 10 },
        ]);
        console.log(`Seed : ${account.email} — offre innée publiée (water @ 2 ore/T).`);
        // Un taux fixé et deux laissés à la proposition : les deux états se lisent (O3.8).
        await setFuelRates(pool, result.playerId, result.spawn.starterPlanetId, {
          resource: 'ore', rates: { fuel_hot: 0.5 },
        });
        console.log(`Seed : ${account.email} — taux de carburant fixé (1 T ore = 0,5 T fuel_hot).`);
      }
    }
    await meetingPair(pool);
  };
  try {
    await runMigrations(pool);
    await withGameClock(pool, config, prepare);
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  seed().catch((err) => {
    console.error(String(err));
    process.exitCode = 1;
  });
}
