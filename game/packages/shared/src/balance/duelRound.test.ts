/** @verifies docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
import { describe, expect, it } from 'vitest';
import { combatStats, type FireOrder } from '../combat.js';
import { HULLS, MIN_CREW } from '../ships.js';
import { fleetAfter, fleetVolley, type FleetStatus, type FleetTactic } from '../fleetVolley.js';
import type { InstalledUpgrades } from '../items.js';

type Size = 's' | 'm' | 'l';
function vessel(
  id: string,
  size: Size,
  stance: FleetTactic = 'battery',
  upgrades: InstalledUpgrades = {},
  spotter = false,
) {
  const stats = combatStats({
    category: 'combat',
    size,
    crew: MIN_CREW[size],
    fuel: 5,
    anchored: false,
    externalObs: spotter,
    upgrades,
  });
  const hp = HULLS[`combat_${size}`].armorHp;
  const pilot: FleetStatus = {
    id,
    side: id.startsWith('A') ? 'attack' : 'defense',
    cargo: false,
    joined: 0,
    fired: null,
    stalled: null,
    guns: false,
    sensors: false,
    standing: stance,
    mobile: true,
    hp,
    maxHp: hp,
    roles:
      stance === 'pierce' || stance === 'patch'
        ? ['engineer']
        : stance === 'spread' || stance === 'guns'
          ? ['soldier']
          : ['pilot'],
    steelT: 0,
    fittings:
      stance === 'patch'
        ? ['repair_cassette']
        : stance === 'spread' || stance === 'pierce'
          ? ['salvo_router']
          : [],
  };
  return { pilot, stats };
}
type Warship = ReturnType<typeof vessel>;
function salvo(ships: Warship[], round: number) {
  const actor = ({ pilot, stats }: Warship) => ({
    id: pilot.id,
    hp: pilot.hp,
    threat: stats.air,
    mitigation: stats.mitigation,
    name: pilot.id,
  });
  const orders: FireOrder[] = ships.map((s) => ({
    source: actor(s),
    priority: 'weakest',
    candidates: ships
      .filter((t) => t.pilot.side !== s.pilot.side)
      .map((t) => ({ target: actor(t), power: s.stats.air })),
  }));
  return fleetVolley(
    orders,
    ships.map((s) => s.pilot),
    round,
  );
}
function duel(ships: Warship[]) {
  let rounds = 0,
    parts = 0;
  while (new Set(ships.map((s) => s.pilot.side)).size === 2 && rounds < 256) {
    const volley = salvo(ships, ++rounds);
    if (volley.actions.length !== 2) throw new Error('Empty turn with two armed formations');
    ships = ships
      .map(({ pilot, stats }) => {
        const action = volley.actions.find((a) => a.id === pilot.id);
        const spent = action?.patch?.source === 'repair_cassette';
        parts += Number(spent);
        return {
          stats,
          pilot: { ...pilot, ...fleetAfter(pilot, rounds, volley), fittings: spent ? [] : pilot.fittings },
        };
      })
      .filter((s) => s.pilot.hp > 0);
  }
  if (rounds === 256) throw new Error('Unresolved engagement');
  return {
    rounds,
    parts,
    remaining: ships.map((s) => s.pilot.id),
    hp: ships.map((s) => Number(s.pilot.hp.toFixed(5))),
  };
}
describe('Paid armed hulls at equal range, without withdrawal', () => {
  const sizes = ['s', 'm', 'l'] as const;
  it('keeps mirrored forces simultaneous across three hulls, three armor and weapon levels, with and without observation', () => {
    for (const size of sizes)
      for (const armor of [undefined, 2, 3] as const)
        for (const weapon of [undefined, 2, 3] as const)
          for (const eye of size === 's' ? [false, true] : [false]) {
            const a = vessel('A', size, 'battery', { armor, weapon }, eye);
            const b = vessel('B', size, 'battery', { armor, weapon }, eye);
            const expected = Math.ceil(a.pilot.maxHp / (a.stats.air * (1 - a.stats.mitigation)) - 1e-10);
            const result = duel([a, b]);
            expect(result.remaining).toEqual([]);
            expect(result.rounds, JSON.stringify({ size, armor, weapon, eye })).toBe(expected);
          }
  });
  it('charges a single patch and measures when sacrificing half a salvo matters', () => {
    const ledger = sizes.map((size) => duel([vessel('A', size, 'patch'), vessel('B', size)]));
    expect(ledger.every((r) => r.parts === 1)).toBe(true);
    expect(ledger[0]!.remaining).toEqual(['A']);
    expect(ledger[1]!.remaining).not.toEqual(['A']);
    expect(ledger[2]!.remaining).not.toEqual(['A']);
  });
  it('crosses from battery to piercing only beyond the second armor grade', () => {
    for (const armor of [undefined, 2, 3] as const) {
      const gun = (stance: FleetTactic) =>
        salvo([vessel('A', 'm', stance), vessel('B', 'l', 'battery', { armor })], 1).hits[0]!.damage;
      expect(gun('pierce') > gun('battery')).toBe(armor === 3);
    }
  });
  it('gives a larger force endurance without increasing its firing frequency', () => {
    for (const size of sizes)
      for (const n of [1, 2, 5, 9]) {
        const wing = Array.from({ length: n }, (_, i) => vessel('A' + i, size));
        const lone = vessel('B', size);
        const exchange = salvo([...wing, lone], 1);
        expect(exchange.hits).toHaveLength(2);
        expect(exchange.hits[0]!.damage).toBe(exchange.hits[1]!.damage);
        expect(duel([...wing, lone]).remaining).toHaveLength(n - 1);
      }
  });
  it('does not reassign spare shares or exceed full power with over five targets', () => {
    for (const n of [1, 2, 3, 4, 5, 6, 11]) {
      const group = Array.from({ length: n }, (_, i) => vessel('B' + i, 'm'));
      const gun = vessel('A', 'm', 'spread');
      const run = salvo([...group, gun], 1);
      expect(run.hits.filter((h) => h.source === 'A').reduce((s, h) => s + h.damage, 0)).toBeCloseTo(
        gun.stats.air * Math.min(1, n / 5),
      );
    }
  });
});
