/** @spec docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
/**
 * Deterministic coastal shipping lanes for a colony plateau.
 *
 * The planner sounds the real relief on a lattice around the plateau and keeps
 * the longest straight corridors in which every sounding is deep enough.
 * See Channel.md for the geometry, the call budget and the known limits.
 */

/** Relief sampler: world x and z in tiles, returns the ground height y. */
export type HeightSampler = (x: number, z: number) => number;

/** A straight, one-way boat corridor. */
export interface ShippingLane {
  /** World x of the start of the lane (not its centre). */
  x: number;
  /** World z of the start of the lane (not its centre). */
  z: number;
  /** Radians clockwise from -Z: 0 = -Z, PI/2 = +X, PI = +Z, 3PI/2 = -X. */
  heading: number;
  /** Length in tiles from the start, along the heading. */
  span: number;
}

/** The contract the planner guarantees, shared with its consumers and tests. */
export const SHIPPING_LANE_RULES = Object.freeze({
  minTiles: 1,
  maxTiles: 16,
  /** Lanes stay within the plateau grown by this many tiles. */
  margin: 4,
  halfWidth: 0.53,
  seaLevel: -0.51,
  /** Highest ground tolerated under a lane. */
  maxBedHeight: -0.61,
  minSpan: 1.8,
  maxSpan: 6,
  maxLanes: 3,
  maxHeightCalls: 45_000,
  /** Clear water kept between the edges of two lanes. */
  laneGap: 0.25,
});

const RULES = SHIPPING_LANE_RULES;

/*
 * Lattice. Rows run parallel to the coast, steps run along it. A half width is
 * a whole number of rows and the longest span a whole number of steps, so the
 * edges and both ends of every lane are sounded, not interpolated.
 *
 * Worst case, 16 x 16 tiles: 4 coasts x 46 rows x 244 steps = 44 896 soundings.
 */
const HALF_WIDTH_ROWS = 6;
const ROW_PITCH = RULES.halfWidth / HALF_WIDTH_ROWS; // 0.0883
const ROW_COUNT = 46;
const EDGE_INSET = (RULES.margin - (ROW_COUNT - 1) * ROW_PITCH) / 2; // 0.0125
const MAX_STEPS = 61;
const STEP_PITCH = RULES.maxSpan / MAX_STEPS; // 0.0984
const MIN_STEPS = Math.ceil(RULES.minSpan / STEP_PITCH);

/* Look of the traffic. These only rank equally long lanes. */
const PREFERRED_OFFSHORE = 2.6;
const OFFSHORE_JITTER = 0.4;
const DRIFT_RATIO = 0.15;

const UNKNOWN = 0;
const CLEAR = 1;
const BLOCKED = 2;

interface Side {
  /** World axis the coast, and so its boats, runs along. */
  readonly axis: 'x' | 'z';
  /** Sign of the outward normal on the other axis. */
  readonly outward: 1 | -1;
  /** Position in the result; the near-camera sides come first. */
  readonly priority: number;
}

const SOUTH: Side = { axis: 'x', outward: 1, priority: 0 }; // +Z, near camera
const EAST: Side = { axis: 'z', outward: 1, priority: 1 }; // +X, near camera
const WEST: Side = { axis: 'z', outward: -1, priority: 2 }; // -X
const NORTH: Side = { axis: 'x', outward: -1, priority: 3 }; // -Z

interface Coast {
  readonly side: Side;
  /** Distance from the origin to the plateau edge. */
  readonly edge: number;
  /** Index of the last step; steps are centred on the middle of the coast. */
  readonly lastStep: number;
  /** Sounding results, ROW_COUNT entries per step. */
  readonly marks: Uint8Array;
  /** Candidate centre rows, most desirable first. */
  readonly rowOrder: readonly number[];
  /** Step around which lanes are preferably centred. */
  readonly focus: number;
}

interface Footprint {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

interface Route {
  readonly coast: Coast;
  readonly row: number;
  readonly firstStep: number;
  readonly stepCount: number;
}

type Sounder = (x: number, z: number) => boolean;

/**
 * Plans up to three non-intersecting lanes, at most one per side of the plateau.
 *
 * Never throws: invalid dimensions, a missing sampler, a sampler that throws or
 * returns anything but a finite number all resolve to fewer lanes or none.
 *
 * @param cols   plateau size along x, 1 to 16 tiles
 * @param rows   plateau size along z, 1 to 16 tiles
 * @param seed   varies the choice among equally long lanes, and the direction
 * @param height relief sampler, called at most 45 000 times
 * @returns lanes ordered +Z, +X, -X, -Z, skipping the sides without a lane
 */
export function shippingLanes(
  cols: number,
  rows: number,
  seed: number,
  height: HeightSampler,
): ShippingLane[] {
  if (!isTileCount(cols) || !isTileCount(rows) || typeof height !== 'function') return [];

  // Every draw happens up front, so the relief cannot shift the random sequence.
  const random = createRandom(seed);
  const clockwise = random() < 0.5;
  const westFirst = random() < 0.5;
  const south = createCoast(SOUTH, cols, rows, random);
  const east = createCoast(EAST, cols, rows, random);
  const west = createCoast(WEST, cols, rows, random);
  const north = createCoast(NORTH, cols, rows, random);

  const isDeep = createSounder(height);
  const near = planPair(south, east, RULES.maxLanes, [], isDeep);
  const slotsLeft = RULES.maxLanes - near.length;
  const far = westFirst
    ? planPair(west, north, slotsLeft, near, isDeep)
    : planPair(north, west, slotsLeft, near, isDeep);

  return [...near, ...far]
    .sort((a, b) => a.coast.side.priority - b.coast.side.priority)
    .map((route) => toLane(route, clockwise));
}

function isTileCount(value: number): boolean {
  return Number.isFinite(value) && value >= RULES.minTiles && value <= RULES.maxTiles;
}

/** Wraps the sampler: safe depth or not, never throwing, never over budget. */
function createSounder(height: HeightSampler): Sounder {
  let remaining: number = RULES.maxHeightCalls;
  return (x, z) => {
    if (remaining <= 0) return false;
    remaining -= 1;
    try {
      const bed = height(x, z);
      return Number.isFinite(bed) && bed <= RULES.maxBedHeight;
    } catch {
      return false;
    }
  };
}

function createCoast(side: Side, cols: number, rows: number, random: () => number): Coast {
  const length = side.axis === 'x' ? cols : rows;
  const edge = (side.axis === 'x' ? rows : cols) / 2;
  const reach = length + 2 * (RULES.margin - EDGE_INSET);
  const lastStep = Math.floor(reach / STEP_PITCH);

  const offshore = PREFERRED_OFFSHORE + (random() * 2 - 1) * OFFSHORE_JITTER;
  const drift = (random() * 2 - 1) * DRIFT_RATIO * length;
  const rowCost = (row: number): number => Math.abs(rowOffset(row) - offshore);
  const rowOrder = Array.from(
    { length: ROW_COUNT - 2 * HALF_WIDTH_ROWS },
    (_, index) => index + HALF_WIDTH_ROWS,
  ).sort((a, b) => rowCost(a) - rowCost(b) || a - b);

  return {
    side,
    edge,
    lastStep,
    marks: new Uint8Array((lastStep + 1) * ROW_COUNT),
    rowOrder,
    focus: lastStep / 2 + drift / STEP_PITCH,
  };
}

/** Distance of a row from the plateau edge. */
function rowOffset(row: number): number {
  return EDGE_INSET + row * ROW_PITCH;
}

/** World coordinate of a step on the axis of its coast. */
function stepPosition(coast: Coast, step: number): number {
  return ((step - coast.lastStep / 2) * RULES.maxSpan) / MAX_STEPS;
}

/** World coordinate of a row on the axis across its coast. */
function rowPosition(coast: Coast, row: number): number {
  return coast.side.outward * (coast.edge + rowOffset(row));
}

/**
 * Places up to `slots` lanes on two adjacent coasts. They compete for the
 * corner they share, so both orders are tried; more lanes win, then more length.
 * Soundings are memoised, so the second order mostly reuses the first one's.
 */
function planPair(
  first: Coast,
  second: Coast,
  slots: number,
  placed: readonly Route[],
  isDeep: Sounder,
): Route[] {
  const wanted = Math.min(slots, 2);
  let best: Route[] = [];

  for (const order of [[first, second], [second, first]]) {
    const routes: Route[] = [];
    for (const coast of order) {
      if (routes.length >= wanted) break;
      const reserved = [...placed, ...routes].map(reservedWater);
      const route = findLongestRoute(coast, reserved, isDeep);
      if (route) routes.push(route);
    }
    const improves =
      routes.length > best.length ||
      (routes.length === best.length && totalSteps(routes) > totalSteps(best));
    if (improves) best = routes;
    if (totalSteps(best) === wanted * MAX_STEPS) break;
  }
  return best;
}

function totalSteps(routes: readonly Route[]): number {
  return routes.reduce((total, route) => total + route.stepCount, 0);
}

/** Longest open run of the coast; ties go to the preferred row, then position. */
function findLongestRoute(
  coast: Coast,
  reserved: readonly Footprint[],
  isDeep: Sounder,
): Route | undefined {
  let best: Route | undefined;

  for (const row of coast.rowOrder) {
    let runStart = 0;
    // One step past the end closes the last run.
    for (let step = 0; step <= coast.lastStep + 1; step += 1) {
      if (step <= coast.lastStep && isOpen(coast, row, step, reserved, isDeep)) continue;
      const route = fitRoute(coast, row, runStart, step - 1);
      if (route && isBetter(route, best)) best = route;
      runStart = step + 1;
    }
    // Later rows are less desirable and cannot be longer.
    if (best?.stepCount === MAX_STEPS) break;
  }
  return best;
}

function isBetter(route: Route, best: Route | undefined): boolean {
  if (!best || route.stepCount > best.stepCount) return true;
  return (
    route.stepCount === best.stepCount &&
    route.row === best.row &&
    distanceToFocus(route) < distanceToFocus(best)
  );
}

function distanceToFocus(route: Route): number {
  return Math.abs(route.firstStep + route.stepCount / 2 - route.coast.focus);
}

/** Longest allowed lane inside an open run, as close to the focus as it fits. */
function fitRoute(coast: Coast, row: number, runStart: number, runEnd: number): Route | undefined {
  const stepCount = Math.min(MAX_STEPS, runEnd - runStart);
  if (stepCount < MIN_STEPS) return undefined;
  const ideal = Math.round(coast.focus - stepCount / 2);
  const firstStep = Math.max(runStart, Math.min(runEnd - stepCount, ideal));
  return { coast, row, firstStep, stepCount };
}

/** Whether the full width of a lane centred on `centreRow` is usable at `step`. */
function isOpen(
  coast: Coast,
  centreRow: number,
  step: number,
  reserved: readonly Footprint[],
  isDeep: Sounder,
): boolean {
  if (reserved.length > 0) {
    const slice = footprintOf({ coast, row: centreRow, firstStep: step, stepCount: 0 });
    if (reserved.some((other) => overlaps(slice, other))) return false;
  }
  const lastRow = centreRow + HALF_WIDTH_ROWS;
  for (let row = centreRow - HALF_WIDTH_ROWS; row <= lastRow; row += 1) {
    if (!isClear(coast, row, step, isDeep)) return false;
  }
  return true;
}

/** Memoised sounding of one lattice point. */
function isClear(coast: Coast, row: number, step: number, isDeep: Sounder): boolean {
  const index = step * ROW_COUNT + row;
  const known = coast.marks[index] ?? BLOCKED;
  if (known !== UNKNOWN) return known === CLEAR;

  const along = stepPosition(coast, step);
  const across = rowPosition(coast, row);
  const clear = coast.side.axis === 'x' ? isDeep(along, across) : isDeep(across, along);
  coast.marks[index] = clear ? CLEAR : BLOCKED;
  return clear;
}

function footprintOf(route: Route): Footprint {
  const { coast, row, firstStep, stepCount } = route;
  const start = stepPosition(coast, firstStep);
  const end = stepPosition(coast, firstStep + stepCount);
  const across = rowPosition(coast, row);
  const low = across - RULES.halfWidth;
  const high = across + RULES.halfWidth;
  return coast.side.axis === 'x'
    ? { minX: start, maxX: end, minZ: low, maxZ: high }
    : { minX: low, maxX: high, minZ: start, maxZ: end };
}

/**
 * Footprint grown by the gap between lanes. The gap exceeds a step, so a lane
 * cannot cross reserved water between two consecutive steps.
 */
function reservedWater(route: Route): Footprint {
  const { minX, maxX, minZ, maxZ } = footprintOf(route);
  const gap = RULES.laneGap;
  return { minX: minX - gap, maxX: maxX + gap, minZ: minZ - gap, maxZ: maxZ + gap };
}

function overlaps(a: Footprint, b: Footprint): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minZ <= b.maxZ && a.maxZ >= b.minZ;
}

/** All lanes of a colony circulate the same way around it, seen from above. */
function toLane(route: Route, clockwise: boolean): ShippingLane {
  const { coast, row, firstStep, stepCount } = route;
  const { axis, outward } = coast.side;
  const clockwiseIsPositive = axis === 'x' ? outward < 0 : outward > 0;
  const positive = clockwise === clockwiseIsPositive;

  const along = stepPosition(coast, positive ? firstStep : firstStep + stepCount);
  const across = rowPosition(coast, row);
  const span = (stepCount * RULES.maxSpan) / MAX_STEPS;

  return axis === 'x'
    ? { x: along, z: across, heading: positive ? Math.PI / 2 : (3 * Math.PI) / 2, span }
    : { x: across, z: along, heading: positive ? Math.PI : 0, span };
}

/** Mulberry32 seeded from all 64 bits, so fractional seeds differ too. */
function createRandom(seed: number): () => number {
  const view = new DataView(new ArrayBuffer(8));
  // Adding 0 folds -0 into 0.
  view.setFloat64(0, Number.isFinite(seed) ? seed + 0 : 0);
  let state = (Math.imul(view.getUint32(0), 0x9e3779b1) ^ view.getUint32(4)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}
