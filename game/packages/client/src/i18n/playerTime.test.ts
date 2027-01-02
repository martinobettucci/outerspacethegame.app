/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { inspectTimeCopy } from './timeCopyAudit';

it('keeps the development rate outside player copy, controls and descriptions', () => {
  const sources = new URL('../', import.meta.url);
  const files = readdirSync(sources, {recursive:true, encoding: 'utf8'}).filter(file =>
    /\.tsx?$/.test(file) && !/\.(?:test|d)\.tsx?$/.test(file) && !/Audit\.ts$/.test(file));
  expect(files.length).toBeGreaterThan(300);
  const warnings = files.flatMap(file => {
    const source = readFileSync(new URL(file,sources),'utf8');
    return inspectTimeCopy(file,source).map(f => file + ':' + f.line + ':' + f.column + ' ' + f.reason + ' ' + f.sample);
  });
  expect(warnings).toEqual([]);
},30000);
