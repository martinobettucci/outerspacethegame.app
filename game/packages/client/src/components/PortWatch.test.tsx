/** @verifies docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DwellIndicator } from './PortWatch';
describe('guest port status', () => {
  const now = Date.parse('2026-01-21T11:22:05.000Z');
  const render = (ms: number, lang: 'en' | 'fr' = 'en') =>
    renderToStaticMarkup(<DwellIndicator at={new Date(now + ms).toISOString()} now={now} lang={lang} />);
  it('keeps the dock check distinct from an actual departure', () => {
    expect(render(7200000)).toContain('02:00:00');
    expect(render(1)).toContain('00:00:01');
    expect(render(0)).toContain('Pending');
    expect(render(-1, 'fr')).toContain('En attente');
    expect(render(0)).not.toContain('Hovering');
  });
  it('keeps the exact instant for local time presentation', () => {
    expect(render(1000, 'fr')).toContain('2026-01-21T11:22:06.000Z');
    expect(render(1000, 'fr')).toContain('Contrôle du quai');
    expect(renderToStaticMarkup(<DwellIndicator at="?" now={now} lang="fr" />)).toBe('');
  });
});
