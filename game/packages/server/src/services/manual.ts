/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md §P4 | docs/EXCHANGE.md §2 | docs/DESIGN_GUIDE.md §6 */
/** Backward-compatible dock forms use the same quota and physical settlement as Market. */
import { gameNow, wallAt } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { retryStopped } from './orderTransaction.js';
import { isExchangeResource, validateManualOffer, type ManualOfferBundle } from '@atg/shared';
import type pg from 'pg';
import { answerProposal, browsePublicStock, postProposal } from './exchangeManual.js';
import { CommandError } from './planets.js';

export interface ManualOfferView {
  id: string;
  bodyId: string;
  bodyName?: string;
  buyerId: string;
  buyerName?: string;
  shipId: string;
  getResource: string;
  getTons: number;
  giveResource: string;
  giveTons: number;
  status: string;
  createdAt: string;
  expiresAt: string;
}

function offerView(row: Record<string, unknown>): ManualOfferView {
  return {
    id: String(row.id),
    bodyId: String(row.body_id),
    bodyName: row.body_name ? String(row.body_name) : undefined,
    buyerId: String(row.buyer_id),
    buyerName: row.buyer_name ? String(row.buyer_name) : undefined,
    shipId: String(row.ship_id),
    getResource: String(row.get_resource),
    getTons: Number(row.get_t),
    giveResource: String(row.give_resource),
    giveTons: Number(row.give_t),
    status: String(row.status),
    createdAt: new Date(row.created_at as string).toISOString(),
    expiresAt: new Date(row.expires_at as string).toISOString(),
  };
}

/** Balayage paresseux des offres échues (aucun effet de bord au-delà du
 * statut — pas d'événement nécessaire). */
async function sweepExpired(
  client: pg.Pool | pg.PoolClient,
  nowMs: number,
): Promise<void> {
  await client.query(
    `UPDATE manual_offers SET status = 'expired', resolved_at = now()
     WHERE status = 'open' AND expires_at <= to_timestamp($1 / 1000.0)`,
    [wallAt(nowMs)],
  );
}

export function browseWarehouse(
  pool: pg.Pool, viewerId: string, bodyId: string, nowMs = gameNow(),
) {
  return browsePublicStock(pool, viewerId, bodyId, nowMs);
}

export async function createManualOffer(
  pool: pg.Pool, buyerId: string, bodyId: string, bundle: ManualOfferBundle, nowMs = gameNow(),
): Promise<ManualOfferView> {
  const invalid = validateManualOffer(bundle, isExchangeResource);
  if (invalid) throw new CommandError('not_available', invalid);
  const row = await postProposal(pool, buyerId, {
    bodyId, get: { kind: 'resource', key: bundle.getResource, tons: bundle.getTons },
    give: { kind: 'resource', key: bundle.giveResource, tons: bundle.giveTons },
  }, nowMs, true);
  return offerView(row);
}

/** Boîte de réception du VENDEUR : offres ouvertes d'un monde possédé. */
export async function listPlanetOffers(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  nowMs = gameNow(),
): Promise<ManualOfferView[]> {
  const { rows: bodies } = await pool.query(
    `SELECT owner_id FROM bodies WHERE id = $1 AND body_type = 'planet'`,
    [bodyId],
  );
  if (!bodies[0]) throw new CommandError('not_found', notices.planetNotFound);
  if (bodies[0].owner_id !== playerId) {
    throw new CommandError('forbidden', notices.planetNotYours);
  }
  await sweepExpired(pool, nowMs);
  const { rows } = await pool.query(
    `SELECT o.*, p.display_name AS buyer_name FROM manual_offers o
     JOIN players p ON p.id = o.buyer_id
     WHERE o.body_id = $1 AND o.status = 'open' AND o.seller_id = $2
       AND o.get_asset IS NULL AND o.give_asset IS NULL AND o.revision = 0 AND o.fuel IS NULL
     ORDER BY o.created_at`,
    [bodyId, playerId],
  );
  return rows.map(offerView);
}

/** Les offres de l'ACHETEUR (tous statuts, récentes d'abord). */
export async function listMyOffers(
  pool: pg.Pool,
  buyerId: string,
  nowMs = gameNow(),
): Promise<ManualOfferView[]> {
  await sweepExpired(pool, nowMs);
  const { rows } = await pool.query(
    `SELECT o.*, b.name AS body_name FROM manual_offers o
     JOIN bodies b ON b.id = o.body_id
     WHERE o.buyer_id = $1 AND o.get_asset IS NULL AND o.give_asset IS NULL AND o.revision = 0 AND o.fuel IS NULL
     ORDER BY o.created_at DESC LIMIT 50`,
    [buyerId],
  );
  return rows.map(offerView);
}

/** Retrait par l'acheteur de SA propre offre ouverte. */
export async function cancelManualOffer(
  pool: pg.Pool,
  buyerId: string,
  offerId: string,
): Promise<void> {
  const { rows } = await retryStopped(() => pool.query(
    `UPDATE manual_offers SET status = 'cancelled', resolved_at = now()
     WHERE id = $1 AND buyer_id = $2 AND status = 'open'
       AND get_asset IS NULL AND give_asset IS NULL AND revision = 0 AND fuel IS NULL
     RETURNING id`,
    [offerId, buyerId],
  ), notices.exchangeChangedCheckLatestReceipt);
  if (!rows[0]) {
    // Pas d'oracle : inconnue, close ou pas à vous → même refus.
    throw new CommandError('not_found', notices.offerClosedOrNoLonger);
  }
}

export function respondManualOffer(
  pool: pg.Pool, ownerId: string, offerId: string, action: 'accept' | 'decline', nowMs = gameNow(),
): Promise<{ status: string }> {
  return answerProposal(pool, ownerId, { id: offerId, revision: 0, action }, nowMs, true);
}
