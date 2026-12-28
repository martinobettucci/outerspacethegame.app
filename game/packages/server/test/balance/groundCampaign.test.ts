/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§29–30 | docs/DAT.md §14.166
 * @verifies docs/BACKLOG.md#O4-23 | docs/BALANCE_LOG.md Rounds 53, 80–82 */
import { expect, it } from 'vitest';
import { GROUND, COMBAT, NPC_ROLES } from '@atg/shared';
import { assault, battery, screened, theatre } from '../../../shared/src/balance/groundScenario.js';
import { replay } from '../groundCampaign.js';

function counts() {
  return { turned:0, wreck:0, repelled:0, taken:0, first:Infinity, hours:0, losses:0, shots:0 };
}

/** The unit suite uses a different, smaller sample. This explicit campaign
 * keeps a complete pair of identical worlds for each response comparison. */
it.each(['53','53-holdout'])('repeats the served calculation for %s', seed => {
  const rows: Record<string,ReturnType<typeof counts>> = {};
  const count = 2048;
  function record(label: string, r: ReturnType<typeof replay>) {
    const row = rows[label] ??= counts();
    if (r.outcome === 'fighting' || r.outcome === 'landed' || r.outcome === 'cancelled')
      throw new Error('Unsettled order');
    row[r.outcome]++;
    row.shots += r.shots;
    row.losses += r.losses;
    if (r.outcome === 'taken') {
      row.first = Math.min(row.first,r.hour);
      row.hours += r.hour;
    }
  }
  let changed = 0, later = 0;
  for (let i=0; i<count; i++) {
    const t = theatre(seed,i), clear = screened(t,[]);
    const good = replay(t,'both');
    const original = assault(t,'both');
    if (original.outcome !== good.outcome || (original.battle?.hour ?? 0) !== good.hour)
      throw new Error('Study disagrees at ' + seed + '/' + i);
    record('both',good);
    record(t.present ? 'present' : 'standing',good);
    for (const prep of ['none','armour','cover'] as const) record(prep,replay(t,prep));
    record('clear',replay(clear,'none'));
    record('clearGood',replay(clear,'both'));
    record('light',replay(screened(t,[battery('a','turret_light')]),'both'));
    record('heavy',replay(screened(t,[battery('a','turret_heavy',2),battery('b','tank_antiair',2)]),'both'));
    for (const relief of ['attack','defence','both'] as const) record('relief-' + relief,replay(t,'both',{relief}));
    for (const role of NPC_ROLES) record(role,replay(t,'both',{heroes:[{role,rarity:'legendary'}]}));
    const absent = t.present ? replay({...t,present:false},'both') : good;
    const live = t.present ? good : replay({...t,present:true},'both');
    const late = replay({...t,present:false},'both',{late:true});
    record('allStanding',absent);
    record('allLive',live);
    record('late',late);
    if (absent.outcome !== live.outcome) changed++;
    if (late.outcome !== live.outcome) later++;
  }
  console.info(seed,JSON.stringify({rows,changed,later}));
  const titles = (k: string) => rows[k]!.taken;
  expect(titles('none')).toBe(0);
  expect(titles('clear')).toBe(seed === '53' ? 62 : 43);
  expect(titles('both')).toBe(seed === '53' ? 882 : 876);
  expect([titles('allStanding'),titles('allLive'),titles('late'),changed,later])
    .toEqual(seed === '53' ? [904,859,858,407,1] : [894,854,852,400,2]);
  if (seed === '53') {
    expect(rows.both).toMatchObject({wreck:339,repelled:827});
    expect(['armour','cover','clearGood','light','heavy','present','standing'].map(titles))
      .toEqual([311,332,1212,1115,24,445,437]);
    expect(['relief-attack','relief-defence','relief-both'].map(titles)).toEqual([1354,438,888]);
    expect(['pilot','engineer','soldier','scientist','merchant','diplomat'].map(titles))
      .toEqual([954,885,890,928,882,882]);
  } else {
    expect(rows.both).toMatchObject({wreck:326,repelled:846});
    expect(['armour','cover','clearGood','light','heavy','present','standing'].map(titles))
      .toEqual([312,296,1167,1088,25,449,427]);
    expect(['relief-attack','relief-defence','relief-both'].map(titles)).toEqual([1346,449,876]);
  }
  for (const role of NPC_ROLES) expect(Math.abs(titles(role)-titles('both'))/count).toBeLessThanOrEqual(0.15);
  for (const key of ['standing','allStanding','late']) expect(rows[key]!.first).toBe(GROUND.absentHours);
  for (const key of ['present','allLive']) expect(rows[key]!.first).toBe(COMBAT.occupationHours);
}, 300_000);
