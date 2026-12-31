/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216 | docs/MANUAL_PLAN.md §10.194 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/DAT.md §14.145 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §4.2 */
/**
 * How many hands every post really has, and the rates that follow. The server
 * settles a world with it and the panel of a team forecasts with it, so there
 * is one rule.
 */
import { isGenericMine } from './genericMine.js';
import { farmLines, lineRuns } from './farmLines.js';
import { teamMix, type TeamMix } from './mixedTeams.js';
import { computeRates, type FlowDetail, type IndustryState, type RatesInput, type RatesResult } from './production.js';
import { RECIPES, type RecipeId } from './recipes.js';
import type { Residents, StandbyLack } from './residents.js';
import { depotPostTonnes, ratesWithPosts, serviceCrews, siteRate, type ServiceCrews, type ServicePost, type ServiceRates } from './serviceCrew.js';
import type { ResourceId } from './resources.js';
import { REPAIR_STEEL_T_PER_HP } from './wear.js';

/** What the rule reads and a team does not change. */
export type ShiftWorld = Omit<RatesInput,
  'industries' | 'team' | 'maintained' | 'storageCapT' | 'repairSteelNeeds' | 'repairSteelVisitors' | 'residents'>
  & { residents: Residents };

export interface ShiftInput {
  world: ShiftWorld;
  /** Every working industry, with the whole team it was given. */
  posts: IndustryState[];
  services: ServicePost[];
  /** Hulls the workshop keeps: a full one is only held against its wear. */
  repairs: { full: boolean; wear: number; top: number; guest: boolean }[];
  storageBaseT: number;
  depotBonusT: number;
  /** Adults of the world: who can take a post. */
  actives: number;
  /** Hands posted to any building, and how many of them attend trade school. */
  assigned: number;
  attending: number;
}

export interface ShiftResult {
  rates: RatesResult;
  rateInput: RatesInput;
  crewed: {
    team: { hands: number; maintained: number; mix: TeamMix; population: number };
    crews: ServiceCrews;
    rates: ServiceRates;
    /** Hull points a day of each repair, in the order given. */
    repairHp: number[];
    storageCapT: number;
    repairSteelNeeds: number;
    repairSteelVisitors: number;
  };
  workforce: number;
  hands: number;
  awake: number;
  maintained: number;
  lacks: StandbyLack[];
}

export function settleShift(input: ShiftInput, detail: FlowDetail = 'ledger'): ShiftResult {
  const { residents, population } = input.world;
  const { actives, assigned, attending, posts } = input;
  const depotTonnes = input.depotBonusT + depotPostTonnes(input.services);
  const underCrew = (hands: number, maintained: number, mix: TeamMix): ShiftResult['crewed'] => {
    const team = { hands, maintained, mix, population };
    const crews = serviceCrews(input.services, team);
    const rates = ratesWithPosts(crews, input.services);
    const repairHp = input.repairs.map(({ full, wear, top }) => {
      const reach = top * siteRate(rates, 'workshop');
      return full ? Math.min(reach, wear) : reach;
    });
    const steel = (guestsOnly: boolean) => repairHp.reduce(
      (sum, hp, i) => (guestsOnly && !input.repairs[i]!.guest ? sum : sum + hp * REPAIR_STEEL_T_PER_HP), 0);
    return { team, crews, rates, repairHp,
      storageCapT: input.storageBaseT + depotTonnes * (rates.depot ?? 1),
      repairSteelNeeds: steel(false), repairSteelVisitors: steel(true) };
  };

  // A saved roster can precede the census that thins it. Apply the same
  // ceiling as for standby, including on a world with no Forged.
  const present = assigned ? Math.max(0, Math.min(1 - attending / assigned, actives / assigned)) : 1;
  let crewed = underCrew(present, 1, teamMix(residents, 1));
  let rateInput: RatesInput = {
    ...input.world,
    team: teamMix(residents, 1),
    storageCapT: crewed.storageCapT,
    industries: posts.map((b) => ({ ...b, workforce: b.workforce * present })),
    repairSteelNeeds: crewed.repairSteelNeeds,
    repairSteelVisitors: crewed.repairSteelVisitors,
  };
  // A Forged on standby keeps its post and works again once supplied, so the
  // shifts are not rewritten. Fewer hands can mean fewer cells: repeat until
  // the number of chassis in service stops falling.
  const ableAt = (awake: number) => actives - residents.forged.actives * (1 - awake);
  let live = computeRates(rateInput, detail);
  let workforce = actives, hands = present, awake = 1, maintained = 1;
  let lacks = live.forgedLacks;
  for (let i = 0; i < 12; i++) {
    const kept = Math.min(maintained, live.maintained), up = Math.min(awake, live.forgedAwake);
    if (awake - up < 1e-6 && maintained - kept < 1e-6) break;
    awake = up;
    maintained = kept;
    workforce = Math.min(workforce, ableAt(awake));
    hands = Math.min(hands, assigned > workforce ? workforce / assigned : 1);
    crewed = underCrew(hands, maintained, teamMix(residents, awake));
    rateInput = { ...rateInput, maintained, team: teamMix(residents, awake),
      storageCapT: crewed.storageCapT, repairSteelNeeds: crewed.repairSteelNeeds,
      repairSteelVisitors: crewed.repairSteelVisitors,
      industries: posts.map((b) => ({ ...b, workforce: b.workforce * hands })) };
    live = computeRates(rateInput, detail);
    if (live.forgedLacks.length) lacks = live.forgedLacks;
  }
  return { rates: live, rateInput, crewed, workforce, hands, awake, maintained, lacks };
}

/** The order of a team, as the server will find the world once it is applied. A
 * new strength starts its training again; a new rate does not. A building under
 * works is added from `idle`, to say what it will give. */
export function draftShift(
  input: ShiftInput,
  draft: { buildingId: string; workforce: number; runPct: number },
  idle?: IndustryState,
): ShiftInput {
  const line = input.posts.find((p) => p.buildingId === draft.buildingId) ?? idle;
  if (!line) return input;
  const workforce = isGenericMine(line.key, line.recipe) ? 0 : draft.workforce;
  const next: IndustryState = { ...line, workforce, runPct: draft.runPct,
    ...(workforce !== line.workforce && { staffedDays: 0 }) };
  const posted = input.posts.some((p) => p.buildingId === next.buildingId);
  return {
    ...input,
    posts: posted
      ? input.posts.map((p) => (p.buildingId === next.buildingId ? next : p))
      : [...input.posts, next],
    assigned: input.assigned - line.workforce + workforce,
  };
}

/** What an order is worth once supplied (§14.216): the rule of the server, run for
 * this building alone on the world of the order, with its goods in store and room
 * for what it makes. The hands, the mix of the teams and the spare parts of the
 * Forged stay those of the whole world, so nothing is taken from anybody. */
export function suppliedRates(input: ShiftInput, buildingId: string): RatesResult {
  const { rateInput } = settleShift(input);
  const industries = rateInput.industries.filter((i) => i.buildingId === buildingId);
  const recipes = industries.flatMap((i) =>
    farmLines({ ...i, lines: i.lines ?? null })?.filter(lineRuns).map((line) => line.recipe) ?? [i.recipe]);
  const stocks = { ...rateInput.stocks };
  for (const recipe of recipes)
    for (const good of Object.keys(RECIPES[recipe as RecipeId]?.inputs ?? {}) as ResourceId[])
      stocks[good] = Math.max(stocks[good] ?? 0, 1);
  return computeRates({ ...rateInput, industries, stocks, storageCapT: Infinity });
}
