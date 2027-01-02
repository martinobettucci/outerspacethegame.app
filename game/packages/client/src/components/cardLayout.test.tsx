/** @spec docs/BACKLOG.md#O1-114 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-114 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §§14.139, 14.234 */
/**
 * Nothing of a construction card covers anything else. This environment lays
 * no page out: the test reads the boxes of the style sheets, renders every card
 * in both languages, and measures its words with the fonts of the game.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { inflateSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BUILDINGS, blueprint, isProgramme, type BuildingKey, type Climate } from '@atg/shared';
import type { PlanetDetail } from '../api.js';
import { withStore } from '../testkit/fixtures';
import { LanguageScope } from '../i18n/session';
import { CardHand } from './CardHand';

type Lang = 'en' | 'fr';
const sheet = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const surface = sheet('../styles/surface.css');
const about = sheet('./about.css');
const panels = sheet('../styles/planet-panels.css');

/** The declarations of the rule written with exactly this selector, outside any media query or not. */
function rule(css: string, selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  let found = false;
  for (const [, head, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (head!.trim().replace(/\s+/g, ' ') !== selector) continue;
    found = true;
    for (const line of body!.split(';')) {
      const at = line.indexOf(':');
      if (at > 0) out[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
  if (!found) throw new Error('No rule for ' + selector);
  return out;
}
const px = (value: string | undefined) => {
  const n = Number.parseFloat(value ?? '');
  if (Number.isNaN(n)) throw new Error('No length in ' + value);
  return n;
};

/** Advance widths of a font file, in em. */
function font(file: string): (text: string) => number {
  const data = readFileSync(createRequire(import.meta.url).resolve(file));
  const tables = new Map<string, Buffer>();
  for (let i = 0; i < data.readUInt16BE(12); i++) {
    const at = 44 + i * 20;
    const [offset, packed, length] = [4, 8, 12].map((d) => data.readUInt32BE(at + d)) as [number, number, number];
    const raw = data.subarray(offset, offset + packed);
    tables.set(data.toString('latin1', at, at + 4), packed < length ? inflateSync(raw) : raw);
  }
  const em = tables.get('head')!.readUInt16BE(18);
  const metrics = tables.get('hhea')!.readUInt16BE(34);
  const hmtx = tables.get('hmtx')!, cmap = tables.get('cmap')!;
  const glyphs = new Map<number, number>();
  for (let t = 0; t < cmap.readUInt16BE(2); t++) {
    const at = cmap.readUInt32BE(8 + t * 8);
    if (cmap.readUInt16BE(at) !== 4) continue;
    const n = cmap.readUInt16BE(at + 6) / 2;
    for (let s = 0; s < n; s++) {
      const end = cmap.readUInt16BE(at + 14 + s * 2);
      const start = cmap.readUInt16BE(at + 16 + n * 2 + s * 2);
      const delta = cmap.readUInt16BE(at + 16 + n * 4 + s * 2);
      const rangeAt = at + 16 + n * 6 + s * 2;
      const range = cmap.readUInt16BE(rangeAt);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        const glyph = range ? cmap.readUInt16BE(rangeAt + range + (c - start) * 2) : c;
        glyphs.set(c, (glyph + delta) & 0xffff);
      }
    }
  }
  return (text) => [...text].reduce((sum, c) => {
    const glyph = glyphs.get(c.codePointAt(0)!);
    // A letter the face lacks is drawn by a fallback: count a wide one.
    return sum + (glyph === undefined ? 1 : hmtx.readUInt16BE(Math.min(glyph, metrics - 1) * 4) / em);
  }, 0);
}
const display = font('@fontsource/orbitron/files/orbitron-latin-700-normal.woff');
const mono = font('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff');

/** Lines a text takes: words wrap at spaces and hyphens, a word too long anywhere. */
function lines(text: string, width: number, measure: (s: string) => number): number {
  let count = 1, used = 0;
  for (const word of text.split(/(?<=[ -])/)) {
    const length = measure(word.trimEnd());
    if (used && used + length > width) { count++; used = 0; }
    if (length > width) {
      for (const c of word) {
        if (used + measure(c) > width) { count++; used = 0; }
        used += measure(c);
      }
    } else used += measure(word);
  }
  return count;
}

interface Card { key: BuildingKey; title: string; politics: string; chips: string[][]; bill: boolean; billLines: number; single: string }
const unescape = (s: string) => s.replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

function hand(lang: Lang, climate: Climate, built: boolean, unlocked: boolean): Card[] {
  const keys = Object.keys(BUILDINGS) as BuildingKey[];
  const stock = Object.fromEntries(['ore', 'silicon', 'carbon', 'steel_l', 'steel_h', 'fuel_cells', 'gold',
    'crystal_ruby', 'crystal_frost', 'crystal_verdant', 'crystal_virid'].map((k) => [k, { amount: 1e7, ratePerDay: 0 }]));
  const world = withStore({
    climate, tiles: 200, stock, deposits: [], worksStore: { queue: [] }, size: 'm', quality: 'C', colony: { stored: 0 },
    civil: { projects: { terraformer: blueprint('terraformer', 1), artificial_planet_yard: blueprint('artificial_planet_yard', 1) } },
    buildings: built ? keys.filter((k) => BUILDINGS[k].maxInstances === 1).map((key, tileIndex) => ({ key, tileIndex })) : [],
    tech: { available: keys, unlocked: unlocked ? keys : keys.filter((k) => !isProgramme(k)), maskAllowed: keys, maxLevel: {}, governingArchetypes: [], researchCostFactor: 1, plans: {} },
  } as unknown as PlanetDetail);
  const html = renderToStaticMarkup(
    <LanguageScope lang={lang}>
      <CardHand lang={lang} planet={world} selectedCard={null} onAction={() => {}} onResearch={() => {}} onFleet={() => {}} />
    </LanguageScope>,
  );
  return html.split('<article').slice(1).map((article) => {
    const text = (from: string) => unescape(from.replace(/<[^>]+>/g, ''));
    const title = /<strong class="ls-card-title">(.*?)<\/strong>/.exec(article)![1]!;
    const politics = /<span class="ls-card-politics">(.*?)<\/span>/.exec(title)?.[1] ?? '';
    return {
      key: /data-plan="(\w+)"/.exec(article)![1] as BuildingKey,
      title: text(title.replace(/<span class="ls-card-politics">.*?<\/span>/, '')),
      politics: text(politics),
      chips: [...article.matchAll(/<span class="ls-cost-chip">(.*?)<span>(.*?)<\/span><\/span>/g)].map((m) => [text(m[1]!), text(m[2]!)]),
      bill: article.includes('class="project-due"'),
      billLines: (/<div class="project-due">(.*?)<div class="ls-card-viewport"/.exec(article)?.[1]?.match(/<b>/g) ?? []).length,
      single: text(/<span class="ls-card-single">(.*?)<\/span>/.exec(article)?.[1] ?? ''),
    };
  });
}

const catalogue = (lang: Lang) => (['hot', 'cold', 'temperate', 'poison'] as Climate[]).flatMap((climate) => [
  ...hand(lang, climate, false, true), // placeable, one-per-planet said beside the price
  ...hand(lang, climate, true, true), // the world has it: the refusal holds the foot of the card
  ...hand(lang, climate, false, false), // research: a programme shows its bill
]);

describe('the boxes of a construction card', () => {
  const card = () => rule(surface, '.planet-scene .ls-card-dock[data-fan] .ls-construction-card');
  const body = () => rule(about, '.planet-scene .ls-card-dock[data-fan] .ls-card-body');

  it('gives the body its own row, above the row of the key and of the refusal', () => {
    expect(card()['grid-template-rows']).toBe('minmax(0,1fr) 49px');
    expect(rule(surface, '.planet-scene .ls-card-body')['grid-area']).toBe('1/2');
    expect(rule(surface, '.planet-scene .ls-card-action-zone')['grid-area']).toBe('2/1/3/3');
  });

  it('never lets the body grow out of its row', () => {
    expect(body()).toMatchObject({ display: 'flex', 'flex-direction': 'column', 'min-height': '0', overflow: 'hidden' });
  });

  it('makes the description give way, and nothing else', () => {
    const fixed = rule(about, '.planet-scene .ls-card-body > :not(.ls-card-purpose)');
    expect(fixed.flex).toBe('none');
    const purpose = rule(about, '.planet-scene .ls-card-purpose');
    expect(purpose).toMatchObject({ flex: '1 1 0', 'min-height': '0', overflow: 'hidden', 'container-type': 'size' });
  });

  it('keeps the limit on a line of its own, under the costs', () => {
    expect(rule(about, '.planet-scene .ls-card-costs .ls-card-single')['flex-basis']).toBe('100%');
  });
});

describe.each(['en', 'fr'] as Lang[])('every construction card fits, in %s', (lang) => {
  let cards: Card[] = [];
  beforeAll(() => { cards = catalogue(lang); });

  it('shows every building', () => {
    expect(new Set(cards.map((c) => c.key))).toEqual(new Set(Object.keys(BUILDINGS)));
    expect(cards.filter((c) => c.bill).map((c) => c.key)).toContain('terraformer');
    expect(cards.filter((c) => c.single && c.chips.length === 3).length).toBeGreaterThan(0);
  });

  it('holds its title, its costs and its limit above the row of the key, with room for a line of description', () => {
    const card = rule(surface, '.planet-scene .ls-card-dock[data-fan] .ls-construction-card');
    const dock = rule(about, ".planet-scene .ls-card-dock[data-fan='true']");
    const [edgeY, edgeX] = card.padding!.split(' ').map(px) as [number, number];
    const [rowGap, columnGap] = card.gap!.split(' ').map(px) as [number, number];
    const border = px(card.border);
    const top = px(card['border-top']);
    const row = px(card.height) - top - border - 2 * edgeY - rowGap - px(card['grid-template-rows']!.split(' ')[1]);
    const narrowed = rule(about, '.planet-scene .ls-card-dock[data-fan] .ls-construction-card:has(.ls-cost-chip ~ .ls-cost-chip ~ .ls-cost-chip, .project-due)');
    const bodyWidth = (c: Card) => px(dock['--card-width']) - 2 * border - 2 * edgeX - columnGap
      - px((c.bill || c.chips.length >= 3 ? narrowed : card)['grid-template-columns']);

    const title = rule(surface, '.planet-scene .ls-card-title');
    const politics = rule(surface, '.planet-scene .ls-card-title .ls-card-politics');
    const spacing = Number.parseFloat(rule(panels, '.ls-card-title')['letter-spacing']!);
    const chip = rule(surface, '.planet-scene .ls-cost-chip');
    const tight = rule(about, '.planet-scene .ls-card-costs .ls-cost-chip');
    const single = rule(surface, '.planet-scene .ls-card-single');
    const gap = px(rule(about, '.planet-scene .ls-card-dock[data-fan] .ls-card-body').gap);
    const costsGap = rule(about, '.planet-scene .ls-card-costs').gap!.split(' ').map(px);
    const [costRowGap, costColumnGap = costRowGap] = costsGap as [number, number?];
    const chipLine = px(chip['font-size']) * px(chip['line-height']) + 2 * px(tight['padding-block']);
    const chipSide = px(chip.padding!.split(' ')[1]);
    const chipInner = px(rule(panels, '.ls-cost-chip').gap);
    const singleSize = px(single.font!.split(' ')[1]!.split('/')[0]);
    const singleLine = singleSize * px(single.font!.split('/')[1]);

    // Only a card with three costs or a bill may have to drop its whole description.
    const silent: Card[] = [];
    const tall = cards.flatMap((c) => {
      const width = bodyWidth(c);
      const size = px(title['font-size']);
      const name = lines(c.title.toUpperCase(), width, (s) => display(s) * size + [...s].length * size * spacing);
      let head = name * size * px(title['line-height']);
      if (c.politics && !c.bill) {
        const small = px(politics['font-size']);
        head += px(rule(about, '.planet-scene .ls-card-body .ls-card-title').gap) + lines(c.politics, width, (s) => mono(s) * small) * small * px(title['line-height']);
      }
      let price: number;
      if (c.bill) {
        const due = rule(about, '.planet-scene .ls-card-body .project-due');
        const lineRule = rule(sheet('../styles/engineering.css'), '.project-due > div').font!;
        const step = px(lineRule.split(' ')[1]!.split('/')[0]) * px(lineRule.split('/')[1]);
        const rows = c.billLines + (c.single ? 1 : 0);
        price = 2 * px(due.padding) + rows * step + (rows - 1) * Number.parseFloat(due.gap!);
      } else {
        const font = px(chip['font-size']);
        let rows = 1, used = 0;
        for (const [qty, good] of c.chips) {
          const w = 2 * chipSide + chipInner + (mono(qty!) + mono(good!)) * font;
          if (used && used + costColumnGap! + w > width) { rows++; used = 0; }
          used += (used ? costColumnGap! : 0) + w;
        }
        price = rows * chipLine + (rows - 1) * costRowGap;
        if (c.single) price += costRowGap + lines(c.single, width, (s) => mono(s) * singleSize) * singleLine;
      }
      // Title, then the description (which may take nothing), then the price.
      const need = head + price + 2 * gap;
      if (row - need < 15 && !c.bill && c.chips.length < 3) silent.push(c);
      return need > row ? [`${c.key}${c.bill ? ' (bill)' : ''}${c.single ? ' (single)' : ''}: ${need.toFixed(1)} of ${row} px`] : [];
    });
    expect(silent.map((c) => c.key)).toEqual([]);
    expect([...new Set(tall)]).toEqual([]);
  });
});
