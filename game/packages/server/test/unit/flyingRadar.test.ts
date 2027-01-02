/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 */
import { expect, it } from 'vitest';
import { RADAR_STATUSES, PROBE_TELESCOPE_LEVEL, SIGNAL_MIRROR_SCAN_PC } from '@atg/shared';
import { sightScopes } from '../../src/services/world.js';

// Check the generated statement without a database. The integration suite
// exercises its geometry against real rows and the shared flight function.
it('admits every running status through the same instrument, including transit', () => {
  const running = sightScopes.match(/s\.status IN \(([^)]+)\)/)?.[1];
  expect(running?.match(/[a-z]+/g)).toEqual([...RADAR_STATUSES]);
  expect(sightScopes).toContain('follow_ship_id IS NULL');
  expect(sightScopes).toContain('flight_leg');
  expect(sightScopes).toContain('bends');
});

it('keeps the probe threshold and both mirror grades in the common range calculation', () => {
  expect(sightScopes).toContain('probe_level >= ' + PROBE_TELESCOPE_LEVEL);
  for (const [grade, pc] of Object.entries(SIGNAL_MIRROR_SCAN_PC)) {
    const key = grade === 'basic' ? 'signal_mirror' : 'signal_mirror_enhanced';
    expect(sightScopes.split('\n').find(line => line.includes('"' + key + '"'))).toContain('THEN ' + pc);
  }
});
