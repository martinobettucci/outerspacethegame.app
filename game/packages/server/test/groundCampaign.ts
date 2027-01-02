/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222
 * @verifies docs/BACKLOG.md#O4-24 | docs/BALANCE_LOG.md Round 91 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§29–30 | docs/DAT.md §14.166
 * @verifies docs/BACKLOG.md#O4-23 | docs/BALANCE_LOG.md Rounds 53, 80–82 */
import {
  ALL_RESOURCE_IDS, AMMO_GOODS, COMBAT, DESCENT, GROUND, PEOPLES, TRADES, descentPlan, emptyParty,
  emptyResidents, partySize, residentTotals, shareRoll, silentGuns, tradeCounts, transportHp,
  type AmmoStock, type GroundBattle, type GroundColony, type GroundParty, type GroundEdge, type GroundHero,
  type ShotBill, RARITY_TIER_INDEX, RARITY_BASELINE_BONUS, STAT_ROLL_RANGE,
} from '@atg/shared';
import { FORCE, PREPARATIONS, type Preparation, type Relief, type Theatre } from '../../shared/src/balance/groundScenario.js';
import { approachRound, divideStock, firingTurn, openFront, postHour, settleFront } from '../src/services/groundSteps.js';
import { crossPassengers, loadGroup, withPassengers } from '../src/services/groundTravel.js';

interface Choices {
  talks?: { hour:number; decide:(opening:GroundBattle) => GroundBattle };
  relief?: Relief;
  step?: boolean;
  late?: boolean;
  heroes?: GroundHero[];
}

function same(label: string, a: number, b: number) {
  if (!(a >= 0 && b >= 0 && Math.abs(a - b) < 1e-8)) throw new Error(label + ' ' + a + ' vs ' + b);
}

/** No headcount shortcut. Close each species and trade separately and preserve
 * the non-combatants, including fractions. Both independent rolls must balance. */
function census(t: Theatre, home: GroundColony, world: GroundColony, outside: GroundParty[]) {
  for (const roll of outside) partySize(roll);
  for (const people of PEOPLES) {
    for (const age of ['children','actives','seniors'] as const) {
      const extra = age === 'actives' ? outside.reduce((sum,p) => sum + p.people[people],0) : 0;
      same(people + ' ' + age, t.origin.residents[people][age] + t.colony.residents[people][age],
        home.residents[people][age] + world.residents[people][age] + extra);
    }
  }
  const trades = (c: GroundColony) => tradeCounts(c.trades.active,residentTotals(c.residents).actives);
  const [a,b,x,y] = [t.origin,t.colony,home,world].map(trades);
  for (const k of TRADES) {
    same(k, a![k] + b![k], x![k] + y![k] + outside.reduce((sum,p) => sum + p.trades[k],0));
  }
}

/** Fixed facts from Round 53 enter the same pure calls as the event handlers.
 * The carrier, route remainder, store and last activations persist for relief. */
export function replay(t: Theatre, prep: Preparation, choices: Choices = {}) {
  const { armour, cover } = PREPARATIONS[prep];
  const initial: AmmoStock = { ...t.stock };
  for (const [i,k] of ALL_RESOURCE_IDS.entries()) initial[k] ??= Math.floor(t.condition * 100_000 * (i+1)) / 1000;
  const stock = { ...initial };
  const receipts: ShotBill[] = [];
  const outside: GroundParty[] = [];
  let home = t.origin, world = t.colony, carry = 0, last: number | null = null;
  const fired: Record<string,number> = {};
  const heroes = choices.heroes ?? [];
  function wave(battle?: GroundBattle) {
    const crew = battle ? [] : heroes;
    const plan = descentPlan(armour,cover,crew);
    const trades = battle ? shareRoll(t.attack,FORCE / 2) : t.attack;
    const group = loadGroup(home,{kind:'load', bodyId:'a', shipId:'m', trades, operationId:battle && 'op'},
      {hull_size:'m', settlers:0});
    home = group.home;
    const row = withPassengers({residents:emptyResidents(),trades:{}},
      {id:'m', origin:'a', containers:group.containers, aboard:group.party, lost:emptyParty()});
    const pilots = crew.filter(h => h.role === 'pilot')
      .map(h => RARITY_TIER_INDEX[h.rarity] * RARITY_BASELINE_BONUS * STAT_ROLL_RANGE[1]);
    const trip = crossPassengers(row,pilots,carry,1);
    carry = trip.carry;
    const { aboard, lost } = trip.passengers.ground_party!;
    outside.push(lost);
    const silent = battle ? silentGuns(battle) : [];
    let hp = transportHp('m',armour) * t.condition;
    for (const step of DESCENT.bands.keys()) {
      const at = (battle ? 12 * 3600 : 0) + (step + 1) * COMBAT.roundSeconds;
      const result = approachRound({ hp, step, distance:0, mitigation:COMBAT.armorMitigation * (armour - 1),
        plan, stock, guns:t.guns }, { ready:firingTurn(last,at,COMBAT.roundSeconds), silent, fired });
      hp = result.hp;
      if (result.shot) {
        const {id,spent} = result.shot;
        last = fired[id] = at;
        receipts.push(spent);
        for (const k of AMMO_GOODS) if (spent[k]) stock[k] = stock[k]! - spent[k]!;
      }
      if (result.status === 'continue') continue;
      if (result.status !== 'landed') outside.push(aboard);
      return { status: result.status, party:aboard, prepared:plan.prepared };
    }
    throw new Error('Unsettled descent');
  }
  const first = wave();
  const approachLoss = partySize(outside[0]!) + (first.status === 'wreck' ? partySize(first.party) : 0);
  let state: GroundBattle | undefined;
  if (first.status === 'landed') {
    const standing = {call:t.defence,priority:t.standing,leaflet:'refuse' as const};
    const command = {...standing,priority:t.sites.filter(s => s.guns?.length).map(s => s.id)};
    state = openFront({ colony:world, party:first.party, sites:t.sites, prepared:first.prepared, heroes,
      priority:t.priority, standing, command:t.present ? command : undefined }, t.guns.filter(g => g.powered).map(g => g.id));
    const edges: GroundEdge[] = [];
    if (choices.late) edges.push({hour:1, command});
    if (choices.relief) {
      state = postHour(state,11,edges);
      if (state.outcome === 'fighting') {
        const extra = choices.relief !== 'defence' ? wave(state) : undefined;
        edges.push({hour:12, landed:extra?.status === 'landed' ? extra.party : undefined,
          call:choices.relief !== 'attack' ? shareRoll(t.defence, FORCE / 2) : undefined});
      }
    }
    if (choices.talks) state = choices.talks.decide(postHour(state,choices.talks.hour,edges));
    const final = postHour(state,GROUND.hours,edges);
    if (choices.step) {
      // A restart reloads the persistent rows. Retrying an edge must not post twice.
      state = JSON.parse(JSON.stringify(state)) as GroundBattle;
      for (let h=state.hour+1; h<=GROUND.hours && state.outcome === 'fighting'; h++) {
        state = postHour(state,h,edges);
        if (postHour(state,h,edges) !== state) throw new Error('Duplicate hour');
      }
      if (JSON.stringify(state) !== JSON.stringify(final)) throw new Error('Catch-up changed a roll or control');
    }
    state = final;
    if (state.outcome === 'taken' && state.hour < (t.present ? COMBAT.occupationHours : GROUND.absentHours))
      throw new Error('Early title');
    world = settleFront(state);
    outside.push(state.attackDead,state.defenceDead);
    same('attack losses',partySize(state.attackDead),state.posts.reduce((sum,p) => sum + p.attackLost,0));
    same('defence losses',partySize(state.defenceDead),state.posts.reduce((sum,p) => sum + p.defenceLost,0));
  }
  census(t,home,world,outside);
  for (const k of ALL_RESOURCE_IDS) {
    const spent = receipts.reduce((sum,bill) => sum + (bill[k as keyof ShotBill] ?? 0),0);
    const { kept, returned } = state?.outcome === 'taken' ? divideStock(stock[k]!) : { kept:stock[k]!, returned:0 };
    same(k + ' kg',initial[k]! * 1000,(spent + kept + returned) * 1000);
  }
  return { outcome:state?.outcome ?? first.status, hour:state?.hour ?? 0, shots:receipts.length,
    approachLoss, idle:state?.posts.reduce((sum,p) => sum + p.idleHours,0) ?? 0,
    attackLoss:state ? partySize(state.attackDead) : 0, defenceLoss:state ? partySize(state.defenceDead) : 0,
    losses:state ? partySize(state.attackDead) + partySize(state.defenceDead) : 0 };
}
