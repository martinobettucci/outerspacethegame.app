/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.95, 14.151 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/MANUAL_PLAN.md §10.125 */
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { daylight, weatherBulletin } from '@atg/shared';
import { skyLabels, skyMinute, windWords } from '../i18n/skyLabels';
import { BulletinReading, lightStrip, nextHorizon } from './WeatherBulletin';

const at = Date.UTC(2027, 6, 2, 8, 15);
const load = (seed: string, artificial = false) =>
  weatherBulletin({ id: 'public', seed, climate: 'poison', artificial }, at, 4);
const plain = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

describe('reading the light and time in a bulletin', () => {
  it.each(['private-114', 'private-637'])('keeps exactly one day in the strip, at midnight and at either edge of %s', (seed) => {
    const d = daylight(seed);
    for (const m of [0, d.dawnMinute, d.sunsetMinute, 720, 1400, 0.1, 1200.75, 608.0081599592002]) {
      const strip = lightStrip(d, m);
      expect(strip).toHaveLength(m === d.dawnMinute || m === d.sunsetMinute ? 2 : 3);
      expect(strip[0]!.fromMinute).toBe(0);
      expect(strip.at(-1)!.toMinute).toBe(1440);
      expect(strip.reduce((sum, p) => sum + (p.day ? p.toMinute - p.fromMinute : 0), 0)).toBeCloseTo(d.sunMinutes, 8);
      expect(strip.every((p, i) => p.fromMinute < p.toMinute && (!i || strip[i - 1]!.toMinute === p.fromMinute))).toBe(true);
    }
    expect(nextHorizon(d, d.dawnMinute - 1)).toEqual({ event: 'dawn', minutes: 1 });
    expect(nextHorizon(d, d.dawnMinute)).toEqual({ event: 'sunset', minutes: d.sunMinutes });
    expect(nextHorizon(d, d.sunsetMinute)).toEqual({ event: 'dawn', minutes: 1440 - d.sunMinutes });
    expect(nextHorizon(d, 1440 + d.dawnMinute)).toEqual({ event: 'sunset', minutes: d.sunMinutes });
    expect(skyMinute(1440)).toBe('00:00');
    expect(skyMinute(1501)).toBe('01:01');
  });

  it.each(['en', 'fr'] as const)('puts every word beside its sign in %s, in the order of the four readings', (lang) => {
    for (const seed of ['private-114', 'private-637']) {
      const bulletin = load(seed), words = skyLabels[lang];
      const html = renderToStaticMarkup(<BulletinReading bulletin={bulletin} lang={lang} scale={4} elapsedMs={0} />);
      const text = plain(html), marks = [words.localHour, words.today, words.tomorrow, words.sunHours, words.forecast];
      const places = marks.map((s) => text.indexOf(s));
      expect(places.every((i, k) => i >= 0 && (!k || i > places[k - 1]!))).toBe(true);
      for (const value of [bulletin.daylight.dawnMinute, bulletin.daylight.sunsetMinute])
        expect(text.split(skyMinute(value)).length).toBeGreaterThanOrEqual(3);
      expect(text).toContain(seed === 'private-114' ? '2 h 24 min' : '21 h 36 min');
      expect(text).toContain(lang === 'fr' ? 'en temps réel' : 'real time');
      expect(text).toContain(windWords(bulletin.now.wind, lang));
      for (const p of bulletin.spells) expect(text).toContain(words.weather[p.weather]);
      for (const word of [words.day, words.night, words.dawn, words.sunset]) expect(text).toContain(word);
      expect(html).not.toContain(seed);
    }
  });

  it('keeps dawn, sunset and the full strip without weather on a station, with no wind', () => {
    const bulletin = load('private-114', true);
    for (const lang of ['en', 'fr'] as const) {
      const text = plain(renderToStaticMarkup(<BulletinReading bulletin={bulletin} lang={lang} scale={4} elapsedMs={0} />));
      expect(text).toContain(skyLabels[lang].weather.none);
      expect(text).toContain('10:48');
      expect(text).toContain('13:12');
      expect(text).not.toMatch(/wind|vent/i);
    }
  });

  it('counts down in real time independently of a device clock, including across midnight', () => {
    const bulletin = load('private-114');
    bulletin.now.hour = 23.8;
    const render = (scale: number, elapsedMs: number) => plain(renderToStaticMarkup(
      <BulletinReading bulletin={bulletin} lang="en" scale={scale} elapsedMs={elapsedMs} />,
    ));
    expect(render(1, 0)).toContain('11 h');
    expect(render(1, 0)).not.toContain('real time');
    expect(render(4, 0)).toContain('2 h 45 min real time');
    expect(render(4, 15 * 60_000)).toContain('2 h 30 min real time');
    expect(render(3600, 0)).toContain('11 s real time');
  });
});
