/** @spec docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
/** @verifies docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
import { expect, test } from '@playwright/test';
import { studio } from './studio';
import { runConvoy } from './convoy';

test('Listen to the exchange, execution and two physical acknowledgements', async ({ browser }, proof) => {
  test.setTimeout(800_000);
  await studio(proof.outputPath('signal'), async (host, capture) => {
    const heard = new Set<string>();
    host.on('response', (response) => {
      const clip = /\/audio\/exchange\/(\w+)-\d+\.(?:ogg|mp3)/.exec(response.url());
      if (clip && response.ok()) heard.add(clip[1]!);
    });
    await runConvoy(host, browser, proof, capture);
    for (const cue of ['ticker', 'teletype', 'bell', 'load', 'delivery'])
      expect(heard.has(cue), cue).toBe(true);
  });
});
