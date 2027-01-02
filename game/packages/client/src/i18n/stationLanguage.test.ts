/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { findUntranslated, formatFinding } from './translationAudit';

// Native language choices, physical units, and the mark stamped on the receiver.
const inscriptions = new Set(['English', 'Français', 'RLY', 'RLY •', 'TV', 'pc', 'bar']);
it.each(['access', 'broadcast', 'bourse'])('keeps literal interface text out of %s controls', (dir) => {
  const folder = new URL('../' + dir + '/', import.meta.url);
  const files = readdirSync(folder).filter((name) => name.endsWith('.tsx') && !name.includes('.test.'));
  expect(files.length).toBeGreaterThan(0);
  const warnings = files.flatMap((name) => {
    const code = readFileSync(new URL(name, folder), 'utf8');
    return findUntranslated(code, name)
      .filter((f) => !inscriptions.has(f.text))
      .map((f) => formatFinding(f, name));
  });
  expect(warnings).toEqual([]);
});
