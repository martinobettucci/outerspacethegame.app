/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @verifies docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
import { expect, it } from 'vitest';
import { INSTANT_RETOOL_WINDOW_HOURS } from '@atg/shared';
import { worldRetoolMs } from '../../src/services/retool.js';

const now = Date.UTC(2026, 11, 28);
const site = (lastInstantRetoolMs: number) => ({ config: { lastInstantRetoolMs } });

it.each([1, 60, 3600])('uses the latest mark across a world and its buildings at ×%i', scale => {
  const end = now + INSTANT_RETOOL_WINDOW_HOURS * 3_600_000 / scale;
  const sites = [site(now - 1000), site(now), { config: {} }, site(now - 500)];
  expect(worldRetoolMs({}, [], scale, now)).toBe(now);
  expect(worldRetoolMs(null, sites, scale, now)).toBe(end);
  expect(worldRetoolMs(site(now - 1).config, sites, scale, now)).toBe(end);
  expect(worldRetoolMs(site(now + 1).config, sites, scale, now + 1)).toBe(end + 1);
  expect(worldRetoolMs({}, sites, scale, end + 1)).toBe(end + 1);
});
