/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 29–30 | docs/DAT.md §14.141
 * @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 5, 29.2, 29.6, 30 | docs/BALANCE_LOG.md Round 53 */
import { expect, it } from 'vitest';
import { ammunition } from './ammunition.js';
import { colonyGraceUntilMs } from './colonization.js';
import { COMBAT, shieldDeadlineMs } from './combat.js';
import { DESCENT } from './descent.js';
import { groundAllowed, landTransport, type Approach, type GroundRights } from './groundLanding.js';
import { emptyParty } from './groundParty.js';
import { tradeCounts } from './trades.js';

const rights: GroundRights = {
  nowMs: shieldDeadlineMs(0), scale: 1, worlds: 2, authority: true, sanctuary: false, truce: false, pendingTruce: false, siege: false,
  account: { createdMs: 0, voided: false, distancePc: COMBAT.shieldPc },
};

it('honours real shield and bond edges, the scaled grace, the last world, authority, sanctuary and truce', () => {
  expect(groundAllowed(rights)).toBe(true);
  for (const change of [{ worlds: 1 }, { nowMs: rights.nowMs - 1 }, { authority: false },
    { sanctuary: true }, { truce: true }, { starter: { boundUntilMs: null } },
    { starter: { boundUntilMs: rights.nowMs + 1 } }]) {
    expect(groundAllowed({ ...rights, ...change })).toBe(false);
  }
  expect(groundAllowed({ ...rights, starter: { boundUntilMs: rights.nowMs } })).toBe(true);
  for (const scale of [1, 3600]) {
    const nowMs = colonyGraceUntilMs(17, scale);
    const world = { ...rights, scale, nowMs, colonizedMs: 17, account: { ...rights.account, voided: true } };
    expect(groundAllowed(world)).toBe(true);
    expect(groundAllowed({ ...world, nowMs: nowMs - 1 })).toBe(false);
  }
});

const gun = { id: 'a', key: 'turret_light', level: 1, powered: true, responds: true } as const;
const approach: Approach = {
  size: 'm', hp: 140, armour: 1, cover: false, distance: 0, crew: [],
  stock: { ore: 1, steel_l: 1 }, guns: [gun],
  party: { people: { human: 30, forged: 10, vess: 20 }, trades: tradeCounts({ soldier: 40 }, 60) },
};

it('checks an unseen screen only at the first event, even a dry one or one holding fire', () => {
  const legendary = [{ role: 'soldier', rarity: 'legendary' }, { role: 'pilot', rarity: 'legendary' }] as const;
  for (const input of [approach, { ...approach, crew: legendary, stock: {} },
    { ...approach, guns: [{ ...gun, responds: false }] }, { ...approach, guns: [], orbit: true }]) {
    const result = landTransport(input);
    expect(result).toMatchObject({ status: 'turned', hp: 140, aboard: approach.party,
      ashore: emptyParty(), dead: emptyParty(), shots: [], stock: input.stock });
  }
  expect(landTransport({ ...approach, guns: [{ ...gun, powered: false }] }).status).toBe('landed');
  expect(landTransport({ ...approach, armour: 2, stock: {} }).shots).toEqual([]);
});

it('charges only actual shots, observes the final mask and keeps the corridor deterministic', () => {
  const input = { ...approach, armour: 2 as const, stock: { ore: 1, carbon: 1 },
    guns: [gun, { ...gun, id: 'b', key: 'tank_ground' as const }] };
  const old = structuredClone(input);
  const arrival = landTransport(input);
  expect(input).toEqual(old);
  expect(arrival.status).toBe('landed');
  expect(arrival.shots.map(s => s.id)).toEqual(['a', 'b']);
  const spent = ammunition(input.stock, gun.key, 1).spent;
  expect(arrival.stock.ore).toBeCloseTo(1 - spent.ore! - ammunition(input.stock, 'tank_ground', 1).spent.ore!);
  expect(arrival.ashore).toEqual(approach.party);
  const covered = landTransport({ ...input, cover: true });
  expect(covered.shots.map(s => s.id)).toEqual(['b', 'b']);
  expect(covered.shots[1]!.damage / covered.shots[0]!.damage).toBeCloseTo(1 - DESCENT.finalProtection);
  expect(landTransport(input)).toEqual(arrival);
});

it('a destroyed carrier leaves no party on the surface and pays no shots after death', () => {
  const wreck = landTransport({ ...approach, hp: 1, armour: 2 });
  expect(wreck).toMatchObject({ status: 'wreck', hp: 0, dead: approach.party,
    ashore: emptyParty(), aboard: emptyParty() });
  expect(wreck.shots).toHaveLength(1);
});

it('separates entry from the same war after touchdown and never lifts a protection on a raid', () => {
  const hold = { sameWar: true, occupier: true, posts: true };
  for (const change of [{ pendingTruce: true }, { siege: true }]) {
    expect(groundAllowed({ ...rights, ...change })).toBe(false);
    expect(groundAllowed({ ...rights, ...change, hold })).toBe(true);
  }
  expect(groundAllowed({ ...rights, siege: true, hold: { ...hold, posts: false } })).toBe(false);
  for (const change of [{ occupier: false }, { sameWar: false }]) {
    expect(groundAllowed({ ...rights, hold: { ...hold, ...change } })).toBe(false);
  }
  for (const change of [{ worlds: 1 }, { truce: true }, { sanctuary: true }, { authority: false }]) {
    expect(groundAllowed({ ...rights, siege: true, hold, ...change })).toBe(false);
  }
});

it('rotates a paid shot behind earlier raid activations and leaves the input order untouched', () => {
  const lower = { ...gun, key: 'tank_ground' as const };
  const guns = [{ ...lower, id: 'a', fired: 9 }, { ...lower, id: 'b', fired: 8 }];
  const run = landTransport({ ...approach, guns, stock: { ore: 8, carbon: 8 }, armour: 2, cover: true });
  expect(run.shots.map(s => s.id)).toEqual(['b', 'a']);
  expect(run.shots.map(s => s.fired)).toEqual([11, 12]);
  expect(guns.map(g => g.fired)).toEqual([9, 8]);
});
