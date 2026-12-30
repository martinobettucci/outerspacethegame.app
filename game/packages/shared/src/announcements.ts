/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.203 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
import { validExchangeQuantity } from './exchange.js';
import { GEAR } from './items.js';
import { ALL_RESOURCE_IDS } from './resources.js';
import { ALL_UNIT_KEYS, UNITS, type UnitKey } from './units.js';

/** [TUNE] Lifetimes count whole real days, including a paused universe. */
export const ANNOUNCEMENT_DAYS = [1, 3, 7] as const;
export const ANNOUNCEMENT_LIMIT = 5;
export const ANNOUNCEMENT_PAGE = 20;
export const ANNOUNCEMENT_KINDS = ['looking', 'offering'] as const;
export const ANNOUNCEMENT_FAMILIES = ['resource', 'item', 'accessory', 'part', 'schema', 'vehicle'] as const;
export type AnnouncementFamily = typeof ANNOUNCEMENT_FAMILIES[number];
export type AnnouncementKind = typeof ANNOUNCEMENT_KINDS[number];
export type AnnouncementGood =
  | { key: string; family: Exclude<AnnouncementFamily, 'vehicle'> }
  | { key: string; family: 'vehicle'; unit: UnitKey; level: number };

/** A plan is freight too. Classify it before the other loose items.
 * A packed unit names its type and real level, never an inventory instance. */
export const ANNOUNCEMENT_GOODS: readonly AnnouncementGood[] = [
  ...ALL_RESOURCE_IDS.map((key): AnnouncementGood => ({ key, family: 'resource' })),
  ...Object.values(GEAR).map((g): AnnouncementGood => ({
    key: g.key,
    family: g.design ? 'schema' : g.freightOnly ? 'item' : g.kind === 'upgrade' ? 'part' : 'accessory',
  })),
  ...ALL_UNIT_KEYS.flatMap(unit => Array.from({ length: UNITS[unit].levels }, (_, i): AnnouncementGood => ({
    key: unit + ':' + (i + 1), family: 'vehicle', unit, level: i + 1,
  }))),
];
const catalogue = new Map(ANNOUNCEMENT_GOODS.map(g => [g.key, g]));
export const announcementGood = (key: string) => catalogue.get(key);

export function validAnnouncementAmount(key: string, amount: number): boolean {
  const good = announcementGood(key);
  return !!good && validExchangeQuantity(amount) && (good.family === 'resource' || Number.isInteger(amount));
}

interface Terms {
  kind: AnnouncementKind;
  good: string;
  /** Tonnes for a resource, whole pieces otherwise. */
  amount: number;
}
export interface AnnouncementDraft extends Terms {
  days: typeof ANNOUNCEMENT_DAYS[number];
}
export interface AnnouncementQuote extends Terms {
  author: string;
  expiresAt: string;
}
export interface Announcement extends AnnouncementQuote {
  id: string;
  own: boolean;
  faction: { name: string; tag: string } | null;
  /** A hail of the reader to this author awaits their reply (DESIGN_SYSTEM_APP §14.214). */
  hailAwaits?: true;
}
export interface AnnouncementFilters {
  kind?: AnnouncementKind;
  good?: string;
  family?: AnnouncementFamily;
  known?: boolean;
  reachable?: boolean;
  mine?: boolean;
  before?: string;
}
export interface AnnouncementPage {
  serverTime: string;
  open: number;
  entries: Announcement[];
  before?: string;
}
