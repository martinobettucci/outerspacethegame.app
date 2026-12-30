/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  BASE_STORAGE_ALLOWANCE_T, SERVICE_EFFECTS, SERVICE_FLOOR, crewDayLimitT, telescopeRangePc, type ServiceKey,
} from '@atg/shared';
import type { PlanetBuilding } from '../api';
import { DeskContext, type Desk } from '../exchange/desk';
import { HoldTransfer } from '../exchange/Port';
import { DurationProvider } from '../hooks/durations';
import { LanguageScope } from '../i18n/session';
import { QuayWait } from './QuayWait';
import { ServiceReading } from './ServiceReading';

const KEYS = Object.keys(SERVICE_EFFECTS) as ServiceKey[];
const site = (key: string, rate: number | null, extra: object = {}) => ({
  id: key, key, level: 2, status: 'active', service: rate === null ? null : { rate, present: 11.4, needed: 22 }, ...extra,
}) as unknown as PlanetBuilding;
const read = (building: PlanetBuilding, lang: 'en' | 'fr' = 'en') => renderToStaticMarkup(
  <LanguageScope lang={lang}><DurationProvider value={24}>
    <ServiceReading building={building} world={{ size: 's', buildings: [building] }} />
  </DurationProvider></LanguageScope>).replace(/&#x27;/g, "'").replace(/\u00a0|\u202f/g, ' ');

describe('the reading of a building without a recipe', () => {
  it.each(['en', 'fr'] as const)('names every service, its crew and its share · %s', (lang) => {
    const titles = new Set<string>();
    for (const key of KEYS) {
      const none = SERVICE_EFFECTS[key] === 'none';
      const html = read(site(key, 0.5), lang);
      // The setting says that the crew of such a house changes nothing.
      if (none) { expect(html, key).toBe(''); continue; }
      expect(html, key).not.toBe('');
      expect(html, key).not.toContain('undefined');
      expect(html, key).toMatch(/50 ?%/);
      // The crew stands once, on the staff setting; sleepers add what it cannot tell.
      expect(html, key).not.toMatch(/11[^<]*\/ 22/);
      const base = site(key, 0.5);
      expect(read({ ...base, service: { ...base.service!, standby: 2, lacks: [] } }, lang), key).toMatch(/11[^<]*\/ 22/);
      expect(html, key).toContain('data-short="true"');
      titles.add(html.match(/<strong>(.*?)<\/strong>/)![1]!);
    }
    expect(titles.size).toBe(new Set(KEYS.map((k) => SERVICE_EFFECTS[k]).filter((e) => e !== 'none')).size);
  });

  it('shows the figures the crew changes, from the shared rules', () => {
    expect(read(site('telescope', 0.5))).toContain(`${Math.round(telescopeRangePc(2, 0.5))} pc`);
    expect(read(site('market', 0.5))).toContain(
      `${Math.round(crewDayLimitT(BASE_STORAGE_ALLOWANCE_T.s, 0.5)!).toLocaleString('en-US')} T`);
    expect(read(site('shipyard', 0.5))).toContain('× 2');
    expect(read(site('spaceport', 0.5))).toContain('1 h 00 min in game'.slice(0, 3));
  });

  // @verifies docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1
  it('reads the probe starts from the level of the one pad', () => {
    const starts = (level: number, rate: number) => /<dd>(\d+)<\/dd>/u.exec(read(site('probe_pad', rate, { level })))?.[1];
    expect([1, 2, 3].map((level) => starts(level, 1))).toEqual(['5', '10', '15']);
    expect([1, 2, 3].map((level) => starts(level, 0.5))).toEqual(['3', '5', '8']);
  });

  it('a full crew is at 100 %, without a warning, a wait or a limit', () => {
    for (const key of KEYS.filter((k) => SERVICE_EFFECTS[k] !== 'none')) {
      const html = read(site(key, 1));
      expect(html, key).toMatch(/100 ?%/);
      expect(html, key).toContain('data-short="false"');
    }
    // @verifies docs/BACKLOG.md#O5-48 | docs/DESIGN_GUIDE.md §3.4.1
    for (const lang of ['en', 'fr'] as const) for (const key of ['spaceport', 'market'] as const) {
      const html = read(site(key, 1), lang);
      expect(html.match(/<dt>/g), key).toHaveLength(1);
      expect(html, key).not.toMatch(/None|Aucun/);
      expect(read(site(key, 0.5), lang).match(/<dt>/g), key).toHaveLength(key === 'spaceport' ? 4 : 2);
    }
  });

  it('a complete team on its first day is explained, not flagged', () => {
    const service = { rate: 0.996, present: 6.94, needed: 7, standby: 0, lacks: [] };
    const html = read(site('telescope', null, { service, workforce: 7 }));
    expect(html).toMatch(/99 ?%/);
    // The staff setting gives the crew: the reading does not repeat it.
    expect(html).not.toContain('Crew at work');
    expect(html).toContain('data-short="false"');
    expect(html).toContain('Everyone is at work. A team on its first day counts for a little less.');
    expect(read(site('telescope', null, { service, workforce: 6 }))).toContain('data-short="true"');
  });

  it.each([
    ['en', ['fuel_cells'], 'Forged of this building on standby: 7k. They lack fuel cells.'],
    ['en', ['fuel_cells', 'water'], 'Forged of this building on standby: 7k. They lack fuel cells and water.'],
    ['fr', ['water'], 'Forgés de ce bâtiment en veille : 7k. Il leur manque de l’eau.'],
    ['fr', ['fuel_cells', 'water'], 'Forgés de ce bâtiment en veille : 7k. Il leur manque des piles et de l’eau.'],
  ] as const)('names the Forged on standby and what they lack, as the server gives it · %s %s', (lang, lacks, said) => {
    const service = { rate: 0.136, present: 0, needed: 7, standby: 7, lacks };
    const html = read(site('telescope', null, { service, workforce: 7 }), lang);
    expect(html).toContain('data-short="true"');
    expect(html).toContain(`<small>${said}</small>`);
  });

  it('never shows a stopped service, and nothing on an industry or a building site', () => {
    expect(read(site('depot', SERVICE_FLOOR))).toMatch(/13 ?%/);
    expect(read(site('farm', null))).toBe('');
    expect(read(site('depot', 0.5, { status: 'constructing' }))).toBe('');
  });
});

describe('the wait at the quay', () => {
  const show = (at?: string) => renderToStaticMarkup(<LanguageScope lang="fr"><QuayWait at={at} /></LanguageScope>);
  it('shows a countdown until the quay opens, then nothing', () => {
    expect(show(new Date(Date.now() + 3_600_000).toISOString())).toContain('Ouverture du quai');
    expect(show(new Date(Date.now() - 3_600_000).toISOString())).toBe('');
    expect(show()).toBe('');
  });
  it('stands above the freight form of the market too', () => {
    const form = (quayOpensAt?: string) => {
      const ship = { id: 's', name: 'Bread', docked: true, cargo: { ore: 1 }, items: [], occupied: 1, capacity: 3, quayOpensAt };
      const desk = { port: { id: 'p', name: 'Illix', own: true, ships: [ship] }, local: { stock: {}, assets: [] }, ship };
      return renderToStaticMarkup(<LanguageScope lang="en"><DeskContext.Provider value={desk as unknown as Desk}>
        <HoldTransfer ship={ship as never} /></DeskContext.Provider></LanguageScope>);
    };
    expect(form(new Date(Date.now() + 3_600_000).toISOString())).toContain('Quay opens');
    expect(form()).not.toContain('Quay opens');
  });
});

it.each(['en', 'fr'] as const)('shows which people have children at the housing controls · %s', lang => {
  const block = site('residential', 1);
  const flow = { born: 0.5, toActives: 0, toSeniors: 0, seniorDeaths: 0 };
  const ageForecast = { points: [], movements: { human: flow, vess: { ...flow, born: 0.2 },
    forged: { built: 2, worn: 0.1, overhauled: 1 } } };
  const html = renderToStaticMarkup(<LanguageScope lang={lang}>
    <ServiceReading building={block} world={{ size: 's', buildings: [block], ageForecast }} />
  </LanguageScope>).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  // The Forged are built: they have no births to show.
  expect(html).not.toMatch(/Forged|Forgés/);
  expect(html).toMatch(lang === 'fr' ? /Humains[^·]* 0,5k.*Vess[^·]* 0,2k/ : /Humans[^·]* 0\.5k.*Vess[^·]* 0\.2k/);
});
