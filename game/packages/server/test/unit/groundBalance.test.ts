/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§29–30 | docs/DAT.md §14.166
 * @verifies docs/BACKLOG.md#O4-23 | docs/BALANCE_LOG.md Rounds 53, 80–82 */
import { expect, it } from 'vitest';
import { assault, screened, theatre } from '../../../shared/src/balance/groundScenario.js';
import { replay } from '../groundCampaign.js';

it('balances both adult rolls and every stock line on victory, defeat, wreck and return', () => {
  const outcomes = new Set<string>();
  for (let i = 0; i < 512; i++) {
    const sample = theatre('ground-conservation',i);
    const t = i % 5 === 0 ? screened(sample,[]) : sample;
    const prep = i % 4 ? 'both' : 'none';
    const relief = (['attack','defence','both',undefined] as const)[i % 4];
    const actual = replay(t,prep,{relief, step:true});
    const study = assault(t,prep,undefined,relief);
    expect(actual.outcome, 'order ' + i).toBe(study.outcome);
    expect(actual.hour).toBe(study.battle?.hour ?? 0);
    outcomes.add(actual.outcome);
  }
  expect([...outcomes].sort()).toEqual(['repelled','taken','turned','wreck']);
}, 60_000);
