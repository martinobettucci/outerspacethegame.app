/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222
 * @verifies docs/BACKLOG.md#O4-24 | docs/BALANCE_LOG.md Round 91 */
import { expect, it } from 'vitest';
import {
  GROUND, LEAFLET, decideLeaflet, leafletDeadline, leafletHour, partySize, surrenderGround,
  type GroundBattle,
} from '@atg/shared';
import { screened, theatre } from '../../../shared/src/balance/groundScenario.js';
import { replay } from '../groundCampaign.js';

type Choice = 'never' | 'careless' | 'average' | 'careful' | 'immediate' | 'refuse' | 'counter' | 'late';
function counts() {
  return { offers:0, ceded:0, counters:0, withdrawals:0, titles:0, gains:0, costs:0, approach:0,
    attack:0, defence:0, hours:0, idle:0, saved:0, dearer:0 };
}
type Row = ReturnType<typeof counts>;
const halfLost = (dead: number, left: number) => dead >= left;

/** Only the two own rolls decide whether to cut losses. A counter can
 * be accepted only by the other captain, on the very same clock. */
function play(choice: Choice, row: Row, opening: GroundBattle): GroundBattle {
  const end = leafletDeadline(opening.hour);
  if (!end || opening.outcome !== 'fighting') return opening;
  row.offers++;
  const active = choice === 'careful';
  const ask = active && !halfLost(partySize(opening.defenceDead),partySize(opening.defender));
  let state = opening;
  if (choice === 'average' || choice === 'careless' || choice === 'counter') {
    while (state.hour < end) state = leafletHour(state);
  }
  let answer = choice === 'counter' || ask ? decideLeaflet('offered','defence','counter')
    : choice === 'average' || choice === 'careless'
      ? decideLeaflet('offered','clock',choice === 'careless' ? 'accept' : 'refuse')
      : decideLeaflet('offered','defence',choice === 'refuse' ? 'refuse' : 'accept');
  if (answer === 'countered') {
    row.counters++;
    answer = choice === 'counter' ? decideLeaflet('countered','clock','accept')
      : decideLeaflet('countered','attack',
        halfLost(partySize(state.attackDead),partySize(state.attacker)) ? 'accept' : 'refuse');
  }
  if (answer === 'withdrawn') {
    row.withdrawals++;
    return { ...state, outcome:'cancelled' };
  }
  if (answer === 'surrendered') {
    row.ceded++;
    return surrenderGround(state);
  }
  if (answer !== 'refused') throw Error('A decision must close the offer');
  return state;
}

const n = 2048;
it.each(['53','53-holdout'])('pairs the same two-gun approaches and counts both sides, %s', seed => {
  const rows: Record<string,Row> = {};
  const checks = { extendedPastLimit:0, clear:0, clearWithRefusal:0 };
  for (let i=0; i<n; i++) {
    const t = theatre(seed,i);
    function run(live: boolean, choice: Choice, base?: ReturnType<typeof replay>) {
      const row = rows[(live ? 'live/' : 'standing/') + choice] ??= counts();
      const result = replay({ ...t, present:live }, 'both', choice === 'never' ? {} : {
        talks:{ hour:choice === 'late' ? 72 : LEAFLET.first, decide:state => play(choice,row,state) },
      });
      const won = result.outcome === 'taken';
      if (result.hour > GROUND.hours || result.outcome === 'fighting') throw Error('Open deadline');
      if (won) row.titles++;
      if (base) {
        if (base.approachLoss !== result.approachLoss || base.shots !== result.shots) throw Error('Changed descent');
        if ((base.outcome === 'taken') !== won) won ? row.gains++ : row.costs++;
        if (base.losses > result.losses) row.saved++;
        if (base.idle < result.idle) row.dearer++;
      }
      row.attack += result.attackLoss;
      row.defence += result.defenceLoss;
      row.approach += result.approachLoss;
      row.hours += result.hour;
      row.idle += result.idle;
      return result;
    }
    const standing = run(false,'never');
    // If the simple pause stopped the deadline too, exactly these
    // unchanged fights would outlast the limit after a day of silence.
    if (standing.hour + LEAFLET.hours > GROUND.hours) checks.extendedPastLimit++;
    for (const policy of ['careless','average','refuse','immediate','late','counter'] as const)
      run(false,policy,standing);
    run(true,'careful',run(true,'never'));
    const unprepared = replay(t,'none',{ talks:{ hour:LEAFLET.first, decide:() => { throw Error('Crossed both guns'); } } });
    if (unprepared.outcome === 'taken') throw Error('Unprepared title');
    const clear = screened(t,[]);
    if (replay(clear,'none').outcome === 'taken') checks.clear++;
    if (replay(clear,'none',{ talks:{ hour:LEAFLET.first, decide:state => play('average',counts(),state) } })
      .outcome === 'taken') checks.clearWithRefusal++;
  }
  console.info(seed,JSON.stringify({ ...rows, checks }));
  expect(checks.extendedPastLimit).toBeGreaterThan(0);
  expect(checks.clear).toBe(seed === '53' ? 62 : 43);
  expect(checks.clearWithRefusal / n).toBeLessThanOrEqual(0.1);
  const baseline = rows['standing/never']!, absence = rows['standing/average']!, live = rows['live/never']!;
  expect([baseline.titles,live.titles]).toEqual(seed === '53' ? [904,859] : [894,854]);
  expect(rows['standing/refuse']).toEqual({ ...baseline, offers:absence.offers });
  expect(rows['standing/counter']).toEqual({ ...absence, counters:absence.offers });
  expect(absence.titles / n).toBeGreaterThanOrEqual(0.4);
  expect(absence.titles / n).toBeLessThanOrEqual(0.6);
  expect(Math.abs(absence.titles - baseline.titles) / n).toBeLessThanOrEqual(0.15);
  expect(absence.costs).toBeGreaterThan(0);
  expect(absence.gains).toBe(0);
  expect([absence.titles,rows['standing/careless']!.titles,rows['live/careful']!.titles])
    .toEqual(seed === '53' ? [851,1703,856] : [839,1720,862]);
  expect(rows['standing/careless']!.gains).toBeGreaterThan(0);
  expect(rows['live/careful']!.saved).toBeGreaterThan(0);
},300_000);
