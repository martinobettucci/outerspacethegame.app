/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 */
/** What the inside of a clinic shows, read from what its owner already sees. */
import { FEED_DAYS, hasFullMedicineSupply, MEDICINE_RESOURCES, NEW_TEAM_LOSS, serviceRate, type ResourceId } from '@atg/shared';
import type { Age } from './homes';
import type { RoomState } from './roomPlan';
import type { TelescopeFacts } from './telescope';

export type ClinicState = 'works' | 'repair' | 'closed' | 'unstaffed' | 'missing' | 'short' | 'running';
export type CarePlace = 'consult' | 'bed' | 'seat';
/** Somebody ill. `n` is the number of their seat or bed, from the left. */
export interface Patient { place: CarePlace; n: number; people: 'human' | 'vess'; age: Age }
export interface ClinicFacts {
  state: ClinicState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** The service of the building, from 0 to 1, as its panel gives it. */
  share: number;
  /** One for each bed of the level. A short crew closes the first ones. */
  beds: { open: boolean }[];
  /** A sample, never a count. */
  patients: Patient[];
  /** The three medicines, in the order in which the residents use them. */
  shelves: { resource: ResourceId; share: number; short: boolean }[];
  /** The light of the hour, and what falls from the sky: the forecourt is outdoors. */
  outside: TelescopeFacts['outside'];
}

/** Seats of the reception, the same at every level. */
export const SEATS = 4;
const step = (level: number) => Math.min(3, Math.max(1, level));
/** The second level brings the recovery dome and its two beds. */
export const bedCount = (level: number) => [2, 4, 4][step(level) - 1]!;
/** Illness that fills every place of the clinic. [TUNE] */
export const FULL_WARD = 0.4;
/** Half of the smallest figure that the statistics show. */
const SEEN = 0.0005;
/** A stock or a service this close to its limit is there. */
const DUST = 1e-6;
/** What a whole crew gives at least, also on its first day together: no bed closes above it. */
export const WHOLE_CREW = serviceRate(1 - NEW_TEAM_LOSS, 1);
const part = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));
/** Whether the one of rank `k` belongs to a share of `eighths`: evenly spread. */
const falls = (k: number, eighths: number) => (k * eighths + 4) % 8 < eighths;
const eighths = (some: number, all: number) => (some <= 0 ? 0 : Math.min(8, Math.max(1, Math.round((8 * some) / all))));

/** Who is ill: Humans and Vess in their proportion. An adult first, then the child who came with them. */
function sample({ planet: w }: RoomState, beds: ClinicFacts['beds'], waits: boolean): Patient[] {
  const illness = w.illness ?? 0, counts = w.peoples?.counts;
  if (illness < SEEN || !counts) return [];
  const { human, vess } = counts, grown = (p: typeof human) => p.actives + p.seniors, adults = grown(human) + grown(vess), all = adults + human.children + vess.children;
  if (adults < 1) return [];
  const free = beds.flatMap(({ open }, i) => (open ? [i + 1] : [])), seats = Array.from({ length: SEATS }, (_, i) => i + 1);
  const seat = (n: number) => ({ place: 'seat', n }) as const, bed = (n: number) => ({ place: 'bed', n }) as const, consult = { place: 'consult', n: 1 } as const;
  // Without medicine they wait first. Otherwise the beds and the seats fill side by side.
  const places = waits ? [...seats.map(seat), consult, ...free.map(bed)]
    : [consult, ...Array.from({ length: SEATS }, (_, i) => [...(free[i] ? [bed(free[i]!)] : []), seat(seats[i]!)]).flat()];
  const count = Math.min(places.length, Math.floor(all), Math.max(1, Math.ceil((1 + SEATS + beds.length) * part(illness / FULL_WARD))));
  const ofVess = eighths(grown(vess), adults), young = eighths(human.children + vess.children, all);
  const patients: Patient[] = [];
  let k = 0;
  for (const at of places.slice(0, count)) {
    const by = at.place === 'seat' && at.n % 2 === 0 ? patients.find((p) => p.place === 'seat' && p.n === at.n - 1) : undefined;
    // The first pair of seats, then the second one on a young world.
    if (by && counts[by.people].children >= 1 && young >= (at.n === 2 ? 1 : 4)) { patients.push({ ...at, people: by.people, age: 'children' }); continue; }
    const people = falls(k, ofVess) ? 'vess' : 'human', p = counts[people];
    patients.push({ ...at, people, age: p.actives < 1 || (p.seniors >= 1 && falls(k + 1, eighths(p.seniors, grown(p)))) ? 'seniors' : 'actives' });
    k++;
  }
  return patients;
}

/** `open` and `crew` come from the shift that every room reads the same way. */
export function clinicFacts(state: RoomState, open: boolean, crew: number): ClinicFacts {
  const { building: b, planet: w, outside } = state, served = open && crew > 0, rate = served ? part(b.service?.rate ?? 1) : 0, share = rate > 1 - DUST ? 1 : rate;
  const need = w.peoples?.needs?.medicine ?? 0, held = (r: ResourceId) => Math.max(0, w.stock?.[r]?.amount ?? 0);
  // The residents use these goods, not the clinic. What is made here may cover them without any stock.
  const used = MEDICINE_RESOURCES.reduce((n, r) => n + (w.ledger?.[r]?.used ?? []).reduce((m, l) => m + (l.source.kind === 'people' ? l.tPerDay : 0), 0), 0);
  const covered = MEDICINE_RESOURCES.some((r) => held(r) > DUST) || hasFullMedicineSupply(used, need), short = served && !covered;
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing', all = bedCount(b.level);
  const facts: ClinicState = works ? 'works' : b.condition?.repairDueAt != null ? 'repair' : !open ? 'closed' : !crew ? 'unstaffed' : short ? 'missing' : share < WHOLE_CREW - DUST ? 'short' : 'running';
  const serving = served && share < WHOLE_CREW - DUST ? Math.max(1, Math.floor(all * share + DUST)) : all;
  const beds = Array.from({ length: all }, (_, i) => ({ open: i >= all - serving })), { hp, maxHp } = b.condition ?? {};
  return {
    state: facts, share, beds, outside: outside ?? { daylight: 1, fall: null }, patients: served ? sample(state, beds, short) : [],
    damaged: facts !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    shelves: MEDICINE_RESOURCES.map((resource) => ({ resource, share: need > DUST ? part(held(resource) / (need * FEED_DAYS)) : Number(held(resource) > DUST), short })),
  };
}
