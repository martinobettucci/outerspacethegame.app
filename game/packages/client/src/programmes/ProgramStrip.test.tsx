/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/** @verifies docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import { Children, isValidElement } from 'react';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { Square } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  ActionKey,
  ProgramStrip,
  StopConfirm,
  canStop,
  confirmationHolds,
  handleEscape,
  legMark,
  punchRow,
  resolveCursor,
  swallowHeldEnter,
  tapeWindow,
} from './ProgramStrip';
import type { ActionKeyProps, LegMark, ProgramStripProps } from './ProgramStrip';

const STEPS: ProgramStripProps['steps'] = [
  { name: 'Load ore', description: 'Take 40 tonnes at dock 3' },
  { name: 'Cross the belt', description: 'Hold 0.4 g for six hours' },
  { name: 'Deliver ore', description: 'Unload at Meridian yard' },
];

const STATES: readonly ProgramStripProps['state'][] = ['off', 'ready', 'active', 'blocked', 'stopped'];

function makeProps(overrides: Partial<ProgramStripProps> = {}): ProgramStripProps {
  return {
    name: 'Belt run',
    locale: 'en',
    state: 'active',
    leg: 1,
    steps: STEPS,
    deadline: 'Day 14, 06.00',
    reason: null,
    onEdit: () => undefined,
    onStop: () => undefined,
    onReview: () => undefined,
    busy: false,
    ...overrides,
  };
}

function render(overrides: Partial<ProgramStripProps> = {}): string {
  return renderToStaticMarkup(<ProgramStrip {...makeProps(overrides)} />);
}

function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buttonAttributes(html: string, label: string): string {
  for (const match of html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/gs)) {
    if (plainText(match[2] ?? '') === label) return match[1] ?? '';
  }
  throw new Error(`Button not found ${label}`);
}

function readout(html: string): string {
  const match = /<div class="tape-pilot__readout"[^>]*>(.*?)<\/div>/s.exec(html);
  if (!match) throw new Error('Readout not found');
  return plainText(match[1] ?? '');
}

function countOf(html: string, fragment: string): number {
  return html.split(fragment).length - 1;
}

function findKeys(node: ReactNode): ReactElement<ActionKeyProps>[] {
  const found: ReactElement<ActionKeyProps>[] = [];
  for (const child of Children.toArray(node) as unknown[]) {
    if (!isValidElement<ActionKeyProps & { children?: ReactNode }>(child)) continue;
    if (child.type === ActionKey) found.push(child);
    found.push(...findKeys(child.props.children));
  }
  return found;
}

describe('resolveCursor', () => {
  it.each([
    [0, 3, 0],
    [2, 3, 2],
    [3, 3, 3],
    [9, 3, 3],
    [-4, 3, 0],
    [1.9, 3, 1],
    [Number.NaN, 3, 0],
    [Number.POSITIVE_INFINITY, 3, 0],
    [2, 0, 0],
  ])('reads leg %s of %s as %s', (leg, total, expected) => {
    expect(resolveCursor(leg, total)).toBe(expected);
  });
});

describe('legMark', () => {
  const currentMarks: readonly [ProgramStripProps['state'], LegMark][] = [
    ['off', 'pending'],
    ['ready', 'next'],
    ['active', 'running'],
    ['blocked', 'blocked'],
    ['stopped', 'halted'],
  ];

  it.each(currentMarks)('marks the current leg in state %s as %s', (state, expected) => {
    expect(legMark(1, 1, state)).toBe(expected);
  });

  it.each(STATES)('keeps past and future legs stable in state %s', (state) => {
    expect(legMark(0, 1, state)).toBe('done');
    expect(legMark(2, 1, state)).toBe('pending');
  });
});

describe('tapeWindow', () => {
  it('returns no frame for an empty programme', () => {
    expect(tapeWindow(0, 0)).toEqual([]);
  });

  it('returns every leg of a short programme', () => {
    expect(tapeWindow(3, 2)).toEqual([0, 1, 2]);
  });

  it('centres the current leg', () => {
    expect(tapeWindow(12, 6)).toEqual([4, 5, 6, 7, 8]);
  });

  it('stays inside both ends', () => {
    expect(tapeWindow(12, 0)).toEqual([0, 1, 2, 3, 4]);
    expect(tapeWindow(12, 11)).toEqual([7, 8, 9, 10, 11]);
  });

  it('shows the last legs once the programme is complete', () => {
    expect(tapeWindow(12, 12)).toEqual([7, 8, 9, 10, 11]);
  });
});

describe('punchRow', () => {
  it('encodes the leg number with the high bit first', () => {
    expect(punchRow(5)).toEqual([false, false, false, true, false, true]);
  });

  it('keeps the low six bits of large numbers', () => {
    expect(punchRow(64 + 5)).toEqual(punchRow(5));
  });
});

describe('stop rules', () => {
  it('allows a stop only for a running or blocked programme', () => {
    expect(STATES.filter(canStop)).toEqual(['active', 'blocked']);
  });

  it('holds a confirmation for the same stoppable programme', () => {
    expect(confirmationHolds('Belt run', 'Belt run', 'active')).toBe(true);
    expect(confirmationHolds('Belt run', 'Belt run', 'blocked')).toBe(true);
  });

  it('drops a confirmation after a name or state change', () => {
    expect(confirmationHolds(null, 'Belt run', 'active')).toBe(false);
    expect(confirmationHolds('Belt run', 'Ice run', 'active')).toBe(false);
    expect(confirmationHolds('Belt run', 'Belt run', 'stopped')).toBe(false);
  });

  it('supports a confirmation for an unnamed programme', () => {
    expect(confirmationHolds('', '', 'active')).toBe(true);
  });
});

describe('keyboard helpers', () => {
  function escapeEvent(key: string) {
    return { key, preventDefault: vi.fn(), stopPropagation: vi.fn() };
  }

  it('cancels an open confirmation with Escape and consumes the event', () => {
    const event = escapeEvent('Escape');
    const cancel = vi.fn();
    handleEscape(event, true, cancel);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(event.stopPropagation).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Escape', false],
    ['Enter', true],
  ])('leaves %s to the host when open is %s', (key, open) => {
    const event = escapeEvent(key);
    const cancel = vi.fn();
    handleEscape(event, open, cancel);
    expect(cancel).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(event.stopPropagation).not.toHaveBeenCalled();
  });

  it.each([
    ['Enter', true, 1],
    ['Enter', false, 0],
    ['Tab', true, 0],
  ])('handles %s with repeat %s', (key, repeat, calls) => {
    const preventDefault = vi.fn();
    swallowHeldEnter({ key, repeat, preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(calls);
  });
});

describe('ActionKey', () => {
  function keyProps(inert: boolean, onPress: () => void): ComponentProps<'button'> {
    return ActionKey({ label: 'Stop', icon: Square, tone: 'red', inert, onPress }).props;
  }

  it('forwards the press handler when available', () => {
    const onPress = vi.fn();
    const props = keyProps(false, onPress);
    expect(props.onClick).toBe(onPress);
    expect(props['aria-disabled']).toBeUndefined();
    expect(props.type).toBe('button');
  });

  it('removes the press handler and stays focusable when inert', () => {
    const props = keyProps(true, vi.fn());
    expect(props.onClick).toBeUndefined();
    expect(props['aria-disabled']).toBe(true);
    expect(props.disabled).toBeUndefined();
  });
});

describe('StopConfirm', () => {
  function setup(busy: boolean) {
    const onKeep = vi.fn();
    const onConfirm = vi.fn();
    const element = StopConfirm({
      locale: 'en',
      busy,
      questionId: 'question',
      onKeep,
      onConfirm,
      onFocusWithin: vi.fn(),
    });
    const [keep, confirm, ...rest] = findKeys(element);
    if (!keep || !confirm) throw new Error('Confirmation keys not found');
    return { element, keep, confirm, rest, onKeep, onConfirm };
  }

  it('offers the safe key first and wires each key to its own action', () => {
    const { keep, confirm, rest, onKeep, onConfirm } = setup(false);
    expect(rest).toHaveLength(0);
    expect(keep.props.label).toBe('Keep programme');
    expect(confirm.props.label).toBe('Confirm stop');

    keep.props.onPress();
    expect(onKeep).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    confirm.props.onPress();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('blocks only the confirm key while busy', () => {
    const { keep, confirm } = setup(true);
    expect(keep.props.inert).toBe(false);
    expect(confirm.props.inert).toBe(true);
  });

  it('labels the group with its question', () => {
    const html = renderToStaticMarkup(setup(false).element);
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-labelledby="question"');
    expect(html).toContain('id="question"');
    expect(plainText(html)).toContain('Stop the programme now?');
  });
});

describe('ProgramStrip readout', () => {
  it('reports state, position and current leg', () => {
    expect(readout(render())).toBe('Running Leg 2 of 3 Cross the belt');
  });

  it('reports the same facts in French', () => {
    const html = render({ locale: 'fr' });
    expect(html).toContain('lang="fr"');
    expect(readout(html)).toBe('En cours Étape 2 sur 3 Cross the belt');
  });

  it('reports a supplied reason in the live region', () => {
    const html = render({ state: 'blocked', reason: 'Dock 3 is closed' });
    expect(readout(html)).toBe('Blocked Leg 2 of 3 Cross the belt Reason Dock 3 is closed');
  });

  it.each([null, '', '   '])('explains a missing block reason for %j', (reason) => {
    expect(readout(render({ state: 'blocked', reason }))).toContain('No reason supplied');
  });

  it('omits an empty reason in other states', () => {
    expect(readout(render({ state: 'stopped' }))).not.toContain('Reason');
  });

  it('reports loaded legs while off', () => {
    expect(readout(render({ state: 'off', leg: 0 }))).toBe('Off 3 legs loaded');
  });

  it('reports a complete programme', () => {
    expect(readout(render({ leg: 3 }))).toBe('Running All 3 legs complete');
  });

  it('uses singular wording for one leg', () => {
    const steps = STEPS.slice(0, 1);
    expect(readout(render({ steps, leg: 1 }))).toContain('1 leg complete');
    expect(readout(render({ steps, leg: 1, locale: 'fr' }))).toContain('1 étape terminée');
    expect(readout(render({ steps, leg: 0, state: 'off' }))).toContain('1 leg loaded');
  });

  it('handles an empty programme', () => {
    const html = render({ steps: [], leg: 4 });
    expect(readout(html)).toBe('Running No leg loaded');
    expect(html).not.toContain('class="tape-pilot__frame"');
    expect(html).not.toContain('<ol');
  });

  it('keeps the deadline outside the live region', () => {
    const html = render();
    expect(plainText(html)).toContain('Deadline Day 14, 06.00');
    expect(readout(html)).not.toContain('Day 14');
  });

  it('reports a missing deadline', () => {
    expect(plainText(render({ deadline: null }))).toContain('No deadline');
    expect(plainText(render({ deadline: null, locale: 'fr' }))).toContain('Sans échéance');
  });
});

describe('ProgramStrip details', () => {
  it('starts closed with a linked disclosure', () => {
    const html = render();
    const attributes = buttonAttributes(html, 'Programme details');
    const controlled = /aria-controls="([^"]+)"/.exec(attributes)?.[1];
    expect(controlled).toBeDefined();
    expect(attributes).toContain('aria-expanded="false"');
    expect(html).toMatch(/class="tape-pilot__details"[^>]*hidden=""/);
    expect(html).toContain(`id="${controlled ?? ''}"`);
  });

  it('contains every description and one current step', () => {
    const html = render();
    for (const step of STEPS) expect(html).toContain(step.description);
    expect(countOf(html, 'aria-current="step"')).toBe(1);
  });

  it.each([
    ['off', 1],
    ['active', 3],
  ] as const)('has no current step in state %s at leg %s', (state, leg) => {
    expect(render({ state, leg })).not.toContain('aria-current');
  });

  it('names a blank leg', () => {
    const html = render({ steps: [{ name: ' ', description: '' }], leg: 0 });
    expect(readout(html)).toContain('Unnamed leg');
    expect(html).not.toContain('tape-pilot__item-text');
  });
});

describe('ProgramStrip controls', () => {
  it('enables all keys for a running programme', () => {
    const html = render();
    for (const label of ['Edit', 'Review', 'Stop']) {
      expect(buttonAttributes(html, label)).not.toContain('aria-disabled');
    }
    expect(plainText(html)).toContain('Stop asks for confirmation');
  });

  it.each(['off', 'ready', 'stopped'] as const)('makes Stop inert in state %s', (state) => {
    const html = render({ state });
    expect(buttonAttributes(html, 'Stop')).toContain('aria-disabled="true"');
    expect(buttonAttributes(html, 'Edit')).not.toContain('aria-disabled');
    expect(plainText(html)).toContain('No running programme to stop');
  });

  it('makes command keys inert while busy and leaves details available', () => {
    const html = render({ busy: true });
    for (const label of ['Edit', 'Review', 'Stop']) {
      const attributes = buttonAttributes(html, label);
      expect(attributes).toContain('aria-disabled="true"');
      expect(attributes).toContain('aria-describedby=');
    }
    expect(buttonAttributes(html, 'Programme details')).not.toContain('aria-disabled');
    expect(plainText(html)).toContain('Order in transmission');
  });

  it('renders French key labels', () => {
    const html = render({ locale: 'fr' });
    for (const label of ['Modifier', 'Vérifier', 'Arrêter', 'Détail du programme']) {
      expect(() => buttonAttributes(html, label)).not.toThrow();
    }
  });

  it('starts without a confirmation, a callback or a focus request', () => {
    const onEdit = vi.fn();
    const onStop = vi.fn();
    const onReview = vi.fn();
    const html = render({ onEdit, onStop, onReview });
    expect(html).not.toContain('Confirm stop');
    expect(html.toLowerCase()).not.toContain('autofocus');
    expect(onEdit).not.toHaveBeenCalled();
    expect(onStop).not.toHaveBeenCalled();
    expect(onReview).not.toHaveBeenCalled();
  });

  it('presents the rocker as a hidden indicator', () => {
    expect(render()).toMatch(/<span class="tape-pilot__rocker" aria-hidden="true">/);
  });
});

describe('ProgramStrip structure', () => {
  it('labels the section with the programme name', () => {
    const html = render();
    const labelledBy = /<section[^>]*aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(labelledBy).toBeDefined();
    expect(html).toContain(`<h3 id="${labelledBy ?? ''}" class="tape-pilot__title">Belt run</h3>`);
  });

  it('keeps long names complete and escapes markup', () => {
    const longName = 'Meridian'.repeat(50);
    expect(render({ name: longName })).toContain(longName);
    expect(render({ name: '<b>Ore</b>' })).toContain('&lt;b&gt;Ore&lt;/b&gt;');
  });

  it('names an unnamed programme', () => {
    expect(plainText(render({ name: '  ' }))).toContain('Unnamed programme');
  });

  it('limits the tape to five frames with one running leg', () => {
    const steps = Array.from({ length: 12 }, (_, index) => ({
      name: `Leg name ${index + 1}`,
      description: `Description ${index + 1}`,
    }));
    const html = render({ steps, leg: 6 });
    expect(countOf(html, 'class="tape-pilot__frame"')).toBe(5);
    expect(countOf(html, 'class="tape-pilot__frame" data-mark="running"')).toBe(1);
    expect(countOf(html, 'class="tape-pilot__item"')).toBe(12);
  });

  it('places the picture before the header', () => {
    const html = render({ picture: <img src="ship.png" alt="Freighter" /> });
    expect(html).toContain('alt="Freighter"');
    expect(html.indexOf('tape-pilot__picture')).toBeLessThan(html.indexOf('tape-pilot__header'));
  });

  it.each([undefined, null, false])('omits the slot for picture %s', (picture) => {
    expect(render({ picture })).not.toContain('tape-pilot__picture');
  });

  it('gives two strips separate identifiers', () => {
    const html = renderToStaticMarkup(
      <>
        <ProgramStrip {...makeProps()} />
        <ProgramStrip {...makeProps({ name: 'Ice run' })} />
      </>,
    );
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(STATES)('renders identical markup for identical props in state %s', (state) => {
    const html = render({ state });
    expect(html).toContain(`data-state="${state}"`);
    expect(render({ state })).toBe(html);
  });
});
