/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { FarmLineReading, PlanetBuilding } from '../api';
import { WorldFinder } from '../directory/WorldFinder';
import { term } from '../i18n/catalogue';
import { formatWatch } from '../i18n/displayUnits';
import { GENERIC_MINE } from '@atg/shared';
import { mineWords } from '../i18n/genericMine';
import { noTeam } from '../i18n/noTeam';
import { LanguageScope } from '../i18n/session';
import { EfficiencyCurve } from './EfficiencyCurve';
import { lineState } from './FarmLines';
import { shiftScope } from './shiftScope';
import { TeamAlert, teamAlerts } from './teamWatch';

const line: FarmLineReading = {
  on: true, recipe: 'food_1', readyAt: null, startedAt: null, limiting: 'no_team', effBatchesPerDay: 0,
};
const water = { id: 'W', key: 'waterworks', recipe: 'water', status: 'active', limiting: 'no_team',
  workforce: 0, workforceOptimal: 100, workforceU: 0, effBatchesPerDay: 0 } as PlanetBuilding;
const farm = { ...water, key: 'farm', id: 'F', recipe: line.recipe, lines: [line], workforce: 2 } as PlanetBuilding;
const dryAt = '2027-01-03T02:00:00Z';
const shortage = { family: 'water', state: 'projected', amountT: 5, ratePerDay: -2,
  dryAt, deathAt: '2027-01-04T02:00:00Z', instantDeath: false } as const;
const world = {
  buildings: [water, farm, { ...water, recipe: 'heavy_water' }],
  survivalForecasts: { water: shortage, food: { ...shortage, family: 'food' as const }, oxygen: null },
};

describe.each(['en', 'fr'] as const)('Missing team in %s', lang => {
  const words = noTeam[lang];
  it('distinguishes a job held by an absent worker from the hands on the curve', () => {
    const off = renderToStaticMarkup(<LanguageScope lang={lang}><EfficiencyCurve u={0} label="A" /></LanguageScope>);
    expect(off).toMatch(/<strong[^>]*>0/);
    const scope = shiftScope({ buildings: [water, farm], workforceAssignable: 5, planetEfficiency: .7 }, lang);
    expect(scope.assigned).toBe(2);
    expect(scope.markers).toHaveLength(0);
    expect(scope.average).toBeNull();
    expect(lineState(line, false, lang).text).toBe(words.stop);
    expect(lineState({ ...line, on: false }, false, lang).text).not.toBe(words.stop);
    expect(lineState({ ...line, readyAt: dryAt }, false, lang).text).not.toBe(words.stop);
  });

  it('lists only the affected worlds and names the installations and remedy', () => {
    const index = (stopped: boolean) => renderToStaticMarkup(
      <WorldFinder language={lang} worlds={[{ id: 'p', name: 'Sirius',
        uncrewedIndustries: stopped ? ['waterworks', 'farm', GENERIC_MINE.recipe] : [GENERIC_MINE.recipe] }]} onSelect={() => {}} />,
    );
    expect(index(true)).toContain(term(lang, 'waterworks') + ', ' + term(lang, 'farm'));
    expect(index(true)).not.toContain(mineWords[lang].name);
    expect(index(true)).toContain(words.stop);
    expect(index(true)).toContain(words.index);
    expect(index(false)).not.toContain(words.stop);
  });

  it('ignores a stale separator alert even during a shortage and still offers an ordinary oxygen mine', () => {
    const mine = { ...water, key: 'mine' as const, recipe: GENERIC_MINE.recipe, level: 3 as const };
    const low = { buildings: [mine], survivalForecasts: { water: null, food: null,
      oxygen: { ...shortage, family: 'oxygen' as const } } };
    expect(teamAlerts({ buildings: [mine] })).toEqual([]);
    expect(teamAlerts(low)).toEqual([]);
    const regular = { ...mine, recipe: 'extract:oxygen' };
    const alerts = teamAlerts({ ...low, buildings: [mine, regular] });
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.b).toBe(regular);
    expect(renderToStaticMarkup(<TeamAlert {...alerts[0]!} lang={lang} locate={() => {}} />))
      .toContain(formatWatch(lang, Date.parse(dryAt), false));
  });

  it('shows the deadline before the last drink, and different advice for held posts', () => {
    const alerts = teamAlerts(world);
    expect(alerts.map(({ b, good }) => [b.id, good])).toEqual([['W', 'water'], ['F', 'food']]);
    const button = renderToStaticMarkup(<TeamAlert {...alerts[0]!} lang={lang} locate={() => {}} />);
    expect(button).toContain(formatWatch(lang, Date.parse(dryAt), false));
    expect(button).toContain(words.stop);
    expect(button).toContain(words.assign);
    const noAdult = teamAlerts({ ...world, workforceAssignable: 2 })[0]!;
    expect(renderToStaticMarkup(<TeamAlert {...noAdult} lang={lang} locate={() => {}} />)).toContain(words.shortage);
    const held = renderToStaticMarkup(<TeamAlert {...alerts[1]!} lang={lang} locate={() => {}} />);
    expect(held).toContain(words.stop);
    expect(held).toContain(words.away);
    expect(teamAlerts({ buildings: [{ ...water, limiting: 'ok' }, { ...farm, limiting: 'stopped' }],
      survivalForecasts: world.survivalForecasts })).toEqual([]);
    expect(teamAlerts({ buildings: world.buildings, survivalForecasts: { oxygen: null, food: null,
      water: { ...shortage, state: 'stable', dryAt: null, deathAt: null } } })).toEqual([]);
  });
});
