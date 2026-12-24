/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/// <reference types="vite/client" />
/*
 * Guardrails for accessMask.css.
 *
 * These tests read the stylesheet as text. They protect the promises made to
 * integrators (scope, paint-only, contrast, hook names), not the rendering:
 * cascade against real components and forced-colors need a browser.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('./accessMask.css', import.meta.url), 'utf8');

interface Rule {
  /** Enclosing at-rules, outermost first. */
  readonly context: readonly string[];
  /** Top-level selectors, whitespace collapsed. */
  readonly selectors: readonly string[];
  readonly declarations: ReadonlyMap<string, string>;
}

/** Splits outside of parentheses, brackets and quotes. */
function splitTopLevel(source: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let current = '';
  for (const char of source) {
    if (quote !== '') {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '(' || char === '[') {
      depth += 1;
    } else if (char === ')' || char === ']') {
      depth -= 1;
    } else if (char === separator && depth === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts.map((part) => part.replace(/\s+/g, ' ').trim()).filter((part) => part !== '');
}

function findClosingBrace(source: string, open: number): number {
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    const char = source.charAt(index);
    if (char === '{') depth += 1;
    if (char === '}') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  throw new Error(`Unclosed block near: ${source.slice(Math.max(0, open - 60), open)}`);
}

function parseDeclarations(body: string): Map<string, string> {
  const declarations = new Map<string, string>();
  for (const declaration of splitTopLevel(body, ';')) {
    const colon = declaration.indexOf(':');
    if (colon < 0) throw new Error(`Not a declaration: ${declaration}`);
    declarations.set(declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim());
  }
  return declarations;
}

/**
 * Enough CSS for this file: rules, @property, and @media around rules. It does
 * not support native nesting or braces inside strings; the sheet uses neither.
 */
function parseRules(source: string, context: readonly string[] = []): Rule[] {
  const rules: Rule[] = [];
  let cursor = 0;
  for (;;) {
    const open = source.indexOf('{', cursor);
    if (open < 0) return rules;
    const close = findClosingBrace(source, open);
    const prelude = source.slice(cursor, open).replace(/\s+/g, ' ').trim();
    const body = source.slice(open + 1, close);
    if (prelude.startsWith('@media')) {
      rules.push(...parseRules(body, [...context, prelude]));
    } else {
      rules.push({
        context,
        selectors: splitTopLevel(prelude, ','),
        declarations: parseDeclarations(body),
      });
    }
    cursor = close + 1;
  }
}

const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
const allRules = parseRules(source);
const registrations = allRules.filter((rule) => rule.selectors[0]?.startsWith('@property') ?? false);
const styleRules = allRules.filter((rule) => !registrations.includes(rule));

const CONTRAST = "html[data-contrast='high'] .ls-shell";
const FOCUS = "html[data-focus='strong'] .ls-shell";
const MOTION = "html[data-motion='reduce'] .ls-shell";

const inMedia = (rule: Rule, feature: string): boolean =>
  rule.context.some((query) => query.includes(feature));
const isGatedBy = (rule: Rule, gate: string): boolean =>
  rule.selectors.every((selector) => selector.startsWith(gate));
const describeRule = (rule: Rule): string => rule.selectors.join(', ').slice(0, 160);

/** Custom properties declared on the shell itself for a given switch. */
function tokensOf(gate: string): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const rule of styleRules) {
    if (rule.selectors.length !== 1 || rule.selectors[0] !== gate) continue;
    for (const [property, value] of rule.declarations) {
      if (property.startsWith('--')) tokens.set(property, value);
    }
  }
  return tokens;
}

function channel(hex: string, start: number): number {
  const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2 contrast ratio between two #rrggbb colours. */
function contrast(first: string, second: string): number {
  const luminance = (hex: string): number => {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Expected #rrggbb, received "${hex}"`);
    return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
  };
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function token(tokens: ReadonlyMap<string, string>, name: string): string {
  const value = tokens.get(name);
  if (value === undefined) throw new Error(`Missing token ${name}`);
  return value;
}

describe('test setup', () => {
  it('receives the real stylesheet text', () => {
    // Every other test would be vacuous on an empty string.
    expect(
      css.length,
      'Empty CSS: Vitest may be stubbing stylesheets. Set test.css.include to match accessMask.css.',
    ).toBeGreaterThan(1000);
    expect(styleRules.length).toBeGreaterThan(20);
  });

  it('measures contrast like WCAG', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#777777')).toBe(1);
  });
});

describe('scope', () => {
  it('gates every selector by a switch on html and by .ls-shell', () => {
    // Good: html[data-contrast='high'] .ls-shell :where(button)
    // Bad:  html[data-contrast='high'] button   (reaches outside the game)
    // Bad:  .ls-shell button                    (active with every switch off)
    const switched =
      /^html(?:\[data-(?:contrast='high'|focus='strong'|motion='reduce')\]|:is\(\[data-contrast='high'\], \[data-focus='strong'\]\)) \.ls-shell(?=$|[\s:])/;
    const systemMotion = /^html \.ls-shell(?=$|[\s:])/;
    for (const rule of styleRules) {
      const gate = inMedia(rule, 'prefers-reduced-motion') ? systemMotion : switched;
      for (const selector of rule.selectors) expect(selector).toMatch(gate);
    }
  });

  it('uses no ids and no external resources', () => {
    for (const rule of styleRules) {
      for (const selector of rule.selectors) expect(selector).not.toContain('#');
    }
    expect(source).not.toMatch(/@import|url\(/i);
  });

  it('keeps each vendor pseudo-element in a rule of its own', () => {
    // A browser discards a whole list when it does not know one pseudo-element.
    const vendorRules = styleRules.filter((rule) => /::-(?:webkit|moz)-/.test(rule.selectors.join()));
    expect(vendorRules.length).toBeGreaterThan(0);
    for (const rule of vendorRules) expect(rule.selectors).toHaveLength(1);
  });
});

describe('paint only', () => {
  // An allowlist: a new property must be judged before it is added. Anything
  // that sizes, moves, stacks, hides, or intercepts pointers does not belong.
  const PAINT_PROPERTIES = new Set([
    'accent-color',
    'animation-duration',
    'animation-iteration-count',
    'background-blend-mode',
    'background-color',
    'border-color',
    'box-shadow',
    'caret-color',
    'color',
    'color-scheme',
    'forced-color-adjust',
    'opacity',
    'outline',
    'outline-color',
    'outline-offset',
    'outline-style',
    'outline-width',
    'scroll-behavior',
    'scrollbar-color',
    'text-decoration-line',
    'text-decoration-thickness',
    'text-shadow',
    'text-underline-offset',
    'transition-duration',
  ]);

  it('declares only properties that cannot affect layout or pointers', () => {
    for (const rule of styleRules) {
      for (const property of rule.declarations.keys()) {
        const allowed = property.startsWith('--ls-') || PAINT_PROPERTIES.has(property);
        expect(allowed, `${property} in ${describeRule(rule)}`).toBe(true);
      }
    }
  });

  it('changes opacity for placeholders only', () => {
    for (const rule of styleRules.filter(({ declarations }) => declarations.has('opacity'))) {
      for (const selector of rule.selectors) expect(selector).toMatch(/::placeholder$/);
    }
  });

  it('gives the canvas nothing but a focus outline', () => {
    const canvasRules = styleRules.filter((rule) => /\bcanvas\b/.test(rule.selectors.join()));
    expect(canvasRules.length).toBeGreaterThan(0);
    for (const rule of canvasRules) {
      for (const selector of rule.selectors) expect(selector).toMatch(/:focus-visible$/);
      expect([...rule.declarations.keys()].sort()).toEqual(['outline', 'outline-offset']);
    }
  });

  it('reserves !important for reduced motion', () => {
    for (const rule of styleRules) {
      const isMotion = isGatedBy(rule, MOTION) || inMedia(rule, 'prefers-reduced-motion');
      for (const [property, value] of rule.declarations) {
        expect(value.includes('!important'), `${property} in ${describeRule(rule)}`).toBe(isMotion);
      }
    }
  });
});

describe('palette', () => {
  const tokens = tokensOf(CONTRAST);
  const grounds = ['ground', 'raised', 'hover', 'well'];

  it.each(['ink', 'soft', 'cyan', 'brass'])('%s reads at 7:1 on every ground', (ink) => {
    for (const ground of grounds) {
      const ratio = contrast(token(tokens, `--ls-mask-${ink}`), token(tokens, `--ls-mask-${ground}`));
      expect(ratio, `${ink} on ${ground}`).toBeGreaterThanOrEqual(7);
    }
  });

  it.each(['danger', 'caution', 'nominal'])('%s reads at 7:1 on its own ground', (tone) => {
    const ratio = contrast(token(tokens, `--ls-mask-${tone}`), token(tokens, `--ls-mask-${tone}-ground`));
    expect(ratio).toBeGreaterThanOrEqual(7);
  });

  it('keeps control edges at 3:1 or better', () => {
    for (const ground of grounds) {
      const ratio = contrast(token(tokens, '--ls-mask-edge'), token(tokens, `--ls-mask-${ground}`));
      expect(ratio, `edge on ${ground}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('never sets ink without its ground', () => {
    // Pale ink alone would vanish on a component with a light plate.
    // Placeholders and links inside a hooked surface have a known ground.
    const knownGround = /::placeholder$|a\[href\]/;
    for (const rule of styleRules.filter(({ declarations }) => declarations.has('color'))) {
      if (rule.selectors.every((selector) => knownGround.test(selector))) continue;
      expect(rule.declarations.has('background-color'), describeRule(rule)).toBe(true);
    }
  });

  it('darkens textures under repainted text', () => {
    // Without multiply, a bright photograph would cover the dark ground.
    const textured = /data-ls-(?:surface='(?:panel|raised|well)'|control='plate'|tone=|caption)/;
    const painted = styleRules.filter(
      ({ declarations, selectors }) =>
        declarations.has('color') &&
        selectors.some((selector) => textured.test(selector)) &&
        !selectors.some((selector) => /a\[href\]|:disabled/.test(selector)),
    );
    expect(painted.length).toBeGreaterThan(0);
    for (const rule of painted) {
      expect(rule.declarations.get('background-blend-mode'), describeRule(rule)).toBe('multiply');
    }
  });
});

describe('custom properties', () => {
  const registered = new Set(
    registrations.map((rule) => (rule.selectors[0] ?? '').replace('@property', '').trim()),
  );

  it('registers every per-element slot as non-inherited', () => {
    // An inherited slot would paint a panel's bevel on each button inside it.
    for (const rule of registrations) {
      expect(rule.declarations.get('inherits'), describeRule(rule)).toBe('false');
    }
    for (const rule of styleRules) {
      if (rule.selectors.includes(CONTRAST) || rule.selectors.includes(FOCUS)) continue;
      for (const property of rule.declarations.keys()) {
        if (property.startsWith('--')) expect(registered).toContain(property);
      }
    }
  });

  it.each([
    ['contrast', CONTRAST],
    ['focus', FOCUS],
  ])('resolves %s variables without the other switches', (_name, gate) => {
    // A var() must come from its own switch or carry a fallback. This catches
    // typos, and proves strong focus does not need high contrast.
    const tokens = tokensOf(gate);
    expect(tokens.size).toBeGreaterThan(0);
    for (const rule of styleRules.filter((candidate) => isGatedBy(candidate, gate))) {
      for (const value of rule.declarations.values()) {
        for (const match of value.matchAll(/var\((--[\w-]+)\s*(,?)/g)) {
          const name = match[1] ?? '';
          const hasFallback = match[2] === ',';
          expect(hasFallback || tokens.has(name), `${name} in ${describeRule(rule)}`).toBe(true);
        }
      }
    }
  });
});

describe('strong focus', () => {
  const tokens = tokensOf(FOCUS);

  it('uses a light and dark pair visible on any picture', () => {
    const dark = token(tokens, '--ls-focus-dark');
    expect(contrast(token(tokens, '--ls-focus-light'), dark)).toBeGreaterThanOrEqual(7);
    expect(contrast(token(tokens, '--ls-focus-brass'), dark)).toBeGreaterThanOrEqual(3);
  });

  it('draws both rings and keeps hooked signals in the shadow', () => {
    const ring = styleRules.find(
      (rule) => rule.context.length === 0 && rule.selectors.includes(`${FOCUS} :focus-visible`),
    );
    expect(ring?.declarations.get('outline')).toBe('3px solid var(--ls-focus-light)');
    const shadow = ring?.declarations.get('box-shadow') ?? '';
    for (const name of [
      '--ls-focus-dark',
      '--ls-focus-brass',
      '--ls-mask-state',
      '--ls-mask-mark',
      '--ls-mask-own',
    ]) {
      expect(shadow).toContain(`var(${name}`);
    }
  });

  it('never removes an outline', () => {
    for (const rule of styleRules) {
      expect(rule.declarations.get('outline') ?? '', describeRule(rule)).not.toMatch(/^(?:none|0)\b/);
      expect(rule.declarations.get('outline-style') ?? '').not.toBe('none');
    }
  });
});

describe('reduced motion', () => {
  const manual = styleRules.filter((rule) => isGatedBy(rule, MOTION));
  const system = styleRules.filter((rule) => inMedia(rule, 'prefers-reduced-motion'));

  it('treats the game switch and the system preference alike', () => {
    expect(manual).toHaveLength(1);
    expect(system).toHaveLength(1);
    const ungated = manual[0]?.selectors.map((selector) => selector.replace("[data-motion='reduce']", ''));
    expect(system[0]?.selectors).toEqual(ungated);
    expect([...(system[0]?.declarations ?? [])]).toEqual([...(manual[0]?.declarations ?? [])]);
  });

  it('exempts essential motion on every descendant selector', () => {
    // <div class="countdown" data-ls-motion="essential"> must keep running.
    const descendants = manual[0]?.selectors.filter((selector) => selector.includes('.ls-shell :')) ?? [];
    expect(descendants.length).toBeGreaterThan(0);
    for (const selector of descendants) {
      expect(selector).toContain(":not([data-ls-motion='essential'], [data-ls-motion='essential'] *)");
    }
  });

  it('shortens motion without cancelling its events or delays', () => {
    const declarations = manual[0]?.declarations;
    expect(declarations?.get('animation-duration')).toBe('0.01ms !important');
    expect(declarations?.get('transition-duration')).toBe('0.01ms !important');
    expect(declarations?.has('animation-delay')).toBe(false);
  });
});

describe('forced colors', () => {
  const forced = styleRules.filter((rule) => inMedia(rule, 'forced-colors: active'));

  it('comes last and uses system colours only', () => {
    expect(forced.length).toBeGreaterThan(0);
    expect(styleRules.slice(-forced.length)).toEqual(forced);
    for (const rule of forced) {
      for (const value of rule.declarations.values()) {
        expect(value, describeRule(rule)).not.toMatch(/#|\brgb|\bhsl|var\(/);
      }
    }
  });

  it('restates focus, selection and danger as outlines', () => {
    for (const fragment of [':focus-visible', "[aria-selected='true']", "[data-ls-tone='danger']"]) {
      const restated = forced.some(
        (rule) =>
          rule.selectors.some((selector) => selector.includes(fragment)) &&
          [...rule.declarations.keys()].some((property) => property.startsWith('outline')),
      );
      expect(restated, fragment).toBe(true);
    }
  });
});

describe('hook contract', () => {
  it('matches the vocabulary documented in accessMask.css', () => {
    // Renaming a hook breaks components silently. Change this list, accessMask.css and
    // the components together. An empty list means the bare attribute.
    const contract: Record<string, string[]> = {
      'data-ls-caption': [],
      'data-ls-control': ['hotspot', 'icon', 'plate'],
      'data-ls-controls': ['plate'],
      'data-ls-focus': ['inset', 'virtual'],
      'data-ls-group': ['framed'],
      'data-ls-lantern': ['caution', 'danger', 'off', 'on'],
      'data-ls-mask': ['off'],
      'data-ls-motion': ['essential'],
      'data-ls-picture': ['framed', 'keep'],
      'data-ls-range': ['custom'],
      'data-ls-scroll': ['native'],
      'data-ls-surface': ['clear', 'panel', 'raised', 'well'],
      'data-ls-tone': ['caution', 'danger', 'info', 'nominal'],
    };

    const found = new Map<string, Set<string>>();
    for (const rule of styleRules) {
      for (const match of rule.selectors.join().matchAll(/\[(data-ls-[a-z]+)(?:~?='([a-z]+)')?\]/g)) {
        const name = match[1] ?? '';
        const values = found.get(name) ?? new Set<string>();
        if (match[2] !== undefined) values.add(match[2]);
        found.set(name, values);
      }
    }
    const actual = Object.fromEntries([...found].map(([name, values]) => [name, [...values].sort()]));
    expect(actual).toEqual(contract);
  });
});
