/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14 | docs/DESIGN_GUIDE.md §3.2/6 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P4 “Docks”; docs/GAME_BOOK.md §9/§14; docs/DESIGN_GUIDE.md §5.1/§7/§8.6. */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6. */
/**
 * Docks de spaceport (GB §9/§14, DG §5.1/§8.6) — règles PURES.
 *
 * Canon : docks CUMULATIFS par niveau — L1 = 2 S ; L2 = +2 M ; L3 = +2 L
 * [TUNE] ; un dock accepte les coques ≤ sa taille ; les docks sont le
 * débit commercial (max de visiteurs au sol simultanés) et sont
 * réservables pour soi (« ready to depart », plancher anti-DoS 1–2).
 * Exemptions (GB §14) : vaisseau personnel (toujours), Combat-S
 * (n'importe où, sans dock), sonde (ne se pose pas), coque colonie sur
 * monde sauvage (chemin de colonisation).
 *
 * Séjour au sol (anti-DoS, DG round 7) : dwell max configurable par le
 * propriétaire (défaut 24 h [TUNE]), éviction auto vers le survol
 * hors siège.
 *
 * [TUNE-v1 interp, JOURNAL] : les docks réservés sont soustraits du pool
 * VISITEURS en commençant par les plus petits (S avant M avant L) —
 * déterministe ; le propriétaire ignore les réservations. Défaut
 * reservedForSelf = 0 [TUNE — le canon suggère 1–2, choix par défaut
 * conservateur documenté].
 */
import type { HullSize } from './types.js';

/** Dwell au sol par défaut avant éviction d'un visiteur (heures). [TUNE] */
export const DOCK_DWELL_HOURS_DEFAULT = 24;
export const DOCK_DWELL_HOURS_MIN = 1;
export const DOCK_DWELL_HOURS_MAX = 720;
/** Docks réservables pour soi par spaceport (plancher anti-DoS). [TUNE] */
export const DOCK_RESERVED_SELF_MAX = 2;
export const DOCK_RESERVED_SELF_DEFAULT = 0;

export interface DockCounts {
  s: number;
  m: number;
  l: number;
}

/** Docks d'UN spaceport actif à ce niveau (cumulatif canon [TUNE]). */
export function spaceportDocks(level: number): DockCounts {
  return {
    s: level >= 1 ? 2 : 0,
    m: level >= 2 ? 2 : 0,
    l: level >= 3 ? 2 : 0,
  };
}

/** Whether a spaceport stands, and so has berths. A first construction site
 * has none. An upgrade, a demolition or a closed port keeps the old ones.
 * @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 */
export const isStanding = (b: { status: string; upgradeTo?: unknown }) =>
  b.status !== 'constructing' || b.upgradeTo != null;

/** La coque occupe-t-elle un dock ? (exemptions GB §14/§21.) */
export function occupiesDock(category: string, size: string | null): boolean {
  if (category === 'personal' || category === 'probe') return false;
  if (category === 'combat' && size === 's') return false;
  return size === 's' || size === 'm' || size === 'l';
}

/** A new hull that needs no free berth. A carrier is assembled in orbit,
 * a small combat ship leaves from the field and a medium civil hull keeps
 * its deployment berth until its first departure. */
export function berthlessExit(category: string, size: string | null): 'orbit' | 'field' | 'deployment' | null {
  if (category === 'combat' && size === 'l') return 'orbit';
  if (!occupiesDock(category, size)) return 'field';
  return category === 'civil' && size === 'm' ? 'deployment' : null;
}

/** Where the next hull of each size would go. Null refuses the order. */
export type YardExits = Record<HullSize, 'berth' | 'vault' | null>;

/** The way out of the yard for the next hull, or 'none' when the order
 * would be refused. */
export function yardExitOf(category: string, size: HullSize, exits: YardExits) {
  return berthlessExit(category, size) ?? exits[size] ?? 'none';
}

/** The next spaceport level adds berths of one larger size. Null when the
 * world's own tree stops before it. */
export function nextBerthUpgrade(level: number, maxLevel: number): { level: 2 | 3; size: HullSize } | null {
  if (level < 1 || level >= Math.min(3, maxLevel)) return null;
  return level === 1 ? { level: 2, size: 'm' } : { level: 3, size: 'l' };
}

const SIZE_ORDER: readonly HullSize[] = ['s', 'm', 'l'];

function addCounts(a: DockCounts, b: DockCounts): DockCounts {
  return { s: a.s + b.s, m: a.m + b.m, l: a.l + b.l };
}

/**
 * Faisabilité gloutonne : les coques L n'entrent qu'en docks L ; les M
 * débordent sur L ; les S débordent sur M puis L. Correct pour 3 tailles
 * ordonnées (échange d'arguments standard).
 */
export function fitsInDocks(hullSizes: readonly HullSize[], docks: DockCounts): boolean {
  const need = { s: 0, m: 0, l: 0 };
  for (const size of hullSizes) need[size]++;
  return fitsDockCounts(need, docks);
}

/** Same admission rule for a live aggregate without an array per ship. */
export function fitsDockCounts(need: Readonly<DockCounts>, docks: Readonly<DockCounts>): boolean {
  if (need.l > docks.l) return false;
  const lFree = docks.l - need.l;
  if (need.m > docks.m + lFree) return false;
  const mSpill = Math.max(0, need.m - docks.m);
  const freeAfterM = docks.s + (docks.m - Math.min(need.m, docks.m)) + (lFree - mSpill);
  return need.s <= freeAfterM;
}

/** Docks that medium hulls can use once the large hulls have theirs. */
export function mediumBerths(docks: Readonly<DockCounts>, large: number): number {
  return Math.max(0, docks.m + docks.l - large);
}

export interface DockedHull {
  size: HullSize;
  isOwner: boolean;
  isAlly?: boolean;
}

export interface SpaceportDockConfig {
  level: number;
  reservedForSelf: number;
  reservedForAllies?: number;
}

function subtractReserved(docks: DockCounts, n: number): DockCounts {
  const available = { ...docks };
  for (const size of SIZE_ORDER) {
    const take = Math.min(available[size], n);
    available[size] -= take;
    n -= take;
  }
  return available;
}

/**
 * Un atterrissage entre-t-il ? Les docks réservés sont retirés du pool
 * visiteurs (plus petits d'abord) ; le propriétaire utilise TOUT.
 * Three nested pools. Owner can use all, allies cannot take the owner's
 * reserve, others respect both. A new reservation never evicts a hull.
 */
export function canAcceptLanding(
  spaceports: readonly SpaceportDockConfig[],
  docked: readonly DockedHull[],
  incoming: DockedHull,
): { ok: boolean; total: DockCounts; visitorPool: DockCounts } {
  let total: DockCounts = { s: 0, m: 0, l: 0 };
  let reserved = 0;
  let allied = 0;
  for (const sp of spaceports) {
    total = addCounts(total, spaceportDocks(sp.level));
    reserved += Math.max(
      0,
      Math.min(DOCK_RESERVED_SELF_MAX, Math.floor(sp.reservedForSelf)),
    );
    allied += Math.max(0, Math.min(DOCK_RESERVED_SELF_MAX,
      Math.floor(sp.reservedForAllies ?? 0)));
  }
  const allyPool = subtractReserved(total, reserved);
  const visitorPool = subtractReserved(allyPool, allied);
  // The owner's medium hulls beyond the docks of their size wait on their
  // deployment berths. They take no place from smaller hulls.
  let mediumPlaces = mediumBerths(total, docked.filter((h) => h.size === 'l').length)
    - docked.filter((h) => h.size === 'm' && !h.isOwner).length;
  const berthed = docked.filter((h) => h.size !== 'm' || !h.isOwner || mediumPlaces-- > 0);
  const everyone = [...berthed, incoming];
  const okTotal = fitsInDocks(everyone.map((h) => h.size), total);
  const visitors = everyone.filter((h) => !h.isOwner).map((h) => h.size);
  const others = everyone.filter((h) => !h.isOwner && !h.isAlly).map((h) => h.size);
  const okAllies = incoming.isOwner || fitsInDocks(visitors, allyPool);
  const okVisitors = incoming.isOwner || incoming.isAlly || fitsInDocks(others, visitorPool);
  return { ok: okTotal && okAllies && !!okVisitors, total, visitorPool };
}

// ————— Entrepôt de véhicules (GB §9, DG §6 round 6) —————
import {
  FREE_GROUND_BUFFER,
  WAREHOUSE_L1_CAPACITY,
  WAREHOUSE_LEVEL_MULT,
} from './units.js';

/** Redéploiement spatial warehouse→espace : dock libre + heures par taille
 * [TUNE interp du canon « 1–6 h by hull size »]. */
export const SHIP_RETRIEVE_HOURS: Record<'s' | 'm' | 'l', number> = {
  s: 1,
  m: 3,
  l: 6,
};

/** Capacité de stockage de VÉHICULES d'un monde : Σ balances×niveau des
 * warehouses ACTIFS (WAREHOUSE_L1_CAPACITY × mult) + tampon au sol
 * (FREE_GROUND_BUFFER — constantes du catalogue units.ts, jusqu'ici
 * dormantes ; les balances d'ITEMS restent dormantes v1). */
export function vehicleCapacity(
  warehouseLevels: number[],
): { s: number; m: number; l: number } {
  const cap = {
    s: FREE_GROUND_BUFFER.s,
    m: FREE_GROUND_BUFFER.m,
    l: FREE_GROUND_BUFFER.l,
  };
  for (const level of warehouseLevels) {
    const mult = WAREHOUSE_LEVEL_MULT[(level as 1 | 2 | 3) - 1] ?? 0;
    cap.s += WAREHOUSE_L1_CAPACITY.s * mult;
    cap.m += WAREHOUSE_L1_CAPACITY.m * mult;
    cap.l += WAREHOUSE_L1_CAPACITY.l * mult;
  }
  return cap;
}

/** Une coque de plus de cette taille tient-elle ? (balances par taille,
 * pas de débordement : un slot M ne prend pas un S — canon « separate
 * balances », contrairement aux docks). */
export function fitsVehicleSlot(
  size: 's' | 'm' | 'l',
  stored: { s: number; m: number; l: number },
  capacity: { s: number; m: number; l: number },
): boolean {
  return stored[size] + 1 <= capacity[size];
}
