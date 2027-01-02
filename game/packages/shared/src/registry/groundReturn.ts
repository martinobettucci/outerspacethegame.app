/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/**
 * Ground return: decides what happens to one time-locked article that is
 * physically stored at a local spaceport.
 *
 * Pure and deterministic: no I/O, no clock, no randomness, no generated
 * identifier, no fee. The caller supplies the facts and applies the decision
 * atomically. See InPlace.md for the rationale.
 */

export type GroundArticleKind = 'article' | 'card';

export type GroundShipmentPhase = 'packing' | 'sealed' | 'lost' | 'conquered' | 'released';

/** Custody record of a single non-fungible article. */
export interface GroundShipment {
  readonly id: string;
  readonly owner: string;
  readonly kind: GroundArticleKind;
  /** Port holding the article. */
  readonly host: string;
  /** Revision, incremented by every accepted decision. */
  readonly version: number;
  readonly phase: GroundShipmentPhase;
  /** Real-time unlock, in integer milliseconds. */
  readonly unlockMs: number;
}

/** Warehouse row proving that the article is physically present. */
export interface GroundInventoryRow {
  readonly id: string;
  readonly owner: string;
  readonly kind: GroundArticleKind;
  readonly host: string;
  readonly exists: boolean;
  /** The article has left its storage place. */
  readonly moved: boolean;
  /** The article is engaged in an active exchange. */
  readonly listed: boolean;
}

export interface GroundAccount {
  readonly id: string;
  readonly exists: boolean;
  readonly disabled: boolean;
}

export interface GroundReturnRequest {
  /** `null` when no record was found. */
  readonly shipment: GroundShipment | null;
  /** `null` when no warehouse row was found. */
  readonly row: GroundInventoryRow | null;
  /** Authenticated officer making the request. */
  readonly actor: string;
  /** Omitted: the officer keeps the article. */
  readonly recipient?: string | undefined;
  readonly roster: readonly GroundAccount[];
  readonly nowMs: number;
  readonly expectedVersion: number;
}

/** Listed in order of precedence: the first applicable code is returned. */
export const GROUND_RETURN_REFUSAL_CODES = [
  'invalid_request',
  'unavailable',
  'stale_revision',
  'not_sealed',
  'lost',
  'conquered',
  'already_released',
  'proof_missing',
  'moved',
  'exchange_active',
  'locked',
  'recipient_unavailable',
] as const;

export type GroundReturnRefusalCode = (typeof GROUND_RETURN_REFUSAL_CODES)[number];

export interface GroundReturnMessage {
  readonly fr: string;
  readonly en: string;
}

/** Player-facing text. Never contains an identifier, a date or an account. */
export const GROUND_RETURN_MESSAGES: Readonly<Record<GroundReturnRefusalCode, GroundReturnMessage>> = {
  invalid_request: { fr: 'Demande invalide.', en: 'Invalid request.' },
  unavailable: { fr: 'Retour indisponible.', en: 'Return unavailable.' },
  stale_revision: { fr: 'Envoi modifié, actualisez.', en: 'Shipment changed, please refresh.' },
  not_sealed: { fr: 'Colis pas encore scellé.', en: 'Parcel not sealed yet.' },
  lost: { fr: 'Envoi perdu.', en: 'Shipment lost.' },
  conquered: { fr: 'Envoi capturé.', en: 'Shipment captured.' },
  already_released: { fr: 'Envoi déjà restitué.', en: 'Shipment already released.' },
  proof_missing: { fr: 'Présence au dépôt non prouvée.', en: 'Storage not proven.' },
  moved: { fr: 'Objet déjà déplacé.', en: 'Item already moved.' },
  exchange_active: { fr: 'Échange en cours.', en: 'Exchange in progress.' },
  locked: { fr: 'Délai de garde en cours.', en: 'Time lock still running.' },
  recipient_unavailable: { fr: 'Destinataire indisponible.', en: 'Recipient unavailable.' },
};

export interface GroundReturnRefused {
  readonly outcome: 'refused';
  readonly code: GroundReturnRefusalCode;
  readonly message: GroundReturnMessage;
}

/** State to write, conditional on the stored version being `fromVersion`. */
interface GroundSettlement {
  /** Always the pre-existing warehouse id: the article is never recreated. */
  readonly inventoryId: string;
  readonly kind: GroundArticleKind;
  /** Always the port already holding the article. */
  readonly host: string;
  /** Owner once the decision is applied. */
  readonly owner: string;
  readonly phase: 'released';
  readonly fromVersion: number;
  readonly toVersion: number;
}

/** The officer keeps the article in ground storage. No claim is issued. */
export interface GroundReturnRetained extends GroundSettlement {
  readonly outcome: 'retained';
}

/**
 * Right to collect the article at its port. It is identified by
 * (`inventoryId`, `version`) and does not mention the previous owner.
 */
export interface GroundParcelClaim {
  readonly inventoryId: string;
  readonly version: number;
  readonly kind: GroundArticleKind;
  readonly port: string;
  readonly collector: string;
}

/** Ownership changes in place; the recipient collects at the same port. */
export interface GroundReturnTransferred extends GroundSettlement {
  readonly outcome: 'transferred';
  readonly claim: GroundParcelClaim;
}

export type GroundReturnDecision = GroundReturnRefused | GroundReturnRetained | GroundReturnTransferred;

export function decideGroundReturn(request: GroundReturnRequest): GroundReturnDecision {
  const { shipment, row, actor, roster, nowMs, expectedVersion } = request;

  // Depends on the request alone, so it discloses nothing about any record.
  if (!isCount(nowMs) || !isCount(expectedVersion)) return refuse('invalid_request');

  // Unknown officer, missing record and someone else's record look identical.
  if (!isActiveAccount(roster, actor) || shipment === null || shipment.owner !== actor) {
    return refuse('unavailable');
  }

  if (shipment.version !== expectedVersion) return refuse('stale_revision');

  const phaseRefusal = refusalForPhase(shipment.phase);
  if (phaseRefusal !== null) return refuse(phaseRefusal);

  if (row === null || !provesStorage(row, shipment)) return refuse('proof_missing');
  if (row.moved) return refuse('moved');
  if (row.listed) return refuse('exchange_active');

  const owner = request.recipient ?? actor;
  if (owner !== actor && nowMs < shipment.unlockMs) return refuse('locked');
  if (!isActiveAccount(roster, owner)) return refuse('recipient_unavailable');

  const toVersion = shipment.version + 1;
  const settlement: GroundSettlement = {
    inventoryId: row.id,
    kind: row.kind,
    host: row.host,
    owner,
    phase: 'released',
    fromVersion: shipment.version,
    toVersion,
  };

  if (owner === actor) return { outcome: 'retained', ...settlement };

  return {
    outcome: 'transferred',
    ...settlement,
    claim: {
      inventoryId: row.id,
      version: toVersion,
      kind: row.kind,
      port: row.host,
      collector: owner,
    },
  };
}

function refuse(code: GroundReturnRefusalCode): GroundReturnRefused {
  const { fr, en } = GROUND_RETURN_MESSAGES[code];
  return { outcome: 'refused', code, message: { fr, en } };
}

function isCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

/** Contradictory duplicates fail closed, whatever the roster order. */
function isActiveAccount(roster: readonly GroundAccount[], id: string): boolean {
  if (id === '') return false;
  const entries = roster.filter((account) => account.id === id);
  return entries.length > 0 && entries.every((account) => account.exists && !account.disabled);
}

function refusalForPhase(phase: GroundShipmentPhase): GroundReturnRefusalCode | null {
  switch (phase) {
    case 'sealed':
      return null;
    case 'packing':
      return 'not_sealed';
    case 'lost':
      return 'lost';
    case 'conquered':
      return 'conquered';
    case 'released':
      return 'already_released';
    default:
      // Unreachable for typed callers; an unexpected stored value fails closed.
      return 'proof_missing';
  }
}

/** The row must describe the very same article, owner and port. */
function provesStorage(row: GroundInventoryRow, shipment: GroundShipment): boolean {
  return (
    row.exists &&
    row.id !== '' &&
    row.host !== '' &&
    row.id === shipment.id &&
    row.owner === shipment.owner &&
    row.kind === shipment.kind &&
    row.host === shipment.host &&
    isCount(shipment.unlockMs) &&
    // The next revision must remain exactly representable.
    isCount(shipment.version + 1)
  );
}
