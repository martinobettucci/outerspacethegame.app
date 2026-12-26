/** @verifies docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  ChapterTuner,
  countReading,
  decideTunerKey,
  normalizeCount,
  scaleTravel,
  type ChapterTunerProps,
} from './ChapterTuner';

const PASS = { action: 'none', stop: false, prevent: false };
const TYPING = { action: 'none', stop: true, prevent: false };
const claimed = (action: string) => ({ action, stop: true, prevent: true });

describe('decideTunerKey', () => {
  it('clears a query on Escape, and lets an empty Escape close the manual', () => {
    expect(decideTunerKey({ key: 'Escape' }, 'port', 3)).toEqual(claimed('clear'));
    expect(decideTunerKey({ key: 'Escape' }, ' ', 3)).toEqual(claimed('clear'));
    expect(decideTunerKey({ key: 'Escape' }, '', 3)).toEqual(PASS);
  });

  it('does not close the manual with the repeats of a held Escape', () => {
    expect(decideTunerKey({ key: 'Escape', repeat: true }, '', 3)).toEqual(claimed('none'));
  });

  it('browses on ArrowDown, with or without a query', () => {
    expect(decideTunerKey({ key: 'ArrowDown' }, '', 3)).toEqual(claimed('browse'));
    expect(decideTunerKey({ key: 'ArrowDown' }, 'port', 3)).toEqual(claimed('browse'));
  });

  it('opens the first result only for a non-blank query', () => {
    expect(decideTunerKey({ key: 'Enter' }, 'port', 3)).toEqual(claimed('first'));
    expect(decideTunerKey({ key: 'Enter' }, '', 3)).toEqual(claimed('none'));
    expect(decideTunerKey({ key: 'Enter' }, '  ', 3)).toEqual(claimed('none'));
    expect(decideTunerKey({ key: 'Enter', repeat: true }, 'port', 3)).toEqual(claimed('none'));
  });

  it('has nothing to browse or open without results', () => {
    expect(decideTunerKey({ key: 'ArrowDown' }, 'zzz', 0)).toEqual(claimed('none'));
    expect(decideTunerKey({ key: 'Enter' }, 'zzz', 0)).toEqual(claimed('none'));
  });

  it.each(['Escape', 'ArrowDown', 'Enter', ' ', 'Tab', 'a'])(
    'leaves %j to an active IME',
    (key) => {
      expect(decideTunerKey({ key, isComposing: true }, 'こ', 3)).toEqual(TYPING);
      expect(decideTunerKey({ key, keyCode: 229 }, 'こ', 3)).toEqual(TYPING);
      expect(decideTunerKey({ key, isComposing: true }, '', 3)).toEqual(TYPING);
    },
  );

  it.each([' ', 'a', '?', '/', 'ArrowUp', 'Home', 'Backspace', 'F1'])(
    'keeps %j from global shortcuts without cancelling it',
    (key) => {
      expect(decideTunerKey({ key }, '', 3)).toEqual(TYPING);
      expect(decideTunerKey({ key }, 'port', 0)).toEqual(TYPING);
    },
  );

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const)(
    'leaves %s chords to the browser',
    (modifier) => {
      for (const key of ['ArrowDown', 'Enter', 'a', ' ']) {
        expect(decideTunerKey({ key, [modifier]: true }, 'port', 3)).toEqual(TYPING);
      }
    },
  );

  it('lets Tab and Shift+Tab reach a focus trap', () => {
    expect(decideTunerKey({ key: 'Tab' }, 'port', 3)).toEqual(PASS);
    expect(decideTunerKey({ key: 'Tab', shiftKey: true }, '', 3)).toEqual(PASS);
  });
});

describe('readings', () => {
  it('normalizes unusable totals', () => {
    expect([-4, Number.NaN, Number.POSITIVE_INFINITY, 0, 7.9].map(normalizeCount)).toEqual([
      0, 0, 0, 0, 7,
    ]);
  });

  it('never understates a count too large for the window', () => {
    expect([0, 42, 999, 1000].map(countReading)).toEqual(['0', '42', '999', '999+']);
  });

  it('moves the scale one graduation per code point, up to its end stop', () => {
    expect(scaleTravel('')).toBe(0);
    expect(scaleTravel('abc')).toBe(18);
    expect(scaleTravel('🚀')).toBe(6);
    expect(scaleTravel('x'.repeat(500))).toBe(144);
  });
});

function render(props: Partial<ChapterTunerProps> = {}): string {
  return renderToStaticMarkup(
    <ChapterTuner
      value=""
      onValue={() => {}}
      lang="fr"
      total={12}
      onBrowse={() => {}}
      onFirst={() => {}}
      resultsId="manual-results"
      {...props}
    />,
  );
}

/** Opening tag containing `part`. React escapes ">" inside attributes. */
const tag = (html: string, part: string): string =>
  html.match(new RegExp(`<[a-z]+[^>]*${part}[^>]*>`))?.[0] ?? '';
const attr = (element: string, name: string): string | undefined =>
  element.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
const text = (html: string, part: string): string | undefined =>
  html.match(new RegExp(`<[a-z]+[^>]*${part}[^>]*>([^<]*)<`))?.[1];

describe('ChapterTuner server markup', () => {
  it('renders without a DOM and without calling back', () => {
    expect(typeof document).toBe('undefined');
    const spies = { onValue: vi.fn(), onBrowse: vi.fn(), onFirst: vi.fn() };
    expect(render({ value: 'port', ...spies })).toContain('role="search"');
    for (const spy of Object.values(spies)) expect(spy).not.toHaveBeenCalled();
  });

  it('ties the label, hint and results to a native search input', () => {
    const html = render({ value: 'port' });
    const input = tag(html, 'chtuner-input');
    expect(input).toMatch(/^<input /);
    expect(attr(input, 'type')).toBe('search');
    expect(attr(input, 'value')).toBe('port');
    expect(attr(input, 'aria-controls')).toBe('manual-results');

    const id = attr(input, 'id');
    const hint = attr(input, 'aria-describedby');
    expect(id).toBeTruthy();
    expect(hint).toBeTruthy();
    expect(attr(tag(html, 'chtuner-label'), 'for')).toBe(id);
    expect(text(html, `id="${hint}"`)).toContain('Flèche bas');
  });

  it('gives each instance its own ids', () => {
    const props = { value: '', onValue() {}, lang: 'en', total: 1, onBrowse() {}, onFirst() {} } as const;
    const html = renderToStaticMarkup(
      <>
        <ChapterTuner {...props} resultsId="a" />
        <ChapterTuner {...props} resultsId="b" />
      </>,
    );
    const ids = Array.from(html.matchAll(/ id="([^"]*)"/g), (match) => match[1]);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
  });

  it('localizes every string', () => {
    const fr = render();
    expect(attr(tag(fr, 'chtuner"'), 'lang')).toBe('fr');
    expect(text(fr, 'chtuner-label')).toBe('Trouver un chapitre');
    expect(attr(tag(fr, 'chtuner-input'), 'placeholder')).toBe('Titre ou mot-clé');
    expect(attr(tag(fr, 'chtuner-reset'), 'aria-label')).toBe('Effacer la recherche');

    const en = render({ lang: 'en' });
    expect(attr(tag(en, 'chtuner"'), 'lang')).toBe('en');
    expect(text(en, 'chtuner-label')).toBe('Find a chapter');
    expect(attr(tag(en, 'chtuner-input'), 'placeholder')).toBe('Title or keyword');
    expect(attr(tag(en, 'chtuner-input'), 'title')).toContain('Down arrow');
    expect(attr(tag(en, 'chtuner-reset'), 'aria-label')).toBe('Clear search');
  });

  it.each([
    ['fr', '', 12, '12 chapitres'],
    ['fr', 'x', 0, 'Aucun chapitre trouvé'],
    ['fr', 'x', 1, '1 chapitre trouvé'],
    ['fr', 'x', 2, '2 chapitres trouvés'],
    ['en', '', 1, '1 chapter'],
    ['en', 'x', 0, 'No chapters found'],
    ['en', 'x', 2, '2 chapters found'],
  ] as const)('announces the count (%s, %j, %i)', (lang, value, total, expected) => {
    expect(text(render({ lang, value, total }), 'role="status"')).toBe(expected);
  });

  it('announces the exact count while hiding the decorative window', () => {
    const html = render({ total: 1234 });
    expect(attr(tag(html, 'chtuner-window'), 'aria-hidden')).toBe('true');
    expect(text(html, 'chtuner-digits')).toBe('999+');
    expect(text(html, 'role="status"')).toBe('1234 chapitres');
    expect(attr(tag(html, 'chtuner-scale'), 'aria-hidden')).toBe('true');
  });

  it('enables the reset key only when there is something to clear', () => {
    const idle = tag(render(), 'chtuner-reset');
    expect(attr(idle, 'type')).toBe('button');
    expect(attr(idle, 'disabled')).toBe('');
    expect(attr(tag(render({ value: ' ' }), 'chtuner-reset'), 'disabled')).toBeUndefined();
  });

  it('escapes the query', () => {
    const html = render({ value: '"><script>x</script>' });
    expect(html).not.toContain('<script>');
  });
});
