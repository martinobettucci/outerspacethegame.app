/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 | docs/DAT.md §14.146 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SKY_WEATHERS, worldSky, type Climate, type SkyWeather } from '@atg/shared';
import { HelpContext, targetFor } from '../codex/help';
import { skyHour, skyLabels } from '../i18n/skyLabels';
import { SkyReading, readingEvery, skyIcon } from './SkyReading';
import { CALM_MS, skyInstant, skyNow, skyWorld } from './three/sky/skyClock';

const AT = Date.UTC(2027, 3, 2, 8, 15);
const velix = { id: 'velix', climate: 'temperate' as Climate };
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  delete (globalThis as { atgSkyInstant?: unknown }).atgSkyInstant;
});

describe('the hour and the weather in the header of a world', () => {
  it('says the same hour and weather as the shared reading, in both languages', () => {
    vi.useFakeTimers();
    vi.setSystemTime(AT);
    const sky = worldSky({ ...velix, artificial: false }, AT, 4);
    for (const lang of ['en', 'fr'] as const) {
      const html = renderToStaticMarkup(<SkyReading planet={velix} scale={4} lang={lang} />);
      expect(words(html)).toBe(`${skyHour(sky.hour)} ${skyLabels[lang].weather[sky.weather]}`);
      expect(html).toContain('<svg');
    }
  });

  it('is a key to its passage of the Codex when the Codex can open', () => {
    const open = vi.fn();
    const html = renderToStaticMarkup(
      <HelpContext.Provider value={{ open } as never}><SkyReading planet={velix} scale={4} lang="fr" /></HelpContext.Provider>,
    );
    expect(html).toMatch(/^<button type="button"/);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(targetFor('sky')).toBeTruthy();
  });

  it('has a word in both languages and an icon for every weather, and one for a world without air', () => {
    const all = [...new Set(Object.values(SKY_WEATHERS).flat())] as SkyWeather[];
    for (const weather of [...all, 'none' as const]) {
      for (const lang of ['en', 'fr'] as const) expect(skyLabels[lang].weather[weather], weather).toMatch(/\S{3}/);
      expect(skyIcon({ weather, sun: { x: 0, y: 1, z: 0, height: 1 } }), weather).toBeTruthy();
    }
    for (const lang of ['en', 'fr'] as const) {
      const list = Object.values(skyLabels[lang].weather);
      expect(new Set(list).size, lang).toBe(list.length);
    }
    const day = { x: 0, y: 1, z: 0, height: 1 }, night = { x: 0, y: -1, z: 0, height: -1 };
    expect(skyIcon({ weather: 'clear', sun: day })).not.toBe(skyIcon({ weather: 'clear', sun: night }));
    const artificial = { ...velix, civil: { artificial: true } };
    expect(renderToStaticMarkup(<SkyReading planet={artificial} scale={4} lang="en" />)).toContain(skyLabels.en.weather.none);
  });

  it('writes the hour by steps of ten minutes and never 24:00', () => {
    expect(skyHour(0)).toBe('00:00');
    expect(skyHour(6.49)).toBe('06:20');
    expect(skyHour(23.999)).toBe('23:50');
    // Often enough at any speed of the clock, and never more than once a second.
    for (const speed of [1, 4, 360, 7200]) expect(readingEvery(speed)).toBeGreaterThanOrEqual(1000);
    expect(readingEvery(4) * 4).toBeLessThanOrEqual(600_000);
  });
});

describe('the instant of the skies', () => {
  it('is the real one, by one still step a minute under reduced motion', () => {
    vi.useFakeTimers();
    vi.setSystemTime(AT + 42_345);
    expect(skyInstant()).toBe(AT + 42_345);
    expect(skyInstant(true)).toBe(AT);
    const first = skyNow(skyWorld(velix), 3600, true);
    vi.setSystemTime(AT + CALM_MS - 1);
    expect(skyNow(skyWorld(velix), 3600, true)).toEqual(first);
    vi.setSystemTime(AT + CALM_MS);
    expect(skyNow(skyWorld(velix), 3600, true)).not.toEqual(first);
  });

  it('may be chosen in a development build only', () => {
    (globalThis as { atgSkyInstant?: unknown }).atgSkyInstant = 1234;
    expect(skyInstant()).toBe(1234);
    vi.stubEnv('DEV', false);
    expect(skyInstant()).not.toBe(1234);
  });
});
