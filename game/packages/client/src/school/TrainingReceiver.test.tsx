/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  KEYS_PER_ROW,
  NUDGE_STEP,
  NUDGE_STEP_LARGE,
  TrainingReceiver,
  VIEWPORT_MARGIN,
  blankSlotCount,
  clampPoint,
  nextKeyIndex,
  nudgeFor,
  resolveKeyIndex,
  routePanelKey,
} from './TrainingReceiver';
import type { LessonProps } from './TrainingReceiver';

const LABELS = ['Power', 'Throttle', 'Heading', 'Radar', 'Docking', 'Cargo', 'Departure'] as const;

function makeSteps(count: number, completed = 0): LessonProps['steps'] {
  return Array.from({ length: count }, (_, index) => ({
    id: `step-${index + 1}`,
    label: LABELS[index] ?? `Extra ${index + 1}`,
    done: index < completed,
  }));
}

function makeProps(overrides: Partial<LessonProps> = {}): LessonProps {
  return {
    locale: 'en',
    steps: makeSteps(7, 2),
    active: 'step-3',
    title: 'Set a heading',
    body: 'Turn the dial until the marker reaches 090.',
    status: 'Instructor on channel',
    action: 'Confirm heading',
    figure: createElement('svg', { 'data-testid': 'caller' }),
    onSelect: () => undefined,
    onAction: () => undefined,
    onClose: () => undefined,
    ...overrides,
  };
}

function render(overrides: Partial<LessonProps> = {}): string {
  return renderToStaticMarkup(createElement(TrainingReceiver, makeProps(overrides)));
}

function openingTags(markup: string, className: string): string[] {
  const tags = markup.match(/<[a-z][^>]*>/g) ?? [];
  return tags.filter((tag) => {
    const classes = /\sclass="([^"]*)"/.exec(tag)?.[1] ?? '';
    return classes.split(' ').includes(className);
  });
}

function tagAt(tags: readonly string[], index: number): string {
  const tag = tags[index];
  if (tag === undefined) throw new Error(`Missing tag at position ${index}`);
  return tag;
}

describe('clampPoint', () => {
  const panel = { width: 335, height: 500 };
  const viewport = { width: 1280, height: 800 };

  it('keeps a valid position', () => {
    expect(clampPoint({ x: 200, y: 120 }, panel, viewport)).toEqual({ x: 200, y: 120 });
  });

  it('stops at the top left margin', () => {
    expect(clampPoint({ x: -40, y: -10 }, panel, viewport)).toEqual({
      x: VIEWPORT_MARGIN,
      y: VIEWPORT_MARGIN,
    });
  });

  it('stops at the bottom right margin', () => {
    expect(clampPoint({ x: 2000, y: 2000 }, panel, viewport)).toEqual({ x: 937, y: 292 });
  });

  it('rounds to whole pixels', () => {
    expect(clampPoint({ x: 100.6, y: 80.2 }, panel, viewport)).toEqual({ x: 101, y: 80 });
  });

  it('keeps the panel inside a 360 by 640 viewport', () => {
    const mobile = { width: 360, height: 640 };
    const mobilePanel = { width: 335, height: 497 };
    expect(clampPoint({ x: 300, y: 600 }, mobilePanel, mobile)).toEqual({ x: 17, y: 135 });
  });

  it('pins an oversized panel to the margin', () => {
    expect(clampPoint({ x: 90, y: 90 }, panel, { width: 320, height: 400 })).toEqual({
      x: VIEWPORT_MARGIN,
      y: VIEWPORT_MARGIN,
    });
  });

  it('accepts a custom margin', () => {
    expect(clampPoint({ x: 0, y: 0 }, panel, viewport, 20)).toEqual({ x: 20, y: 20 });
  });
});

describe('nextKeyIndex', () => {
  it.each([
    ['ArrowRight', 2, 3],
    ['ArrowDown', 2, 3],
    ['ArrowLeft', 2, 1],
    ['ArrowUp', 2, 1],
    ['Home', 4, 0],
    ['End', 1, 6],
    ['ArrowRight', 6, 0],
    ['ArrowLeft', 0, 6],
  ])('moves with %s from %i to %i', (key, current, expected) => {
    expect(nextKeyIndex(key, current, 7)).toBe(expected);
  });

  it('ignores keys without a navigation role', () => {
    expect(nextKeyIndex('Enter', 0, 7)).toBeNull();
    expect(nextKeyIndex('a', 0, 7)).toBeNull();
  });

  it('returns null for an empty strip', () => {
    expect(nextKeyIndex('Home', -1, 0)).toBeNull();
  });

  it('stays in place with a single key', () => {
    expect(nextKeyIndex('ArrowRight', 0, 1)).toBe(0);
    expect(nextKeyIndex('ArrowLeft', 0, 1)).toBe(0);
  });
});

describe('resolveKeyIndex', () => {
  const steps = makeSteps(7);

  it('prefers the focused key', () => {
    expect(resolveKeyIndex(steps, 'step-6', 'step-2')).toBe(5);
  });

  it('uses the active lesson without focus', () => {
    expect(resolveKeyIndex(steps, null, 'step-2')).toBe(1);
  });

  it('uses the active lesson when the focused key was removed', () => {
    expect(resolveKeyIndex(steps, 'removed', 'step-2')).toBe(1);
  });

  it('uses the first key when the active lesson is unknown', () => {
    expect(resolveKeyIndex(steps, null, 'unknown')).toBe(0);
  });

  it('reports an empty strip', () => {
    expect(resolveKeyIndex([], null, 'step-1')).toBe(-1);
  });
});

describe('blankSlotCount', () => {
  it.each([
    [0, 7],
    [1, 6],
    [6, 1],
    [7, 0],
    [8, 6],
    [14, 0],
  ])('completes a strip of %i keys with %i plates', (count, expected) => {
    expect(blankSlotCount(count)).toBe(expected);
  });
});

describe('nudgeFor', () => {
  it('maps arrows to a standard step', () => {
    expect(nudgeFor('ArrowLeft', false)).toEqual({ x: -NUDGE_STEP, y: 0 });
    expect(nudgeFor('ArrowRight', false)).toEqual({ x: NUDGE_STEP, y: 0 });
    expect(nudgeFor('ArrowUp', false)).toEqual({ x: 0, y: -NUDGE_STEP });
    expect(nudgeFor('ArrowDown', false)).toEqual({ x: 0, y: NUDGE_STEP });
  });

  it('uses a larger step on request', () => {
    expect(nudgeFor('ArrowRight', true)).toEqual({ x: NUDGE_STEP_LARGE, y: 0 });
  });

  it('ignores other keys', () => {
    expect(nudgeFor('Home', false)).toBeNull();
  });
});

describe('routePanelKey', () => {
  it('closes with Escape from the panel and its controls', () => {
    expect(routePanelKey('Escape', false)).toBe('close');
    expect(routePanelKey('Escape', true)).toBe('close');
  });

  it('contains activation keys used on a control', () => {
    expect(routePanelKey('Enter', true)).toBe('contain');
    expect(routePanelKey(' ', true)).toBe('contain');
  });

  it('leaves game keys available when the panel itself has focus', () => {
    expect(routePanelKey(' ', false)).toBe('pass');
    expect(routePanelKey('ArrowLeft', false)).toBe('pass');
    expect(routePanelKey('w', true)).toBe('pass');
  });
});

describe('TrainingReceiver markup', () => {
  it('renders a labelled dialog without a modal claim', () => {
    const markup = render();
    const root = tagAt(openingTags(markup, 'flight-school'), 0);
    expect(root).toContain('role="dialog"');
    expect(root).toContain('aria-label="Training receiver"');
    expect(root).toContain('tabindex="-1"');
    expect(markup).not.toContain('aria-modal');
  });

  it('starts docked on the right without inline coordinates', () => {
    const root = tagAt(openingTags(render(), 'flight-school'), 0);
    expect(root).toContain('data-dock="right"');
    expect(root).toContain('data-dragging="false"');
    expect(root).not.toContain('style=');
  });

  it('reports the current dock through pressed states', () => {
    const controls = openingTags(render(), 'flight-school-control');
    const left = controls.find((tag) => tag.includes('aria-label="Dock left"'));
    const right = controls.find((tag) => tag.includes('aria-label="Dock right"'));
    expect(left).toContain('aria-pressed="false"');
    expect(right).toContain('aria-pressed="true"');
  });

  it('exposes a close button and its shortcut', () => {
    const close = tagAt(openingTags(render(), 'flight-school-close'), 0);
    expect(close).toContain('aria-label="Close receiver"');
    expect(close).toContain('aria-keyshortcuts="Escape"');
  });

  it('provides a keyboard control for moving the panel', () => {
    const grip = tagAt(openingTags(render(), 'flight-school-grip'), 0);
    expect(grip).toContain('aria-label="Move receiver with arrow keys"');
  });

  it('gives every button an explicit type', () => {
    const buttons = render().match(/<button[^>]*>/g) ?? [];
    expect(buttons).toHaveLength(12);
    expect(buttons.every((tag) => tag.includes('type="button"'))).toBe(true);
  });

  it('renders seven lesson keys in a labelled toolbar', () => {
    const markup = render();
    const strip = tagAt(openingTags(markup, 'flight-school-strip'), 0);
    expect(strip).toContain('role="toolbar"');
    expect(strip).toContain('aria-label="Lesson keys"');
    expect(openingTags(markup, 'flight-school-key')).toHaveLength(KEYS_PER_ROW);
    expect(openingTags(markup, 'flight-school-blank')).toHaveLength(0);
  });

  it('puts only the active key in the tab order', () => {
    const keys = openingTags(render(), 'flight-school-key');
    expect(keys.filter((tag) => tag.includes('tabindex="0"'))).toHaveLength(1);
    expect(tagAt(keys, 2)).toContain('tabindex="0"');
    expect(tagAt(keys, 2)).toContain('aria-current="step"');
    expect(keys.filter((tag) => tag.includes('aria-current'))).toHaveLength(1);
  });

  it('includes position, lesson and completion in key names', () => {
    const keys = openingTags(render(), 'flight-school-key');
    expect(tagAt(keys, 0)).toContain('aria-label="Lesson 1, Power, completed"');
    expect(tagAt(keys, 2)).toContain('aria-label="Lesson 3, Heading"');
  });

  it('keeps the strip reachable when the active lesson is unknown', () => {
    const keys = openingTags(render({ active: 'unknown' }), 'flight-school-key');
    expect(tagAt(keys, 0)).toContain('tabindex="0"');
    expect(keys.some((tag) => tag.includes('aria-current'))).toBe(false);
  });

  it('fills missing positions with hidden blanking plates', () => {
    const markup = render({ steps: makeSteps(4), active: 'step-1' });
    const blanks = openingTags(markup, 'flight-school-blank');
    expect(openingTags(markup, 'flight-school-key')).toHaveLength(4);
    expect(blanks).toHaveLength(3);
    expect(blanks.every((tag) => tag.includes('aria-hidden="true"'))).toBe(true);
  });

  it('renders every lesson when the list exceeds seven', () => {
    const markup = render({ steps: makeSteps(9) });
    expect(openingTags(markup, 'flight-school-key')).toHaveLength(9);
    expect(openingTags(markup, 'flight-school-blank')).toHaveLength(5);
  });

  it('supports an empty lesson list', () => {
    const markup = render({ steps: [], active: '' });
    expect(openingTags(markup, 'flight-school-key')).toHaveLength(0);
    expect(openingTags(markup, 'flight-school-blank')).toHaveLength(KEYS_PER_ROW);
    expect(markup).toContain('0 of 0 complete');
  });

  it('maps lesson states to bulbs', () => {
    const bulbs = openingTags(render(), 'flight-school-bulb');
    const states = bulbs.map((tag) => /data-state="([^"]*)"/.exec(tag)?.[1]);
    expect(states).toEqual(['done', 'done', 'active', 'idle', 'idle', 'idle', 'idle']);
  });

  it('shows progress and the active lesson label', () => {
    const markup = render();
    expect(markup).toContain('2 of 7 complete');
    expect(markup).toMatch(/class="flight-school-readout-label"[^>]*>Heading</);
  });

  it('places the caller figure in the labelled display', () => {
    const markup = render();
    const display = tagAt(openingTags(markup, 'flight-school-display'), 0);
    expect(display).toContain('aria-label="Caller display"');
    expect(markup).toMatch(/<figure[^>]*><svg data-testid="caller"><\/svg><\/figure>/);
  });

  it('announces the status text', () => {
    expect(render()).toMatch(/<p[^>]*role="status"[^>]*>Instructor on channel<\/p>/);
  });

  it('links the scrollable lesson to its heading', () => {
    const markup = render();
    const lesson = tagAt(openingTags(markup, 'flight-school-lesson'), 0);
    const title = tagAt(openingTags(markup, 'flight-school-title'), 0);
    const reference = /aria-labelledby="([^"]+)"/.exec(lesson)?.[1];
    expect(reference).toBeDefined();
    expect(/\sid="([^"]+)"/.exec(title)?.[1]).toBe(reference);
    expect(lesson).toContain('tabindex="0"');
  });

  it('renders the action label', () => {
    expect(render()).toMatch(/class="flight-school-action"[^>]*>Confirm heading</);
  });

  it('omits the action button when its label is blank', () => {
    const markup = render({ action: '  ' });
    expect(openingTags(markup, 'flight-school-action')).toHaveLength(0);
    expect(openingTags(markup, 'flight-school-footer')).toHaveLength(0);
  });

  it('escapes lesson text', () => {
    const markup = render({ body: '<script>alert(1)</script>' });
    expect(markup).not.toContain('<script>');
    expect(markup).toContain('&lt;script&gt;');
  });

  it('renders French interface text', () => {
    const markup = render({ locale: 'fr' });
    const root = tagAt(openingTags(markup, 'flight-school'), 0);
    const keys = openingTags(markup, 'flight-school-key');
    expect(root).toContain('lang="fr"');
    expect(root).toContain('aria-label="Récepteur de formation"');
    expect(markup).toContain('École de vol');
    expect(markup).toContain('aria-label="Fermer le récepteur"');
    expect(markup).toContain('2 sur 7 terminées');
    expect(tagAt(keys, 0)).toContain('aria-label="Leçon 1, Power, terminée"');
  });

  it('does not call handlers while rendering', () => {
    const onSelect = vi.fn();
    const onAction = vi.fn();
    const onClose = vi.fn();
    render({ onSelect, onAction, onClose });
    expect(onSelect).not.toHaveBeenCalled();
    expect(onAction).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('produces identical markup for identical props', () => {
    expect(render()).toBe(render());
  });
});

import { openSide } from './TrainingReceiver.tsx';
describe('desk clearance', () => {
  const desk = { left: 165, right: 1340, top: 50, bottom: 790 },
    room = { left: 0, right: 335, top: 150, bottom: 692 };
  it('keeps the first officer’s desk and standing preference when possible', () => {
    expect(openSide('right', room, desk, [])).toBe('right');
    expect(openSide('left', room, desk, [{ ...desk, top: 730 }])).toBe('left');
  });
  it('keeps the current planet report or engineering panel in view', () => {
    const report = { ...desk, left: 1020 },
      hull = { ...desk, right: 535 };
    expect(openSide('right', room, desk, [report])).toBe('left');
    expect(openSide('left', room, desk, [hull])).toBe('right');
    expect(openSide('left', room, desk, [hull, { ...report, bottom: 405 }])).toBe('right');
  });
});
