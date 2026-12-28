/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§29.3–4 | docs/DAT.md §§14.141, 14.166
 * @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 4–5, 29 | docs/BALANCE_LOG.md Round 53 */
import { expect, it } from 'vitest';
import { ALL_BUILDING_KEYS } from './buildings.js';
import { COMBAT } from './combat.js';
import { BPS_BASE } from './constants.js';
import {
  advanceGround, beginGround, groundColony, groundMajority, groundTaken, groundTurn, GROUND, linkGroundSites,
  silentGuns, type GroundEdge, type GroundSite, type GroundStart,
} from './groundAssault.js';
import { combineParties, emptyParty, joinColony, partySize, rollSize, type GroundParty } from './groundParty.js';
import { residentsOf, residentTotals } from './residents.js';
import { crewNeeded } from './serviceCrew.js';
import { runsAlone } from './artificialLand.js';
import { tradeCounts } from './trades.js';

const soldiers = (count: number) => tradeCounts({ soldier: count }, count);
const party = (count: number): GroundParty => ({
  people: { human: count, forged: 0, vess: 0 }, trades: soldiers(count),
});
const mine: GroundSite = { id: 'm', key: 'mine', level: 1, status: 'active' };
const colony = {
  residents: residentsOf({ children: 45, actives: 420, seniors: 30 }, {
    forged: { actives: 85 }, vess: { actives: 121, seniors: 8 },
  }),
  trades: { active: { soldier: 125, medic: 35, engineer: 15, official: 20 }, senior: { soldier: 21 },
    training: { medic: 9 }, target: tradeCounts({ soldier: 50 }, 100) },
};
const standing = { call: soldiers(0), priority: ['m'], leaflet: 'refuse' as const };
function start(options: Partial<GroundStart> = {}) {
  return beginGround({ prepared: true, colony, party: party(120), sites: [mine], standing, ...options });
}

it('includes exactly 51 percent twice, requires every site on one or two and never takes zero of zero', () => {
  expect(groundTaken(5099)).toBe(false);
  expect(groundTaken(5100)).toBe(true);
  for (const [held, total, takes] of [[0, 0, false], [1, 1, true], [1, 2, false], [2, 2, true],
    [2, 3, true], [2, 4, false], [50, 99, false], [51, 100, true], [51, 101, false]] as const) {
    expect(groundMajority(held, total)).toBe(takes);
  }
});

it('counts standing sites once, uses every catalogue crew limit, ignores works, ruins and unattended sites', () => {
  const absent: GroundSite[] = [{ ...mine, status: 'constructing' }, { ...mine, id: 'r', abandoned: true },
    { ...mine, id: 'd', hp: 0 }];
  expect(beginGround({ prepared: true, colony, party: party(1), sites: absent, standing }).posts).toEqual([]);
  const sites = ALL_BUILDING_KEYS.map((key) => ({ ...mine, key, id: key }));
  const state = start({ sites: [...sites, ...absent] });
  const crewed = ALL_BUILDING_KEYS.filter((key) => !runsAlone(key));
  expect(crewed).toHaveLength(ALL_BUILDING_KEYS.length - 3);
  expect(state.posts.map((post) => post.key).sort()).toEqual([...crewed].sort());
  for (const post of state.posts) expect(post.limit).toBe(crewNeeded(post.key, post.level, 495));
  expect(() => start({ sites: [mine, mine] })).toThrow(RangeError);
  const ruined = advanceGround(start(), 60, [{ hour: 5, destroyed: ['m'] }]);
  expect(ruined.outcome).toBe('cancelled');
  expect(ruined.hour).toBe(5);
});

it('posts both sides in priority order, caps each site and idles only what is contested', () => {
  const sites = [mine, { ...mine, id: 'a', level: 2 as const }, { ...mine, id: 'b' }];
  const order = { ...standing, call: soldiers(40), priority: ['b', 'm'] };
  const fight = start({ sites, party: party(45), priority: ['m', 'b'], standing: order });
  const hour = advanceGround(fight, 1);
  const at = (id: string) => hour.posts.find(p => p.id === id)!;
  const cap = crewNeeded('mine', 1, 495);
  expect(rollSize(at('m').attack)).toBe(cap);
  expect(rollSize(at('m').defence)).toBe(40 - cap);
  expect(rollSize(at('b').attack)).toBe(45 - cap);
  expect(rollSize(at('b').defence)).toBe(cap);
  expect(at('m').control).toBeGreaterThan(at('b').control);
  expect(hour.posts.filter(p => p.idle).map(p => p.id).sort()).toEqual(['b', 'm']);
  expect(at('a').idleHours).toBe(0);
  expect(advanceGround(start({ sites: sites.reverse(), party: party(45), priority: ['m', 'b'], standing: order }), 1))
    .toEqual(hour);
});

it('remembers an answered call without repeating it on the next posting', () => {
  const before = start();
  const command = { priority:['m'], leaflet:'accept' as const };
  const answered = advanceGround(before,1,[{hour:1,command,call:soldiers(9)}]);
  expect(answered.order).toEqual({ ...command, call:soldiers(9) });
  expect(advanceGround(answered,2).reserve).toEqual(answered.reserve);
  expect(before.order).toEqual(standing);
});

it('withdraws cover during a power cut and keeps the frozen link when it comes back', () => {
  const linked = start({ sites:[{ ...mine,guns:['t1'] }] });
  const unarmed = advanceGround(start(),1);
  const stopped = advanceGround(linked,1,[{hour:1,unpoweredGuns:['t1']}]);
  expect(stopped.posts[0]!.control).toBe(unarmed.posts[0]!.control);
  expect(stopped.posts[0]!.guns).toEqual(['t1']);
  const restored = advanceGround(stopped,2);
  expect(restored.posts[0]!.control-stopped.posts[0]!.control).toBe(advanceGround(linked,1).posts[0]!.control);
  expect(restored).toEqual(advanceGround(linked,2,[{hour:1,unpoweredGuns:['t1']}]));
});

it('silences only linked guns of a taken site, which can be retaken', () => {
  const battle = start({ sites: [{ ...mine, guns: ['t1'] }], party: party(24) });
  const taken = advanceGround(battle, 20);
  expect(silentGuns(taken)).toEqual(['t1']);
  const lost = advanceGround(taken, 32, [{ hour: 21, call: soldiers(60) }]);
  expect(groundTaken(lost.posts[0]!.control)).toBe(false);
  expect(silentGuns(lost)).toEqual([]);
  expect(advanceGround(battle, 1).posts[0]!.idle).toBe(true);
});

it('cannot bypass the absent floor or win the present hold early even with overwhelming numbers', () => {
  for (const present of [true, false]) {
    const initial = start({ party: party(10000), command: present ? standing : undefined });
    const limit = present ? COMBAT.occupationHours : 36;
    const edge = [{ hour: 3, landed: party(20000), command: standing }];
    const before = advanceGround(initial, limit - 1, edge);
    expect(before.outcome).toBe('fighting');
    // A single sentry holds the post after the threshold, leaving the rest free.
    expect(groundTaken(before.posts[0]!.control)).toBe(true);
    expect(before.posts[0]!.attack.soldier).toBe(1);
    expect(before.posts[0]!.control).toBeLessThanOrEqual(BPS_BASE);
    const result = advanceGround(initial, 1000, edge);
    expect([result.hour, result.outcome]).toEqual([limit, 'taken']);
    expect(advanceGround(result, 1001, edge)).toEqual(result);
    expect(residentTotals(groundColony(result).residents).actives).toBe(30420);
    expect(groundColony(result).trades).toEqual({ active: { ...colony.trades.active, soldier: 30125 },
      senior: colony.trades.senior });
  }
});

it('settles both rolls exactly once on failure, and both reinforcements at their own hour after a pause', () => {
  const opening = { ...party(90), people: { human: 30, forged: 25, vess: 35 },
    trades: tradeCounts({ soldier: 41, medic: 12, engineer: 5, official: 4 }, 90) };
  const fight = start({ party: opening, standing: { ...standing, call: tradeCounts({ soldier: 35, medic: 8 }, 50) },
    sites: [mine, { ...mine, id: 'b' }, { ...mine, id: 'c', level: 2 }] });
  const edges: GroundEdge[] = [
    { hour: 3, call: tradeCounts({ soldier: 50, official: 10 }, 70), landed: party(42) },
    { hour: 7, command: { ...standing, priority: ['c'] } },
    { hour: 15, cancel: true },
    { hour: 19, landed: party(10) },
  ];
  const initial = structuredClone(fight);
  let live = fight;
  for (let h = 1; h <= 55; h++) {
    live = advanceGround(live, h, edges);
    expect(live).toEqual(advanceGround(initial, h, edges));
  }
  expect(initial).toEqual(fight);
  expect(live.hour).toBe(15);
  expect(live.outcome).toBe('cancelled');
  expect(combineParties(live.attacker, live.attackDead)).toEqual(combineParties(opening, party(42)));
  expect(joinColony(live.reserve, combineParties(live.defender, live.defenceDead))).toEqual(colony);
  expect(partySize(live.attackDead)).toBeGreaterThan(0);
  expect(partySize(live.defenceDead)).toBeGreaterThan(0);
  const buried = combineParties(live.attackDead, live.defenceDead);
  expect(joinColony(groundColony(live), buried)).toEqual(joinColony(colony, combineParties(opening, party(42))));
  expect(() => groundColony(initial)).toThrow();
  expect(() => advanceGround(initial, 0.1)).toThrow();
  expect(() => advanceGround(initial, Infinity)).toThrow();
});

it('neither counts civilians as soldiers nor lets a tie keep the works closed forever', () => {
  const civilians = { ...party(20), trades: tradeCounts({}, 20) };
  const stopped = advanceGround(start({ party: civilians }), 200);
  expect(stopped.outcome).toBe('repelled');
  expect(stopped.posts[0]!.control).toBe(0);
  expect(stopped.posts[0]!.idle).toBe(false);
  expect(groundColony(stopped)).toEqual(joinColony(colony, civilians));
  const tie = advanceGround(start({ party: party(120), standing: { ...standing, call: soldiers(120) } }), 500);
  expect(tie.outcome).toBe('repelled');
  expect(tie.hour).toBe(GROUND.hours);
  expect(tie.posts[0]!.idle).toBe(false);
  expect(tie.attackDead.trades).toEqual(tie.defenceDead.trades);
  expect(tie.posts[0]!.idleHours).toBe(GROUND.hours);
});

it('applies opposing engineers, medical care on each side, officials, exposed civilians and capped heroes', () => {
  const engineers = tradeCounts({ soldier: 60, engineer: 10 }, 100);
  const medics = tradeCounts({ soldier: 60, medic: 20 }, 100);
  const officials = tradeCounts({ soldier: 60, official: 20 }, 100);
  const base = tradeCounts({ soldier: 60 }, 100);
  const guard = tradeCounts({ soldier: 10 }, 100);
  function turn(attack = base, defence = guard, heroes: GroundStart['heroes'] = []) {
    return groundTurn({ limit: 100, level: 1, armed: true, attack, defence, heroes });
  }
  expect(turn(engineers).progress).toBeGreaterThan(turn().progress);
  expect(turn(engineers, tradeCounts({ soldier: 10, engineer: 20 }, 100)).progress)
    .toBeLessThan(turn(engineers).progress);
  expect(turn(medics).attackLoss).toBeLessThan(turn().attackLoss);
  expect(turn(base, medics).defenceLoss).toBeLessThan(turn(base, base).defenceLoss);
  expect(turn(base, tradeCounts({ soldier: 10, official: 30 }, 100)).progress).toBeLessThan(turn().progress);
  expect(turn(officials).restart).toBeLessThan(turn().restart);
  const hero = { role: 'soldier', rarity: 'legendary' } as const;
  expect(turn(base, guard, [hero]).progress).toBeGreaterThan(turn().progress);
  expect(turn(base, guard, [hero, hero])).toEqual(turn(base, guard, [hero]));
  expect(turn(base, guard, [{ ...hero, rarity: 'common' }]).progress).toBeLessThan(turn(base, guard, [hero]).progress);
  expect(turn(engineers, guard, [{ ...hero, role: 'engineer' }]).progress).toBeGreaterThan(turn(engineers).progress);
  expect(turn(base, guard, [{ ...hero, role: 'engineer' }])).toEqual(turn());
  const civilians = start({ standing: { ...standing, call: tradeCounts({}, 80) } });
  expect(advanceGround(civilians, 10).defenceDead.trades.civilian).toBeGreaterThan(0);
  expect(advanceGround(start({ party: emptyParty() }), 1).outcome).toBe('repelled');
});

it('matches the measured hourly exchange and releases a failed hold at the five-day edge', () => {
  const turn = groundTurn({ limit: 80, level: 2, armed: true, heroes: [],
    attack: tradeCounts({ soldier: 40, engineer: 5, official: 4, medic: 10 }, 80),
    defence: tradeCounts({ soldier: 10, official: 5 }, 80) });
  // Engineers halve 40% cover. (32 - 10) / 80 advances at 85% of the full rate.
  expect(turn).toEqual({ progress: 584, attackLoss: 1750, defenceLoss: 16000, restart: 4 });
  expect(GROUND.hours).toBe(5 * 24);
});

it('requires clearance at the exact award hour on a bare site and keeps the absent floor there', () => {
  for (const live of [false, true]) {
    const order = { ...standing, call: soldiers(85) };
    const battle = start({ sites: [], standing: order, command: live ? order : undefined });
    const h = live ? COMBAT.occupationHours : GROUND.absentHours;
    expect(battle.reserve).toEqual(colony);
    expect(battle.defender).toEqual(emptyParty());
    const proof = [{ hour: h, clearHold: true }];
    const before = advanceGround(battle, h - 1, proof);
    expect(before.outcome).toBe('fighting');
    expect(advanceGround(before, h).outcome).toBe('repelled');
    expect(advanceGround(battle, h, [{ hour: h - 1, clearHold: true }]).outcome).toBe('repelled');
    const result = advanceGround(battle, h + 5, proof);
    expect(advanceGround(before, h, proof)).toEqual(result);
    expect(result.hour).toBe(h);
    expect(result.outcome).toBe('taken');
    expect(residentTotals(groundColony(result).residents).actives).toBe(540);
  }
});

it('keeps an unsecured approach to half a small contingent, including replacements and heroes', () => {
  const opening = start({ prepared: false, party: party(120), sites: [mine, { ...mine, id: 'b' }],
    heroes: [{ role: 'soldier', rarity: 'legendary' }] });
  const result = advanceGround(opening, 1, [{ hour: 1, landed: party(100) }]);
  expect(result.posts.reduce((n, p) => n + rollSize(p.attack), 0)).toBe(12);
  expect(partySize(result.attacker)).toBe(220);
});

it('resumes saved hours on real manifests without losing a trade or a people on either side', async () => {
  const { theatre, approach } = await import('./balance/groundScenario.js');
  const { PEOPLES } = await import('./types.js');
  const { TRADES } = await import('./trades.js');
  for (let i = 0; i < 12; i++) {
    const t = { ...theatre('ledger', i), condition: 1 };
    const first = approach(t, 'both', []);
    const order = { ...standing, call: t.defence, priority: t.standing };
    const start = beginGround({ colony: t.colony, sites: t.sites, prepared: first.entry.prepared,
      priority: t.priority, party: first.entry.ashore, standing: order, command: t.present ? order : undefined });
    const extra = approach({ ...t, origin: first.loaded.home, stock: first.entry.stock }, 'both', [], first.trip.carry, 'relief');
    const edges: GroundEdge[] = [
      { hour: 5, call: t.defence, landed: extra.entry.ashore },
      { hour: 9, disabledGuns: ['a'], priority: [...t.priority].reverse() },
      { hour: 18, command: { priority: [...t.standing].reverse(), leaflet: 'refuse' } },
    ];
    let live = start;
    for (let h = 1; h <= GROUND.hours && live.outcome === 'fighting'; h++) {
      live = advanceGround(JSON.parse(JSON.stringify(live)), h, edges);
      if ([5, 18, 35, 75].includes(h)) expect(live).toEqual(advanceGround(start, h, edges));
    }
    const result = advanceGround(start, GROUND.hours + 10, edges);
    expect(live).toEqual(result);
    expect(live.hour).toBeGreaterThanOrEqual(5);
    const settled = groundColony(live);
    const home = extra.loaded.home;
    const losses = [first.trip.dead, first.entry.dead, extra.trip.dead, extra.entry.dead, live.attackDead, live.defenceDead];
    for (const p of PEOPLES) {
      expect(settled.residents[p].actives + home.residents[p].actives + losses.reduce((n, d) => n + d.people[p], 0))
        .toBeCloseTo(t.colony.residents[p].actives + t.origin.residents[p].actives);
    }
    for (const k of TRADES) {
      const seats = (w: typeof home) => tradeCounts(w.trades.active, residentTotals(w.residents).actives)[k];
      expect(seats(settled) + seats(home) + losses.reduce((n, d) => n + d.trades[k], 0)).toBe(seats(t.origin) + seats(t.colony));
    }
  }
});

it('links emplacements once in stable order, independent of query order, works and ruins', () => {
  const before = [mine, { ...mine, id: 'a', status: 'constructing' as const }, { ...mine, id: 'b' },
    { ...mine, id: 'c', hp: 0 }];
  const a = linkGroundSites(before, ['y', 'x', 'z']);
  const b = linkGroundSites([...before].reverse(), ['x', 'z', 'y']);
  expect(start({ sites: a }).posts).toEqual(start({ sites: b }).posts);
  expect(start({ sites: a }).posts.map(p => p.guns)).toEqual([['x', 'z'], ['y']]);
  expect(() => linkGroundSites(before, ['x', 'x'])).toThrow(RangeError);
  expect(before.every(s => !s.guns)).toBe(true);
});

it('cannot convert a missing party into a bare-site award or add a wave after closure', () => {
  const opening = start({ sites: [], party: emptyParty() });
  const result = advanceGround(opening, 50, [{ hour: 36, clearHold: true, landed: party(50) }]);
  expect(result.outcome).toBe('repelled');
  expect(result.hour).toBe(1);
  expect(groundColony(result)).toEqual(colony);
});

it('requires a soldier at touchdown before a first-hour reinforcement can join', () => {
  const civilians = { ...party(25), trades: tradeCounts({}, 25) };
  for (const first of [emptyParty(), civilians]) {
    const opening = start({ party: first });
    const result = advanceGround(opening, 120, [{ hour: 1, landed: party(120) }]);
    expect(result.outcome).toBe('repelled');
    expect(result.hour).toBe(1);
    expect(groundColony(result)).toEqual(joinColony(colony, first));
  }
});
