/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DurationProvider, durationPair, remainingPair, span } from './durations';
import { OperationTimer } from '../components/OperationTimer';
import { LanguageScope } from '../i18n/session';

describe('the two waits the captain can read', () => {
  it.each([1, 0.25, 30, 60, 3600, 100000])('keeps simulated and physical waits at %s', (scale) => {
    for (const lang of ['en', 'fr'] as const) {
      const hour = durationPair(3600000, scale, lang);
      expect(hour).toBe(remainingPair(3600000/scale, scale, lang));
      expect(hour).toContain(lang === 'fr' ? '1 h en jeu' : '1 h in game');
      expect(hour).toContain(lang === 'fr' ? 'en temps réel' : 'real time');
      expect(hour).not.toMatch(/×|speed|vitesse|simulation/i);
    }
  });
  it('distinguishes days, subsecond delays, equality and absence of reference', () => {
    expect(durationPair(86400000, 3600, 'fr')).toBe('1 j en jeu · 24 s en temps réel');
    expect(durationPair(86400000, 1, 'en')).toBe('1 d in game · 1 d real time');
    expect(span(0.7, 'fr')).toBe('<1 ms');
    expect(span(9.9, 'fr')).toBe('10 ms');
    expect(span(-1, 'en')).toBe('—');
    expect(remainingPair(1234, null, 'en')).toBe('2 s real time');
    expect(durationPair(86400000, null, 'fr')).toBe('1 j en jeu');
    expect(durationPair(86400000, Infinity, 'fr')).toBe('1 j en jeu');
  });
  it('names both intervals to a screen reader and does not announce a running timer every second', () => {
    const html = renderToStaticMarkup(<DurationProvider value={3600}>
      <LanguageScope lang="fr"><OperationTimer label="Chantier" completesAt={new Date(Date.now()+90000).toISOString()} /></LanguageScope>
    </DurationProvider>);
    expect(html).toMatch(/aria-label="Chantier: [^"]*en jeu[^"]*réel\. Échéance/);
    expect(html).toContain('aria-live="off"');
    expect(html).not.toMatch(/×|vitesse|simulation|schedule unavailable/);
  });
});
