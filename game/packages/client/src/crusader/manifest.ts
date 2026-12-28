/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import {
  CRUSADER, ESCORT_RANGE_PC, PEOPLES, apportionPeoples, crusaderDocks, emptyResidents,
  hullRadar, installedUpgradeKeys, isCrusader, type CombatBoard, type CombatOperation,
  type CombatReport, type HullSize,
} from '@atg/shared';
import type { GalaxyBody, ShipView } from '../api';
import { countResidents } from '../components/carrierCensus';
import { reportsDebrisLoss } from '../i18n/hazardLabels';

/** Picture limits only. Capacities and physical contents come from the fleet. */
export const shelves = 5;
export const drawn = {
  guests: 6, escorts: 3, vehicles: 6, carried: 2, probes: 3, fit: 10, crew: 6, bodies: 2,
  itemKinds: shelves * CRUSADER.infra.warehouses.length,
} as const;

export type Carrier = ShipView & { crusader: NonNullable<ShipView['crusader']> };
export function commandShip(id: string, fleet: readonly ShipView[]): Carrier | null {
  const s = fleet.find((ship) => ship.id === id);
  return s?.crusader && isCrusader(s.hullCategory, s.hullSize) && !s.custody && s.hull.hp > 0
    ? s as Carrier : null;
}

export type Loss = 'captured' | 'destroyed' | 'gone';
/** A name can be shared. Only a completed operation previously witnessed on this
 * hull or a loss explicitly marked with our own id can explain a disappearance. */
export function lossReason(id: string, reports: CombatReport[], boarding?: CombatOperation): Loss {
  for (const report of reports) {
    if (report.incident === id && reportsDebrisLoss(report)) return 'destroyed';
    for (const { replay } of report.hits) {
      if (replay?.sourceLost && replay.from?.kind === 'ship' && replay.from.ownId === id) return 'destroyed';
      if (replay?.targetLost && replay.to?.kind === 'ship' && replay.to.ownId === id) return 'destroyed';
    }
    if (boarding?.kind === 'board' && !boarding.own && !boarding.interrupted && boarding.targetId === id
      && report.kind === 'board' && report.incident === boarding.id && report.eventAt >= boarding.dueAt) return 'captured';
  }
  return 'gone';
}

type Lock = { size: HullSize; number: number; used: boolean; guest?: ShipView; draw: boolean };
const sizes = ['l', 'm', 's'] as const;
const locks = crusaderDocks();

/** One example of each kind before another example of the same kind. The
 * algorithm never expands a stock of a hundred articles into a hundred objects. */
function sample<T>(rows: readonly T[], count: (row: T) => number, limit: number) {
  const out: T[] = [];
  for (let i = 0; i < limit; i++) {
    const before = out.length;
    for (const row of rows) {
      if (i < count(row)) out.push(row);
      if (out.length === limit) return out;
    }
    if (before === out.length) break;
  }
  return out;
}

function flightDeck(ship: Carrier, guests: ShipView[]): Lock[] {
  const bySize = sizes.map((size) => {
    const here = guests.filter((s) => s.hullSize === size);
    return Array.from({ length: locks[size] }, (_, i): Lock => {
      const used = i < ship.crusader.docks[size];
      return { size, number: i + 1, used, guest: used ? here[i] : undefined, draw: false };
    });
  });
  const queue = bySize.map((row) => row.filter((p) => p.guest));
  for (const row of sample(queue, (bays) => bays.length, drawn.guests)) row.shift()!.draw = true;
  return bySize.flat();
}

function duty({ pop, shift }: Carrier['crusader']) {
  const residents = pop ? countResidents(pop) : null;
  const source = emptyResidents();
  if (shift) for (const people of PEOPLES) source[people].actives = shift[people];
  const workers = residents && shift
    ? Math.min(residents.actives, CRUSADER.fixedJobs, Math.floor(shift.human + shift.forged + shift.vess + 1e-9))
    : null;
  const seen = apportionPeoples(source, { children: 0, actives: Math.min(drawn.crew, workers ?? 0), seniors: 0 });
  return { residents, workers, crew: sample(PEOPLES, (k) => seen[k].actives, drawn.crew) };
}

/** The ship's existing probe bench and the outer lane have the same scope. */
export const beside = (s: ShipView, carrier: ShipView) => s.hullCategory === 'probe' && s.status === 'idle'
  && Math.hypot(s.x - carrier.x, s.y - carrier.y) <= ESCORT_RANGE_PC;

export const equipment = (ship: ShipView) => [...ship.accessories, ...installedUpgradeKeys(ship.upgrades)];

export function readDeck(
  id: string, fleet: readonly ShipView[], chart: readonly GalaxyBody[] = [], board?: CombatBoard | null,
) {
  const ship = commandShip(id, fleet);
  if (!ship) return null;
  const c = ship.crusader;
  const followers = fleet.filter((s) => s.followShipId === id);
  const guests = followers.filter((s) => s.status === 'docked');
  const vehicles = c.vehicles.filter((v) => v.count > 0);
  const examples = sample(vehicles, (row) => row.count, drawn.vehicles);
  // There are counts by grade, no individual vehicle ids. Keep each visible
  // example and one reading for each remaining grade on the same register.
  const vehicleRows = [...examples, ...vehicles.filter((row) => !examples.includes(row))];
  const range = hullRadar(ship).radiusPc;
  const distance = (b: GalaxyBody) => Math.hypot(b.x - ship.x, b.y - ship.y);
  const skies = chart.filter((b) => distance(b) <= range)
    .sort((a, b) => distance(a) - distance(b) || a.id.localeCompare(b.id))
    .slice(0, drawn.bodies);
  const battle = board?.ships.find((s) => s.id === id && isCrusader(s.category, s.size));
  const { engagement, station } = battle ?? {};
  const watch = engagement?.id ? board?.battles?.find((w) => w.id === engagement.id && w.ships.includes(id)) : undefined;
  // A hit on the drive costs an escape window. A hit on the guns affects
  // power. Neither changes the ship announced by the firing rotation.
  const ready = !!station && !!battle?.stats.canFire && (!engagement || watch?.ready === id || watch?.airTurn === id);
  const driveHit = !!engagement && station?.stalled === engagement.round;
  return {
    ship, ...duty(c), skies, battle, ready, driveHit,
    boarding: board?.operations.find((op) => op.kind === 'board' && op.targetId === id && !op.own && !op.interrupted),
    damage: Math.max(0, Math.min(1, 1 - ship.hull.hp / Math.max(1, ship.hull.maxHp))),
    stock: Object.values(c.stock).reduce((sum, n) => sum + n, 0),
    items: Object.entries(c.items).filter(([, n]) => n > 0),
    active: c.orders.find((o) => o.status === 'running'),
    fit: equipment(ship),
    guests, locks: flightDeck(ship, guests), escorts: followers.filter((s) => s.status === 'hovering'),
    probes: fleet.filter((s) => beside(s, ship)), carried: ship.cradledProbes ?? [],
    vehicles, examples, vehicleRows,
  };
}
export type Deck = NonNullable<ReturnType<typeof readDeck>>;
