/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.203 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
import type { AnnouncementQuote } from './announcements.js';
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2/11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4.1/§5.1/§6/§8/§15 | docs/MANUAL_PLAN.md §5. */
import type { Archetype, HullSize } from './types.js';
import type { PlanetIntel } from './intel.js';
import type { FuelSignature, StarFuel } from './fuelPayment.js';
import type { CostBundle, ResourceBundle, ResourceId } from './resources.js';
import { validExchangeQuantity } from './exchange.js';
import type { IssuedName } from './ships.js';

export const PINGS_PER_DAY = 20;
export const HAIL_WINDOW_REAL_HOURS = 24;
export const GOVERNANCE_PRIVILEGE_CAP = 3;
export const BASE_SHARE_SLOTS = 2;
export const DIPLOMATIC_BONUS_PINGS = 10;
export const DIPLOMATIC_BONUS_SHARES = 2;
export const MESSAGE_MAX_CHARS = 2_000;
export const MESSAGE_HISTORY = 100;
export const CHARTER_FOUNDERS = 3;
export const CHARTER_CELLS = 500;
export const BANNER_GRACE_HOURS = 24;
export const CHARTER_NAME_MIN = 3;
export const CHARTER_NAME_MAX = 40;
export const CHARTER_TAG_MIN = 2;
export const CHARTER_TAG_MAX = 5;
export const TABLE_NAME_MAX = 48;
export const NEIGHBOUR_PC = 260;
export const LANDING_WEAR_FRACTION = 0.01;
export const MAX_RESEARCH_DISCOUNT = 0.5;
export const RESEARCH_CENTER_DISCOUNT = 0.1;
export const EXTRA_SCIENTIST_DISCOUNT = 0.05;
export const FACTION_CRESTS = ['dawn', 'orbit', 'spire', 'wing', 'comet', 'eclipse'] as const;
export type FactionCrest = (typeof FACTION_CRESTS)[number];
export const LANDING_MODES = ['self', 'friends', 'neighbours', 'everyone'] as const;
export type LandingMode = (typeof LANDING_MODES)[number];
export const WORKSHOP_MODES = ['self', 'friends', 'everyone'] as const;
export type WorkshopMode = (typeof WORKSHOP_MODES)[number];
export type ShareKind = 'planet' | 'telescope';
export type HailKind = 'planet' | 'ship' | 'faction' | 'announcement';
export type CommunicationTab = 'signals' | 'tables' | 'charters' | 'charts' | 'access';

/** Presence confers a privilege. The build mask is still an intersection.
 * Count permanent and temporary voices, saturating at three, never their rolls. */
export function governancePrivileges(archetypes: readonly Archetype[]) {
  const count = (key: Archetype) =>
    Math.min(GOVERNANCE_PRIVILEGE_CAP, archetypes.filter((a) => a === key).length);
  const civic = count('civic');
  const military = count('militarist');
  const industrial = count('industrialist');
  const diplomatic = count('diplomatic');
  const diplomaticExtras = Math.max(0, diplomatic - 1);
  return {
    militaryInterval: [1, 1, 0.85, 0.75][military]!,
    militaryEnabled: military > 0 && archetypes.every((a) => a === 'militarist'),
    industrialDuration: [1, 0.75, 0.6, 0.5][industrial]!,
    instantRetool: industrial > 0 && archetypes.every((a) => a === 'industrialist'),
    illnessDecay: [1, 2, 2.5, 3][civic]!,
    settlerRisk: 1 / (1 + civic),
    landingWear: civic ? 0 : LANDING_WEAR_FRACTION,
    mercantileLimit: [1, 1, 1.5, 2][count('mercantile')]!,
    scientificDiscount: Math.max(0, count('scientific') - 1) * EXTRA_SCIENTIST_DISCOUNT,
    neutralGround: diplomatic > 0,
    extraPings: diplomaticExtras * DIPLOMATIC_BONUS_PINGS,
    extraShares: diplomaticExtras * DIPLOMATIC_BONUS_SHARES,
  };
}

export type GovernancePrivileges = ReturnType<typeof governancePrivileges>;

export function researchCostFactor(
  archetypes: readonly Archetype[],
  centreLevel: number,
  specialistDiscount = 0,
): number {
  // A level times the service of its crew: the fraction counts.
  const centre = Math.max(0, Math.min(3, centreLevel));
  const science = governancePrivileges(archetypes).scientificDiscount;
  return Math.max(
    1 - MAX_RESEARCH_DISCOUNT,
    (1 - centre * RESEARCH_CENTER_DISCOUNT) *
      (1 - science) * (1 - Math.max(0, specialistDiscount)),
  );
}

/** Match the hundredths exposed by the stock ledger. Round costs up
 * once, after stacking, so no discount exceeds the advertised cap. */
export function discountedUnlockCost(cost: CostBundle, factor = 1): CostBundle {
  const payable = Math.max(1 - MAX_RESEARCH_DISCOUNT, Math.min(1, factor));
  return Object.fromEntries(Object.entries(cost).map(([id, tons]) =>
    [id, Math.ceil(tons * payable * 100 - 1e-9) / 100]));
}

/** `hails` comes from the statistic of the diplomat at work (O2.40). */
export function diplomaticAllowance(districtLevels: number, extraVoices: number, hails = 0) {
  const credits = Math.max(0, Math.floor(districtLevels)) + Math.max(0, Math.floor(extraVoices));
  return {
    maxPings: PINGS_PER_DAY + credits * DIPLOMATIC_BONUS_PINGS + hails,
    maxShares: BASE_SHARE_SLOTS + credits * DIPLOMATIC_BONUS_SHARES,
  };
}

/** Match cargo denomination and precision so the buyer sees the exact debit. */
export function validReportPrice(tons: number): boolean {
  return validExchangeQuantity(tons) && Number(tons.toFixed(6)) === tons;
}

export interface PortVisit {
  policies: readonly LandingMode[];
  ally: boolean;
  excluded: boolean;
  directDistancePc: number | null;
  neutralGround: boolean;
  sanctuary: boolean;
  combatGrant: boolean;
  category: string;
  size: string | null;
}

/** Called for foreign arrivals only. Physical capacity is checked separately. */
export function permitsVisit(v: PortVisit): boolean {
  if (v.category === 'probe') return false;
  if (v.category === 'personal') return v.ally && !v.excluded;
  if (v.category === 'combat') {
    if (v.size === 'l') return false;
    if (v.sanctuary && (v.excluded || !v.combatGrant)) return false;
    if (v.size === 's') return true;
  }
  if (v.excluded || !v.policies.length) return false;
  if (v.neutralGround && (v.category === 'cargo' || v.category === 'civil')) return true;
  const near = v.directDistancePc !== null && v.directDistancePc >= 0 &&
    v.directDistancePc <= NEIGHBOUR_PC;
  return v.policies.some((p) => p === 'everyone' ||
    (p === 'friends' && v.ally) || (p === 'neighbours' && near));
}

export interface NamedSovereign { id: string; name: string }
export interface FactionBanner extends NamedSovereign {
  tag: string;
  crest: FactionCrest;
  retiredUntil: string | null;
}
export interface Contact extends NamedSovereign {
  banner: FactionBanner | null;
}
export interface SignalDesk {
  incoming: { id: string; announcement?: AnnouncementQuote; fromName: string; bodyName: string; createdAt: string; kind: HailKind; banner: FactionBanner | null }[];
  outgoing: { id: string; announcement?: AnnouncementQuote; status: 'sent' | 'answered' | 'ignored'; bodyName: string; createdAt: string; kind: HailKind }[];
  channels: { id: string; withName: string; withId: string; openedAt: string; banner: FactionBanner | null }[];
  allowance: { maxPings: number; maxShares: number; pings: number; shares: number };
}

export interface Transmission {
  exchange?: import('./exchangeTable.js').TableExchange;
  announcement?: AnnouncementQuote;
  /** An attack at a meeting. `open` while the reader has a ship in it. */
  attack?: { battle: string; open: boolean };
  id: string;
  body: string;
  authorName: string;
  mine: boolean;
  createdAt: string;
}

export type FactionRole = 'owner' | 'moderator' | 'member' | 'founder' | 'invited' | 'banned';
export type FactionAction =
  | 'invite' | 'withdraw' | 'accept' | 'decline' | 'leave'
  | 'promote' | 'demote' | 'ban' | 'pardon' | 'ratify' | 'cancel';

export interface FactionIdentity {
  name: string;
  tag: string;
  crest: FactionCrest;
  charter: string;
}
export interface FactionDossier extends FactionIdentity {
  id: string;
  seatId: string | null;
  seatName: string | null;
  ownerName: string;
  role: FactionRole;
  mintedAt: string | null;
  roster: (NamedSovereign & { role: FactionRole; mine: boolean })[];
  roomId: string | null;
}
export interface Assembly {
  factions: FactionDossier[];
  /** Cells and star-fuel in the stock of each possible seat. */
  seats: (NamedSovereign & { cells: number; fuel: Partial<Record<StarFuel, number>> })[];
  banner: FactionBanner | null;
}

export type TableAction = 'enter' | 'decline' | 'exit' | 'close' | 'invite' | 'remove';
export interface DiplomaticTable extends NamedSovereign {
  hostName: string;
  bodyName: string | null;
  isFaction: boolean;
  role: 'host' | 'guest' | 'invited' | 'local';
  participants: (NamedSovereign & { invited: boolean; mine: boolean })[];
}
export interface TableList {
  worlds: NamedSovereign[];
  rooms: DiplomaticTable[];
}

export interface ChartGrant {
  id: string;
  worldId: string;
  worldName: string;
  kind: ShareKind;
  otherName: string;
  outgoing: boolean;
  active: boolean;
}
export interface ScanCopy {
  id: string;
  targetName: string;
  /** Only while the reader may still pay: its rates apply. */
  portId: string | null;
  portName: string | null;
  outgoing: boolean;
  otherName: string;
  createdAt: string;
  resource: ResourceId | null;
  tons: number;
  offered: boolean;
  report: PlanetIntel | null;
  /** Own hulls docked at the port: what each one can pay with. */
  ships: (NamedSovereign & {
    held: number; cargo: ResourceBundle; fuel: Record<string, number>; fuelType: string; issuedName?: IssuedName;
  })[];
}
export interface Charts {
  before: string | null;
  sources: (NamedSovereign & { telescope: number })[];
  grants: ChartGrant[];
  reports: ScanCopy[];
  candidates: NamedSovereign[];
}
export interface WorldPermits {
  ally: boolean;
  banned: boolean;
  combat: boolean;
}
export interface FacilityPolicy {
  parking: boolean;
  garrison: boolean;
  repairs: WorkshopMode;
}
export interface AccessDossier extends FacilityPolicy {
  id: string;
  name: string;
  archetypes: Archetype[];
  sanctuary: boolean;
  workshop: number;
  candidates: (Contact & WorldPermits & { affiliated: boolean; hostile: boolean })[];
  warehouses: { id: string; level: number; tile: number | null; accepts: boolean; public: boolean }[];
  ports: { id: string; level: number; tile: number | null; mode: LandingMode;
    selfReserved: number; allyReserved: number; dwellHours: number }[];
  gates: (NamedSovereign & { private: boolean; allowed: string[] })[];
}
export interface Hostility extends NamedSovereign {
  proposal: 'mine' | 'theirs' | null;
}
export interface PortBrief {
  banner: FactionBanner | null;
  charter: string | null;
  ally: boolean;
  excluded: boolean;
  neutralGround: boolean;
  sanctuary: boolean;
  policies: LandingMode[];
  free: Record<HullSize, boolean> | null;
  guestParking: boolean;
  /** Sizes with a free place in a room open to guests. Null without parking. */
  guestPlaces: Record<HullSize, boolean> | null;
  mayInstall: boolean;
  combatGrant: boolean;
  /** The pending hails that this card may name (DESIGN_SYSTEM_APP §14.214). `world`
   * concerns its owner: `said` means that the faction place says it already. */
  hail: { world: 'open' | 'waiting' | 'said'; faction: boolean };
}

export interface HailSummary {
  hails: number;
  invitations: number;
  banner: FactionBanner | null;
}

export type AccessOrder =
  | { kind: 'permit'; guestId: string; settings: WorldPermits }
  | { kind: 'facilities'; settings: FacilityPolicy }
  | { kind: 'warehouse'; id: string; accepts: boolean }
  | { kind: 'port'; id: string; mode: LandingMode; allyReserved: number; selfReserved?: number; dwellHours?: number }
  | { kind: 'gate'; id: string; private: boolean; allowed: string[] };

export type DiplomaticOrder =
  | { kind: 'hail'; target: HailKind; id: string }
  | { kind: 'dismiss'; id: string }
  | { kind: 'open'; bodyId: string; name: string }
  | { kind: 'table'; id: string; action: TableAction; guestId?: string }
  | { kind: 'speak'; id: string; body: string }
  | { kind: 'found'; seatId: string; charter: FactionIdentity }
  | { kind: 'charter'; id: string; text: string }
  | { kind: 'faction'; id: string; action: FactionAction; target?: string; phase?: 'draft'|'active'; fuel?: FuelSignature }
  | { kind: 'share'; guestId: string; bodyId: string; source: ShareKind }
  | { kind: 'revoke'; id: string }
  | { kind: 'report'; guestId: string; targetId: string;
      terms?: { portId: string; resource: ResourceId; tons: number } }
  | { kind: 'settle'; id: string; action: 'withdraw' | 'buy' | 'decline'; shipId?: string; fuel?: FuelSignature }
  | { kind: 'hostility'; peerId: string; action: 'war' | 'propose' | 'accept' | 'refuse' }
  | { kind: 'access'; bodyId: string; order: AccessOrder };
