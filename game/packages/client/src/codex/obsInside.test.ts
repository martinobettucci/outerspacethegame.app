/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/MANUAL_PLAN.md §10.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/MANUAL_PLAN.md §10.203 */
import { COMBAT } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { term } from '../i18n/catalogue';
import { buildingGuideFr } from './buildingGuideFr';
import { BUILDING_CODEX } from './codexBuildings';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of an observation station in %s', (lang, book) => {
  const text = book.buildings.insideObs(COMBAT.stationRadiiPc), low = text.toLowerCase();
  it('takes the reach of each level from the rules, and gives no other figure', () => {
    expect(book.buildings.insideObs([71, 72, 73]).match(/\d+/g)).toEqual(['71', '1', '72', '2', '73', '3']);
    for (const r of COMBAT.stationRadiiPc) expect(text).toContain(`${r} parsecs`);
    expect(text).not.toMatch(/%/u);
  });
  it('says whom it helps, and that a garrison does not need it', () => {
    expect(text).toContain(lang === 'fr' ? 'petites coques de combat, les vôtres et celles de vos alliés' : 'small combat hulls, yours and those of your allies');
    expect(text).toContain(lang === 'fr' ? 'Une garnison tire aussi bien sans elle.' : 'A garrison fires as well without it.');
  });
  it('names no accessory, and announces nothing', () => {
    for (const item of ['beacon_transponder', 'flare_dampers'] as const) expect(low, item).not.toContain(term(lang, item).toLowerCase());
    expect(low).not.toMatch(/not yet|later|soon|bientôt|pas encore|plus tard/u);
  });
  it('names the objects as the room does', () => {
    const first = (s: string) => s.split(/ · | : |: /)[0]!.toLowerCase(), words = interiorLabels[lang];
    for (const name of [words.table(2, 1, null), words.desks.shift, words.desks.level]) expect(low, name).toContain(first(name));
  });
  it('is on the page of the buildings, whose first lines name the station among the rooms to enter', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideObs(COMBAT.stationRadiiPc)');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'une station OBS' : 'OBS station');
  });
});
it('gives the same rule on the card of the building: small hulls, not the defence of the ground', () => {
  const [en, fr] = [JSON.stringify(BUILDING_CODEX.obs_station), JSON.stringify(buildingGuideFr.obs_station)];
  expect(en).toContain('small combat hulls'); expect(fr).toContain('petites coques de combat');
  expect(en + fr).not.toMatch(/accuracy|précision/u);
});
