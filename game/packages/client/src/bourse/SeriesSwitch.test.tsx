/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { Children, isValidElement } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  SeriesSwitch,
  formatUtcInstant,
  parseUtcInstant,
  seriesKeyIntent,
  seriesOptions,
  seriesStatus,
} from './SeriesSwitch';
import type { SeriesKeyPress, SeriesSwitchProps } from './SeriesSwitch';

const MATURITY = '2026-12-31T18:30:00Z';
const MATURITY_MS = Date.UTC(2026, 11, 31, 18, 30, 0);
const BEFORE = MATURITY_MS - 60_000;

function makeProps(overrides: Partial<SeriesSwitchProps> = {}): SeriesSwitchProps {
  return {
    lang: 'en',
    days: [1, 7, 30],
    value: 7,
    onChange: () => undefined,
    maturityAt: MATURITY,
    nowMs: BEFORE,
    ...overrides,
  };
}

const render = (overrides: Partial<SeriesSwitchProps> = {}): string =>
  renderToStaticMarkup(<SeriesSwitch {...makeProps(overrides)} />);

const radiosOf = (html: string): string[] => html.match(/<input[^>]*>/g) ?? [];

interface NodeProps {
  children?: ReactNode;
  role?: string;
  type?: string;
  value?: string;
  onChange?: () => void;
  onKeyDown?: (event: unknown) => void;
}

function flatten(node: ReactNode): ReactElement<NodeProps>[] {
  const found: ReactElement<NodeProps>[] = [];
  Children.forEach(node, (child) => {
    if (isValidElement<NodeProps>(child)) {
      found.push(child, ...flatten(child.props.children));
    }
  });
  return found;
}

/** Runs the component inside a real server render and returns its elements, handlers included. */
function elementsOf(props: SeriesSwitchProps): ReactElement<NodeProps>[] {
  const captured: ReactNode[] = [];
  function Probe(): ReactNode {
    const tree = SeriesSwitch(props);
    captured.push(tree);
    return tree;
  }
  renderToStaticMarkup(<Probe />);
  return flatten(captured[0]);
}

function pick(props: SeriesSwitchProps, days: number): void {
  const radio = elementsOf(props).find(
    (element) => element.props.type === 'radio' && element.props.value === String(days),
  );
  if (!radio?.props.onChange) throw new Error(`No key for ${days}`);
  radio.props.onChange();
}

const keyPress = (key: string, modifiers: Partial<SeriesKeyPress> = {}): SeriesKeyPress => ({
  key,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...modifiers,
});

function press(props: SeriesSwitchProps, key: string) {
  const group = elementsOf(props).find((element) => element.props.role === 'radiogroup');
  if (!group?.props.onKeyDown) throw new Error('No keyboard handler');
  const focused: number[] = [];
  const preventDefault = vi.fn();
  const radios = seriesOptions(props.days).map((days) => ({ focus: () => focused.push(days) }));
  group.props.onKeyDown({
    ...keyPress(key),
    preventDefault,
    currentTarget: { querySelectorAll: () => radios },
  });
  return { focused, preventDefault };
}

describe('seriesOptions', () => {
  it('puts the implicit spot first, then sorts and deduplicates', () => {
    expect(seriesOptions([30, 1, 7, 7, 0])).toEqual([0, 1, 7, 30]);
    expect(seriesOptions([])).toEqual([0]);
  });

  it('drops anything that is not a positive whole number of days', () => {
    expect(seriesOptions([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 3])).toEqual([0, 3]);
  });

  it('leaves its input untouched', () => {
    const days = Object.freeze([30, 1, 7]);
    seriesOptions(days);
    expect(days).toEqual([30, 1, 7]);
  });
});

describe('parseUtcInstant', () => {
  it.each([MATURITY, '2026-12-31T18:30Z', '2026-12-31T18:30:00.000Z', '2026-12-31T18:30:00+00:00'])(
    'accepts %s',
    (text) => {
      expect(parseUtcInstant(text)).toBe(MATURITY_MS);
    },
  );

  it.each([
    '',
    'soon',
    '2026-12-31',
    '2026-12-31T18:30:00',
    '2026-12-31T18:30:00+02:00',
    '2026-02-30T00:00:00Z',
    '2026-13-01T00:00:00Z',
    '2026-12-31T24:00:00Z',
  ])('refuses "%s"', (text) => {
    expect(parseUtcInstant(text)).toBeNull();
  });
});

describe('formatUtcInstant', () => {
  it('keeps milliseconds only when they carry information', () => {
    expect(formatUtcInstant(MATURITY_MS)).toBe('2026-12-31 18:30:00 UTC');
    expect(formatUtcInstant(MATURITY_MS + 250)).toBe('2026-12-31 18:30:00.250 UTC');
  });
});

describe('seriesStatus', () => {
  const options = seriesOptions([1, 7]);

  it('never attaches timing to spot, even with a stale maturity or a broken clock', () => {
    expect(seriesStatus(options, 0, MATURITY, BEFORE)).toEqual({ kind: 'spot' });
    expect(seriesStatus(options, 0, 'garbage', Number.NaN)).toEqual({ kind: 'spot' });
  });

  it('reports a date not fixed whatever the clock says', () => {
    expect(seriesStatus(options, 7, null, BEFORE)).toEqual({ kind: 'unfixed' });
    expect(seriesStatus(options, 7, null, Number.NaN)).toEqual({ kind: 'unfixed' });
  });

  it('switches from open to pending exactly at maturity', () => {
    expect(seriesStatus(options, 7, MATURITY, MATURITY_MS - 1)).toEqual({
      kind: 'open',
      maturityMs: MATURITY_MS,
    });
    expect(seriesStatus(options, 7, MATURITY, MATURITY_MS)).toEqual({
      kind: 'pending',
      maturityMs: MATURITY_MS,
    });
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, 0, -1, 9e15])(
    'keeps the known maturity when the clock is %s',
    (nowMs) => {
      expect(seriesStatus(options, 7, MATURITY, nowMs)).toEqual({
        kind: 'invalid-clock',
        maturityMs: MATURITY_MS,
      });
    },
  );

  it('tells an unreadable date and an unlisted duration apart', () => {
    expect(seriesStatus(options, 7, 'garbage', BEFORE)).toEqual({ kind: 'invalid-date' });
    expect(seriesStatus(options, 9, MATURITY, BEFORE)).toEqual({ kind: 'unlisted' });
  });
});

describe('seriesKeyIntent', () => {
  const options = seriesOptions([1, 7]);

  it.each(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Tab', 'a'])(
    'leaves "%s" to the browser',
    (key) => {
      expect(seriesKeyIntent(keyPress(key), options, false)).toEqual({ kind: 'native' });
    },
  );

  it('sends Home to spot and End to the longest duration', () => {
    expect(seriesKeyIntent(keyPress('Home'), options, false)).toEqual({
      kind: 'select',
      index: 0,
      days: 0,
    });
    expect(seriesKeyIntent(keyPress('End'), options, false)).toEqual({
      kind: 'select',
      index: 2,
      days: 7,
    });
  });

  it('blocks selection keys while busy, but never Tab or browser shortcuts', () => {
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', ' ']) {
      expect(seriesKeyIntent(keyPress(key), options, true)).toEqual({ kind: 'block' });
    }
    expect(seriesKeyIntent(keyPress('Tab'), options, true)).toEqual({ kind: 'native' });
    expect(seriesKeyIntent(keyPress('ArrowLeft', { altKey: true }), options, true)).toEqual({
      kind: 'native',
    });
    expect(seriesKeyIntent(keyPress('Home', { ctrlKey: true }), options, false)).toEqual({
      kind: 'native',
    });
  });
});

describe('SeriesSwitch handlers', () => {
  it('reports a newly chosen key once and ignores the current one', () => {
    const onChange = vi.fn();
    pick(makeProps({ onChange }), 30);
    expect(onChange.mock.calls).toEqual([[30]]);
    pick(makeProps({ onChange }), 7);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Home', 0],
    ['End', 30],
  ])('%s focuses and selects %i', (key, expected) => {
    const onChange = vi.fn();
    const { focused, preventDefault } = press(makeProps({ onChange }), key);
    expect(focused).toEqual([expected]);
    expect(onChange.mock.calls).toEqual([[expected]]);
    expect(preventDefault).toHaveBeenCalledTimes(1);
  });

  it('does not report End again when the last key is already selected', () => {
    const onChange = vi.fn();
    const { focused } = press(makeProps({ onChange, value: 30 }), 'End');
    expect(focused).toEqual([30]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('lets native arrows through when ready', () => {
    const onChange = vi.fn();
    const { focused, preventDefault } = press(makeProps({ onChange }), 'ArrowRight');
    expect(preventDefault).not.toHaveBeenCalled();
    expect(focused).toEqual([]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('changes nothing while busy', () => {
    const onChange = vi.fn();
    const props = makeProps({ onChange, busy: true });
    pick(props, 30);
    for (const key of ['Home', 'End', 'ArrowRight']) {
      const { focused, preventDefault } = press(props, key);
      expect(focused).toEqual([]);
      expect(preventDefault).toHaveBeenCalledTimes(1);
    }
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('SeriesSwitch markup', () => {
  it('renders one named radio group with a single checked key', () => {
    const html = render();
    const radios = radiosOf(html);
    expect(html.match(/role="radiogroup"/g)).toHaveLength(1);
    expect(radios).toHaveLength(4);
    expect(new Set(radios.map((radio) => / name="([^"]*)"/.exec(radio)?.[1])).size).toBe(1);
    const checked = radios.filter((radio) => radio.includes('checked=""'));
    expect(checked).toHaveLength(1);
    expect(checked[0]).toContain('value="7"');
  });

  it('resolves its label and description references', () => {
    const html = render();
    for (const attribute of ['aria-labelledby', 'aria-describedby']) {
      const reference = new RegExp(`${attribute}="([^"]+)"`).exec(html)?.[1];
      expect(reference).toBeDefined();
      expect(html).toContain(` id="${reference}"`);
    }
  });

  it('gives two banks on one page separate radio names', () => {
    const html = renderToStaticMarkup(
      <>
        <SeriesSwitch {...makeProps()} />
        <SeriesSwitch {...makeProps()} />
      </>,
    );
    const names = radiosOf(html).map((radio) => / name="([^"]*)"/.exec(radio)?.[1]);
    expect(new Set(names).size).toBe(2);
  });

  it('shows game days and the exact UTC maturity in both languages', () => {
    const english = render();
    expect(english).toContain('lang="en"');
    expect(english).toContain('D+7');
    expect(english).toContain('7 game days');
    expect(english).toContain('Series open');
    expect(english).toContain('dateTime="2026-12-31T18:30:00.000Z"');
    expect(english).toContain('2026-12-31 18:30:00 UTC');

    const french = render({ lang: 'fr' });
    expect(french).toContain('lang="fr"');
    expect(french).toContain('J+7');
    expect(french).toContain('7 jours de jeu');
    expect(french).toContain('Série ouverte');
    expect(french).toContain('2026-12-31 18:30:00 UTC');
  });

  it('uses the singular for one day', () => {
    expect(render({ value: 1 })).toContain('>1 game day<');
    expect(render({ value: 1, lang: 'fr' })).toContain('>1 jour de jeu<');
  });

  it('shows no time on spot', () => {
    const html = render({ value: 0 });
    expect(html).toContain('data-status="spot"');
    expect(html).toContain('Spot exchange, no maturity.');
    expect(html).not.toContain('<time');
  });

  it.each([
    ['unfixed', { maturityAt: null }, 'Date not fixed', false],
    ['pending', { nowMs: MATURITY_MS }, 'Maturity reached', true],
    ['invalid-clock', { nowMs: Number.NaN }, 'Invalid clock', true],
    ['invalid-date', { maturityAt: 'garbage' }, 'Unreadable maturity', false],
    ['unlisted', { value: 9 }, 'Duration not offered', false],
  ] satisfies [string, Partial<SeriesSwitchProps>, string, boolean][])(
    'renders the %s state',
    (kind, overrides, title, hasTime) => {
      const html = render(overrides);
      expect(html).toContain(`data-status="${kind}"`);
      expect(html).toContain(title);
      expect(html.includes('<time')).toBe(hasTime);
    },
  );

  it('checks no key when the selected duration is not on offer', () => {
    expect(radiosOf(render({ value: 9 })).some((radio) => radio.includes('checked=""'))).toBe(false);
  });

  it('exposes the locked state without removing keys from the tab order', () => {
    const html = render({ busy: true });
    expect(html).toContain('Stand by');
    for (const radio of radiosOf(html)) {
      expect(radio).toContain('aria-disabled="true"');
      expect(radio).not.toContain(' disabled=""');
    }
    expect(render()).not.toContain('aria-disabled');
  });

  it('renders the same markup twice and accepts frozen durations', () => {
    const props = makeProps({ days: Object.freeze([30, 7, 1]) });
    const first = renderToString(<SeriesSwitch {...props} />);
    expect(renderToString(<SeriesSwitch {...props} />)).toBe(first);
    expect(props.days).toEqual([30, 7, 1]);
  });
});
