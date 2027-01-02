/** @spec docs/BACKLOG.md §P2 “Pocket luck” | docs/DAT.md §6 | docs/DESIGN_GUIDE.md §2.2b */
/** @verifies docs/BACKLOG.md §P2 “Pocket luck” | docs/DAT.md §6 */
/**
 * The pepper that development takes on its own is written once, in the
 * configuration. Every program and every test reads it from there.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';

const PACKAGES = fileURLToPath(new URL('../../..', import.meta.url));
const SKIPPED = new Set(['node_modules', 'dist', 'captures', 'test-results', 'playwright-report']);

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIPPED.has(entry.name)) return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.(ts|tsx|mjs|js|sql)$/.test(entry.name) ? [full] : [];
  });
}

describe('the development pepper', () => {
  it('has no copy outside the configuration', () => {
    const value = loadConfig({ DATABASE_URL: 'postgres://atg:atg@127.0.0.1:1/never_opened' }).LUCK_PEPPER;
    const writers = sources(PACKAGES)
      .filter((file) => readFileSync(file, 'utf8').includes(value))
      .map((file) => path.relative(PACKAGES, file));
    expect(writers).toEqual(['server/src/config.ts']);
  });
});
