/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/ANIMATION.md §18 */
import type { DayPart, HomeFacts, Resident } from '../../../interior/homes';
import { faces } from './crew';
import {
  BUNK, bedsAt, CHESTS, CHILD_STEP, CRADLES, feetOf, FLIGHTS, FLOORS, KITCHEN, LANE, LAUNDRY, LIFT_AT, LINEN, PLAY, PLANTER, PLANTERS, RUN, SEAT, SEATS, seatsAt,
  SERVICES, stairsOf, TABLE, VISITS, type Bed, type Group, type SeatAt,
} from './homesPlan';
import { BUILD } from './homeTools';
import { tallOf, type Role } from './people';
import { dice, type Stop } from './rounds';
import type { Post } from './tools';
import type { Shift, Walker } from './traffic';

/** Who is where in the house at one part of the day. Residents first take the place of their age,
 * then any free one: nobody of the sample is ever left out. Ways never cross, so nobody waits. */
export interface Sitter { role: Role; seat: SeatAt; /** Eats at the table, builds or draws. */ does: 'eats' | 'builds' | 'draws' | 'rests'; /** Name of the thing under their hands. */ uses?: string; feet: { x: number; y: number; z: number } }
export interface Sleeper { role: Role; bed: Bed }
export type HomeTool = { id: string; kind: 'ladle' | 'can'; post: Post };
export interface Household { shift: Shift; roles: Role[]; sitters: Sitter[]; sleepers: Sleeper[]; tools: HomeTool[]; /** Whose way goes through the lift: their place in the shift. */ rider?: number }

const BACK = Math.PI;
const CHILD: Role['age'] = 'children';
/** A long time: whoever sits for good never gets up. */
const STAY = 60;

/** Down on a seat: from its front, backwards, and up again the same way. */
function visit(s: SeatAt, size: number, rest: number, room = 0.4): Stop[] {
  const at = feetOf(s, size), y = FLOORS[s.floor], ahead = { x: at.x + Math.sin(s.face) * room, z: at.z + Math.cos(s.face) * room, y, face: s.face };
  return [{ ...ahead, keep: true, pace: 0.5 }, { ...at, y, face: s.face, deed: 'sit', rest, seat: { y: SEAT[s.kind] }, pace: 0.5, keep: true }, { ...ahead }];
}
/** Somebody who works at a wall comes to it from the front and steps back. */
const toWall = (x: number, z: number, y: number, more: Partial<Stop>): Stop[] => [{ x, z: z + 0.42, y, pace: 0.6, exact: true }, { x, z, y, face: BACK, pace: 0.6, keep: true, exact: true, ...more }, { x, z: z + 0.42, y, exact: true }];
const up = (id: string) => { const f = FLIGHTS.find((o) => o.id === id)!, y = FLOORS[f.floor], h = FLOORS[f.floor + 1 as 1 | 2]; return { low: { x: f.x, z: LANE.z, y, pace: 0.6 }, high: { x: f.x - RUN, z: LANE.z, y: h, pace: 0.6 }, foot: { x: f.x + 0.8, z: LANE.z, y }, head: { x: f.x - RUN - 0.7, z: LANE.z, y: h }, stairs: stairsOf(f) }; };
/** One flight for one person: what they do at its foot, then at its head. */
function climber(id: string, size: number, below: Stop[], above: Stop[], late: number): Walker {
  const { low, high, foot, head, stairs } = up(id), k = Math.min(1, size), pace = 0.6 * k;
  // Short legs climb more slowly, and come to the first step at the pace of the climb.
  return { stops: [{ ...foot, pace }, { ...low, pace }, { ...high, pace: 0.7 * k }, head, ...above, { ...head, pace: 0.9 * k }, { ...high, pace }, { ...low, pace: 0.7 * k }, ...below], pace: 0.9 * k, late, stairs };
}
const stay = (x: number, z: number, y: number, face: number, rest: number, more: Partial<Stop> = {}): Stop => ({ x, z, y, face, rest, ...more });

/** Whoever comes and goes, each on ways of their own. */
const MOVERS: Record<string, { level: number; walk: (role: Role, roll: () => number) => Walker }> = {
  one: { level: 1, walk: (r, roll) => climber('one', tallOf(r), [
    { x: 12.35, z: -4.2 }, { x: 11.72, z: -3.4 }, { x: 11.66, z: -2.5 }, { x: 11.25, z: -1.75 }, ...(r.age === CHILD ? [stay(10.6, -2.2, 0, -1.2, 9)] : visit(VISITS.circle, tallOf(r), 20 + roll() * 6, 0.15)), { x: 11.25, z: -1.75 }, { x: 11.66, z: -2.5 }, { x: 11.72, z: -3.4 }, { x: 12.35, z: -4.2 },
  ], [{ x: 5.3, z: -5.25, y: FLOORS[1] }, ...toWall(CHESTS[0].x, -6.04, FLOORS[1], { rest: 7 + roll() * 4, ...(r.age === CHILD ? {} : { deed: 'work', touch: { y: 0.92, z: 0.34, wide: 0.17, flat: true } }) }), { x: 5.3, z: -5.25, y: FLOORS[1] }], roll() * 60) },
  two: { level: 1, walk: (r, roll) => climber('two', tallOf(r), [stay(CHESTS[1].x, -5.7, FLOORS[1], BACK, 6 + roll() * 4), { x: 15.95, z: -5.15, y: FLOORS[1] }],
    [{ x: 8.75, z: -4.6, y: FLOORS[2] }, stay(8.75, -2.75, FLOORS[2], 0.15, 11 + roll() * 6), { x: 8.75, z: -4.6, y: FLOORS[2] }], roll() * 40) },
  lift: { level: 1, walk: (r, roll) => {
    const size = tallOf(r), f = FLOORS[1], { x, z, wait } = LIFT_AT, ride = (from: number, to: number): Stop[] => [stay(x, wait, from, BACK, 2, { pace: 0.7 }), stay(x, z, from, 0, 2.4, { pace: 0.8 }), stay(x, z, to, 0, 1.8, { pace: 0.7 }), { x, z: wait, y: to }];
    return { lift: true, pace: 0.75, late: roll() * 60, stops: [
      ...(r.age === CHILD ? [stay(14.7, -1.9, 0, 0.3, 12)] : visit(VISITS.corner, size, 26 + roll() * 8)), { x: 14.5, z: -1.75 }, { x: 14.1, z: -4.2 }, { x: 13, z: -6.2 }, ...ride(0, f),
      { x: 10.4, z: -6.75, y: f }, ...(r.age === CHILD ? [stay(9.3, -7.3, f, 0, 9)] : [stay(9.3, -6.9, f, 0, 0.9, { keep: true, pace: 0.5 }), ...visit(VISITS.gallery, size, 16 + roll() * 8), { x: 9.5, z: -6.9, y: f }]), { x: 10.4, z: -6.75, y: f }, ...ride(f, 0), { x: 13, z: -6.2 }, { x: 14.1, z: -4.2 }, { x: 14.5, z: -1.75 },
    ] };
  } },
  three: { level: 2, walk: (r, roll) => climber('three', tallOf(r), [{ x: 28, z: -4.95 }, stay(28.6, -4.4, 0, 0.9, 9 + roll() * 5), { x: 28, z: -4.95 }],
    [stay(20.84, -6.15, FLOORS[1], BACK, 7)], 3 + roll() * 50) },
  four: { level: 3, walk: (r, roll) => climber('four', tallOf(r), [{ x: 39, z: -4.95 }, stay(39.9, -3.6, 0, 1.1, 9 + roll() * 5), { x: 39, z: -4.95 }],
    [stay(31.84, -6.05, FLOORS[1], BACK, 7)], roll() * 50) },
  five: { level: 3, walk: (r, roll) => climber('five', tallOf(r), [stay(41.4, -3.1, FLOORS[1], 0.2, 8 + roll() * 4)],
    [{ x: 35.34, z: -4.2, y: FLOORS[2] }, stay(35.6, -2.3, FLOORS[2], 0.2, 12 + roll() * 6), { x: 35.34, z: -4.2, y: FLOORS[2] }], roll() * 50) },
};
type Mover = keyof typeof MOVERS;
type Pick = Mover | Group;
/** What each age does first, one after the other. Then comes any free seat. [TUNE] */
const DAY: Record<Exclude<DayPart, 'night'>, Record<Role['age'], readonly Pick[]>> = {
  morning: {
    children: ['play', 'table', 'two', 'table', 'play', 'table', 'common', 'play', 'table', 'play'],
    actives: ['table', 'one', 'table', 'three', 'table', 'home', 'four', 'garden', 'circle', 'five', 'table'],
    seniors: ['lift', 'table', 'corner', 'garden', 'common', 'corner', 'terrace', 'circle'],
  },
  work: {
    children: ['play', 'two', 'play', 'play', 'play', 'common', 'garden', 'common'],
    actives: ['one', 'circle', 'home', 'three', 'garden', 'four', 'circle', 'common', 'five', 'home', 'terrace', 'home', 'circle'],
    seniors: ['lift', 'corner', 'circle', 'garden', 'common', 'corner', 'terrace', 'garden', 'circle'],
  },
  evening: {
    children: ['table', 'table', 'two', 'play', 'table', 'play', 'common', 'play', 'play'],
    actives: ['table', 'circle', 'table', 'one', 'three', 'circle', 'common', 'table', 'four', 'home', 'circle', 'five', 'terrace', 'garden'],
    seniors: ['circle', 'lift', 'table', 'corner', 'common', 'circle', 'garden', 'corner'],
  },
};
const REST: Record<Role['age'], readonly Group[]> = {
  children: ['play', 'circle', 'table', 'common', 'garden', 'home', 'corner', 'terrace'], actives: ['circle', 'home', 'table', 'garden', 'common', 'corner', 'terrace'], seniors: ['corner', 'circle', 'garden', 'common', 'home', 'table', 'terrace'],
};
/** Forged rest in an armchair, awake or not. */
const FORGED: readonly Pick[] = ['circle', 'corner', 'home', 'circle', 'garden', 'home', 'circle', 'corner', 'home'];

/** What each member of the crew does, the most useful first. Nobody of them takes the stairs of the residents. */
function duties(level: number, { part, cradles, living }: HomeFacts, roll: () => number): { walker: Walker; tools: HomeTool[] }[] {
  const night = part === 'night', aisle = -7.1;
  const can = (n: number, rest: number): { stops: Stop[]; tool: HomeTool } => {
    const p = PLANTERS[n]!, post: Post = { x: p.x, y: FLOORS[p.floor], z: p.z + PLANTER.deep / 2 + PLANTER.reach, face: BACK }, id = 'can-' + n;
    return { stops: toWall(post.x, post.z, post.y!, { deed: 'hose', uses: id, rest }), tool: { id, kind: 'can', post } };
  };
  const ladle: HomeTool = { id: 'ladle', kind: 'ladle', post: { x: KITCHEN.stove, z: KITCHEN.stand, face: BACK } };
  const board = (x: number, y: number, z: number, floor: number, rest: number, flat = true) => toWall(x, z, floor, { deed: 'work', touch: { y, z: 0.33, wide: flat ? 0.17 : 0.12, flat }, rest });
  const cook = { walker: { stops: [
    ...toWall(KITCHEN.stove, KITCHEN.stand, 0, { deed: 'work', uses: 'ladle', rest: 17 }), ...board(KITCHEN.sink, KITCHEN.top, KITCHEN.stand, 0, 9), ...board(KITCHEN.board, KITCHEN.top, KITCHEN.stand, 0, 11),
  ], pace: 0.8, late: roll() * 30 }, tools: [ladle] };
  // With Forged alone the attendant tends only the linen.
  const taken = living ? CRADLES.x.slice(0, Math.max(1, cradles)) : [], lane = CRADLES.stand - 0.42, y = FLOORS[2];
  const nurse = { walker: { stops: [
    ...taken.flatMap((x): Stop[] => [{ x, z: lane, y, pace: 0.6, exact: true }, { x, z: CRADLES.stand, y, face: 0, pace: 0.6, keep: true, exact: true, deed: 'work', touch: { y: CRADLES.rim + 0.02, z: 0.31, wide: 0.17, flat: true }, rest: 9 + roll() * 5 }, { x, z: lane, y, exact: true }]),
    ...board(LINEN.x, 1.02, LINEN.z + 0.56, y, 7),
  ], pace: 0.8, late: roll() * 30 }, tools: [] };
  const first = can(0, 15), hand = { walker: { stops: [
    ...first.stops, ...toWall(SERVICES.x, SERVICES.front + 0.33, 0, { deed: 'work', touch: { y: 1.12, z: 0.33, wide: 0.13 }, rest: 12 }), { x: 16.6, z: aisle },
    ...(night ? [stay(16.6, aisle, 0, 0, 8, { deed: 'stand' })] : []),
  ], pace: 0.85, late: roll() * 30 }, tools: [first.tool] };
  const [west, mid, east] = [can(1, 14), can(2, 14), can(3, 16)], garden = { walker: { stops: [...west.stops, ...mid.stops, ...east.stops, stay(26.4, aisle, 0, 0, 5)], pace: 0.85, late: roll() * 40 }, tools: [west.tool, mid.tool, east.tool] };
  // Somebody makes the beds of the wing. At night they only watch over them.
  const make = (x: number) => (night ? [stay(x, -7, FLOORS[1], 0, 16)] : toWall(x, -7.5, FLOORS[1], { deed: 'work', touch: { y: BUNK.beds[1] + 0.06, z: 0.5, wide: 0.2, flat: true }, rest: 10 }));
  const tidy = { walker: { stops: [...make(28.4), ...make(26.1)], pace: 0.8, late: roll() * 20 }, tools: [] };
  const wash = { walker: { stops: [...board(LAUNDRY.x[0], 1.02, LAUNDRY.front + 0.33, 0, 8), ...board(LAUNDRY.x[1], 1.02, LAUNDRY.front + 0.33, 0, 7), ...board(LAUNDRY.table.x, 0.9, LAUNDRY.table.front + 0.33, 0, 13)], pace: 0.8, late: roll() * 30 }, tools: [] };
  const [a, b, c] = [can(4, 14), can(5, 14), can(6, 14)], roof = { walker: { stops: [...a.stops, ...b.stops, ...c.stops, stay(37.4, aisle, FLOORS[2], 0, 6)], pace: 0.85, late: roll() * 40 }, tools: [a.tool, b.tool, c.tool] };
  return [cook, nurse, hand, ...(level > 1 ? [garden, tidy] : []), ...(level > 2 ? [wash, roof] : [])];
}

/** The people of the house at this hour. Without a crew only the residents are there. */
export function household(id: string, level: number, facts: HomeFacts, folk: readonly [number, number, number]): Household {
  const roll = dice(id + facts.part), { part } = facts, crew = duties(level, facts, roll), staff = faces(folk);
  const walkers: Walker[] = [], roles: Role[] = [], sitters: Sitter[] = [], sleepers: Sleeper[] = [], tools = crew.flatMap((d) => d.tools);
  let rider: number | undefined;
  for (let i = 0; i < Math.min(facts.staff, crew.length); i++) {
    walkers.push(crew[i]!.walker);
    roles.push({ people: staff[i % Math.max(1, staff.length)] ?? 'human', age: 'actives', dress: 'apron', seed: i * 5 + 2 });
  }
  const left = new Map<Group, SeatAt[]>((Object.keys(SEATS) as Group[]).map((g) => [g, [...seatsAt(g, level)]])), free = new Set(Object.keys(MOVERS).filter((k) => MOVERS[k]!.level <= level));
  const beds = bedsAt(level), low = beds.filter((b) => b.y < FLOORS[1] + 1), tops = beds.filter((b) => b.y > FLOORS[1] + 1);
  const rows = new Map<Role['age'], number>();
  const sit = (role: Role, group: Group) => {
    const seat = left.get(group)!.shift()!, size = tallOf(role), child = role.age === CHILD, small = seat.kind === 'stool', at = feetOf(seat, size), y = FLOORS[seat.floor] + (child && !small ? CHILD_STEP : 0);
    const n = sitters.length, eats = group === 'table' && role.people !== 'forged' && part !== 'night', does = eats ? 'eats' : small ? (sitters.filter((s) => s.seat.kind === 'stool').length % 2 ? 'draws' : 'builds') : 'rests';
    const uses = does === 'eats' ? 'cup-' + n : does === 'builds' ? 'blocks-' + n : undefined;
    sitters.push({ role, seat, does, uses, feet: { ...at, y } });
    const stop: Stop = { ...at, y, face: seat.face, deed: 'sit', rest: does === 'builds' ? BUILD : does === 'eats' ? 10 + (n % 3) : STAY, exact: true, seat: { y: child ? SEAT.stool : SEAT[seat.kind], stays: true }, uses };
    if (does === 'draws') stop.touch = { y: PLAY.top + 0.005, z: 0.02, wide: 0.12, flat: true };
    // At a table the hands lie on it, never under it.
    else if (does === 'rests' && (group === 'common' || group === 'table')) stop.touch = { y: TABLE.top + (child ? 0.045 : 0.005) - (y - FLOORS[seat.floor]), z: child ? -0.06 : 0.02, wide: 0.14, flat: true };
    const mate = group === 'circle' || group === 'common' || group === 'garden' ? sitters.filter((s) => s.seat !== seat && SEATS[group].some(([, all]) => all.includes(s.seat))).length : undefined;
    walkers.push({ stops: [stop], late: roll() * 30, slate: does === 'rests' && !stop.touch && (mate === undefined ? !child : false), ...(mate === undefined ? {} : { talk: { seed: group.length + (mate >> 1) * 1.7, side: (mate % 2) as 0 | 1 } }) });
    roles.push(role);
  };
  const people = facts.residents.map((r: Resident, i): Role => ({ people: r.people, age: r.age, dress: 'home', seed: i }));
  // At work: the first adults of the list are outside.
  let away = facts.out;
  for (const role of people) {
    if (role.age === 'actives' && away > 0) { away--; continue; }
    const forged = role.people === 'forged';
    if (part === 'night' && !forged) {
      const bed = role.age === 'actives' ? tops.shift() ?? low.shift() : low.shift() ?? tops.shift();
      if (bed) { sleepers.push({ role, bed }); continue; }
    }
    const n = rows.get(role.age) ?? 0, picks: readonly Pick[] = part === 'night' ? FORGED : DAY[part][role.age];
    rows.set(role.age, n + 1);
    const fits = (p: Pick) => (p in MOVERS ? free.has(p) : (left.get(p as Group)?.length ?? 0) > 0 && !(p === 'table' && forged && part !== 'work') && !(p === 'play' && role.age !== CHILD));
    const pick = [...picks.slice(n), ...picks.slice(0, n), ...REST[role.age], 'table'].find((p, i, all) => (i === all.length - 1 ? left.get('table')!.length > 0 : fits(p)));
    if (!pick) continue;
    if (!(pick in MOVERS)) { sit(role, pick as Group); continue; }
    free.delete(pick);
    if (pick === 'lift') rider = walkers.length;
    walkers.push(MOVERS[pick]!.walk(role, roll));
    roles.push(role);
  }
  return { shift: { drivers: [], walkers, apart: true, floors: FLOORS }, roles, sitters, sleepers, tools, rider };
}
