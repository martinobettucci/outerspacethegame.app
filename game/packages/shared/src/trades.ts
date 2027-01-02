/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DESIGN_GUIDE.md §4.4 | docs/DAT.md §14.136 */
export const SPECIALISTS = ['engineer','medic','official','soldier'] as const;
export const TRADES = ['civilian', ...SPECIALISTS] as const;
/** The step of the trade handles, independent of the number of seats in a class. */
export const TRADE_RUNG = 5;
/** [TUNE] Extra daily ration, in kilograms of Human fine food. Round 70. */
export const SCHOOL = { days: 1, kg: 1, classPct: 5, minClass: 1, maxPct: 10, saturationPct: 60 } as const;
export type Trade = typeof TRADES[number];
export type TradeTargets = Record<Trade, number>;
type Roll = Partial<Record<typeof SPECIALISTS[number], number>>;
export interface Trades { active?: Roll; senior?: Roll; training?: Roll; target?: TradeTargets }
type Ages = {actives:number; seniors:number};
// The sum of the nine stored millesimal cells can fall just below a half.
export const tradeSeats = (n:number) => Math.round(n+1e-9);
/** Specialists are whole seats. Any remainder belongs to the civilians. */
export const tradeGoal = (adults: number, share: number) => Math.floor(tradeSeats(adults) * share / 100);
export function tradeTargets(value: unknown): value is TradeTargets {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== TRADES.length) return false;
  const t = value as TradeTargets;
  return TRADES.every(k=>Number.isInteger(t[k]) && t[k]>=0) && TRADES.reduce((n,k)=>n+t[k],0)===100;
}
export const tradeTotal = (r?: Roll) => SPECIALISTS.reduce((n,k)=>n+(r?.[k]??0),0);
export function tradeCounts(r: Roll | undefined, total:number): TradeTargets {
  return {civilian:tradeSeats(total)-tradeTotal(r),engineer:0,medic:0,official:0,soldier:0,...r};
}
function add(a?: Roll,b?: Roll, sign=1) {
  const result: Roll = {};
  for(const k of SPECIALISTS) {
    const n=(a?.[k]??0)+sign*(b?.[k]??0);
    if(n) result[k]=n;
  }
  return result;
}
/** Fixed-size largest remainder, including civilian seats. */
function take(r:Roll|undefined,total:number,n:number):Roll {
  if(!n || !total || !r) return {};
  const counts=tradeCounts(r,total);
  const rows=TRADES.map(k=>({k,n:Math.floor(counts[k]*n/total),rest:counts[k]*n%total}));
  let extra=n-rows.reduce((sum,row)=>sum+row.n,0);
  const result:Roll={};
  for(const row of rows.sort((a,b)=>b.rest-a.rest)) {
    const count=row.n+Number(extra > 0);
    extra--;
    if(row.k!=='civilian' && count) result[row.k]=count;
  }
  return result;
}
export function splitTrades(state:Trades, before:Ages, group:Ages) {
  const adults=tradeSeats(before.actives), leaving=Math.min(adults,tradeSeats(group.actives));
  const moved:Trades={active:take(state.active,adults,leaving),
    senior:take(state.senior,tradeSeats(before.seniors),Math.min(tradeSeats(group.seniors),tradeSeats(before.seniors)))};
  const active=add(state.active,moved.active,-1);
  const pupils=tradeTotal(state.training);
  const training=take(state.training,pupils,Math.min(pupils,adults-leaving-tradeTotal(active)));
  return {moved,left:{...state,active,training,senior:add(state.senior,moved.senior,-1)}};
}
export function joinTrades(a:Trades,b:Trades):Trades {
  return {...a,active:add(a.active,b.active),senior:add(a.senior,b.senior)};
}
/** Retire before admitting new adults. Losses after ageing shrink both rolls. */
export function censusTrades(state:Trades,before:Ages,after:Ages,retired=0,restored=0):Trades {
  const seniors=tradeSeats(before.seniors), adults=tradeSeats(before.actives);
  const out=Math.min(adults,tradeSeats(before.seniors+retired)-seniors);
  const back=Math.min(seniors,seniors-tradeSeats(before.seniors-restored));
  const {left,moved}=splitTrades(state,before,{actives:out,seniors:back});
  const aged=joinTrades(left,{active:moved.senior,senior:moved.active});
  const a=adults-out+back,s=seniors+out-back;
  return splitTrades(aged,{actives:a,seniors:s},{actives:Math.max(0,a-tradeSeats(after.actives)),
    seniors:Math.max(0,s-tradeSeats(after.seniors))}).left;
}
/** @spec docs/BACKLOG.md#O2-56 | docs/DESIGN_GUIDE.md §4.4
 * The seats of one class among these adults. */
export function classSeats(adults: number) {
  return Math.max(SCHOOL.minClass, Math.floor(tradeSeats(adults) * SCHOOL.classPct / 100));
}
/** One population count. A pupil is a civilian until the course has
 * actually finished. A revised target can release pupils, never lend their
 * elapsed time to a different trade or a new class. */
export function advanceTrades(state: Trades, adults: number, school: boolean, finished: boolean) {
  const { target } = state;
  if (!target && !tradeTotal(state.training)) return { trades: state, continuing: false };
  const n = tradeSeats(adults);
  const active = add(state.active, school && finished ? state.training : undefined);
  const training: Roll = {};
  if (target) {
    for (const k of SPECIALISTS) {
      const goal = tradeGoal(n, target[k]);
      active[k] = Math.min(active[k] ?? 0, goal);
      const keep = school && !finished ? Math.min(state.training?.[k] ?? 0, goal - active[k]!) : 0;
      if (keep) training[k] = keep;
    }
  }
  const continuing = tradeTotal(training) > 0;
  if (school && target && !continuing) {
    let places = classSeats(adults);
    for (const k of SPECIALISTS) {
      const count = Math.min(places, tradeGoal(n, target[k]) - active[k]!);
      if (count) training[k] = count;
      places -= count;
    }
  }
  return { trades: { ...state, active, training }, continuing };
}
/** Fractional benefit of a trained trade, for production and construction. */
export function tradeBenefit(trained: number, adults: number) {
  return SCHOOL.maxPct / 100 * Math.min(1, trained * 100 / (Math.max(1, tradeSeats(adults)) * SCHOOL.saturationPct));
}
export function tradeFactor(recipe:string,roll:Roll|undefined,adults:number) {
  const key=recipe.startsWith('extract:')?'engineer':/^(food|med)_/.test(recipe)?'medic':
    recipe.startsWith('cells_')?'soldier':'official';
  return 1 + tradeBenefit(roll?.[key] ?? 0, adults);
}
