/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @verifies docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { readEncounters } from '../../src/sim/probeJournal.js';
import {
  COMBAT, hullRadar, JUNK_DECAY_KEEP_PER_DAY, POST_MAX, PROBE_SCAN_PC, shieldDeadlineMs, telescopeRangePc,
} from '@atg/shared';
import { probePicture, type ChartTrack } from '../../src/sim/probeReading.js';
import { config } from '../../src/config.js';

const now = 1_800_000_000_000;
const track = (family: ChartTrack['family'], facts: ChartTrack['facts'], owner_id: string | null = null,
  x = 0, subject: string = family): ChartTrack => ({
    family, subject, facts, owner_id, path: { x, y: 0 }, start_ms: now - 100, end_ms: null,
  });
const probe = (level: number, x = 0) => track('hull', {
  hull_category: 'probe', probe_level: level, status: 'idle',
}, 'captain', x, 'observer');
const world = track('body', {
  name: 'Cloud', body_type: 'planet', seed: 'secret', owner_name: 'Other', is_starter: false,
  climate: 'cold', size: 's', quality: 'B', tiles: 7, population: 1234, defenses: 2,
  config: { secret: true }, buildings: [], deposits: [], roles: [], shared: [],
}, 'other');
const ship = track('hull', {
  name: 'Visitor', owner_name: 'Other', hull_category: 'probe', hull_size: null,
  status: 'transit', probe_level: 3, cargo: { ore: 73 }, fuel: { cold: 78 },
}, 'other');
ship.path.flight = { to: { x: 200, y: 0 }, departMs: now - 10, arriveMs: now + 90, bends: [] };
const scope = track('body', { body_type: 'planet', telescope: 3, roles: [] }, 'captain', 0, 'tower');

describe('the last reading uses the visible grade at the boundary', () => {
  it('uses the near scan but never copies private inputs', () => {
    const picture = probePicture(probe(1, PROBE_SCAN_PC), world, now, []);
    expect(picture).toMatchObject({ kind: 'planet', name: 'Cloud', intel: {
      tier: 4, quality: 'B', populationEstimate: 1200, defenseCount: 2,
    } });
    expect(JSON.stringify(picture)).not.toMatch(/secret|seed|config|owner_id|service_rates/);
  });
  it.each([2, 3])('loses the inner details at the last rim of a level %i probe', level => {
    const eye = probe(level, hullRadar({ hullCategory: 'probe', probeLevel: level }).radiusPc);
    const picture = probePicture(eye, world, now, []);
    expect(picture).toMatchObject({ intel: { tier: 1, climate: 'cold' } });
    expect(JSON.stringify(picture)).not.toMatch(/quality|tiles|population|techDna|defenseCount/);
    expect(probePicture(eye, world, now, [scope])).toMatchObject({ intel: { tier: 3, defenseCount: 2 } });
    expect(probePicture(eye, world, now, [{ ...scope, start_ms: now + 1 }])).toEqual(picture);
    expect(probePicture(eye, world, now, [{ ...scope, end_ms: now - 1 }])).toEqual(picture);
  });
  it('uses the target position and only permitted flight information', () => {
    const silhouette = probePicture(probe(1), ship, now, []);
    expect(silhouette).toMatchObject({ kind: 'hull', x: 20, y: 0, name: 'Visitor', tier: 0 });
    expect(JSON.stringify(silhouette)).not.toMatch(/probeLevel|fuel|heading|cargo|destination|owner_id|flight/);
    const heading = probePicture(probe(2), ship, now, []);
    expect(heading).toMatchObject({ tier: 1, heading: { x: 1, y: 0 } });
    expect(heading).not.toHaveProperty('destination');
    expect(probePicture(probe(1), ship, now, [scope])).toMatchObject({
      tier: 3, probeLevel: 3, destination: { x: 200, y: 0 }, manifest: { cargo: { ore: 73 } },
    });
  });
  it('keeps the flare, never a fuel stock, and excludes a secret gate endpoint', () => {
    const star = track('body', { body_type: 'star', name: 'Blue', star_class: 's',
      star_fuel_stock: 1, star_fuel_initial: 100, star_flare_fraction: 0.1, r_nova: 10 });
    const flare = probePicture(probe(1), star, now, []);
    expect(flare).toMatchObject({ kind: 'star', flaring: true });
    expect(JSON.stringify(flare)).not.toMatch(/stock|initial|fraction/);
    const gate = track('gate', { name: 'East', status: 'active', restricted: true,
      permits: ['secret-guest'], ends: ['world', 'secret-end'], toll_amount: 2, toll_resource: 'water' });
    const picture = probePicture(probe(1), gate, now, []);
    expect(picture).toMatchObject({ kind: 'gate', name: 'East', admitted: false, tollAmount: 2 });
    expect(JSON.stringify(picture)).not.toContain('secret');
  });
  it('shows a wreck without its old cargo, evaluates debris at exit and names nobody, even through a strategic scope', () => {
    const wreck = track('hull', { ...ship.facts, status: 'derelict' });
    expect(probePicture(probe(1), wreck, now, [])).toEqual({
      id: 'hull', kind: 'wreck', x: 0, y: 0, name: 'Visitor', category: 'probe', size: null,
    });
    const debris = track('junk', { amount: 100, asOfMs: now - 86_400_000 / config.TIME_SCALE });
    expect(probePicture(probe(1), debris, now, [])).toEqual({
      id: 'junk', x: 0, y: 0, kind: 'debris', name: null, amountT: 100 * JUNK_DECAY_KEEP_PER_DAY,
    });
    expect(probePicture(probe(1), debris, now, [scope])).toEqual(probePicture(probe(1), debris, now, []));
  });
});

it('takes the left limit when a second instrument starts or ends sight at the same instant', () => {
  const level = 3, radius = telescopeRangePc(level);
  const ahead = { ...scope, path: { x: 20 + radius, y: 0 } };
  const behind = { ...scope, path: { x: 20 - radius, y: 0 } };
  const leaving = probe(1, 20 - PROBE_SCAN_PC);
  expect(probePicture(leaving, ship, now, [ahead], true)).not.toHaveProperty('manifest');
  expect(probePicture(leaving, ship, now, [behind], true)).toHaveProperty('manifest');
  expect(probePicture(leaving, ship, now, [{ ...scope, start_ms: now }], true)).not.toHaveProperty('manifest');
  expect(probePicture(leaving, ship, now, [{ ...scope, end_ms: now }], true)).toHaveProperty('manifest');
  expect(probePicture(leaving, ship, now, [ahead])).toHaveProperty('manifest');
});

it('reads a whole run of near planets without fetching any supporting fleet', async () => {
  const query = vi.fn(async () => ({ rows: [] }));
  const c = { query } as unknown as pg.PoolClient;
  const visits = Array.from({ length: 256 }, (_, i) => ({
    probe: probe(1), other: { ...world, subject: String(i) }, observer: '1', target: String(i + 2),
    entry_ms: now - 100, exit_ms: now,
  }));
  const readings = await readEncounters(c, visits, now);
  expect(readings).toHaveLength(256);
  expect(readings.every(r => r.picture.kind === 'planet' && r.picture.intel.tier === 4)).toBe(true);
  expect(query).not.toHaveBeenCalled();
});

it('stores only the planet figures printed on the chart, without a forecast or address for a hail', () => {
  const subject = { ...world, facts: { ...world.facts, deposits: [{
    resource: 'ore', initial_t: 103.49, amount_t: 52.75, rate_t_per_day: -2, as_of: new Date(now),
  }] } };
  const entry = probePicture(probe(1), subject, now, []);
  expect(entry.kind).toBe('planet');
  if (entry.kind !== 'planet') throw new Error('Missing planet');
  expect(entry.intel.deposits).toEqual([{ resource: 'ore', remainingT: 53, initialT: 103 }]);
  expect(entry.intel.techDna?.available.length).toBeGreaterThan(0);
  expect(JSON.stringify(entry.intel)).not.toMatch(/dryAt|maxLevel|ownerId|scan"/);
});

it('bounds telescope support without cutting off the reach of a fully staffed post', async () => {
  const edge = telescopeRangePc(3, 1 + POST_MAX);
  const scopeAtEdge = { ...scope, path: { x: edge, y: 0 }, slot: 0,
    facts: { ...scope.facts, service_rates: { posts: { sight: POST_MAX } } } };
  const query = vi.fn(async (_sql: string, values: unknown[]) => {
    expect(values).toContain(edge);
    return { rows: [scopeAtEdge] };
  });
  const c = { query } as unknown as pg.PoolClient;
  const eye = probe(2, telescopeRangePc(1));
  const visits = [{ observer: '1', target: '2', probe: eye, other: world, entry_ms: now - 100, exit_ms: now }];
  const [reading] = await readEncounters(c, visits, now);
  expect(reading?.picture).toMatchObject({ intel: { tier: 3 } });
  expect(probePicture(eye, world, now, [{ ...scopeAtEdge, facts: scope.facts }]))
    .toMatchObject({ intel: { tier: 1 } });
});

it('keeps the incoming heading if a visible flight ends at the instant of loss', () => {
  const end = ship.path.flight!.arriveMs;
  const eye = probe(1, ship.path.flight!.to.x - PROBE_SCAN_PC);
  expect(probePicture(eye, ship, end, [scope], true)).toMatchObject({
    x: 200, heading: { x: 1, y: 0 }, destination: { x: 200, y: 0 },
  });
  expect(probePicture(eye, ship, end, [scope])).toMatchObject({ heading: null, destination: null });
});

it('records protection on the departing side of a shield boundary or expiry', () => {
  const eye = probe(1, 20 - PROBE_SCAN_PC);
  const target = (x: number, createdMs: number) => ({ ...ship, facts: { ...ship.facts,
    shield: { primary: { x, y: 0 }, createdMs, voided: false } } });
  const entering = target(20 + COMBAT.shieldPc, now - 50);
  expect(probePicture(eye, entering, now, [], true)).toMatchObject({ protected: false });
  expect(probePicture(eye, entering, now, [])).toMatchObject({ protected: true });
  const ending = target(20 - COMBAT.shieldPc, now - shieldDeadlineMs(0));
  expect(probePicture(eye, ending, now, [], true)).toMatchObject({ protected: true });
  expect(probePicture(eye, ending, now, [])).toMatchObject({ protected: false });
});
