/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
/**
 * Screen-space overlap resolution for circular symbols with fixed centres.
 *
 * MODEL
 *   floor_i = min(r_i, MIN_DIAMETER / 2)      size a symbol is never pushed below
 *   slack_i = r_i - floor_i                   size it can give up
 *   room_ij = max(0, distance_ij - gutter - floor_i - floor_j)
 *
 * Each radius is floor_i + growth_i, with 0 <= growth_i <= slack_i and
 * growth_i + growth_j <= room_ij. All symbols grow under one rising level L:
 *
 *   growth_i(L) = slack_i / (1 + slack_i / L)
 *
 * When a pair runs out of room, its still-growing members stop. This is the
 * unique max-min fair allocation for that growth curve.
 *
 * INVARIANTS (up to floating-point rounding)
 *   1. floor_i <= radius_i <= r_i. Symbols without conflicts keep r_i exactly.
 *   2. radius_i + radius_j + gutter <= max(distance, floor_i + floor_j + gutter).
 *      The gutter is violated only when both symbols are already at their floors.
 *   3. Every reduced symbol touches a blocker that stopped at the same level or
 *      an earlier one, so no space is wasted and no reduction is arbitrary.
 *   4. With R = the smallest room_ij around symbol i,
 *      growth_i >= slack_i / (1 + 2 * slack_i / R), however large its neighbours.
 *   5. In an isolated pair the larger symbol stays at least as large, and gives
 *      up at least as great a fraction of its size.
 *   6. For n symbols with fixed r and gutter, moving every centre by at most d
 *      changes any radius by at most 2 * (n - 1) * d. No nearest neighbour is
 *      ever selected, so a change of nearest neighbour causes no jump.
 *   7. Input order has no effect, including on the Map's iteration order.
 *
 * COST: O(n log n + k + m log m), where k is the number of pairs overlapping on
 * the x axis and m the number of conflicts. Both are small for sparse scenes;
 * the worst case is O(n^2 log n).
 */

/** Diameter, in px, below which a symbol is never shrunk. */
export const MIN_DIAMETER = 3;

export interface ProjectedSymbol {
  readonly id: string;
  /** Exact projected centre, in px. */
  readonly x: number;
  readonly y: number;
  /** Desired radius, in px. */
  readonly r: number;
}

/** Working state for one symbol. */
export interface SymbolNode extends ProjectedSymbol {
  /** Position in id order; the canonical tie-breaker. */
  readonly rank: number;
  readonly floor: number;
  readonly slack: number;
  growth: number;
  fixed: boolean;
}

/** Horizontal extent of a symbol, used by the sweep. */
export interface SweepExtent {
  readonly node: SymbolNode;
  readonly left: number;
  readonly right: number;
}

/** A pair that cannot have both of its desired radii. */
export interface Contact {
  /** The endpoint with the lower rank. */
  readonly a: SymbolNode;
  readonly b: SymbolNode;
  /** Growth the two endpoints must share. */
  readonly room: number;
  /** Level at which this contact becomes tight. */
  level: number;
  /** True once `level` accounts for one endpoint having stopped. */
  oneSided: boolean;
}

/**
 * Computes non-overlapping radii for symbols whose centres must not move.
 *
 * Symbols whose desired diameter is already below MIN_DIAMETER are never
 * enlarged or reduced. The returned Map iterates in ascending id order.
 *
 * @throws RangeError for non-finite numbers, negative radii or gutter, or
 * duplicate ids.
 */
export function projectedRadii(symbols: readonly ProjectedSymbol[], gutter = 6): Map<string, number> {
  if (!Number.isFinite(gutter) || gutter < 0) {
    throw new RangeError('gutter must be a finite, non-negative number');
  }

  const nodes = createNodes(symbols);
  allocateGrowth(findContacts(nodes, gutter));

  const radii = new Map<string, number>();
  for (const node of nodes) {
    // Unblocked symbols return r itself, avoiding rounding in floor + slack.
    radii.set(node.id, node.fixed ? Math.min(node.r, node.floor + node.growth) : node.r);
  }
  return radii;
}

function createNodes(symbols: readonly ProjectedSymbol[]): SymbolNode[] {
  // Code-unit comparison: unlike localeCompare, it is the same on every host.
  const sorted = [...symbols].sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));

  let previousId: string | undefined;
  return sorted.map(({ id, x, y, r }, rank): SymbolNode => {
    if (id === previousId) {
      throw new RangeError(`duplicate symbol id: ${JSON.stringify(id)}`);
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new RangeError(`symbol ${JSON.stringify(id)} has a non-finite centre`);
    }
    if (!Number.isFinite(r) || r < 0) {
      throw new RangeError(`symbol ${JSON.stringify(id)} has an invalid radius`);
    }
    previousId = id;

    const floor = Math.min(r, MIN_DIAMETER / 2);
    const slack = r - floor;
    return { id, x, y, r, rank, floor, slack, growth: 0, fixed: slack === 0 };
  });
}

/** Sweeps along x and returns every pair whose desired radii conflict. */
function findContacts(nodes: readonly SymbolNode[], gutter: number): Contact[] {
  const margin = gutter / 2;
  const extents = nodes
    .map(
      (node): SweepExtent => ({
        node,
        left: node.x - node.r - margin,
        right: node.x + node.r + margin,
      }),
    )
    .sort((p, q) => p.left - q.left || p.node.rank - q.node.rank);

  const contacts: Contact[] = [];
  const active: SweepExtent[] = [];

  for (const current of extents) {
    let kept = 0;
    for (const other of active) {
      if (other.right <= current.left) continue;
      active[kept] = other; // In-place compaction; kept never passes the reader.
      kept += 1;

      const p = other.node;
      const q = current.node;
      const dy = p.y - q.y;
      if (Math.abs(dy) >= p.r + q.r + gutter) continue;

      const dx = p.x - q.x;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const room = Math.max(0, distance - gutter - (p.floor + q.floor));
      if (room >= p.slack + q.slack) continue;

      const a = p.rank < q.rank ? p : q;
      const b = p.rank < q.rank ? q : p;
      contacts.push({
        a,
        b,
        room,
        level: sharedLevel(a.slack, b.slack, room),
        oneSided: false,
      });
    }
    active.length = kept;
    active.push(current);
  }
  return contacts;
}

/**
 * Raises the common level, stopping symbols as their contacts become tight.
 *
 * When one endpoint stops early, the other can only gain room, so the contact's
 * level can only rise. Stale heap entries are therefore never late, and each
 * contact is queued at most twice.
 */
function allocateGrowth(contacts: readonly Contact[]): void {
  const heap: Contact[] = [];
  for (const contact of contacts) pushContact(heap, contact);

  for (let contact = popContact(heap); contact !== undefined; contact = popContact(heap)) {
    const { a, b } = contact;
    if (a.fixed && b.fixed) continue;

    if (!a.fixed && !b.fixed) {
      settle(a, growthAt(a.slack, contact.level));
      settle(b, growthAt(b.slack, contact.level));
      continue;
    }

    const stopped = a.fixed ? a : b;
    const growing = a.fixed ? b : a;
    const available = Math.max(0, contact.room - stopped.growth);
    if (available >= growing.slack) continue;

    if (contact.oneSided) {
      settle(growing, available);
    } else {
      contact.oneSided = true;
      contact.level = soloLevel(growing.slack, available);
      pushContact(heap, contact);
    }
  }
}

function settle(node: SymbolNode, growth: number): void {
  node.growth = growth;
  node.fixed = true;
}

/** Growth at a level. Requires slack > 0; level 0 correctly yields 0. */
function growthAt(slack: number, level: number): number {
  return slack / (1 + slack / level);
}

/** Inverse of growthAt. Requires 0 <= growth < slack. */
function soloLevel(slack: number, growth: number): number {
  return growth / ((slack - growth) / slack);
}

/**
 * Solves growthAt(a, L) + growthAt(b, L) = room for L, the non-negative root of
 *
 *   (a + b - room) L^2 + (2ab - room (a + b)) L - room * a * b = 0.
 *
 * Requires 0 <= room < a + b. Inputs are normalised by the larger slack, and
 * the root formula is chosen to avoid subtracting nearly equal numbers.
 */
function sharedLevel(a: number, b: number, room: number): number {
  const scale = Math.max(a, b);
  const p = a / scale;
  const q = b / scale;
  const c = room / scale;

  const quadratic = (a + b - room) / scale;
  const linear = 2 * p * q - c * (p + q);
  const product = c * p * q;
  const root = Math.sqrt(linear * linear + 4 * quadratic * product);

  const level = linear > 0 ? (2 * product) / (linear + root) : (root - linear) / (2 * quadratic);
  return scale * level;
}

/** Total order on contacts: level first, then canonical endpoint ranks. */
function precedes(p: Contact, q: Contact): boolean {
  if (p.level !== q.level) return p.level < q.level;
  if (p.a.rank !== q.a.rank) return p.a.rank < q.a.rank;
  return p.b.rank < q.b.rank;
}

function pushContact(heap: Contact[], contact: Contact): void {
  let hole = heap.length;
  heap.push(contact);
  while (hole > 0) {
    const parentIndex = (hole - 1) >> 1;
    const parent = heap[parentIndex];
    if (parent === undefined || !precedes(contact, parent)) break;
    heap[hole] = parent;
    hole = parentIndex;
  }
  heap[hole] = contact;
}

function popContact(heap: Contact[]): Contact | undefined {
  const top = heap[0];
  const last = heap.pop();
  if (last === undefined || heap.length === 0) return top;

  let hole = 0;
  for (;;) {
    let childIndex = 2 * hole + 1;
    let child = heap[childIndex];
    if (child === undefined) break;

    const right = heap[childIndex + 1];
    if (right !== undefined && precedes(right, child)) {
      child = right;
      childIndex += 1;
    }
    if (!precedes(child, last)) break;
    heap[hole] = child;
    hole = childIndex;
  }
  heap[hole] = last;
  return top;
}
