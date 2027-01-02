/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { isValidElement, type ReactNode } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  emptyDraft,
  OfferSlip,
  OfferSlipPanel,
  openSteps,
  readDeadline,
  readPremium,
  type OfferDraft,
  type OfferSlipData,
  type OfferSlipProps,
  type OfferStep,
} from './OfferSlip';

const EXPIRES = '2026-12-26T15:30:00Z';
const EXPIRES_MS = Date.parse(EXPIRES);
const NOW = Date.parse('2026-12-24T12:00:00Z');
const NAMES: Readonly<Record<string, string>> = { iron: 'Iron', water: 'Water' };
const DEPOTS = [
  { id: 'd-north', label: 'North depot' },
  { id: 'd-south', label: 'South depot' },
] as const;

function offer(changes: Partial<OfferSlipData> = {}): OfferSlipData {
  return {
    kind: 'call',
    base: 'iron',
    quote: 'water',
    mT: 12_500,
    quoteMt: 15_625,
    strike: 1_250_000,
    premium: { resource: 'water', mT: 500 },
    expiresAt: EXPIRES,
    listed: true,
    resale: false,
    pending: false,
    writer: false,
    holder: false,
    revision: 3,
    ...changes,
  };
}

const HELD = { listed: false, holder: true } as const;
const HELD_LISTED = { listed: true, resale: true, holder: true } as const;
const WRITTEN = { listed: true, writer: true } as const;

function propsFor(changes: Partial<OfferSlipProps> = {}): OfferSlipProps {
  return {
    lang: 'en',
    entry: offer(),
    named: (resource) => NAMES[resource] ?? resource,
    depots: DEPOTS,
    nowMs: NOW,
    canTrade: true,
    busy: false,
    onReview: () => undefined,
    ...changes,
  };
}

/*
 * No DOM library is assumed. OfferSlipPanel and its parts hold no hooks, so the
 * element tree can be expanded here and its real event handlers called.
 */
type HostProps = Readonly<Record<string, unknown>>;
interface Host {
  type: string;
  props: HostProps;
}

function expand(node: ReactNode): Host[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => expand(child));
  if (!isValidElement<HostProps>(node)) return [];
  if (typeof node.type === 'function') {
    const render = node.type as unknown as (props: HostProps) => ReactNode;
    return expand(render(node.props));
  }
  const inner = expand(node.props['children'] as ReactNode);
  return typeof node.type === 'string' ? [{ type: node.type, props: node.props }, ...inner] : inner;
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map((child: ReactNode) => textOf(child)).join('');
  if (!isValidElement<HostProps>(node)) return '';
  if (typeof node.type === 'function') {
    const render = node.type as unknown as (props: HostProps) => ReactNode;
    return textOf(render(node.props));
  }
  return textOf(node.props['children'] as ReactNode);
}

function operate(changes: Partial<OfferSlipProps> = {}) {
  const requests: OfferStep[] = [];
  const focus = vi.fn();
  let props = propsFor({
    ...changes,
    onReview: (request) => {
      requests.push(request);
    },
  });
  let draft: OfferDraft = emptyDraft(props.entry.revision);

  const render = (): ReactNode =>
    OfferSlipPanel({
      ...props,
      uid: 'slip',
      draft,
      onDraft: (next) => {
        draft = next;
      },
    });
  const all = (test: (host: Host) => boolean) => expand(render()).filter(test);
  const one = (test: (host: Host) => boolean): Host => {
    const found = all(test);
    const [first] = found;
    if (first === undefined || found.length !== 1) {
      throw new Error(`Expected one matching element, found ${found.length}`);
    }
    return first;
  };
  const call = (host: Host, handler: string, event: unknown) => {
    const listener = host.props[handler];
    if (typeof listener !== 'function') throw new Error(`No ${handler} on <${host.type}>`);
    (listener as (value: unknown) => void)(event);
  };

  return {
    requests,
    focus,
    text: () => textOf(render()),
    attribute: (type: string, name: string) => one((host) => host.type === type).props[name],
    steps: () =>
      all((host) => host.props['data-step'] !== undefined).map((host) => host.props['data-step']),
    flow: (direction: 'gives' | 'receives') =>
      textOf(one((host) => host.props['data-flow'] === direction).props['children'] as ReactNode),
    alerts: () =>
      all((host) => host.props['role'] === 'alert').map((host) =>
        textOf(host.props['children'] as ReactNode),
      ),
    enter: (type: 'select' | 'input', value: string) =>
      call(
        one((host) => host.type === type),
        'onChange',
        { currentTarget: { value } },
      ),
    submit: (step: 'buy' | 'exercise' | 'resell') => {
      const preventDefault = vi.fn();
      call(
        one((host) => host.type === 'form' && host.props['data-step'] === step),
        'onSubmit',
        { preventDefault, currentTarget: { querySelector: () => ({ focus }) } },
      );
      expect(preventDefault).toHaveBeenCalledOnce();
    },
    press: () =>
      call(
        one((host) => host.type === 'button' && host.props['type'] === 'button'),
        'onClick',
        {},
      ),
    update: (next: Partial<OfferSlipProps>) => {
      props = { ...props, ...next };
    },
  };
}

describe('openSteps', () => {
  it.each([
    { name: 'outsider, primary listing', entry: {}, open: ['buy'], suspended: [] },
    { name: 'outsider, resale', entry: { resale: true }, open: ['buy'], suspended: [] },
    { name: 'outsider, unlisted', entry: { listed: false }, open: [], suspended: [] },
    { name: 'writer, primary listing', entry: WRITTEN, open: ['cancel'], suspended: ['cancel'] },
    { name: 'writer, resale', entry: { ...WRITTEN, resale: true }, open: [], suspended: [] },
    {
      name: 'writer, unlisted',
      entry: { listed: false, writer: true },
      open: [],
      suspended: [],
    },
    {
      name: 'holder, unlisted',
      entry: HELD,
      open: ['exercise', 'resell'],
      suspended: ['exercise'],
    },
    {
      name: 'holder, resale',
      entry: HELD_LISTED,
      open: ['exercise', 'cancel'],
      suspended: ['exercise', 'cancel'],
    },
  ])('$name', ({ entry, open, suspended }) => {
    expect(openSteps(offer(entry), NOW, true)).toEqual(open);
    expect(openSteps(offer(entry), NOW, false)).toEqual(suspended);
  });

  it.each([{}, WRITTEN, HELD, HELD_LISTED])('closes when pending or expired: %o', (entry) => {
    expect(openSteps(offer({ ...entry, pending: true }), NOW, true)).toEqual([]);
    expect(openSteps(offer(entry), EXPIRES_MS, true)).toEqual([]);
    expect(openSteps(offer(entry), EXPIRES_MS - 1, true)).not.toEqual([]);
  });

  it('closes when the deadline or the clock cannot be read', () => {
    expect(openSteps(offer({ expiresAt: 'soon' }), NOW, true)).toEqual([]);
    expect(openSteps(offer(), Number.NaN, true)).toEqual([]);
  });
});

describe('readDeadline', () => {
  it('needs an explicit zone', () => {
    expect(readDeadline('2026-12-26T15:30:00Z')).toBe(EXPIRES_MS);
    expect(readDeadline('2026-12-26T16:30:00.000+01:00')).toBe(EXPIRES_MS);
    expect(readDeadline('2026-12-26T15:30:00')).toBeNull();
    expect(readDeadline('2026-13-26T15:30:00Z')).toBeNull();
  });
});

describe('readPremium', () => {
  it.each([
    ['0.001', 1],
    ['1', 1_000],
    ['12.5', 12_500],
    [' 1.005 ', 1_005],
    ['8.29', 8_290],
    ['007', 7_000],
    ['999999.999', 999_999_999],
    ['1000000', 1_000_000_000],
    ['1000000.000', 1_000_000_000],
  ])('reads %s as %i mT', (text, mT) => {
    expect(readPremium(text, 'en')).toEqual({ ok: true, mT });
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['0', 'low'],
    ['0.000', 'low'],
    ['0.0001', 'precision'],
    ['1.0000', 'precision'],
    ['1000000.001', 'high'],
    ['99999999999999999999999', 'high'],
    ['-1', 'format'],
    ['+1', 'format'],
    ['1e3', 'format'],
    ['0x10', 'format'],
    ['.5', 'format'],
    ['5.', 'format'],
    ['1,000', 'format'],
    ['1 000', 'format'],
    ['1.2.3', 'format'],
    ['١', 'format'],
    ['Infinity', 'format'],
  ])('refuses %j as %s', (text, fault) => {
    expect(readPremium(text, 'en')).toEqual({ ok: false, fault });
  });

  it('accepts the comma and the keypad point in French', () => {
    expect(readPremium('12,5', 'fr')).toEqual({ ok: true, mT: 12_500 });
    expect(readPremium('12.5', 'fr')).toEqual({ ok: true, mT: 12_500 });
    expect(readPremium('1,2,3', 'fr')).toEqual({ ok: false, fault: 'format' });
  });
});

describe('purchase and exercise', () => {
  it('reviews a purchase with the chosen depot', () => {
    const slip = operate();
    expect(slip.steps()).toEqual(['buy']);
    slip.enter('select', 'd-south');
    expect(slip.requests).toEqual([]);
    slip.submit('buy');
    expect(slip.requests).toEqual([{ action: 'buy', depot: 'd-south' }]);
  });

  it('exercises on a suspended planet', () => {
    const slip = operate({ entry: offer(HELD), canTrade: false });
    expect(slip.steps()).toEqual(['exercise']);
    slip.enter('select', 'd-north');
    slip.submit('exercise');
    expect(slip.requests).toEqual([{ action: 'exercise', depot: 'd-north' }]);
  });

  it('asks for a depot instead of choosing one', () => {
    const slip = operate();
    expect(slip.attribute('select', 'value')).toBe('');
    slip.submit('buy');
    expect(slip.requests).toEqual([]);
    expect(slip.alerts()).toEqual(['Choose a depot to continue.']);
    expect(slip.attribute('select', 'aria-invalid')).toBe(true);
    expect(slip.focus).toHaveBeenCalledOnce();
    slip.enter('select', 'd-north');
    expect(slip.alerts()).toEqual([]);
  });

  it('forgets a depot that has left the list', () => {
    const slip = operate();
    slip.enter('select', 'd-south');
    slip.update({ depots: [DEPOTS[0]] });
    expect(slip.attribute('select', 'value')).toBe('');
    slip.submit('buy');
    expect(slip.requests).toEqual([]);
  });

  it('explains that no depot is available', () => {
    const slip = operate({ depots: [] });
    expect(slip.steps()).toEqual([]);
    expect(slip.text()).toContain('none is available');
  });
});

describe('resale', () => {
  it('reviews a resale at the exact premium entered', () => {
    const slip = operate({ entry: offer(HELD) });
    expect(slip.text()).toContain('New premium in tonnes of Water');
    slip.enter('input', '8.29');
    expect(slip.text()).toContain('Premium entered: 8.29\u00a0tonnes of Water');
    slip.submit('resell');
    expect(slip.requests).toEqual([{ action: 'resell', premiumMt: 8_290 }]);
  });

  it('starts empty and never falls back on the current premium', () => {
    const slip = operate({ entry: offer(HELD) });
    expect(slip.attribute('input', 'value')).toBe('');
    expect(slip.attribute('input', 'placeholder')).toBeUndefined();
    slip.submit('resell');
    expect(slip.requests).toEqual([]);
    expect(slip.alerts()).toEqual(['Enter the premium you are asking for.']);
    expect(slip.focus).toHaveBeenCalledOnce();
  });

  it('keeps an invalid premium on screen with its error', () => {
    const slip = operate({ entry: offer(HELD) });
    slip.enter('input', '1.2345');
    expect(slip.alerts()).toEqual([]);
    slip.submit('resell');
    expect(slip.requests).toEqual([]);
    expect(slip.attribute('input', 'value')).toBe('1.2345');
    expect(slip.attribute('input', 'aria-invalid')).toBe(true);
    expect(slip.alerts()).toEqual(['Use three decimals at most.']);
  });
});

describe('cancellation', () => {
  it('lets the writer cancel a primary listing', () => {
    const slip = operate({ entry: offer(WRITTEN) });
    expect(slip.text()).toContain('Review offer cancellation');
    slip.press();
    expect(slip.requests).toEqual([{ action: 'cancel' }]);
  });

  it('lets the holder withdraw a resale on a suspended planet', () => {
    const slip = operate({ entry: offer(HELD_LISTED), canTrade: false });
    expect(slip.text()).toContain('Review resale withdrawal');
    slip.press();
    expect(slip.requests).toEqual([{ action: 'cancel' }]);
  });
});

describe('guards', () => {
  it('sends nothing while busy', () => {
    const buying = operate();
    buying.enter('select', 'd-north');
    buying.update({ busy: true });
    buying.submit('buy');
    expect(buying.requests).toEqual([]);

    const reselling = operate({ entry: offer(HELD) });
    reselling.enter('input', '2');
    reselling.update({ busy: true });
    reselling.submit('resell');
    expect(reselling.requests).toEqual([]);

    const cancelling = operate({ entry: offer(WRITTEN), busy: true });
    cancelling.press();
    expect(cancelling.requests).toEqual([]);
    expect(cancelling.attribute('button', 'aria-disabled')).toBe(true);
  });

  it('drops choices made against an earlier revision', () => {
    const slip = operate();
    slip.enter('select', 'd-north');
    slip.update({ entry: offer({ revision: 4 }) });
    expect(slip.attribute('select', 'value')).toBe('');
    expect(slip.text()).toContain('The agreement has changed');
    slip.submit('buy');
    expect(slip.requests).toEqual([]);

    slip.enter('select', 'd-south');
    expect(slip.text()).not.toContain('The agreement has changed');
    slip.submit('buy');
    expect(slip.requests).toEqual([{ action: 'buy', depot: 'd-south' }]);
  });

  it('offers no control when pending or expired', () => {
    for (const changes of [
      { entry: offer({ ...HELD, pending: true }) },
      { entry: offer(HELD), nowMs: EXPIRES_MS },
    ]) {
      const html = renderToStaticMarkup(<OfferSlip {...propsFor(changes)} />);
      expect(html).not.toMatch(/<(?:button|form|select|input)\b/);
      expect(html).toContain('no step is available');
    }
  });
});

describe('terms', () => {
  it('shows a call as buying the base against the quote', () => {
    const slip = operate();
    expect(slip.flow('gives')).toBe('Holder gives15.625\u00a0tonnes Water');
    expect(slip.flow('receives')).toBe('Holder receives12.5\u00a0tonnes Iron');
  });

  it('shows a put as delivering the base against the quote', () => {
    const slip = operate({ entry: offer({ kind: 'put' }) });
    expect(slip.flow('gives')).toBe('Holder gives12.5\u00a0tonnes Iron');
    expect(slip.flow('receives')).toBe('Holder receives15.625\u00a0tonnes Water');
  });

  it('writes large and small quantities exactly', () => {
    const slip = operate({ entry: offer({ mT: 1_234_567_001, quoteMt: 1, strike: 1 }) });
    expect(slip.text()).toContain('1,234,567.001\u00a0tonnes');
    expect(slip.text()).toContain('0.001\u00a0tonnes');
    expect(slip.text()).toContain('0.000001\u00a0tonnes of Water per tonne of Iron');
  });
});

describe('server rendering', () => {
  it('renders the English slip', () => {
    const html = renderToStaticMarkup(<OfferSlip {...propsFor()} />);
    expect(html).toContain('Right to buy – Iron');
    expect(html).toContain('1.25\u00a0tonnes of Water per tonne of Iron');
    expect(html).toContain('0.5\u00a0tonnes of Water');
    expect(html).toContain('26 Dec 2026, 15:30 UTC');
    expect(html).toContain('2\u00a0d 3\u00a0h left');
    expect(html).toContain('Review purchase');
  });

  it('renders the French slip', () => {
    const html = renderToStaticMarkup(
      <OfferSlip {...propsFor({ lang: 'fr', entry: offer({ ...HELD, kind: 'put' }) })} />,
    );
    expect(html).toContain('lang="fr"');
    expect(html).toContain('Droit de livraison – Iron');
    expect(html).toContain('12,5\u00a0tonnes');
    expect(html).toContain('0,5\u00a0tonne (Water)');
    expect(html).toContain('26 déc. 2026, 15:30 UTC');
    expect(html).toContain('Vérifier la revente');
  });

  it('labels every field and names the slip', () => {
    const html = renderToString(<OfferSlip {...propsFor({ entry: offer(HELD) })} />);
    const ids = new Set(Array.from(html.matchAll(/ id="([^"]+)"/g), (match) => match[1]));
    const references = Array.from(
      html.matchAll(/ (?:for|aria-labelledby|aria-describedby)="([^"]+)"/g),
      (match) => match[1] ?? '',
    ).flatMap((value) => value.split(' '));
    expect(references.length).toBeGreaterThan(0);
    for (const reference of references) expect(ids).toContain(reference);
  });

  it('gives two slips on one page distinct identifiers', () => {
    const html = renderToString(
      <>
        <OfferSlip {...propsFor()} />
        <OfferSlip {...propsFor()} />
      </>,
    );
    const ids = Array.from(html.matchAll(/ id="([^"]+)"/g), (match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('does not call onReview while rendering', () => {
    const onReview = vi.fn();
    renderToString(<OfferSlip {...propsFor({ entry: offer(HELD), onReview })} />);
    expect(onReview).not.toHaveBeenCalled();
  });
});
