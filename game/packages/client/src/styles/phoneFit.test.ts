/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
const cascade = read('./bridgeCascade.ts');
const sheet = cascade.includes("'./phoneFit.css'") ? read('./phoneFit.css') : '';
const narrow = sheet.slice(sheet.search(/@media \(max-width: (?:[4-9]\d{2}|390)px\)/));
const column = /grid-template-columns:\s*minmax\(0,\s*1fr\)/;

describe('a 390 CSS pixel window, including the rail', () => {
  it('lets the root contract to the viewport and gives the ribbon a second line', () => {
    const floor = read('../theme.css').match(/body\s*\{[^}]*?min-width:\s*(\d+)px/);
    expect(Number(floor?.[1] ?? 0)).toBeLessThanOrEqual(390);
    expect(narrow).toMatch(/\.ls-ribbon\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(narrow).not.toMatch(/overflow(-x)?:\s*(hidden|clip)/);
  });

  it.each(['atg-fleet', 'wing-work', 'def-grid', 'fw-field', 'fw-order'])(
    'gives .%s a single shrinkable track after the desktop cascade', (name) => {
      expect(cascade.indexOf('./phoneFit.css')).toBeGreaterThan(cascade.indexOf('./stations.css'));
      const rule = narrow.split('}').find((part) => new RegExp('\\.' + name + '(?=[,\\s])').test(part) && column.test(part));
      expect(rule, name).toBeDefined();
    },
  );

  it('releases the minimum widths of the watch and wraps the station keys', () => {
    for (const name of ['watch-supplies', 'supply-strip', 'fleet-orders']) {
      expect(narrow).toMatch(new RegExp('\\.' + name + '\\b[^{}]*\\{[^}]*min-width:\\s*0'));
    }
    for (const name of ['atg-fleet-actions', 'def-header', 'fw-tuner', 'fw-log']) {
      expect(sheet).toMatch(new RegExp('\\.' + name + '\\b[^{}]*\\{[^}]*flex-wrap:\\s*wrap'));
    }
  });

  it('keeps both rows of ship filters and every view key large enough for a finger', () => {
    expect(narrow).toMatch(/\.fathom-watch-mode\s*\{[^}]*repeat\(2,\s*minmax\(44px,/);
    expect(narrow).toMatch(/\.atg-turn button\s*\{[^}]*flex:\s*none/);
    expect(narrow).toMatch(/\.motion-hold-key\s*\{[^}]*min-height:\s*44px/);
  });

  it('centres both sets of controls in the glass and lets a long flight order grow down', () => {
    expect(narrow).toMatch(/\.atg-turn,\s*\.atg-hold[^{}]*\{[^}]*margin-inline:\s*auto[^}]*transform:\s*none/);
    expect(narrow).toMatch(/\.fleet-orders__panel\s*\{[^}]*block-size:\s*auto/);
    expect(narrow).toMatch(/\.fleet-orders__readouts[^{}]*\{[^}]*flex-wrap:\s*wrap/);
  });

  it('gives the damage table a named, keyboard accessible scroll frame', () => {
    expect(read('../combat/CombatReports.tsx')).toMatch(
      /className="def-report-frame"[^>]+aria-label=\{copy.damage\}[^>]+tabIndex=\{0\}>\s*<table/,
    );
    expect(sheet).toMatch(/\.def-report-frame\s*\{[^}]*overflow-x:\s*auto/);
  });
});

describe('the first-steps sentence and a chosen plot', () => {
  it('reserves a whole row outside the projected tiles, even with a building open', () => {
    const scene = read('../scenes/PlanetView.tsx');
    const note = scene.indexOf('data-testid="first-steps-hint"');
    expect(note).toBeGreaterThan(scene.indexOf('className="planet-scene"'));
    expect(note).toBeLessThan(scene.indexOf('className="planet-stage"'));
    expect(scene.slice(note, note + 90)).not.toContain('planet-placement-hint');
    const surface = read('./surface.css');
    expect(surface).toMatch(/\.planet-scene:has\(> \.planet-first-steps\)\s*\{[^}]*grid-template-rows:\s*auto minmax\(0, 1fr\) auto/);
    expect(surface).not.toMatch(/\.planet-first-steps\s*\{[^}]*position:\s*(fixed|absolute)/);
  });
});

it('stacks the sheet immediately after the picture, ahead of the long list, at native phone width', () => {
  expect(narrow).toMatch(/grid-template-areas:\s*'heading'\s*'picture'\s*'sheet'/);
  expect(narrow).toMatch(/\.ls-building-panel\s*\{[^}]*grid-area:\s*sheet/);
  expect(narrow).toMatch(/\.planet-canvas,\s*\.planet-tile-keyboard-layer,\s*\.planet-emplacements[^{}]*\{[^}]*grid-area:\s*picture/);
});

describe('compact store readings', () => {
  const ledger = read('../components/resourceLedger.css');
  it('uses the size of the ledger itself even aboard a ship on a wide screen', () => {
    expect(ledger).toMatch(/container:\s*ledger\s*\/\s*inline-size/);
    expect(ledger).toMatch(/@container ledger[^}]*\.ledger-row\s*\{[^}]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  });
  it('keeps a full heading even in a column too small for a pair of figures', () => {
    expect(ledger).toMatch(/@container ledger \(max-width: 2\d\dpx\)\s*\{\s*\.ledger-row\s*\{[^}]*minmax\(0,\s*1fr\)\s*;/);
  });
  it('releases the clipped, single-line heading when it is printed above each value', () => {
    const heading = ledger.split('}').find(rule => rule.includes('.ledger-figure small') && rule.includes('static'));
    expect(heading).toMatch(/white-space:\s*normal/);
    expect(heading).toMatch(/overflow:\s*visible/);
  });
});

describe('the works box and the technology count', () => {
  it('never breaks the count of technologies', () => {
    const rule = read('./scenes.css').split('}').find((part) => part.includes('.planet-tech-trigger span'));
    expect(rule).toMatch(/white-space:\s*nowrap/);
  });
  it('gives a named work the whole width of its row on a wide screen', () => {
    const wide = read('./works-account.css').split('@media (min-width: 761px)')[1];
    expect(wide).toMatch(/__resources\s*\{[^}]*position:\s*static/);
    expect(wide).toMatch(/\.works-still > span\s*\{[^}]*padding-right:\s*0/);
  });

  it('keeps the code of a site on one line, even at the edge of the map', () => {
    const surface = read('./surface.css');
    const rule = surface.split('}').find((part) => part.includes('.planet-scene .work-beacon') && part.includes('--lamp:#ffd391'));
    expect(rule).toBeDefined();
    expect(rule).toContain('white-space:nowrap');
    expect(rule).toContain('width:max-content');
  });
});

