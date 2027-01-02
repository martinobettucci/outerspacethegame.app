/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ActionInset } from './ActionInset';
import type { ActionInsetCategory, ActionInsetLang, ActionInsetProps } from './ActionInset';

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 24, 14, 0);

const BASE: ActionInsetProps = {
  lang: 'en',
  job: 'Railgun mount',
  eta: NOW + 32 * MINUTE,
  now: NOW,
  category: 'fitting',
};

function render(overrides: Partial<ActionInsetProps> = {}): string {
  return renderToStaticMarkup(React.createElement(ActionInset, { ...BASE, ...overrides }));
}

function captures(html: string, pattern: RegExp): string[] {
  return Array.from(html.matchAll(pattern), (match) => match[1] ?? '');
}

/** Text of the live region, without its inline tags. */
function statusText(html: string): string {
  const [content, ...others] = captures(html, /role="status"[^>]*>(.*?)<\/span>/gs);
  if (content === undefined || others.length > 0) {
    throw new Error('Expected exactly one status region');
  }
  return content.replace(/<[^>]*>/g, '');
}

function remainingText(html: string): string | undefined {
  return captures(html, /class="action-inset__remaining">(.*?)<\/span>/gs)[0];
}

describe('ActionInset labels', () => {
  it.each<[ActionInsetLang, ActionInsetCategory, string]>([
    [
      'en',
      'fitting',
      'Fitting: Railgun mount. In progress. Expected end: 24 December 2026 at 14:32 UTC.',
    ],
    [
      'en',
      'shield',
      'Shield: Railgun mount. In progress. Expected end: 24 December 2026 at 14:32 UTC.',
    ],
    [
      'fr',
      'fitting',
      'Équipement : Railgun mount. En cours. Fin prévue le 24 décembre 2026 à 14 h 32 UTC.',
    ],
    [
      'fr',
      'shield',
      'Bouclier : Railgun mount. En cours. Fin prévue le 24 décembre 2026 à 14 h 32 UTC.',
    ],
  ])('describes running work in %s for %s', (lang, category, expected) => {
    const html = render({ lang, category });
    expect(statusText(html)).toBe(expected);
    expect(html).toContain('data-state="running"');
    expect(html).toContain(`lang="${lang}"`);
  });

  it.each<[ActionInsetLang, string, string]>([
    [
      'en',
      'Shield: Railgun mount. Planned time reached. Awaiting confirmation.',
      'Awaiting confirmation',
    ],
    [
      'fr',
      'Bouclier : Railgun mount. Heure prévue atteinte. Confirmation attendue.',
      'Confirmation attendue',
    ],
  ])('describes work awaiting confirmation in %s', (lang, expected, visible) => {
    const html = render({ lang, category: 'shield', eta: NOW });
    expect(statusText(html)).toBe(expected);
    expect(html).toContain(`class="action-inset__state">${visible}</span>`);
    expect(html).toContain('data-state="awaiting"');
    expect(remainingText(html)).toBeUndefined();
  });

  it('uses the French ordinal for the first day of a month', () => {
    const eta = Date.UTC(2027, 0, 1, 0, 5);
    expect(statusText(render({ lang: 'fr', eta }))).toContain('le 1er janvier 2027 à 0 h 05 UTC');
  });
});

describe('ActionInset over time', () => {
  it('keeps the announced text stable while the clock moves', () => {
    const texts = [0, SECOND, MINUTE, 31 * MINUTE, 32 * MINUTE - 1].map((elapsed) =>
      statusText(render({ now: NOW + elapsed })),
    );
    expect(new Set(texts).size).toBe(1);
  });

  it('changes state exactly when the planned time is reached', () => {
    expect(render({ now: BASE.eta - 1 })).toContain('data-state="running"');
    expect(render({ now: BASE.eta })).toContain('data-state="awaiting"');
    expect(render({ now: BASE.eta + DAY })).toContain('data-state="awaiting"');
  });

  it.each<[number, string]>([
    [1, '&lt; 1 min'],
    [MINUTE, '1 min'],
    [MINUTE + 1, '2 min'],
    [59 * MINUTE + 30 * SECOND, '1 h 00'],
    [2 * HOUR + 5 * MINUTE, '2 h 05'],
    [3 * DAY + 4 * HOUR, '3 d 4 h'],
    [400 * DAY, '&gt; 99 d'],
  ])('shows a remaining time of %d ms as "%s"', (duration, expected) => {
    expect(remainingText(render({ eta: NOW + duration }))).toBe(expected);
  });

  it('uses the French unit for days', () => {
    expect(remainingText(render({ lang: 'fr', eta: NOW + 3 * DAY }))).toBe('3 j 0 h');
  });

  it('never claims a measured progress', () => {
    for (const eta of [BASE.eta, NOW, Number.NaN]) {
      const html = render({ eta });
      expect(html).not.toContain('%');
      expect(html).not.toMatch(/progressbar|aria-valuenow|<progress|<meter/);
    }
  });
});

describe('ActionInset with untrusted names', () => {
  it('renders markup as text', () => {
    const html = render({ job: '<img src=x onerror=alert(1)>' });
    expect(html).not.toContain('<img');
    expect(statusText(html)).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('cannot escape from the title attribute', () => {
    const html = render({ job: '" onmouseover="alert(1)' });
    expect(html).not.toContain('" onmouseover="');
    expect(html).toContain('&quot; onmouseover=&quot;alert(1)');
  });

  it('removes control and bidirectional override characters', () => {
    const html = render({ job: '  Core\u202Event\u0000 \n patch\u2066 ' });
    expect(html).not.toMatch(/[\u0000\u202E\u2066]/u);
    expect(statusText(html)).toContain('Fitting: Corevent patch. ');
  });

  it('shortens long names without splitting a surrogate pair', () => {
    expect(statusText(render({ job: 'x'.repeat(5_000) }))).toContain(`: ${'x'.repeat(79)}…. `);
    const rockets = statusText(render({ job: '🚀'.repeat(300) }));
    expect(rockets).toContain(`: ${'🚀'.repeat(79)}…. `);
  });

  it.each<[string, unknown]>([
    ['empty', ''],
    ['blank', ' \t\n '],
    ['invisible', '\u200B\u200D\uFEFF'],
    ['missing', undefined],
    ['numeric', 42],
  ])('gives a localized fallback for a name that is %s', (_label, job) => {
    const unsafeJob = job as string;
    // An explicit undefined overrides the default through the object spread.
    expect(statusText(render({ job: unsafeJob }))).toContain('Fitting: Unnamed job. ');
    expect(statusText(render({ job: unsafeJob, lang: 'fr' }))).toContain(
      'Équipement : Intervention sans nom. ',
    );
  });
});

describe('ActionInset with values outside its domain', () => {
  it.each<[string, Partial<ActionInsetProps>]>([
    ['eta is NaN', { eta: Number.NaN }],
    ['eta is infinite', { eta: Number.POSITIVE_INFINITY }],
    ['eta is negative', { eta: -1 }],
    ['eta is beyond year 9999', { eta: Date.UTC(10_000, 0, 1) }],
    ['now is NaN', { now: Number.NaN }],
    ['now is infinite', { now: Number.NEGATIVE_INFINITY }],
  ])('reports an unavailable schedule when %s', (_label, overrides) => {
    const english = render(overrides);
    expect(english).toContain('data-state="unknown"');
    expect(statusText(english)).toBe('Fitting: Railgun mount. Schedule unavailable.');
    expect(remainingText(english)).toBeUndefined();
    expect(statusText(render({ ...overrides, lang: 'fr' }))).toBe(
      'Équipement : Railgun mount. Horaire indisponible.',
    );
  });

  it('falls back to English for an unexpected language', () => {
    const html = render({ lang: 'constructor' as ActionInsetLang });
    expect(html).toContain('lang="en"');
    expect(statusText(html)).toContain('In progress');
  });

  it('uses a neutral label for an unexpected category', () => {
    const category = '__proto__' as ActionInsetCategory;
    expect(render({ category })).toContain('data-category="other"');
    expect(statusText(render({ category }))).toContain('Ship work: ');
    expect(statusText(render({ category, lang: 'fr' }))).toContain('Intervention : ');
  });
});

describe('ActionInset markup', () => {
  it('gives every instance its own gradient ids', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(ActionInset, BASE),
        React.createElement(ActionInset, { ...BASE, category: 'shield', eta: NOW }),
      ),
    );
    const ids = captures(html, /\sid="([^"]+)"/g);
    const references = captures(html, /url\(#([^)]+)\)/g);

    expect(ids).toHaveLength(14);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(references)).toEqual(new Set(ids));
    for (const id of ids) expect(id).toMatch(/^[A-Za-z][\w-]*$/);
  });

  it('hides the drawing and visible copy from assistive technology', () => {
    const html = render();
    expect(html).toContain('class="action-inset__frame" aria-hidden="true"');
    expect(html.match(/<svg[^>]*aria-hidden="true"/g)).toHaveLength(2);
  });

  it('contains nothing interactive', () => {
    expect(render()).not.toMatch(/<(?:a|button|input|select|textarea)[\s>]|tabindex|href=/i);
  });

  it('draws gears in every state and leaves motion to the running selector', () => {
    for (const eta of [BASE.eta, NOW, Number.NaN]) {
      const html = render({ eta });
      expect(html).toContain('action-inset__gear--drive');
      expect(html).toContain('action-inset__gear--pinion');
      expect(html).not.toMatch(/<animate|style=/i);
    }
  });
});
