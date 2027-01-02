/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * Pure rules of the landing berths: which transports may settle, what they add
 * up to, and whether a reviewed order may still be sent. No React, no DOM.
 */

export type Pyramid = { children: number; actives: number; seniors: number };
export type Manifest = { shipId: string; manifest: Pyramid };
import type { Residents } from '@atg/shared';

export type Tender = { id: string; name: string; settlerManifest: Pyramid; settlerPeoples?: Residents };

export const COHORTS = ['children', 'actives', 'seniors'] as const satisfies readonly (keyof Pyramid)[];

/** Live readings the plan is computed from. */
export interface Survey {
  main: string;
  world: string;
  ships: readonly Tender[];
  minimum: number;
  /** `null` means the atmosphere is breathable. */
  oxygenKg: number | null;
  /** Adult rations of air. The ships tell which peoples they carry. */
  weighted: (people: Pyramid, aboard: readonly Tender[]) => number;
  dailyOxygenPerHeadKg: number;
}

export type Fault =
  | 'world-missing'
  | 'roster-unreadable'
  | 'duplicate-ship'
  | 'main-missing'
  | 'main-empty'
  | 'companion-missing'
  | 'minimum-unreadable'
  | 'oxygen-unreadable';

export type Reading<T> = { ok: true; value: T } | { ok: false; fault: Fault };

export interface Roster {
  lead: Tender;
  /** Other hulls with people aboard, in the order received. */
  companions: readonly Tender[];
}

export type Air =
  | { kind: 'breathable' }
  | { kind: 'stocked'; surfaceKg: number; needKg: number; missingKg: number };

export interface LandingPlan {
  /** Main hull first. */
  aboard: readonly Tender[];
  totals: Pyramid;
  people: number;
  minimum: number;
  missingPeople: number;
  air: Air;
  ready: boolean;
  /** Identity of everything the player approves during the review. */
  fingerprint: string;
}

export type Notice = 'changed' | 'departed' | 'cancelled' | 'sent' | 'failed';

/** Player-owned state. `authorized` holds the fingerprint under review. */
export interface Desk {
  selected: readonly string[];
  authorized: string | null;
  notice: Notice | null;
}

export interface Standing {
  desk: Desk;
  roster: Reading<Roster>;
  plan: Reading<LandingPlan>;
}

export const EMPTY_DESK: Desk = { selected: [], authorized: null, notice: null };

const reject = (fault: Fault): { ok: false; fault: Fault } => ({ ok: false, fault });

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

function isPyramid(value: unknown): value is Pyramid {
  if (typeof value !== 'object' || value === null) return false;
  const { children, actives, seniors } = value as Partial<Record<keyof Pyramid, unknown>>;
  return isCount(children) && isCount(actives) && isCount(seniors);
}

function isTender(value: unknown): value is Tender {
  if (typeof value !== 'object' || value === null) return false;
  const { id, name, settlerManifest } = value as Partial<Record<keyof Tender, unknown>>;
  return isText(id) && isText(name) && isPyramid(settlerManifest);
}

export const headcount = (people: Pyramid): number => people.children + people.actives + people.seniors;

export const idTail = (id: string): string => id.slice(-6);

/** One unreadable or duplicated hull rejects the whole roster: identity is then unsafe. */
export function readRoster(ships: readonly Tender[], main: string): Reading<Roster> {
  const entries: unknown = ships;
  if (!Array.isArray(entries)) return reject('roster-unreadable');

  const seen = new Set<string>();
  const companions: Tender[] = [];
  let lead: Tender | undefined;

  for (const entry of entries as readonly unknown[]) {
    if (!isTender(entry)) return reject('roster-unreadable');
    if (seen.has(entry.id)) return reject('duplicate-ship');
    seen.add(entry.id);
    if (entry.id === main) lead = entry;
    else if (headcount(entry.settlerManifest) > 0) companions.push(entry);
  }

  if (lead === undefined) return reject('main-missing');
  if (headcount(lead.settlerManifest) === 0) return reject('main-empty');
  return { ok: true, value: { lead, companions } };
}

function readAir(survey: Survey, totals: Pyramid, aboard: readonly Tender[]): Reading<Air> {
  const { oxygenKg, dailyOxygenPerHeadKg, weighted } = survey;
  if (oxygenKg === null) return { ok: true, value: { kind: 'breathable' } };
  if (!isAmount(oxygenKg) || !isAmount(dailyOxygenPerHeadKg)) return reject('oxygen-unreadable');

  let load: unknown;
  try {
    load = weighted({ ...totals }, aboard);
  } catch {
    return reject('oxygen-unreadable');
  }
  if (!isAmount(load)) return reject('oxygen-unreadable');

  const needKg = load * dailyOxygenPerHeadKg;
  if (!isAmount(needKg)) return reject('oxygen-unreadable');
  return {
    ok: true,
    value: { kind: 'stocked', surfaceKg: oxygenKg, needKg, missingKg: Math.max(0, needKg - oxygenKg) },
  };
}

/**
 * The surface stock is left out on purpose: it ticks, and must not close a
 * review while it still covers the need. Hull order in the roster is left out too.
 */
function fingerprintOf(survey: Survey, aboard: readonly Tender[], air: Air): string {
  const hulls = aboard
    .map(({ id, name, settlerManifest: { children, actives, seniors } }) => ({
      id,
      line: [id, name, children, actives, seniors],
    }))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map(({ line }) => line);
  const need = air.kind === 'breathable' ? null : air.needKg;
  return JSON.stringify([survey.world, survey.main, survey.minimum, need, hulls]);
}

function draft(survey: Survey, roster: Roster, selected: readonly string[]): Reading<LandingPlan> {
  if (!isText(survey.world)) return reject('world-missing');
  if (!isAmount(survey.minimum)) return reject('minimum-unreadable');

  const wanted = new Set(selected);
  const chosen = roster.companions.filter((ship) => wanted.has(ship.id));
  if (chosen.length !== wanted.size) return reject('companion-missing');

  const aboard = [roster.lead, ...chosen];
  const totals: Pyramid = { children: 0, actives: 0, seniors: 0 };
  for (const ship of aboard) {
    for (const cohort of COHORTS) totals[cohort] += ship.settlerManifest[cohort];
  }
  const people = headcount(totals);
  if (!Number.isSafeInteger(people)) return reject('roster-unreadable');

  const air = readAir(survey, totals, aboard);
  if (!air.ok) return air;

  const enoughAir = air.value.kind === 'breathable' || air.value.surfaceKg >= air.value.needKg;
  return {
    ok: true,
    value: {
      aboard,
      totals,
      people,
      minimum: survey.minimum,
      missingPeople: Math.max(0, Math.ceil(survey.minimum - people)),
      air: air.value,
      ready: people >= survey.minimum && enoughAir,
      fingerprint: fingerprintOf(survey, aboard, air.value),
    },
  };
}

/** Strict plan: a selected hull that is absent, empty or the main one is rejected. */
export function planLanding(survey: Survey, selected: readonly string[]): Reading<LandingPlan> {
  const roster = readRoster(survey.ships, survey.main);
  return roster.ok ? draft(survey, roster.value, selected) : roster;
}

/**
 * Confronts the player's state with the live readings. Returns the very same
 * `desk` when nothing has to change, so repaints with equal values are inert.
 * A broken review is erased, hence never revived if the old values come back.
 */
export function reconcile(desk: Desk, survey: Survey): Standing {
  const roster = readRoster(survey.ships, survey.main);
  let next = desk;

  if (roster.ok) {
    const docked = new Set(roster.value.companions.map((ship) => ship.id));
    const kept = desk.selected.filter((id) => docked.has(id));
    if (kept.length !== desk.selected.length) {
      // After a sent order, hulls emptying is the expected outcome.
      const notice = desk.notice === 'sent' ? 'sent' : 'departed';
      next = { selected: kept, authorized: null, notice };
    }
  }

  const plan = roster.ok ? draft(survey, roster.value, next.selected) : roster;
  if (next.authorized !== null) {
    const holds = plan.ok && plan.value.ready && plan.value.fingerprint === next.authorized;
    if (!holds) next = { ...next, authorized: null, notice: 'changed' };
  }
  return { desk: next, roster, plan };
}

/** Selects or releases one companion. Any real change closes the review. */
export function setAboard(desk: Desk, shipId: string, aboard: boolean): Desk {
  if (desk.selected.includes(shipId) === aboard) return desk;
  return {
    selected: aboard ? [...desk.selected, shipId] : desk.selected.filter((id) => id !== shipId),
    authorized: null,
    notice: desk.authorized === null ? null : 'changed',
  };
}

/** First phase: records what the player is about to approve. Sends nothing. */
export function openReview(desk: Desk, survey: Survey): Desk {
  const standing = reconcile(desk, survey);
  if (!standing.plan.ok || !standing.plan.value.ready) return standing.desk;
  return { ...standing.desk, authorized: standing.plan.value.fingerprint, notice: null };
}

export const closeReview = (desk: Desk, notice: Notice): Desk => ({ ...desk, authorized: null, notice });

/**
 * Second phase: yields the order only if the live readings still match the
 * review. Manifests are copies, so later cache mutations cannot alter them.
 */
export function release(desk: Desk, survey: Survey): { desk: Desk; manifests: Manifest[] | null } {
  const standing = reconcile(desk, survey);
  if (standing.desk.authorized === null || !standing.plan.ok) {
    return { desk: standing.desk, manifests: null };
  }
  return {
    desk: closeReview(standing.desk, 'sent'),
    manifests: standing.plan.value.aboard.map(
      ({ id, settlerManifest: { children, actives, seniors } }) => ({
        shipId: id,
        manifest: { children, actives, seniors },
      }),
    ),
  };
}
