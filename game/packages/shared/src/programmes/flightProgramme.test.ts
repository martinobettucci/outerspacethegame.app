/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/EXCHANGE.md §11.7 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { it, expect, describe } from 'vitest';
import {
  tollManifest, programmeSpare,
  currentManoeuvre,
  programmePoints,
  programmeTape,
  programmeAdvanced,
  programmeMatches,
  type FlightRecord,
  type FlightProgramme,
  type Passage,
  type Shuttle,
} from './flightProgramme.js';
import { slotTime } from './fleetClock.js';
const home = { id: 'a', x: 10, y: 15 },
  away = { id: 'b', x: 20, y: 15 },
  entry = { id: 'c', x: 12, y: 15 },
  exit = { id: 'd', x: 13, y: 16 };
const out = { resource: 'ore', tons: 1, floor: 2 } as const;
const head = { period: 2, start: { x: 10, y: 15 }, checks: [] };
const freight: Shuttle = {
  kind: 'shuttle',
  ...head,
  home,
  away,
  out,
  back: { ...out, resource: 'water' },
};
const trade: Passage = {
  kind: 'trade',
  ...head,
  home,
  away,
  out: { ...out, minimum: 2 },
  back: { resource: 'water', tons: 1, maximum: 1 },
  refillBelow: 30,
  gate: null,
};
const route = (p: FlightProgramme) =>
  programmeTape(p)
    .map((s) => s.kind + ('port' in s ? '.' + s.port.id : ''))
    .join(' ');
it('protects the freight, its proceeds and later gate tolls during an unplanned stop', () => {
  const cargo = { ore: 1.25, water: 3, fuel_cells: 4 };
  const returning = programmeTape(freight).findIndex(s => s.kind === 'load' && s.leg === 'back') + 1;
  expect(programmeSpare(freight, { index: 2 }, cargo)).toEqual({ ...cargo, ore: 0.25 });
  expect(programmeSpare(freight, { index: returning }, cargo)).toEqual({ ...cargo, water: 2 });
  const gates = { ...trade, gate: { id: 'g', resource: 'ore' as const, tollCap: 0.25, via: { entry, exit } } };
  expect(programmeSpare(gates, { index: 2 }, cargo).ore).toBe(0);
  const index = programmeTape(gates).findIndex(s => s.kind === 'buy') + 1;
  expect(programmeSpare(gates, { index, cells: 3, bought: 2.5 }, cargo)).toEqual({ ore: 1, water: 0.5, fuel_cells: 1 });
  expect(cargo.ore).toBe(1.25);
});

function begin(signature: FlightProgramme, anchor = 1_800_000_000_000): FlightRecord {
  return {
    shipId: 'ship',
    id: 'issue',
    signature,
    phase: programmeTape(signature)[0]!.kind,
    progress: { index: 0 },
    wake: 0,
    completed: 0,
    anchor,
    slot: 0,
    due: anchor,
    blocked: null,
    lastAt: null,
    lastAction: null,
  };
}
it('handles paid services in order, never unloads an unsigned return or manufactures a backhaul', () => {
  expect(route(freight)).toBe(
    'load.a fly.b arrive.b land.b unload.b load.b fly.a arrive.a land.a unload.a',
  );
  expect(route({ ...freight, back: null })).toBe(
    'load.a fly.b arrive.b land.b unload.b fly.a arrive.a land.a',
  );
  expect(route(trade)).toBe(
    'load.a fly.b arrive.b land.b sell.b buy.b fly.a arrive.a land.a unload.a receipts.a refill.a',
  );
});
it('approaches dispersed endpoints once per direction, even on a direct pair', () => {
  const gate = { id: 'g', resource: 'ore' as const, tollCap: 3 };
  expect(route({ ...trade, gate })).toBe(
    'load.a gate.b fly.b arrive.b land.b sell.b buy.b gate.a fly.a arrive.a land.a unload.a receipts.a refill.a',
  );
  const via = { ...trade, gate: { ...gate, via: { entry, exit } } };
  expect(programmePoints(via)).toEqual([home, entry, exit, away]);
  expect(route(via)).toBe(
    'load.a fly.c arrive.c gate.d fly.d arrive.d fly.b arrive.b land.b sell.b buy.b fly.d arrive.d gate.c fly.c arrive.c fly.a arrive.a land.a unload.a receipts.a refill.a',
  );
  expect(route({ ...trade, gate: { ...gate, via: { entry: home, exit } } })).toContain(
    'load.a gate.d fly.d arrive.d fly.b',
  );
});
it('keeps intercept and delivery distinct', () => {
  expect(route({ ...head, kind: 'support', leader: 'l', resource: 'fuel_cold', floor: 2, limit: 8 })).toBe(
    'intercept meet transfer',
  );
  expect(route({ ...head, kind: 'escort', leader: 'l', retaliate: true })).toBe('intercept meet guard');
  expect(route({ ...head, kind: 'patrol', points: [entry, away, home], engage: 'hold' })).toBe(
    'fly.c arrive.c fly.b arrive.b fly.a arrive.a',
  );
});
describe.each([1, 60, 1800, 3600, 7200, 10_500, 86_400, 12.5])('historical service ×%i', (scale) => {
  it('carries net proceeds only through the transaction and returns to the anchor after a missed slot', () => {
    let r = begin(trade);
    const plan = { anchorMs: r.anchor, periodDays: r.signature.period, scale };
    const future = slotTime(plan, 5);
    while (!r.completed) {
      const step = currentManoeuvre(r);
      const delayed = step.kind === 'fly' && step.port === home;
      const change =
        step.kind === 'sell' ? { cells: 4 } : step.kind === 'buy' ? { cells: 2, bought: 1 } : {};
      if (step.kind === 'buy') expect(r.progress.cells).toBe(4);
      if (step.kind === 'unload') expect(r.progress.bought).toBe(1);
      r = programmeAdvanced(r, r.due!, scale, step.kind, change, delayed ? future + 1 : undefined);
    }
    expect(r.slot).toBe(6);
    expect(r.due).toBe(slotTime(plan, 6));
    expect(r.progress).toEqual({
      index: 0,
      previous: programmeTape(trade).map((step, index) => ({
        index,
        at: expect.any(Number),
        action: step.kind,
      })),
    });
    expect(r.progress.previous?.at(-1)?.at).toBe(future + 1);
    expect(r.lastAt).toBe(future + 1);
    expect(r.completed).toBe(1);
    expect(r.wake).toBe(programmeTape(trade).length);
  });
  it('never departs twice on a boundary following an exact resumption', () => {
    let r = begin({ ...head, kind: 'escort', leader: 'l', retaliate: true });
    const clock = { anchorMs: r.anchor, periodDays: head.period, scale };
    r = { ...r, due: slotTime(clock, 8) };
    for (let i = 0; i < 3; i++) r = programmeAdvanced(r, r.due!, scale, 'served');
    expect(r.due).toBe(slotTime(clock, 9));
  });
});
it('refuses waits, stale wake numbers, changed pilot, new issuance, stale time and corrupt steps', () => {
  const r = begin(freight);
  expect(programmeMatches(r, 'p', 'p', r.id, 0, r.anchor)).toBe(true);
  for (const [owner, id, wake, due] of [
    ['q', r.id, 0, r.anchor],
    ['p', 'new', 0, r.anchor],
    ['p', r.id, 2, r.anchor],
    ['p', r.id, 0, r.anchor + 1],
  ] as const)
    expect(programmeMatches(r, owner, 'p', id, wake, due)).toBe(false);
  expect(() => programmeAdvanced({ ...r, blocked: 'wait' }, r.anchor, 1, 'no')).toThrow();
  expect(() => programmeAdvanced(r, r.anchor + 1, 1, 'no')).toThrow();
  expect(() => programmeAdvanced(r, r.anchor, 1, 'no', {}, r.anchor - 1)).toThrow();
  expect(() => currentManoeuvre({ ...r, phase: 'sell' })).toThrow();
});

it('keeps only the latest two loops and never invents old receipts', () => {
  let t = begin({ ...head, kind: 'escort', leader: 'l', retaliate: true });
  const advance = (text: string) => {
    t = programmeAdvanced(t, t.due!, 3600, text);
  };
  advance('lost');
  // Simulate an existing in-progress row issued before receipts were retained.
  delete t.progress.current;
  advance('seen');
  advance('first');
  expect(t.progress.previous?.map((x) => x.index)).toEqual([1, 2]);
  expect(t.progress.previous?.map((x) => x.action)).toEqual(['seen', 'first']);
  for (let i = 0; i < 99; i++) advance('entry ' + i);
  advance('latest');
  expect(t.progress.previous?.map((x) => x.action)).toEqual(['entry 96', 'entry 97', 'entry 98']);
  expect(t.progress.current?.map((x) => x.action)).toEqual(['latest']);
});

describe('manifest reserved throughout a circuit', () => {
  const make = (resource: 'ore' | 'water' | 'fuel_cells'): Passage => ({
    ...trade,
    gate: { id: 'g', resource, tollCap: 0.25, via: { entry, exit } },
  });
  it('keeps the outbound load apart across the paid approach, then asks for the return only', () => {
    const p = make('ore'),
      steps = programmeTape(p);
    const outbound = steps.findIndex((s) => s.kind === 'gate');
    expect(tollManifest(p, undefined, { ore: 0.5 })).toEqual({ remaining: 2, protectedT: 0, spare: 0.5 });
    for (const index of [1, outbound])
      expect(tollManifest(p, { index }, { ore: 1.5 })).toEqual({
        remaining: 2,
        protectedT: 1,
        spare: 0.5,
      });
    expect(tollManifest(p, { index: outbound + 1 }, { ore: 1.25 })).toEqual({
      remaining: 1,
      protectedT: 1,
      spare: 0.25,
    });
    expect(tollManifest(p, { index: steps.findIndex((s) => s.kind === 'buy') }, { ore: 0.25 })).toEqual({
      remaining: 1,
      protectedT: 0,
      spare: 0.25,
    });
  });
  it('does not count proceeds or acquired cargo as spare on either side of payment', () => {
    const p = make('fuel_cells'),
      steps = programmeTape(p);
    const buy = steps.findIndex((s) => s.kind === 'buy'),
      back = steps.findIndex((s, i) => i > buy && s.kind === 'gate');
    expect(tollManifest(p, { index: buy, cells: 4 }, { fuel_cells: 4.25 })).toEqual({
      remaining: 1,
      protectedT: 4,
      spare: 0.25,
    });
    expect(tollManifest(p, { index: back, cells: 2, bought: 1.25 }, { fuel_cells: 2.25 })).toEqual({
      remaining: 1,
      protectedT: 2,
      spare: 0.25,
    });
    expect(tollManifest(make('water'), { index: back, cells: 2, bought: 1.25 }, { water: 1.5 })).toEqual({
      remaining: 1,
      protectedT: 1.25,
      spare: 0.25,
    });
    expect(tollManifest(p, { index: back + 1, cells: 2 }, { fuel_cells: 2 })).toEqual({
      remaining: 0,
      protectedT: 2,
      spare: 0,
    });
    expect(tollManifest(p, { index: steps.length - 1, cells: 2 }, { fuel_cells: 2 })).toEqual({
      remaining: 0,
      protectedT: 0,
      spare: 2,
    });
  });
});
