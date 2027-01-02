/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140 */
/** La base arrête une transaction qui en attend une autre en cercle, qui ne veut pas
 * attendre un verrou, ou qui ne peut pas être mise en série. Rien n'en est écrit : la
 * transaction entière repart, un nombre borné de fois. Tout ce qui ne doit arriver
 * qu'une fois reste hors d'elle. */
import { currentClock } from '../sim/devClock.js';
import type pg from 'pg';
import { chartInstant } from '../sim/events.js';
import { notices, type Notice } from '../messages/catalogue.js';
import { CommandError } from './planets.js';

/** Essais en tout. */
export const ORDER_TRIES = 3;
/** Interblocage, verrou non disponible, échec de mise en série. */
const STOPPED = new Set(['40P01', '55P03', '40001']);
const stopped = (error: unknown) => STOPPED.has((error as { code?: string } | null)?.code ?? '');

/** Rejoue `run` tant que la base l'arrête. `run` doit n'avoir rien écrit quand il échoue :
 * une transaction entière ou une instruction seule. Après le dernier essai, le refus est
 * la phrase du chemin, jamais l'erreur de la base. */
export async function retryStopped<T>(
  run: () => Promise<T>, refusal: Notice = notices.berthChangedCheckFleetRetrying,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (!stopped(error)) throw error;
      if (attempt >= ORDER_TRIES) throw new CommandError('not_available', refusal);
      // Court et un peu au hasard : deux ordres arrêtés ensemble ne repartent pas ensemble.
      await new Promise((done) => setTimeout(done, 10 * attempt + Math.random() * 40));
    }
  }
}

/** Une connexion prise au pool. Perdue pendant une transaction, elle le dit à la requête
 * en cours, puis par un événement qui arrêterait le serveur si personne ne l'écoutait. */
export async function checkout(pool: pg.Pool) {
  const client = await pool.connect();
  const lost = () => {};
  client.on('error', lost);
  return {
    client,
    /** `broken` retire la connexion du pool. */
    release(broken = false) {
      client.removeListener('error', lost);
      client.release(broken);
    },
  };
}

/** Annule, puis rend l'erreur à relancer. Si l'annulation échoue la connexion est perdue :
 * un ordre arrêté ne repart alors pas, et un refus reste un refus. */
export async function rolledBack(client: pg.PoolClient, error: unknown) {
  try {
    await client.query('ROLLBACK');
    return { error, broken: false };
  } catch (lost) {
    return { error: stopped(error) ? lost : error, broken: true };
  }
}

/** La transaction d'un ordre : ouverte, validée ou annulée, et rejouée tout entière quand
 * la base l'arrête. */
export function orderTransaction<T>(
  pool: pg.Pool, work: (c: pg.PoolClient) => Promise<T>, refusal?: Notice, begin = 'BEGIN',
): Promise<T> {
  return retryStopped(async () => {
    const { client, release } = await checkout(pool);
    let broken = false;
    try {
      await client.query(begin);
      const instant = currentClock();
      if (instant) await chartInstant(client, instant.nowMs);
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      const end = await rolledBack(client, error);
      broken = end.broken;
      throw end.error;
    } finally {
      release(broken);
    }
  }, refusal);
}

/** Une lecture entière sur une seule image de la base. L'isolement se choisit à
 * l'ouverture : l'instant de l'horloge réglable est déjà une requête. */
export function snapshotRead<T>(pool: pg.Pool, read: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  return orderTransaction(pool, read, undefined, 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
}
