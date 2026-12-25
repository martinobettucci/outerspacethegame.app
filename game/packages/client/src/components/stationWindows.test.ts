/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 */
/** @verifies docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 | docs/MANUAL_PLAN.md §§5, 10.77 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TECH_NODES, type TechNodeKey } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { codexEn } from '../codex/strings';
import { codexFr } from '../codex/stringsFr';
import { layoutChart } from './TechTree';

const src = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => readFileSync(join(src, path), 'utf8');
const NODE_HEIGHT = 54;

describe('technology chart', () => {
  // The glass of the phone, of the compact desk and of the wide desk, then a very wide one.
  it.each([780, 830, 1010, 1600])('keeps the six tiers inside a glass %i wide', (glass) => {
    const chart = layoutChart(glass);
    expect(chart.width).toBe(glass);
    for (const { x } of chart.nodes) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + chart.nodeWidth).toBeLessThanOrEqual(glass);
    }
  });

  it('places every technology once and never one over another', () => {
    const { nodes, nodeWidth } = layoutChart(780);
    expect(nodes.map((n) => n.key).sort()).toEqual(Object.keys(TECH_NODES).sort());
    const over = nodes.filter((a, i) =>
      nodes.some((b, j) => i < j && Math.abs(a.x - b.x) < nodeWidth && Math.abs(a.y - b.y) < NODE_HEIGHT),
    );
    expect(over).toEqual([]);
  });

  it('puts a requirement to the left of what it opens, or in the same column', () => {
    const { at } = layoutChart(1010);
    for (const [key, node] of Object.entries(TECH_NODES))
      for (const need of node.prerequisites)
        expect(at.get(need)!.x, `${need} → ${key}`).toBeLessThanOrEqual(at.get(key as TechNodeKey)!.x);
  });

  it('stops shrinking its keys on a glass too narrow to read', () => {
    const narrow = layoutChart(320);
    expect(narrow.width).toBeGreaterThan(320);
    expect(narrow.nodeWidth).toBe(layoutChart(100).nodeWidth);
    expect(narrow.nodeWidth).toBeGreaterThanOrEqual(100);
  });
});

describe('windows over a station', () => {
  const windows = ['PlanetStats', 'TechTree', 'RecipePicker', 'SimulationClock'];
  it.each(windows)('%s wears the shared frame', (name) => {
    const code = read(`components/${name}.tsx`);
    for (const part of ['hw-window-layer', 'hw-window__header', 'hw-key']) expect(code.includes(part), part).toBe(true);
    expect(/ls-command-panel|ls-stat-tile["' ]|ls-section\b/.test(code)).toBe(false);
  });

  it('leaves no style of the former frame behind', () => {
    const sheets = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.css'));
    const code = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))
      .map(read)
      .join('\n');
    for (const name of ['ls-command-panel', 'ls-stat-tile', 'ls-section']) {
      const used = new RegExp(`${name}(?![\\w-])`);
      if (used.test(code)) continue;
      for (const sheet of sheets) expect(read(sheet), sheet).not.toMatch(new RegExp(`\\.${name}(?![\\w-])`));
    }
  });

  it('has its handbook text in both languages', () => {
    for (const book of [codexEn, codexFr]) expect(book.buildings.tree.length).toBeGreaterThan(200);
  });
});
