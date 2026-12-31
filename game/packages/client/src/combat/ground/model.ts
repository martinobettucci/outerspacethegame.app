/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import {
  BPS_BASE, LANDING_SEATS, TRADES, emptyParty, percentSign, rollSize,
  type GroundContact, type GroundDesk, type GroundOrder, type GroundReading, type Trade, type TradeTargets,
} from '@atg/shared';
import type { Proposal } from './orders';
import { routeValue } from '../../i18n/issuedNames';
import type { Language } from '../../i18n/terms';

export type Home = GroundDesk['worlds'][number];
export type Carrier = GroundDesk['carriers'][number];
export type Site = GroundReading['contacts'][number];
export type Subject = Home | GroundReading;
export type Selection = { kind: 'ship' | 'world' | 'operation'; id: string };
export type Counts = Record<Trade,string>;
export const activeFront = (front: GroundReading) => front.phase === 'descent' || front.phase === 'fighting';
export const forNextAssault = (desk:GroundDesk, body:string) => desk.operations.some(f =>
  f.bodyId===body && f.side==='defence' && (f.phase==='fighting' || (f.phase==='descent' && f.callPending)));
export const pendingTerms = (front: GroundReading) => front.leaflet && 'dueAt' in front.leaflet ? front.leaflet : undefined;
export const openAttack = (front: GroundReading) => front.side === 'attack' && front.phase === 'fighting'
  && (!front.leaflet || front.leaflet.phase === 'ready');

export const controlText = (value: number, lang: Language) =>
  routeValue(value * 100 / BPS_BASE,lang) + percentSign(lang);

export const callEntry = (call: TradeTargets): Counts =>
  Object.fromEntries(TRADES.map(k => [k, String(call[k])])) as Counts;

export const validCount = (value: string) => /^\d+$/.test(value) && Number(value) <= 2147483647;
export function parseCall(counts: Counts): TradeTargets | undefined {
  if (!TRADES.every(k => validCount(counts[k]))) return;
  return Object.fromEntries(TRADES.map(k => [k,Number(counts[k])])) as TradeTargets;
}

export function loadProblem(call: TradeTargets, capacity: number, home: Home, relief: boolean) {
  const size = rollSize(call);
  if (home.portLimit == null) return 'port';
  if (!size) return 'empty';
  if (TRADES.some(k => call[k] > home.available[k])) return 'trade';
  if (size > capacity) return 'space';
  if (size > home.portLimit) return 'reserve';
  if (!relief && size < LANDING_SEATS.s) return 'minimum';
}

export const toggleSite = (priority: string[], id: string) =>
  priority.includes(id) ? priority.filter(key => key !== id) : [...priority,id];

export function moveSite(priority: string[], id: string, step: -1 | 1) {
  const index = priority.indexOf(id);
  if (index < 0 || !priority[index + step]) return priority;
  const next = priority.slice();
  next.splice(index,1);
  next.splice(index + step,0,id);
  return next;
}

export const canName = (priority: readonly string[], contacts: readonly GroundContact[]) =>
  priority.length <= 500 && new Set(priority).size === priority.length &&
  priority.every(id => contacts.some(c => c.id === id));

/** Keep only the entry in bridge memory. A refreshed reading is never the
 * source of a new signature until the captain takes it into account. */
export interface Entry {
  counts: Counts;
  priority: string[];
  basis: string;
  leaflet?: GroundOrder['leaflet'];
  actorId?: string;
  operationId?: string;
}
export function blankEntry(): Entry {
  return { counts:callEntry(emptyParty().trades), priority:[], basis:'' };
}

/** A standing change before touchdown and consumption of a waiting call
 * can both change the meaning of the form without changing its version. */
function basis(subject: Subject) {
  const order = subject.instructions;
  return JSON.stringify([
    subject.bodyId, subject.version, order?.priority, order?.leaflet, order && TRADES.map(k => order.call[k]),
    ...('side' in subject ? [subject.id,subject.side,subject.phase,subject.callPending] : []),
  ]);
}

export function editOrder(subject: Subject): Entry {
  const front = 'side' in subject ? subject : undefined;
  const spent = front?.phase === 'fighting' && !front.callPending;
  return {
    counts:callEntry(!spent && subject.instructions ? subject.instructions.call : emptyParty().trades),
    priority:[...(front?.priority ?? subject.instructions?.priority ?? [])],
    basis:basis(subject),
  };
}

export const overtaken = (subject: Subject, entry: Entry) => entry.basis !== basis(subject);
export const reuse = (subject: Subject, entry: Entry): Entry => ({ ...entry, basis:basis(subject) });

export function issueOrder(subject: Subject, entry: Entry): Proposal | undefined {
  const { version, instructions } = subject;
  const { priority } = entry;
  if (overtaken(subject,entry) || !canName(priority,subject.contacts)) return;
  if ('side' in subject) {
    if (!activeFront(subject) || pendingTerms(subject)) return;
    if (subject.side === 'defence' && subject.callPending == null) return;
    if (subject.side === 'attack') {
      if (!subject.contacts.length) return;
      return { action:'priorities', operationId:subject.id, version, priority };
    }
  }
  const call = parseCall(entry.counts);
  if (!instructions || !call) return;
  const next = { ...instructions, call, priority };
  return 'side' in subject
    ? { action:'defend', operationId:subject.id, version, instructions:next }
    : { action:'standing', bodyId:subject.bodyId, version,
      instructions:{...next,leaflet:entry.leaflet ?? instructions.leaflet} };
}

/** Decimals of a tonne that keep two readings apart, from the kilogram. */
export function digitsApart(before: number, after: number) {
  let digits = 3;
  while (digits < 9 && Math.round(before*10**digits) === Math.round(after*10**digits)) digits++;
  return digits;
}
