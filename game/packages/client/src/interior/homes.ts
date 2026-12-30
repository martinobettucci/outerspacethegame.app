/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/MANUAL_PLAN.md §10.166 */
import {
  AGE_KEYS, apportionPeoples, FEED_DAYS, FOODS, HOME_RESIDENTS, hasLivingResidents, homeCrewSize, mealDays, mealsOf, PEOPLES, residentTotals,
  type FoodStock, type People, type Pyramid, type Residents,
} from '@atg/shared';
import { dayShare } from '../scenes/three/sky/skyLook';
import type { RoomState } from './roomPlan';

export type Age = keyof Pyramid;
export interface Resident { people: People; age: Age }
export type DayPart = 'morning' | 'work' | 'evening' | 'night';
export type HomeState = 'works' | 'repair' | 'closed' | 'lived';
export type Vital = 'food' | 'water';
/** What the homes show, apart from their objects. Counts are a sample; the true ones are on the signs. */
export interface HomeFacts {
  state: HomeState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  residents: Resident[];
  /** Everybody who lives in this world. */
  count: number;
  /** Adults of the sample who are at work outside. */
  out: number;
  /** People who serve the building, apart from the residents. */
  staff: number;
  part: DayPart;
  /** The census includes humans or Vess, even outside the sample. */
  living: boolean;
  /** Taken cradles. */
  cradles: number;
  /** From 0 to 1. */
  daylight: number; food: number; water: number;
  short: Vital[];
}

/** First hour of each part of a day. [TUNE] */
const HOURS: readonly (readonly [number, DayPart])[] = [[22, 'night'], [17, 'evening'], [8, 'work'], [5.5, 'morning'], [0, 'night']];
export const partOfDay = (hour: number): DayPart => HOURS.find(([from]) => hour >= from)?.[1] ?? 'night';
/** Share of the daylight under which lamps are lit whatever the hour. [TUNE] */
export const DARK = 0.25;
/** One shift in three is at home during the work hours. [TUNE] */
const AT_WORK = 2 / 3;
/** The smallest part of a count: one inhabitant. */
const ONE = 0.001;

/** The hour in tenths and the height of the sun in fiftieths: between two steps nothing in the house would change. */
export const skyStep = (hour: number, height: number) => JSON.stringify([Math.floor(hour * 10) / 10, Math.round(height * 50) / 50]);
export function skyOf(step: string): RoomState['sky'] {
  if (!step) return undefined;
  const [hour, height] = JSON.parse(step) as [number, number];
  return { hour, height };
}

/** The residents who are drawn: a place for each age that exists, then the largest remainders. */
export function sampleOf(counts: Residents, level: number): Resident[] {
  const totals = residentTotals(counts), all = AGE_KEYS.reduce((n, age) => n + totals[age], 0), present = AGE_KEYS.filter((age) => totals[age] >= ONE);
  const places = Math.min(HOME_RESIDENTS[Math.min(3, Math.max(1, level)) - 1]!, Math.max(present.length, Math.round(all)));
  const taken: Pyramid = { children: 0, actives: 0, seniors: 0 };
  const due = present.map((age) => ({ age, share: (places * totals[age]) / all }));
  for (const { age, share } of due) taken[age] = Math.max(1, Math.floor(share));
  const drawn = () => AGE_KEYS.reduce((n, age) => n + taken[age], 0);
  // The place given to a small age comes from the one that has the most to spare.
  const next = (sign: 1 | -1) => due.filter(({ age }) => sign > 0 || taken[age] > 1).sort((a, b) => sign * ((b.share - taken[b.age]) - (a.share - taken[a.age])))[0]!.age;
  while (present.length && drawn() < places) taken[next(1)]++;
  while (present.length && drawn() > places) taken[next(-1)]--;
  const by = apportionPeoples(counts, taken);
  return AGE_KEYS.flatMap((age) => PEOPLES.flatMap((people) => Array.from({ length: by[people][age] }, () => ({ people, age }))));
}

const cradlesOf = (births: number) => (births <= 0 ? 0 : births < 1 ? 1 : births < 3 ? 2 : 3); // [TUNE]

export function homesFacts({ building: b, planet: w, sky }: RoomState, crew: number): HomeFacts {
  const { condition } = b, closed = !!condition?.abandoned || condition?.hp === 0 || w.hibernation?.mode === 'sealed';
  const works = !!b.works || b.status === 'constructing' || b.status === 'demolishing';
  const state: HomeState = closed ? 'closed' : works ? 'works' : condition?.repairDueAt != null ? 'repair' : 'lived';
  const part = sky ? partOfDay(sky.hour) : 'work', counts = w.peoples?.counts, needs = w.peoples?.needs;
  const residents = closed || !counts || !w.population ? [] : sampleOf(counts, b.level);
  const actives = residents.filter((r) => r.age === 'actives').length, held = (r: string) => Math.max(0, w.stock?.[r]?.amount ?? 0);
  // Somebody stays at home as soon as there are two adults.
  const out = part === 'work' ? Math.min(Math.max(0, actives - 1), Math.round(actives * (w.demographics?.employmentRate ?? 0) * AT_WORK)) : 0;
  const foods: FoodStock = Object.fromEntries(FOODS.map((food) => [food, held(food)])), stored = FOODS.reduce((n, food) => n + foods[food]!, 0);
  const share = (days: number) => Math.min(1, Math.max(0, days / FEED_DAYS)), eats = needs ? mealsOf(needs.meals) : 0;
  const living = !!counts && hasLivingResidents(w.ageForecast?.points[0]?.residents ?? w.shift?.world?.residents ?? counts);
  const short = living && residents.length ? (['food', 'water'] as const).filter((x) => w.clockDeadlines?.[x] != null || w.survivalForecasts?.[x]?.state === 'countdown'
    || (x === 'food' && eats > ONE && mealsOf(w.peoples!.table.served) < eats * 0.995)) : [];
  return {
    state, residents, living, count: w.population ?? 0, out, part, short,
    damaged: state !== 'repair' && !closed && condition?.hp !== undefined && condition.maxHp !== undefined && condition.hp < condition.maxHp,
    staff: homeCrewSize(crew, b.level),
    cradles: closed || !living ? 0 : cradlesOf(w.demographics?.birthsPerDay ?? 0),
    daylight: sky ? dayShare(sky.height) : 1,
    food: eats > 0 ? share(mealDays(foods, needs!.meals)) : Number(stored > 0),
    water: needs?.water ? share(held('water') / needs.water) : Number(held('water') > 0),
  };
}
