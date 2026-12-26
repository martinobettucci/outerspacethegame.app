/** @verifies docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 */
import { expect, it } from 'vitest';
import { raidCover } from '../../src/services/combatDescent.js';
import { frenchReport } from '../../src/messages/combatMail.js';

it('only credits a witnessed kill or a shot drawn by another own ship here', () => {
  const replay = { from: {kind:'screen' as const}, to: {kind:'ship' as const, ownId:'wing', category:'combat' as const, size:'m' as const},
    targetLost:false, sourceLost:false, returnDamage:0 };
  const hit = { source:'screen', target:'wing', damage:10, raidSite:'port', replay };
  expect(raidCover(hit,'port','bird')).toBe(true);
  expect(raidCover(hit,'port','wing')).toBe(false);
  expect(raidCover(hit,'other','bird')).toBe(false);
  const strike = {...replay, to:replay.from, from:replay.to};
  expect(raidCover({...hit,replay:strike},'port','bird')).toBe(false);
  expect(raidCover({...hit,replay:{...strike,targetLost:true}},'port','bird')).toBe(true);
});

it('reads the landing notice in French', () => {
  expect(frenchReport({title:'Touchdown',detail:'The occupation continues.'})?.title).toBe('Au sol');
});
