/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.110–14.114 */
/** @verifies docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.110–14.114 */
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

describe('technology chart', () => {
  // The glass of the phone, of the compact desk and of the wide desk, then a very wide one.
  it.each([780, 830, 1010, 1600])('keeps the six tiers inside a glass %i wide', (glass) => {
    const chart = layoutChart(glass);
    expect(chart.width).toBe(glass);
    for (const { x, width } of chart.nodes) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(glass);
    }
  });

  const charted = Object.entries(TECH_NODES);

  it.each([780, 1010, 1600])('places every technology once on a glass %i wide, and never one over another', (glass) => {
    const { nodes, height } = layoutChart(glass);
    expect(nodes.map((n) => n.key).sort()).toEqual(charted.map(([key]) => key).sort());
    const over = nodes.filter((a, i) => nodes.some((b, j) => i < j &&
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height));
    expect(over).toEqual([]);
    for (const node of nodes) expect(node.y + node.height).toBeLessThanOrEqual(height);
  });

  // @verifies docs/BACKLOG.md#O1-87 | docs/DESIGN_SYSTEM_APP.md §14.141
  it('hangs every accessory, smaller, under the building that makes it', () => {
    const { nodes, at } = layoutChart(1010);
    const made = charted.filter(([, node]) => node.kind === 'accessory');
    expect(made).toHaveLength(46);
    for (const [key, node] of made) {
      const piece = at.get(key as TechNodeKey)!;
      const host = at.get(node.prerequisites[0]!)!;
      expect(piece.host, key).toBe(node.prerequisites[0]);
      expect(piece.x, key).toBeGreaterThan(host.x);
      expect(piece.x + piece.width, key).toBeLessThanOrEqual(host.x + host.width);
      expect(piece.y, key).toBeGreaterThan(host.y);
      expect(piece.width, key).toBeLessThan(host.width);
      // No building stands between an accessory and its own.
      expect(nodes.filter((n) => !n.host && n.x === host.x && n.y > host.y && n.y < piece.y), key).toEqual([]);
    }
  });

  it('puts a requirement to the left of what it opens, or in the same column', () => {
    const { at } = layoutChart(1010);
    for (const [key, node] of charted)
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

  it('dresses the planet inspector from one sheet of the bridge', () => {
    const sheet = read('styles/planet-inspector.css');
    const scene = read('scenes/PlanetView.tsx');
    const column = scene.slice(scene.indexOf('className="planet-inspector"'));
    const worn = [...new Set([...column.matchAll(/insp-[a-z_]+(?:-[a-z]+)*/g)].map(([name]) => name))];
    expect(worn.length).toBeGreaterThan(5);
    for (const name of worn) expect(sheet, name).toContain(`.${name}`);
    expect(column.slice(0, column.indexOf('</aside>'))).not.toMatch(/style=\{\{/);
    expect(read('styles/scenes.css')).not.toContain('planet-inspector');
    expect(read('styles/bridgeCascade.ts')).toContain('./planet-inspector.css');
  });

  it('dresses the panels of the galaxy chart from one sheet of the bridge', () => {
    const sheet = read('styles/galaxy-panel.css');
    const scene = read('scenes/GalaxyMap.tsx');
    const worn = [...new Set([...scene.matchAll(/gx-[a-z]+(?:-{1,2}[a-z]+)*/g)].map(([name]) => name))];
    expect(worn.length).toBeGreaterThan(15);
    for (const name of worn) expect(sheet, name).toMatch(new RegExp(`\\.${name}(?![\\w-])`));
    const body = scene.slice(scene.indexOf('className="galaxy-panel galaxy-panel--body"'));
    expect(body).not.toMatch(/style=\{\{/);
    expect(scene).not.toMatch(/cmd-open-hull|--(violet|cobalt|accent|surface|stroke)-/);
    for (const old of ['styles/scenes.css', 'styles/cartography.css'])
      expect(read(old), old).not.toMatch(/\.galaxy-panel(\[hidden\]|::before)?\s*[{,]/);
    expect(read('styles/command-deck.css')).not.toContain('cmd-open-hull');
    expect(read('styles/bridgeCascade.ts')).toContain('./galaxy-panel.css');
    // @verifies docs/BACKLOG.md#O6-73. The helm lays itself out in a later
    // sheet with the same weight: only this mark keeps a hidden console away.
    expect(sheet).toMatch(/\.galaxy-panel\[hidden\] \{\s*display: none !important;/);
  });

  // One line per converted sheet: a colour of the former interface, written in the
  // sheet or borrowed from the former palette, turns this red.
  it.each([
    'styles/transmission.css',
    'styles/operations.css',
    'exchange/exchange.css',
    'bourse/channel.css',
    'bourse/SeriesSwitch.css',
    'bourse/OfferSlip.css',
    'diplomacy/diplomacy.css',
    'diplomacy/entries.css',
    'payment/fuel.css',
    'diplomacy/gate.css',
    'styles/codex.css',
    'codex/reader.css',
    'codex/HandbookMatches.css',
    'codex/exchange.css',
    'codex/diplomacy.css',
    'access/AccessCabinet.css',
    'access/BridgeAccess.css',
    'access/BridgeCommands.css',
    'access/optics.css',
    'registry/orbital-probability.css',
    'registry/log-counter.css',
    'custody/custody.css',
    'custody/SafetyCover.css',
    'custody/drawers.css',
    'custody/lockedInventory.css',
    'custody/personnelPass.css',
    'custody/custodyCounter.css',
    'custody/surfaceWatch.css',
    'custody/SleepWork.css',
    'custody/worldDrawer.css',
    'programmes/flight.css',
  ])('%s keeps no cobalt and no violet', (path) => {
    const sheet = read(path).replace(/\/\*[^]*?\*\//g, '');
    expect(sheet).not.toMatch(/var\(--(violet|cobalt|glow-primary|primary-[4-9]00)/);
    const shades = [
      ...[...sheet.matchAll(/#([\da-f]{6})(?:[\da-f]{2})?\b/gi)].map(([, hex]) => [0, 2, 4].map((at) => parseInt(hex!.slice(at, at + 2), 16))),
      ...[...sheet.matchAll(/rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/g)].map(([, ...rgb]) => rgb.map(Number)),
    ] as [number, number, number][];
    const former = shades.filter(([r, g, b]) => {
      const top = Math.max(r, g, b), span = top - Math.min(r, g, b);
      if (span < 30 || top < 46) return false;
      const hue = ((top === r ? (g - b) / span : top === g ? (b - r) / span + 2 : (r - g) / span + 4) * 60 + 360) % 360;
      return hue > 214 && hue < 330 && span / top > 0.35;
    });
    expect(former).toEqual([]);
  });

  it('has its handbook text in both languages', () => {
    for (const book of [codexEn, codexFr]) expect(book.buildings.tree.length).toBeGreaterThan(200);
  });

  // @verifies docs/BACKLOG.md#O6-94 | docs/DESIGN_SYSTEM_APP.md §14.172
  it('stacks the dossier under the chart in a narrow window', () => {
    const css = read('styles/tech-tree.css');
    const narrowIndex = css.indexOf('@media (max-width: 900px)');
    const wideIndex = css.indexOf('@media (max-width: 1300px)');
    expect(narrowIndex).toBeGreaterThan(-1);
    expect(wideIndex).toBeGreaterThan(-1);
    expect(narrowIndex).toBeGreaterThan(wideIndex);
    const narrowSection = css.slice(narrowIndex);
    expect(narrowSection).toContain('grid-template-columns: minmax(0, 1fr);');
    expect(narrowSection).toContain('grid-template-rows:');
    expect(narrowSection).toContain('flex-wrap: wrap;');
    expect(narrowSection).toContain('flex: 1 0 100%;');
  });
});
