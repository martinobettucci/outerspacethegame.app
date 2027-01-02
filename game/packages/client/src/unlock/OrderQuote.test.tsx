/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM_APP.md §§14.166, 14.190 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM_APP.md §§14.166, 14.190 */
import { afterEach, describe, expect, it } from 'vitest';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { resourceName } from '../i18n/terms';
import { OrderQuote } from './OrderQuote';
import type { WorksForecast } from './worksForecast';

const DAY = 86_400_000;
/** A course that empties a store of 200 T in one day of twenty. */
const course = {
  cost: { fuel_cells: 4000 }, perDay: { fuel_cells: 200 }, totalMs: 20 * DAY, dayMs: DAY,
  free: () => 200, reserve: false, short: [], stop: { goods: ['fuel_cells'], atMs: DAY }, endMs: null,
} as unknown as WorksForecast;
let screen: LiveScreen;
afterEach(async () => screen?.close());

describe.each(['fr', 'en'] as const)('the quote of an order in %s', (lang) => {
  const trip = lang === 'fr' ? 'Pris en route' : 'Taken along the way';
  const works = lang === 'fr' ? 'Pris pendant les travaux' : 'Taken while it is built';

  it('says once which good runs short and when', async () => {
    screen = await mountScreen(<OrderQuote works={course} />, undefined, lang);
    const good = resourceName(lang, 'fuel_cells'), warning = screen.find('[data-testid=works-short]').textContent!;
    expect(warning).toContain(good);
    expect(screen.all('.works-short-soon')).toHaveLength(0);
    // Once on the bill, once in the warning.
    expect(screen.find('.order-quote').textContent!.split(good)).toHaveLength(3);
  });

  it('names the price of a course otherwise than that of a construction', async () => {
    screen = await mountScreen(<OrderQuote works={course} trip />, undefined, lang);
    expect(screen.find('h3').textContent).toContain(trip);
    await screen.close();
    screen = await mountScreen(<OrderQuote works={course} />, undefined, lang);
    expect(screen.find('h3').textContent).toContain(works);
  });
});
