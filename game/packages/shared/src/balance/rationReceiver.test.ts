/** @verifies docs/BACKLOG.md#O6-18 | docs/OVERHAUL.md §O6.18 | docs/BALANCE_LOG.md §17 | docs/GAME_BOOK.md §12 | docs/GAME_BIBLE.md §3 | docs/DESIGN_GUIDE.md §4.2 */
/** @verifies docs/BACKLOG.md#O6-19 | docs/OVERHAUL.md §O6.19 | docs/BALANCE_LOG.md §18 | docs/GAME_BOOK.md §10/12 | docs/GAME_BIBLE.md §3 | docs/POP_V2_PLAN.md | docs/DESIGN_GUIDE.md §3.2-v2 */
import { describe, it, expect } from 'vitest';
import { colonyTrial, watchTrials } from './compareWatches.js';
import { rationReceiver } from './rationReceiver.js';
const trials = (['shared', 'parts', 'meals', 'fleet'] as const).map(colonyTrial);
describe('offline colony review', () => {
  it('exposes every policy and ship to a keyboard without scripting', () => {
    const html = rationReceiver(trials, watchTrials());
    expect(html).not.toMatch(/<script|\bon\w+\s*=|https?:|javascript:/i);
    for (const t of trials) {
      expect(html).toContain('id="choix-' + t.policy + '"');
      expect(html).toContain('id="panneau-' + t.policy + '"');
    }
    expect(html).toContain('52,4');
  });
  it('rejects gaps and non-finite quantities', () => {
    expect(() => rationReceiver(trials.slice(0, 3), watchTrials())).toThrow();
    expect(() =>
      rationReceiver(
        trials,
        watchTrials().map((w) => ({ ...w, name: 'other' })),
      ),
    ).toThrow();
    expect(() =>
      rationReceiver(
        trials.map((t) => ({ ...t, online: [] })),
        watchTrials(),
      ),
    ).toThrow();
    expect(() =>
      rationReceiver(
        trials.map((t) => ({ ...t, missedMeals: NaN })),
        watchTrials(),
      ),
    ).toThrow();
  });
});
