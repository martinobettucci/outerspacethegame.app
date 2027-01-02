/** @verifies docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
import { describe, expect, it } from 'vitest';
import type { FireOrder } from './combat.js';
import {
  fleetAfter,
  fleetRotation,
  fleetTactic,
  fleetVolley,
  FLEET_RULES,
  FLEET_TACTICS,
  patchSupply,
  tacticBlock,
  type FleetStatus,
  type FleetTactic,
} from './fleetVolley.js';

function h(
  id: string,
  standing: FleetTactic = 'battery',
  overrides: Partial<FleetStatus> = {},
): FleetStatus {
  return {
    id,
    side: id[0] === 'A' ? 'attack' : 'defense',
    cargo: false,
    joined: 0,
    fired: null,
    stalled: null,
    guns: false,
    sensors: false,
    standing,
    mobile: true,
    hp: 80,
    maxHp: 100,
    roles: ['pilot', 'soldier', 'engineer'],
    steelT: 1,
    fittings: ['salvo_router', 'fab_bay'],
    ...overrides,
  };
}
const actor = (u: FleetStatus) => ({ id: u.id, hp: u.hp, name: u.id, mitigation: 0, threat: 20 });
function aim(ships: FleetStatus[]): FireOrder[] {
  return ships.map((s) => ({
    source: actor(s),
    priority: 'weakest',
    candidates: ships.filter((o) => s.side !== o.side).map((t) => ({ target: actor(t), power: 20 })),
  }));
}
const fire = (ships: FleetStatus[], r = 1) => fleetVolley(aim(ships), ships, r);
describe('a simultaneous pair with a single activation per camp', () => {
  it('retains the declared shooter ahead of lower-ID relief on both sides', () => {
    const ships = ['A', 'B'].flatMap((side) => [
      h(side + '1', 'battery', { cohort: 2 }),
      h(side + '9', 'battery', { cohort: 0 }),
      h(side + '2', 'battery', { cohort: 1 }),
    ]);
    const active = (fleet: FleetStatus[]) => fleetRotation(aim(fleet).reverse(), fleet, 1);
    expect(active(ships)).toEqual(['A9', 'B9']);
    expect(active([...ships].reverse())).toEqual(['A9', 'B9']);
    const unavailable = ships.map((s) => (s.id.endsWith('9') ? { ...s, hp: 0 } : s));
    expect(active(unavailable)).toEqual(['A2', 'B2']);
    const used = ships.map((s) => (s.id.endsWith('9') ? { ...s, fired: 1 } : s));
    expect(fleetRotation(aim(used), used, 2)).toEqual(['A2', 'B2']);
  });
  it('rotates through armed hulls, including older members of an allied fleet before a newcomer', () => {
    let roster = ['A1', 'A2', 'A3', 'B1'].map((id) => h(id));
    const sequence = [];
    for (let r = 1; r <= 4; r++) {
      if (r === 2) roster.push(h('A0', 'battery', { joined: 1 }));
      const result = fire(roster, r);
      sequence.push(result.actions.map((a) => a.id));
      expect(fleetRotation(aim(roster).reverse(), [...roster].reverse(), r)).toEqual(sequence.at(-1));
      roster = roster.map((s) => ({ ...s, ...fleetAfter(s, r, result) }));
    }
    expect(sequence).toEqual([
      ['A1', 'B1'],
      ['A2', 'B1'],
      ['A3', 'B1'],
      ['A0', 'B1'],
    ]);
  });
  it('excludes missing, dead, friendly, duplicate, early and out-of-scope targets', () => {
    const ships = [
      h('A', 'spread'),
      h('B'),
      h('C', 'battery', { hp: 0 }),
      h('A2'),
      h('D', 'battery', { joined: 1 }),
    ];
    const orders = aim(ships);
    const source = orders[0]!;
    const valid = source.candidates[0]!;
    source.candidates = [
      valid,
      valid,
      { target: actor(h('X')), power: 10 },
      { target: actor(h('A2')), power: 10 },
      { target: actor(h('C')), power: 10 },
    ];
    const result = fleetVolley([source], ships, 1);
    expect(result.hits).toEqual([{ source: 'A', target: 'B', damage: 4 }]);
    expect(fleetRotation(orders.slice(-1), ships, 1)).toEqual([]);
    expect(fleetRotation([], ships, 1)).toEqual([]);
    expect(fleetRotation([{ ...source, candidates: [] }], ships, 1)).toEqual([]);
  });
  it('delivers both lethal shots regardless of input order', () => {
    const s = [h('A', 'battery', { hp: 20 }), h('B', 'battery', { hp: 20 })];
    const r = fire(s);
    expect(fire([...s].reverse())).toEqual(r);
    expect(r.impacts.map((a) => a.hp)).toEqual([0, 0]);
    expect(r.effects).toEqual([]);
  });
  it('chooses a named legal opponent only for the requested round', () => {
    const s = [h('A', 'battery', { order: { round: 2, targetId: 'C', tactic: 'drive' } }), h('B'), h('C')];
    expect(fire(s, 1).actions[0]).toMatchObject({ tactic: 'battery', targetIds: ['B'] });
    expect(fire(s, 2).actions[0]).toMatchObject({ tactic: 'drive', targetIds: ['C'] });
    expect(fire(s, 3).actions[0]).toMatchObject({ tactic: 'battery', targetIds: ['B'] });
    expect(fire([s[0]!, s[1]!], 2).actions[0]?.targetIds).toEqual(['B']);
  });
  it('never promotes an unavailable command to a free special attack', () => {
    const empty = h('A', 'spread', { roles: [], fittings: [] });
    expect(fire([empty, h('B')]).hits[0]?.damage).toBe(20);
    expect(tacticBlock(empty, 'drive')).toBe('soldier');
    expect(tacticBlock(empty, 'sensors')).toBe('engineer');
    expect(tacticBlock(empty, 'evade')).toBe('pilot');
    expect(tacticBlock(h('A', 'battery', { mobile: false }), 'escort')).toBe('mobile');
    expect(tacticBlock(h('A', 'battery', { fittings: [] }), 'spread')).toBe('router');
    expect(tacticBlock(h('A', 'battery', { hp: 100 }), 'patch')).toBe('intact');
    expect(tacticBlock(h('A', 'battery', { steelT: 0 }), 'patch')).toBe('parts');
    for (const k of FLEET_TACTICS) expect(fleetTactic(k)).toBe(k);
    expect(fleetTactic('__proto__')).toBe('battery');
  });
});
describe('formation and subsystems', () => {
  it('pays exactly one fifth per distinct target including a single interposing hull', () => {
    for (let n = 1; n < 9; n++) {
      const ships = [h('A', 'spread'), ...Array.from({ length: n }, (_, i) => h('B' + i))];
      const a = fire(ships);
      expect(a.actions[0]?.targetIds).toHaveLength(Math.min(5, n));
      expect(a.hits.filter((hit) => hit.source === 'A').map((x) => x.damage)).toEqual(
        Array(Math.min(5, n)).fill(4),
      );
      ships[1]!.standing = 'interpose';
      expect(fire(ships).hits.filter((x) => x.source === 'A')).toEqual([
        { source: 'A', target: 'B0', damage: 4 },
      ]);
    }
  });
  it('redirects an attack against a freighter if and only if the escort is a legal target', () => {
    const ships = [h('A', 'transports'), h('B', 'escort'), h('C', 'battery', { cargo: true })];
    expect(fire(ships).actions[1]?.cover).toBe(true);
    const restricted = aim(ships);
    restricted[0]!.candidates.shift();
    expect(fleetVolley(restricted, ships, 1).actions[0]?.targetIds).toEqual(['C']);
    ships[0]!.standing = 'battery';
    expect(fire(ships).actions[1]?.cover).toBe(false);
    ships[1]!.standing = 'interpose';
    expect(fire(ships).actions[1]?.cover).toBe(true);
  });
  it('reduces opposing damage and costs firepower when dodging, even against piercing shots', () => {
    const ships = [h('A', 'pierce'), h('B', 'evade')];
    const orders = aim(ships);
    orders[0]!.candidates[0]!.target.mitigation = 0.3;
    expect(fleetVolley(orders, ships, 1).hits.map((x) => x.damage)).toEqual([8, 10]);
    ships[0]!.standing = 'battery';
    expect(fleetVolley(orders, ships, 1).hits[0]?.damage).toBe(7);
  });
  it('does not pin a withdrawing vessel indefinitely', () => {
    const a = h('A', 'drive'),
      b = h('B');
    const one = fire([a, b]);
    expect(one.effects).toEqual([{ id: 'B', kind: 'drive' }]);
    const after = { ...b, ...fleetAfter(b, 1, one) };
    expect(fire([a, after], 2).effects).toEqual([]);
    expect(fire([a, after], 3).effects).toEqual(one.effects);
  });
  it('defers gun and sensor damage to the next activation and then clears it', () => {
    const a = h('A', 'guns'),
      b = h('B', 'sensors');
    const first = fire([a, b]);
    expect(first.hits.map((x) => x.damage)).toEqual([10, 10]);
    const damaged = [a, b].map((s) => ({ ...s, ...fleetAfter(s, 1, first) }));
    const pass = fleetVolley([], damaged, 2);
    expect(fleetAfter(damaged[0]!, 2, pass).sensors).toBe(true);
    const later = fire(damaged, 3);
    expect(later.actions[0]?.tactic).toBe('battery');
    expect(later.hits.map((x) => x.damage)).toEqual([20, 5]);
    expect(fleetAfter(damaged[1]!, 3, later).guns).toBe(false);
  });
  it('makes a surviving hold eligible for a breach, leaving a wreck to the ordinary loss path', () => {
    expect(fire([h('A', 'breach'), h('B')]).effects).toEqual([{ id: 'B', kind: 'breach' }]);
    expect(fire([h('A', 'breach'), h('B', 'battery', { hp: 10 })]).effects).toEqual([]);
  });
  it('charges only actual repairs and caps them before incoming shots', () => {
    const b = h('B');
    for (const [hp, remaining] of [
      [95, 80],
      [30, 22],
      [5, 0],
    ] as const) {
      const a = h('A', 'patch', { hp });
      const r = fire([a, b]);
      expect(r.actions[0]?.patch).toEqual({
        source: 'steel_l',
        hp: Math.min(100 - hp, FLEET_RULES.repairHp),
      });
      expect(fleetAfter(a, 1, r).hp).toBe(remaining);
      expect(r.hits[0]?.damage).toBe(10);
      expect(fleetAfter(a, 1, fleetVolley(aim([a, b]).slice(0, 1), [a, b], 1)).hp).toBe(
        Math.min(100, hp + 12),
      );
    }
    const small = h('A', 'patch', { fittings: ['repair_cassette'], steelT: 0 });
    expect(patchSupply(small)).toBe('repair_cassette');
    expect(patchSupply({ ...small, hp: 0 })).toBeNull();
    expect(patchSupply({ ...small, steelT: 2, fittings: ['repair_cassette', 'hull_patch_kit'] })).toBe(
      'steel_l',
    );
    for (const s of [
      { ...small, hp: 100 },
      { ...small, fittings: [] },
      { ...small, roles: [] },
    ]) {
      expect(fire([s, b]).actions[0]?.patch).toBeUndefined();
    }
  });
});
