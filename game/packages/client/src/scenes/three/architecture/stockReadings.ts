/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { ALL_RESOURCE_IDS, type BuildingKey, type ResourceId } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../../api';

export const isStore = (key?: BuildingKey) => key === 'depot' || key === 'warehouse';
export type StoreWorld = Pick<PlanetDetail, 'id' | 'tiles' | 'buildings' | 'population' | 'serverNowMs' |
  'stock' | 'storageUsedT' | 'storageCapT' | 'storagePooledT' | 'hibernation' | 'shift'>;
export type Articles = {
  items: readonly { itemKey: string; count: number }[];
  capacity: number;
  privateFree: number;
  fabricating: readonly { id: string; itemKey: string; waitingForStorage?: boolean }[];
};
type Form = 'solid' | 'liquid' | 'gas';
export type Levels = Record<Form | 'items', number>;
export type Call = { kind: keyof Levels; sign: -1 | 1 };
const empty = (): Levels => ({ solid: 0, liquid: 0, gas: 0, items: 0 });
const forms: Form[] = ['solid', 'liquid', 'gas'];
export function formOf(key: ResourceId): Form {
  switch (key) {
    case 'water': case 'heavy_water': case 'fuel_hot': case 'fuel_cold': return 'liquid';
    case 'hydrogen': case 'deuterium': case 'oxygen': case 'fuel_gas': return 'gas';
    default: return 'solid';
  }
}

// A call owns a single stroke on BuildingDrive's bearing. There is no timer
// here. More readings during the stroke replace the waiting call, never a
// growing queue of fictitious deliveries.
export const TRIP = 10;
export class StoreStroke {
  levels = empty();
  call?: Call;
  picture?: { call?: Call; elapsed: number; carrying: boolean };
  private waiting?: Call;
  private open = false;
  private cancelled = false;
  elapsed = 0;
  revision = 0;
  read(levels: Levels, open: boolean, call?: Call) {
    if (this.levels.solid !== levels.solid || this.levels.liquid !== levels.liquid ||
        this.levels.gas !== levels.gas || this.levels.items !== levels.items) {
      this.levels = levels;
      this.revision++;
    }
    this.open = open;
    if (!open) this.cancel();
    else if (call) this.waiting = call;
  }
  private cancel() {
    this.waiting = undefined;
    if (this.call && !this.cancelled) {
      this.cancelled = true;
      this.revision++;
    }
  }
  /** A second camera can arrive after this call has already expired.
   * Keep the photographed joints on the shared bearing, not on a mesh. */
  hold(still: boolean) {
    if (still) this.picture ??= { call: this.call, elapsed: this.elapsed, carrying: this.carrying };
    else if (this.picture) {
      this.picture = undefined;
      this.revision++;
    }
  }
  /** An interrupted transfer locks where it brakes. On the next call,
   * clear the line empty before admitting the new load. */
  demand(speed: number) {
    if (!speed || !this.open) this.cancel();
    if (!this.call && this.waiting) {
      this.call = this.waiting;
      this.waiting = undefined;
      this.cancelled = false;
      this.elapsed = 0;
      this.revision++;
    }
    return this.call && (!this.cancelled || this.waiting) ? speed : 0;
  }
  get remaining() { return this.call ? TRIP - this.elapsed : Infinity; }
  get busy() { return !!this.waiting || this.carrying; }
  get carrying() { return !!this.call && !this.cancelled; }
  advance(distance: number) {
    if (!this.call || !distance) return;
    this.elapsed += distance;
    if (this.elapsed >= TRIP) {
      this.elapsed = 0;
      this.call = undefined;
      this.revision++;
    }
  }
}

export function storeCrew(b: PlanetBuilding, shift?: StoreWorld['shift']) {
  if (b.service?.present === 0 || !(b.workforce > 0) || b.workforceU === 0 ||
      b.limiting === 'paused' || b.limiting === 'stopped' || b.limiting === 'storage_full') return 0;
  const assigned = shift?.assigned ?? 0;
  const trained = assigned ? Math.min(1, 1 - shift!.attending / assigned) : 1;
  const staffed = assigned ? Math.min(1, shift!.actives / assigned) : 1;
  const present = Math.min(b.workforce * trained, b.workforce * staffed - (b.service?.standby ?? 0));
  return Math.max(0, present / b.workforce);
}

function bulk(w: StoreWorld) {
  const sums = empty(), levels = empty();
  for (const id of ALL_RESOURCE_IDS) {
    const n = w.stock?.[id]?.amount ?? 0;
    if (!Number.isFinite(n) || n < 0) return;
    sums[formOf(id)] += Math.round(n * 100);
  }
  const cap = w.storageCapT, used = w.storageUsedT, pool = w.storagePooledT;
  if (!w.stock || !(cap > 0) || !(used >= pool && pool >= 0)) return;
  const span = 100 * Math.max(cap, used);
  for (const kind of forms) levels[kind] = sums[kind] / span;
  return { sums, levels, cap, pool, open: used < cap && used > pool && forms.some(k => sums[k] > 0) };
}

function bulkCall(before: ReturnType<typeof bulk>, next: ReturnType<typeof bulk>): Call | undefined {
  if (!before || !next || before.pool !== next.pool || before.cap !== next.cap) return;
  // A single visible stroke represents the largest net change by form.
  let largest = 0, call: Call | undefined;
  for (const kind of forms) {
    const delta = next.sums[kind] - before.sums[kind];
    if (Math.abs(delta) > largest) {
      largest = Math.abs(delta);
      call = { kind, sign: delta > 0 ? 1 : -1 };
    }
  }
  return call;
}

const count = (list: Articles) => list.items.reduce((sum, item) => sum + item.count, 0);
function itemCall(before: Articles | undefined, list: Articles): Call | undefined {
  if (!before || before.capacity !== list.capacity) return;
  const delta = count(list) - count(before);
  if (!delta) return;
  // Packing an item can change availability without freeing its place.
  // An order can consume space before it is finished. Require corroboration.
  const completed = delta > 0 && before.fabricating.some(order =>
    !list.fabricating.some(t => t.id === order.id) &&
    (list.items.find(i => i.itemKey === order.itemKey)?.count ?? 0) >
      (before.items.find(i => i.itemKey === order.itemKey)?.count ?? 0));
  if (before.privateFree - list.privateFree !== delta && !completed) return;
  return { kind: 'items', sign: delta > 0 ? 1 : -1 };
}

/** World totals are common. Show a change once, on the first eligible
 * line in stable id order. All the glasses still read the same reserve. */
export class StockReadings {
  private world?: StoreWorld;
  private lastBulk?: ReturnType<typeof bulk>;
  private lastItems?: Articles;
  private depots = new Set<string>();
  private warehouses = new Set<string>();
  constructor(private readonly line: (id: string) => StoreStroke | undefined) {}

  private publish(key: 'warehouse' | 'depot', levels: Levels | undefined, open: boolean,
    call?: Call, fresh = true) {
    const w = this.world;
    if (!w) return;
    const previous = key === 'depot' ? this.depots : this.warehouses;
    const eligible = new Set<string>();
    const sites = w.buildings.filter(b => b.key === key).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    for (const b of sites) {
      const room = this.line(b.id);
      if (!room) continue;
      const active = b.status === 'active' && !b.works && !b.condition?.abandoned &&
        b.condition?.repairDueAt == null && b.condition?.hp !== 0 && w.population > 0 &&
        w.hibernation?.mode !== 'sealed' && b.runPct > 0 && storeCrew(b, w.shift) > 0;
      const address = b.id + '/' + b.level + '/' + b.visibility;
      // A repeated poll of the world may close an item line, but only
      // the inventory itself can establish a new item baseline.
      const known = previous.has(address);
      if (active && levels && (fresh || known)) eligible.add(address);
      const accept = active && open && known && call;
      room.read(levels ?? room.levels, active && open && known, accept || undefined);
      if (accept) call = undefined;
    }
    if (key === 'depot') this.depots = eligible;
    else this.warehouses = eligible;
  }
  observe(w: StoreWorld) {
    this.world = w;
    const next = bulk(w);
    this.publish('depot', next?.levels, !!next?.open, bulkCall(this.lastBulk, next));
    this.lastBulk = next;
    this.shelves(this.lastItems, undefined, false);
  }
  gap() {
    this.publish('depot', undefined, false);
    this.shelves();
    this.lastBulk = undefined;
    this.lastItems = undefined;
    this.world = undefined;
  }
  articles(next: Articles | null) {
    if (!next || !Number.isInteger(next.capacity) || next.capacity <= 0 ||
        !Number.isInteger(next.privateFree) || next.privateFree < 0 ||
        next.items.some(i => !Number.isInteger(i.count) || i.count < 0)) {
      this.lastItems = undefined;
      this.shelves(undefined);
      return;
    }
    this.shelves(next, itemCall(this.lastItems, next));
    this.lastItems = next;
  }
  private shelves(list?: Articles, call?: Call, fresh = true) {
    const n = list ? count(list) : 0;
    const levels = list ? { ...empty(), items: Math.min(1, n / list.capacity) } : undefined;
    this.publish('warehouse', levels, !!list && n > 0 && n < list.capacity && list.privateFree > 0, call, fresh);
  }
}
