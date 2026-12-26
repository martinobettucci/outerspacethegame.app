/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { SignalPlate, type SignalPlateLang } from './SignalPlate';

interface Tag {
  readonly name: string;
  readonly attributes: ReadonlyMap<string, string>;
}

interface Label {
  readonly content: string;
  readonly start: number;
  readonly end: number;
  readonly baseline: number;
  readonly fill: string;
}

const LANGS: readonly SignalPlateLang[] = ['fr', 'en'];
const SCREEN = { left: 14, top: 14, right: 346, bottom: 222 };

/** Slightly wider than the usual 0.6em advance of monospace fonts. */
const GLYPH_ADVANCE = 0.62;

const render = (lang: SignalPlateLang): string => renderToStaticMarkup(<SignalPlate lang={lang} />);

function captures(source: string, pattern: RegExp): string[] {
  return [...source.matchAll(pattern)].flatMap((match) => {
    const value = match[1];
    return value === undefined ? [] : [value];
  });
}

function parseAttributes(source: string): Map<string, string> {
  return new Map(
    [...source.matchAll(/([\w:-]+)="([^"]*)"/g)].map((match): [string, string] => [
      match[1] ?? '',
      match[2] ?? '',
    ]),
  );
}

function parseTags(markup: string): Tag[] {
  return [...markup.matchAll(/<([A-Za-z]+)([^<>]*)>/g)].map((match) => ({
    name: match[1] ?? '',
    attributes: parseAttributes(match[2] ?? ''),
  }));
}

function required(attributes: ReadonlyMap<string, string>, name: string): string {
  const value = attributes.get(name);
  if (value === undefined) throw new Error(`Missing attribute: ${name}`);
  return value;
}

function numeric(attributes: ReadonlyMap<string, string>, name: string): number {
  const value = Number(required(attributes, name));
  if (!Number.isFinite(value)) throw new Error(`Attribute is not a number: ${name}`);
  return value;
}

function parseLabels(markup: string): Label[] {
  return [...markup.matchAll(/<text([^<>]*)>([^<]*)<\/text>/g)].map((match) => {
    const attributes = parseAttributes(match[1] ?? '');
    const content = match[2] ?? '';
    const spacing = Number(attributes.get('letter-spacing') ?? 0);
    const width = [...content].length * (GLYPH_ADVANCE * numeric(attributes, 'font-size') + spacing);
    const anchor = attributes.get('text-anchor') ?? 'start';
    const x = numeric(attributes, 'x');
    const start = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
    return {
      content,
      start,
      end: start + width,
      baseline: numeric(attributes, 'y'),
      fill: required(attributes, 'fill'),
    };
  });
}

function tracePath(markup: string, suffix: 'sine' | 'lissajous'): string {
  const tag = parseTags(markup).find(
    ({ name, attributes }) => name === 'path' && attributes.get('id')?.endsWith(`-${suffix}`),
  );
  if (tag === undefined) throw new Error(`Missing trace: ${suffix}`);
  return required(tag.attributes, 'd');
}

function pathPoints(path: string): { x: number[]; y: number[] } {
  const pairs = [...path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)];
  return {
    x: pairs.map((match) => Number(match[1])),
    y: pairs.map((match) => Number(match[2])),
  };
}

function idsOf(markup: string): string[] {
  return captures(markup, /\sid="([^"]*)"/g);
}

function referencesOf(markup: string): string[] {
  return [
    ...captures(markup, /url\(#([^)]*)\)/g),
    ...captures(markup, /\shref="#([^"]*)"/g),
    ...captures(markup, /\saria-(?:labelledby|describedby)="([^"]*)"/g),
  ];
}

function luminance(hex: string): number {
  const channel = (offset: number): number => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(first: string, second: string): number {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe('SignalPlate accessibility and copy', () => {
  it.each(LANGS)('exposes one named and described image in %s', (lang) => {
    const markup = render(lang);
    const root = parseTags(markup)[0];
    if (root === undefined) throw new Error('Missing root element');

    expect(root.name).toBe('svg');
    expect(root.attributes.get('role')).toBe('img');
    expect(root.attributes.get('lang')).toBe(lang);
    expect(root.attributes.get('viewBox')).toBe('0 0 360 236');
    expect(markup).toContain(`<title id="${required(root.attributes, 'aria-labelledby')}">`);
    expect(markup).toContain(`<desc id="${required(root.attributes, 'aria-describedby')}">`);
  });

  it('states in each language that the fallback is a fixed test plate', () => {
    const french = render('fr');
    const english = render('en');

    expect(french).toContain('<text x="180"');
    expect(french).toContain('MIRE FIXE · CIRCUIT DE SECOURS');
    expect(french).toContain('Image de test fixe');
    expect(english).toContain('STATIC TEST · BACKUP CIRCUIT');
    expect(english).toContain('Fixed test image');
    expect(french).not.toContain('GAMEPLAY');
    expect(english).not.toContain('STATIQUE');
  });

  it.each(LANGS)('keeps text contrast at 4.5:1 or better in %s', (lang) => {
    const markup = render(lang);
    const gradient = captures(markup, /<radialGradient[^>]*>([\s\S]*?)<\/radialGradient>/g).join('');
    const backgrounds = captures(gradient, /stop-color="([^"]*)"/g);

    expect(backgrounds).toHaveLength(2);
    for (const { content, fill } of parseLabels(markup)) {
      for (const background of backgrounds) {
        expect(contrast(fill, background), content).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('SignalPlate server rendering', () => {
  it('is deterministic', () => {
    expect(renderToString(<SignalPlate lang="fr" />)).toBe(renderToString(<SignalPlate lang="fr" />));
  });

  it('keeps ids and references separate between instances in one tree', () => {
    const markup = renderToStaticMarkup(
      <>
        <SignalPlate lang="fr" />
        <SignalPlate lang="fr" />
        <SignalPlate lang="en" />
      </>,
    );
    const plates = markup.match(/<svg[\s\S]*?<\/svg>/g) ?? [];
    const allIds = idsOf(markup);

    expect(plates).toHaveLength(3);
    expect(new Set(allIds).size).toBe(allIds.length);
    for (const plate of plates) {
      const ownIds = new Set(idsOf(plate));
      const references = referencesOf(plate);
      expect(references.length).toBeGreaterThan(0);
      expect(references.filter((reference) => !ownIds.has(reference))).toEqual([]);
    }
  });

  it('produces URL-safe, disjoint ids for separately prefixed roots', () => {
    const first = renderToStaticMarkup(<SignalPlate lang="en" />, { identifierPrefix: 'left (a):' });
    const second = renderToStaticMarkup(<SignalPlate lang="en" />, { identifierPrefix: 'right (b):' });
    const firstIds = idsOf(first);
    const secondIds = new Set(idsOf(second));

    expect(firstIds.every((id) => /^[A-Za-z][\w-]*$/.test(id))).toBe(true);
    expect(firstIds.filter((id) => secondIds.has(id))).toEqual([]);
  });

  it.each(LANGS)('contains only passive, local SVG in %s', (lang) => {
    const markup = render(lang);
    const tags = parseTags(markup);
    const allowed = new Set([
      'svg',
      'title',
      'desc',
      'defs',
      'linearGradient',
      'radialGradient',
      'stop',
      'pattern',
      'clipPath',
      'g',
      'rect',
      'path',
      'circle',
      'text',
      'use',
    ]);
    const attributeNames = tags.flatMap(({ attributes }) => [...attributes.keys()]);

    expect(tags.filter(({ name }) => !allowed.has(name))).toEqual([]);
    expect(attributeNames.filter((name) => /^(?:on|tabindex$|src$)/i.test(name))).toEqual([]);
    expect(captures(markup, /\s(?:xlink:)?href="([^"]*)"/g).every((href) => href.startsWith('#'))).toBe(
      true,
    );
    expect(markup).not.toMatch(/https?:|javascript:|data:/i);
  });
});

describe('SignalPlate geometry', () => {
  it('keeps every rectangle inside the view box', () => {
    const rectangles = parseTags(render('en')).filter(({ name }) => name === 'rect');

    expect(rectangles.length).toBeGreaterThan(0);
    for (const { attributes } of rectangles) {
      const x = numeric(attributes, 'x');
      const y = numeric(attributes, 'y');
      const width = numeric(attributes, 'width');
      const height = numeric(attributes, 'height');
      expect(width).toBeGreaterThan(0);
      expect(height).toBeGreaterThan(0);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(360);
      expect(y + height).toBeLessThanOrEqual(236);
    }
  });

  it('spans the panel with a sine trace that touches both reference levels', () => {
    const { x, y } = pathPoints(tracePath(render('en'), 'sine'));

    expect(x).toHaveLength(105);
    expect(x[0]).toBe(24);
    expect(x.at(-1)).toBe(224);
    expect(y[0]).toBe(106);
    expect(y.at(-1)).toBe(106);
    expect(Math.min(...y)).toBeCloseTo(66, 1);
    expect(Math.max(...y)).toBeCloseTo(146, 1);
    expect(x.every((value, index) => index === 0 || value > (x[index - 1] ?? Infinity))).toBe(true);
  });

  it('draws a closed, centered Lissajous figure inside its calibration square', () => {
    const path = tracePath(render('en'), 'lissajous');
    const { x, y } = pathPoints(path);

    expect(path.endsWith('Z')).toBe(true);
    expect(x).toHaveLength(180);
    expect(Math.min(...x)).toBeCloseTo(246, 1);
    expect(Math.max(...x)).toBeCloseTo(326, 1);
    expect(Math.min(...y)).toBeGreaterThanOrEqual(66);
    expect(Math.min(...y)).toBeLessThan(66.1);
    expect(Math.max(...y)).toBeLessThanOrEqual(146);
    expect(Math.max(...y)).toBeGreaterThan(145.9);
  });

  it.each(LANGS)('keeps estimated label extents on the screen in %s', (lang) => {
    const labels = parseLabels(render(lang));

    expect(labels).toHaveLength(16);
    for (const { content, start, end, baseline } of labels) {
      expect(start, content).toBeGreaterThanOrEqual(SCREEN.left);
      expect(end, content).toBeLessThanOrEqual(SCREEN.right);
      expect(baseline, content).toBeGreaterThan(SCREEN.top);
      expect(baseline, content).toBeLessThan(SCREEN.bottom);
    }
  });
});

describe('SignalPlate indicators', () => {
  it.each(LANGS)('encodes each state by icon, text, color and bars in %s', (lang) => {
    const markup = render(lang);
    const groups = [
      ...markup.matchAll(/<g data-signal="([^"]*)" data-level="([^"]*)">([\s\S]*?)<\/g>/g),
    ].map((match) => ({ key: match[1], level: Number(match[2]), body: match[3] ?? '' }));
    const icons = new Set<string>();
    const colors = new Set<string>();
    const values = new Set<string>();

    expect(groups.map(({ key, level }) => [key, level])).toEqual([
      ['pattern', 4],
      ['image', 2],
      ['webgl', 0],
    ]);

    for (const { level, body } of groups) {
      const tags = parseTags(body);
      const bars = tags.filter(({ attributes }) => attributes.has('data-bar'));
      const lit = bars.filter(({ attributes }) => attributes.get('data-bar') === 'lit');
      const unlit = bars.filter(({ attributes }) => attributes.get('data-bar') === 'unlit');
      const labels = parseLabels(body);
      const value = labels[1];
      if (value === undefined) throw new Error('Missing indicator value');

      expect(bars).toHaveLength(4);
      expect(lit).toHaveLength(level);
      expect(lit.every(({ attributes }) => attributes.get('fill') === value.fill)).toBe(true);
      expect(unlit.every(({ attributes }) => attributes.get('fill') === 'none')).toBe(true);

      const barsStart = Math.min(...bars.map(({ attributes }) => numeric(attributes, 'x')));
      for (const label of labels) expect(label.end, label.content).toBeLessThan(barsStart);

      icons.add(
        tags
          .filter(({ name }) => name === 'path')
          .map(({ attributes }) => required(attributes, 'd'))
          .join('|'),
      );
      colors.add(value.fill);
      values.add(value.content);
      expect(markup).toContain(`(${level}/4)`);
    }

    expect(icons.size).toBe(3);
    expect(colors.size).toBe(3);
    expect(values.size).toBe(3);
  });
});
