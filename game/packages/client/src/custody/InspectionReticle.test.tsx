/** @verifies docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  InspectionReticle,
  clampElevation,
  compactText,
  compassMarks,
  cornerFill,
  formatElevation,
  formatHeading,
  formatMagnification,
  magnificationMarks,
  normalizeDegrees,
  pitchMarks,
  resolveSeal,
  safeSvgId,
} from './InspectionReticle';
import type { InspectionReticleProps } from './InspectionReticle';

const BASE: InspectionReticleProps = {
  lang: 'en',
  azimuth: 45,
  elevation: 12,
  magnification: 1.25,
  name: 'Survey rover',
  serial: 'OST-0042',
  progress: 0.42,
  mode: 'packing',
  rest: false,
};

function render(overrides: Partial<InspectionReticleProps> = {}): string {
  return renderToStaticMarkup(<InspectionReticle {...BASE} {...overrides} />);
}

function captures(source: string, pattern: RegExp): string[] {
  return Array.from(source.matchAll(pattern), (match) => match[1] ?? '');
}

describe('heading', () => {
  it('wraps finite angles to [0, 360) without a negative zero', () => {
    expect(normalizeDegrees(-90)).toBe(270);
    expect(normalizeDegrees(720)).toBe(0);
    expect(normalizeDegrees(-0)).toBe(0);
    expect(normalizeDegrees(-360)).toBe(0);
    // Adding 360 to a tiny negative gives exactly 360, which must wrap again.
    expect(normalizeDegrees(-1e-20)).toBe(0);
  });

  it('stays in range for extreme finite values', () => {
    for (const value of [Number.MAX_VALUE, -Number.MAX_VALUE, Number.MIN_VALUE, 1e17, -1e17]) {
      const heading = normalizeDegrees(value);
      expect(heading).not.toBeNull();
      expect(heading).toBeGreaterThanOrEqual(0);
      expect(heading).toBeLessThan(360);
    }
  });

  it('rejects non-finite angles', () => {
    for (const value of [Number.NaN, Infinity, -Infinity]) {
      expect(normalizeDegrees(value)).toBeNull();
    }
    expect(formatHeading(null)).toBe('—');
    expect(compassMarks(null)).toEqual([]);
  });

  it('never displays 360', () => {
    expect(formatHeading(359.6)).toBe('000°');
    expect(formatHeading(359.4)).toBe('359°');
    expect(formatHeading(7)).toBe('007°');
  });

  it('centres the current heading and orders the tape clockwise', () => {
    const marks = compassMarks(0);
    expect(marks).toHaveLength(13);
    expect(marks.find((mark) => mark.value === 0)).toEqual({ value: 0, offset: 0, label: '000' });
    expect(marks.find((mark) => mark.value === 345)).toEqual({
      value: 345,
      offset: -36,
      label: null,
    });
    expect(marks.find((mark) => mark.value === 45)).toEqual({
      value: 45,
      offset: 108,
      label: '045',
    });
  });

  it('crosses north without a jump', () => {
    const before = compassMarks(359.9).find((mark) => mark.value === 0);
    const after = compassMarks(0.1).find((mark) => mark.value === 0);
    expect(before?.offset).toBeCloseTo(0.24, 5);
    expect(after?.offset).toBeCloseTo(-0.24, 5);
  });

  it('keeps unique, evenly spaced marks at every heading', () => {
    for (let heading = 0; heading < 360; heading += 0.7) {
      const marks = compassMarks(heading);
      expect(new Set(marks.map((mark) => mark.value)).size).toBe(marks.length);
      marks.forEach((mark, index) => {
        expect(mark.value % 15).toBe(0);
        expect(mark.label !== null).toBe(mark.value % 45 === 0);
        expect(Math.abs(mark.offset)).toBeLessThanOrEqual(240);
        const previous = marks[index - 1];
        if (previous !== undefined) expect(mark.offset - previous.offset).toBeCloseTo(36, 1);
      });
    }
  });
});

describe('elevation', () => {
  it('clamps to the poles and rejects non-finite values', () => {
    expect(clampElevation(1000)).toBe(90);
    expect(clampElevation(-1000)).toBe(-90);
    expect(clampElevation(-0)).toBe(0);
    expect(clampElevation(Number.NaN)).toBeNull();
    expect(clampElevation(Infinity)).toBeNull();
  });

  it('signs values without ever signing zero', () => {
    expect(formatElevation(12.2)).toBe('+12°');
    expect(formatElevation(-5)).toBe('\u22125°');
    expect(formatElevation(-0.4)).toBe('0°');
    expect(formatElevation(null)).toBe('—');
  });

  it('places higher angles above the centre', () => {
    const marks = pitchMarks(0);
    expect(marks).toHaveLength(13);
    expect(marks.find((mark) => mark.value === 30)).toEqual({
      value: 30,
      offset: -60,
      label: '+30',
    });
    expect(marks.find((mark) => mark.value === 0)).toEqual({ value: 0, offset: 0, label: '0' });
  });

  it('draws nothing past the poles', () => {
    expect(pitchMarks(90).map((mark) => mark.value)).toEqual([30, 40, 50, 60, 70, 80, 90]);
    expect(pitchMarks(-90).map((mark) => mark.value)).toEqual([-90, -80, -70, -60, -50, -40, -30]);
    expect(pitchMarks(null)).toEqual([]);
  });
});

describe('magnification', () => {
  it('stays compact across thresholds and uses the local decimal mark', () => {
    expect(formatMagnification(1.25, 'en')).toBe('×1.25');
    expect(formatMagnification(1.25, 'fr')).toBe('×1,25');
    expect(formatMagnification(9.999, 'en')).toBe('×10.0');
    expect(formatMagnification(99.99, 'en')).toBe('×100');
    expect(formatMagnification(1e300, 'en')).toBe('×>9999');
    expect(formatMagnification(Number.MIN_VALUE, 'fr')).toBe('×<0,01');
  });

  it('does not invent a value for invalid factors', () => {
    for (const value of [0, -1, Number.NaN, Infinity, -Infinity]) {
      expect(formatMagnification(value, 'en')).toBe('×—');
      expect(magnificationMarks(value)).toEqual([]);
    }
  });

  it('centres the factor on a logarithmic rule', () => {
    const marks = magnificationMarks(1);
    expect(marks.find((mark) => mark.value === 1)).toEqual({ value: 1, offset: 0, label: '1' });
    expect(marks.find((mark) => mark.value === 2)?.offset).toBe(44);
    expect(marks.find((mark) => mark.value === 0.5)).toEqual({
      value: 0.5,
      offset: -44,
      label: '1/2',
    });
  });

  it('bounds the marks for every positive factor', () => {
    for (const value of [Number.MIN_VALUE, 1e-3, 0.3, 1, 7.7, 5000, 1e9, Number.MAX_VALUE]) {
      const marks = magnificationMarks(value);
      expect(marks.length).toBeLessThanOrEqual(16);
      expect(new Set(marks.map((mark) => mark.value)).size).toBe(marks.length);
      for (const mark of marks) expect(Math.abs(mark.offset)).toBeLessThanOrEqual(66);
    }
  });
});

describe('seal', () => {
  it('never announces completion early and absorbs binary error', () => {
    expect(resolveSeal('packing', 0.29).percent).toBe(29);
    expect(resolveSeal('packing', 0.57).percent).toBe(57);
    expect(resolveSeal('packing', 0.9999).percent).toBe(99);
    expect(resolveSeal('packing', 1 - Number.EPSILON).percent).toBe(99);
    expect(resolveSeal('packing', 1).percent).toBe(100);
  });

  it('clamps out-of-range fractions', () => {
    expect(resolveSeal('packing', -3)).toEqual({ fraction: 0, percent: 0 });
    expect(resolveSeal('packing', -0)).toEqual({ fraction: 0, percent: 0 });
    expect(resolveSeal('packing', Infinity)).toEqual({ fraction: 1, percent: 100 });
  });

  it('separates the state from the measurement', () => {
    expect(resolveSeal('free', 0.8)).toEqual({ fraction: null, percent: null });
    expect(resolveSeal('packing', null)).toEqual({ fraction: null, percent: null });
    expect(resolveSeal('packing', Number.NaN)).toEqual({ fraction: null, percent: null });
    expect(resolveSeal('sealed', null)).toEqual({ fraction: 1, percent: null });
    expect(resolveSeal('sealed', 0.4)).toEqual({ fraction: 0.4, percent: 40 });
  });

  it('fills the corners one after the other', () => {
    const fills = (fraction: number | null) =>
      [0, 1, 2, 3].map((index) => cornerFill(fraction, index));
    expect(fills(null)).toEqual([0, 0, 0, 0]);
    expect(fills(0)).toEqual([0, 0, 0, 0]);
    expect(fills(0.375)).toEqual([1, 0.5, 0, 0]);
    expect(fills(1)).toEqual([1, 1, 1, 1]);
  });
});

describe('compactText', () => {
  it('flattens whitespace and removes controls, overrides and lone surrogates', () => {
    expect(compactText('\u0000 A\n\tB ', 10)).toBe('A B');
    expect(compactText('\u202Eabc\u2066', 10)).toBe('abc');
    expect(compactText('a\uD800b', 10)).toBe('ab');
  });

  it('marks empty text as missing', () => {
    for (const value of ['', '  \n ', '\u200B\uFEFF']) expect(compactText(value, 10)).toBe('—');
  });

  it('shortens at the end, or keeps a tail for serial numbers', () => {
    expect(compactText('x'.repeat(10), 10)).toBe('x'.repeat(10));
    expect(compactText('x'.repeat(40), 10)).toBe(`${'x'.repeat(9)}…`);
    expect(compactText('OST-MERIDIAN-2026-000042', 15, 6)).toBe('OST-MERI…000042');
  });

  it('does not split surrogate pairs, combining marks or joined emoji', () => {
    expect(compactText('🛰'.repeat(20), 5)).toBe(`${'🛰'.repeat(4)}…`);
    expect(compactText('abx\u0301\u0302cdef', 5)).toBe('ab…');
    expect(compactText('ab👩\u200D🚀cdefgh', 5)).toBe('ab…');
  });
});

describe('safeSvgId', () => {
  it('encodes every React id format to distinct safe names', () => {
    const ids = [':r1:', '«r1»', '_r_1_', 'app:r1:', ':r2:'].map(safeSvgId);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z][A-Za-z0-9_-]*$/);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('InspectionReticle markup', () => {
  it('is one hidden, non-interactive subtree', () => {
    const html = render();
    expect(html).toMatch(/^<div class="inspection-reticle" aria-hidden="true"/);
    expect(html).not.toMatch(/\s(?:role|tabindex|aria-live|aria-label|href|src)=/i);
    expect(html).not.toMatch(/<(?:a|button|input|image|img|script|style|title)[\s>]/i);
  });

  it('renders English readings', () => {
    const html = render();
    for (const text of ['AZ 045°', 'EL', '+12°', '×1.25', 'S/N OST-0042', 'PACKING 42%']) {
      expect(html).toContain(`>${text}<`);
    }
  });

  it('renders French readings', () => {
    const html = render({ lang: 'fr' });
    expect(html).toContain('lang="fr"');
    for (const text of ['SITE', '×1,25', 'N/S OST-0042', 'EMBALLAGE 42\u00A0%']) {
      expect(html).toContain(`>${text}<`);
    }
    expect(render({ lang: 'fr', mode: 'free' })).toContain('>LIBRE<');
    expect(render({ lang: 'fr', mode: 'sealed', progress: null })).toContain('>SOUS SCELLÉS<');
  });

  it('shows a gauge only when there is a seal', () => {
    expect(render({ mode: 'free' })).not.toContain('inspection-reticle__gauge');
    expect(render({ mode: 'free' })).not.toContain('inspection-reticle__bracket-fill');
    expect(render({ mode: 'packing', progress: null })).toContain('inspection-reticle__gauge');
    expect(render({ mode: 'sealed', progress: null })).toContain('inspection-reticle__stud');
    expect(render({ mode: 'packing' })).not.toContain('inspection-reticle__stud');
  });

  it('exposes mode and rest to the stylesheet', () => {
    expect(render({ rest: true })).toContain('data-rest="true"');
    expect(render({ rest: false })).toContain('data-rest="false"');
    expect(render({ mode: 'sealed' })).toContain('data-mode="sealed"');
  });

  it('never leaks unusable numbers into the drawing', () => {
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      const html = render({ azimuth: bad, elevation: bad, magnification: bad, progress: bad });
      expect(html).not.toMatch(/NaN|Infinity|undefined|null/);
      expect(html).toContain('>AZ —<');
      expect(html).toContain('>×—<');
    }
  });

  it('escapes hostile text', () => {
    const html = render({ name: '<img src=x onerror=a()>', serial: '"><script>' });
    expect(html).not.toMatch(/<(?:img|script)/i);
    expect(html).toContain('&lt;img');
  });

  it('is deterministic', () => {
    expect(render()).toBe(render());
  });

  it('gives each instance its own resolvable ids', () => {
    const html = renderToStaticMarkup(
      <>
        <InspectionReticle {...BASE} />
        <InspectionReticle {...BASE} mode="sealed" />
      </>,
    );
    const ids = captures(html, /\sid="([^"]+)"/g);
    const references = captures(html, /url\(#([^)]+)\)/g);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    expect(new Set(references)).toEqual(new Set(ids));
  });
});
