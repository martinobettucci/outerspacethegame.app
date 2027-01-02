/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { generatorOutput, powerSummary, powerReading, weatherBulletin, type PowerForecast } from '@atg/shared';
import { LanguageScope } from '../i18n/session';
import { acceptsSurface } from '../plans/designs';
import { BulletinReading } from '../scenes/WeatherBulletin';
import { GeneratorCard, GeneratorPanel } from './GeneratorReadings';
import { powerLabels, powerNumber } from '../i18n/powerLabels';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { readWorksite } from '../scenes/three/worksite/site';
import { WorkshopMonitor } from './WorkshopMonitor';

const power: PowerForecast = {
  day: [
    { weather: 'cloudy', sunMinutes: 144, windSpeed: .25, fromMinute: 0, toMinute: 720 },
    { weather: 'cloudy', sunMinutes: 144, windSpeed: .5, fromMinute: 720, toMinute: 1440 },
  ],
  placementStop: null,
  sites: [
    { buildingId: 's', key: 'solar_field', level: 1, stop: null },
    { buildingId: 'w', key: 'wind_turbine', level: 2, stop: null },
  ],
};

describe('From a card to the next day of wind', () => {
  for (const lang of ['en', 'fr'] as const) {
    const show = (part: React.ReactNode) => renderToStaticMarkup(<LanguageScope lang={lang}>{part}</LanguageScope>);
    it('reads the card, next level, present and average in ' + lang, () => {
      const summary = powerSummary(power);
      for (const site of summary.sites) {
        const card = show(<GeneratorCard kind={site.key} power={summary} lang={lang} />);
        const panel = show(<GeneratorPanel site={site} lang={lang} onRun={() => {}} />);
        const preview = powerReading(site.key, 1, power.day);
        const installed = powerReading(site.key, site.level, power.day);
        for (const k of ['now', 'average', 'units'] as const) {
          expect(card).toContain(powerNumber(preview[k], lang));
          expect(panel).toContain(powerNumber(installed[k], lang));
        }
        const next = generatorOutput[site.key](site.level === 1 ? 2 : 3, power.day[0]!);
        expect(panel).toContain(powerNumber(next, lang));
        expect(panel).toContain(lang === 'fr' ? 'Arrêter' : 'Stop');
        expect(card).toContain(lang === 'fr' ? 'par jour' : 'a day');
        if (site.key === 'solar_field')
          expect(panel).toContain(lang === 'fr' ? 'par jour, complet dès' : 'a day, full from');
        expect(panel).not.toMatch(/workforce|staff|Équipe conseillée|undefined|NaN/);
      }
    });
    it('reads the rate and the reason for a stop on the inspection screen in ' + lang, () => {
      for (const generator of power.sites) for (const stop of [null, 'storage_full'] as const) {
        const summary = powerSummary({ ...power, sites: [{ ...generator, stop }] });
        const b = { id: generator.buildingId, key: generator.key, level: generator.level, status: 'active',
          runPct: 100, workforce: 0, workforceOptimal: 0, recipe: null, completesAt: null } as PlanetBuilding;
        const world = { name: 'W', population: 100, climate: 'temperate', buildings: [b], power: summary } as PlanetDetail;
        const html = show(<WorkshopMonitor lang={lang} site={readWorksite(world, b, 1)} source="x" close={() => {}} />);
        const copy = powerLabels[lang];
        expect(html).toContain(powerNumber(summary.sites[0]!.reading.now, lang) + ' ' + copy.unit);
        expect(html).not.toContain('Personnel');
        if (stop) expect(html).toContain(copy.reasons[stop]);
      }
    });
    it('prints both winds under the same sky in ' + lang, () => {
      const base = weatherBulletin({ id: 'public', seed: 'private', climate: 'cold', artificial: false }, 0, 1);
      const html = show(<BulletinReading bulletin={{ ...base, power }} scale={1} lang={lang} elapsedMs={0} />);
      expect(html.match(/data-output="wind_turbine"/g)).toHaveLength(2);
      expect(html.match(/data-output="solar_field"/g)).toHaveLength(2);
      for (const period of power.day)
        expect(html).toContain(powerNumber(generatorOutput.wind_turbine(2, period), lang));
      expect(html).toMatch(lang === 'fr' ? /Vent à 25\s*%/ : /Wind at 25%/);
      expect(html).toMatch(lang === 'fr' ? /Vent à 50\s*%/ : /Wind at 50%/);
      expect(html).not.toContain('private');
    });
    it('explains a stop without silently claiming full output in ' + lang, () => {
      const stopped = { ...power.sites[0]!, stop: 'storage_full' as const, level: 3 as const };
      const html = show(<GeneratorPanel site={powerSummary({ ...power, sites: [stopped] }).sites[0]!} lang={lang} onRun={() => {}} />);
      expect(html).toContain(lang === 'fr' ? 'stockage' : 'storage');
      expect(html).not.toContain('NaN');
      expect(html).not.toContain('undefined');
    });
  }
  it('only offers a solar field on an artificial surface', () => {
    const planet = { civil: { artificial: true } } as Parameters<typeof acceptsSurface>[0];
    expect(acceptsSurface(planet, 'wind_turbine')).toBe(false);
    expect(acceptsSurface(planet, 'solar_field')).toBe(true);
    expect(powerNumber(.0042, 'fr')).toBe('0,004');
  });
});
