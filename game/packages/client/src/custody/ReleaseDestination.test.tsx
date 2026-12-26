/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  EMPTY_TRACK,
  ReleaseDestination,
  buildOptions,
  cleanName,
  confirmChoice,
  detentAngle,
  formatRemaining,
  formatUnlockTime,
  isUnlocked,
  judgeDestination,
  settleDestination,
  shortCodes,
  trackChoice,
} from './ReleaseDestination';
import type { DestinationInput, ReleaseDestinationProps } from './ReleaseDestination';

const UNLOCK = Date.UTC(2027, 0, 5, 14, 3, 7);

const OPEN: DestinationInput = {
  owner: { id: 'owner', name: 'Asha' },
  recipients: [
    { id: 'r1', name: 'Vega', available: true },
    { id: 'r2', name: 'Orion', available: false, reason: 'Registry suspended' },
  ],
  nowMs: UNLOCK,
  unlockMs: UNLOCK,
  value: 'owner',
};

const LOCKED: DestinationInput = { ...OPEN, nowMs: UNLOCK - 1 };

describe('isUnlocked', () => {
  it('opens exactly at the unlock instant', () => {
    expect(isUnlocked(UNLOCK - 1, UNLOCK)).toBe(false);
    expect(isUnlocked(UNLOCK, UNLOCK)).toBe(true);
  });

  it('stays closed when a clock is unusable', () => {
    expect(isUnlocked(Number.NaN, UNLOCK)).toBe(false);
    expect(isUnlocked(UNLOCK, Number.NaN)).toBe(false);
    expect(isUnlocked(Number.POSITIVE_INFINITY, UNLOCK)).toBe(false);
  });
});

describe('buildOptions', () => {
  it('locks every recipient but never the owner before the unlock', () => {
    expect(buildOptions(LOCKED).map(({ id, block }) => [id, block])).toEqual([
      ['owner', null],
      ['r1', 'locked'],
      ['r2', 'locked'],
    ]);
  });

  it('keeps unavailable recipients blocked, with their reason, after the unlock', () => {
    expect(buildOptions(OPEN).map(({ id, block, reason }) => [id, block, reason])).toEqual([
      ['owner', null, null],
      ['r1', null, null],
      ['r2', 'unavailable', 'Registry suspended'],
    ]);
  });

  it('offers the owner alone when there is no recipient', () => {
    expect(buildOptions({ ...OPEN, recipients: [] }).map(({ id }) => id)).toEqual(['owner']);
  });

  it('ignores blank ids and the owner, and merges repeats as unavailable', () => {
    const options = buildOptions({
      ...OPEN,
      recipients: [
        { id: '', name: 'Blank', available: true },
        { id: 'owner', name: 'Impostor', available: true },
        { id: 'r1', name: 'Vega', available: true },
        { id: 'r1', name: 'Vega', available: false },
      ],
    });
    expect(options.map(({ id, name, block }) => [id, name, block])).toEqual([
      ['owner', 'Asha', null],
      ['r1', 'Vega', 'unavailable'],
    ]);
  });
});

describe('judgeDestination and settleDestination', () => {
  it.each([
    ['nothing', { ...OPEN, value: '' }, { kind: 'none' }, ''],
    ['the owner while locked', LOCKED, { kind: 'owner' }, 'owner'],
    ['an available recipient', { ...OPEN, value: 'r1' }, { kind: 'recipient' }, 'r1'],
    ['a locked recipient', { ...LOCKED, value: 'r1' }, { kind: 'lapsed', cause: 'locked' }, ''],
    ['an unavailable recipient', { ...OPEN, value: 'r2' }, { kind: 'lapsed', cause: 'unavailable' }, ''],
    ['a missing recipient', { ...OPEN, value: 'gone' }, { kind: 'lapsed', cause: 'missing' }, ''],
  ])('handles %s', (_label, input, verdict, kept) => {
    expect(judgeDestination(input)).toEqual(verdict);
    expect(settleDestination(input)).toBe(kept);
  });
});

describe('trackChoice', () => {
  const chosen: DestinationInput = { ...OPEN, value: 'r1' };
  const removed: DestinationInput = { ...chosen, recipients: [] };

  it('returns the same reference once settled', () => {
    for (const input of [OPEN, LOCKED, chosen, removed, { ...OPEN, value: '' }]) {
      const track = trackChoice(EMPTY_TRACK, input);
      expect(trackChoice(track, input)).toBe(track);
    }
  });

  it('does not revive a locked choice when the lock opens', () => {
    const lapsed = trackChoice(EMPTY_TRACK, { ...LOCKED, value: 'r1' });
    expect(lapsed.lapse).toBe('locked');
    expect(trackChoice(lapsed, chosen).lapse).toBe('locked');
  });

  it('remembers the name of a removed choice and does not revive it on return', () => {
    const lapsed = trackChoice(trackChoice(EMPTY_TRACK, chosen), removed);
    expect(lapsed).toEqual({ id: 'r1', name: 'Vega', lapse: 'missing' });
    expect(trackChoice(lapsed, chosen).lapse).toBe('missing');
  });

  it('keeps the explanation when the parent clears the lapsed value', () => {
    const valid = trackChoice(EMPTY_TRACK, chosen);
    const cleared: DestinationInput = { ...removed, value: '' };
    const afterLapse = trackChoice(trackChoice(valid, removed), cleared);
    const inOneStep = trackChoice(valid, cleared);
    expect(afterLapse).toEqual({ id: 'r1', name: 'Vega', lapse: 'missing' });
    expect(inOneStep).toEqual(afterLapse);
  });

  it('forgets a valid choice that the parent clears', () => {
    const valid = trackChoice(EMPTY_TRACK, chosen);
    expect(trackChoice(valid, { ...OPEN, value: '' })).toBe(EMPTY_TRACK);
  });

  it('drops the lapse once another account is chosen', () => {
    const lapsed = trackChoice(EMPTY_TRACK, removed);
    expect(trackChoice(lapsed, OPEN)).toEqual({ id: 'owner', name: 'Asha', lapse: null });
  });

  it('accepts a revived account only after an explicit choice', () => {
    const lapsed = trackChoice(EMPTY_TRACK, { ...LOCKED, value: 'r1' });
    expect(confirmChoice(lapsed, 'owner')).toBe(lapsed);
    expect(trackChoice(confirmChoice(lapsed, 'r1'), chosen).lapse).toBeNull();
    expect(trackChoice(confirmChoice(lapsed, 'r1'), LOCKED).id).toBe('owner');
  });

  it('lapses again if the confirmed account is still blocked', () => {
    const blocked: DestinationInput = { ...LOCKED, value: 'r1' };
    const lapsed = trackChoice(EMPTY_TRACK, blocked);
    expect(trackChoice(confirmChoice(lapsed, 'r1'), blocked).lapse).toBe('locked');
  });
});

describe('shortCodes', () => {
  const ids = Array.from({ length: 5000 }, (_, index) => `player-${index}`);

  it('gives every id its own short code', () => {
    const codes = shortCodes(ids);
    expect(codes.size).toBe(ids.length);
    expect(new Set(codes.values()).size).toBe(ids.length);
    for (const code of codes.values()) {
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4,7}(-\d+)?$/);
    }
  });

  it('does not depend on order or repetition', () => {
    const forward = shortCodes(ids);
    const backward = shortCodes([...ids, ...ids].reverse());
    expect(ids.every((id) => forward.get(id) === backward.get(id))).toBe(true);
  });
});

describe('presentation helpers', () => {
  it('removes characters that could disturb the surrounding text', () => {
    expect(cleanName(' A\u202Eb\u2069\n\tc ')).toBe('Ab c');
    expect(cleanName('\u2066\u0000')).toBe('');
    expect(cleanName('نجمة')).toBe('نجمة');
  });

  it('formats the unlock time in UTC without announcing it early', () => {
    expect(formatUnlockTime(UNLOCK)).toBe('2027-01-05 14:03:07 UTC');
    expect(formatUnlockTime(UNLOCK + 1)).toBe('2027-01-05 14:03:08 UTC');
    expect(formatUnlockTime(Number.NaN)).toBeNull();
    expect(formatUnlockTime(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('formats the remaining time, never showing zero while locked', () => {
    expect(formatRemaining(93_784_000, 'en')).toBe('1 d 02:03:04');
    expect(formatRemaining(93_784_000, 'fr')).toBe('1 j 02:03:04');
    expect(formatRemaining(1, 'en')).toBe('00:00:01');
    expect(formatRemaining(-5000, 'en')).toBe('00:00:00');
  });

  it('keeps the owner detent fixed and the others within the sweep', () => {
    for (const count of [1, 2, 7, 40]) expect(detentAngle(0, count)).toBe(-135);
    expect(detentAngle(1, 2)).toBe(-90);
    expect(detentAngle(39, 40)).toBeCloseTo(135);
    expect(detentAngle(-1, 4)).toBe(-180);
  });
});

describe('ReleaseDestination markup', () => {
  function render(props: Partial<ReleaseDestinationProps> = {}) {
    const onChange = vi.fn<(id: string) => void>();
    const html = renderToStaticMarkup(
      <ReleaseDestination lang="en" busy={false} {...OPEN} onChange={onChange} {...props} />,
    );
    const radios = html.match(/<input[^>]*>/g) ?? [];
    const idsWith = (attribute: string) =>
      radios
        .filter((tag) => tag.includes(` ${attribute}=""`))
        .map((tag) => /value="([^"]*)"/.exec(tag)?.[1]);
    return {
      html,
      onChange,
      count: radios.length,
      checked: idsWith('checked'),
      disabled: idsWith('disabled'),
    };
  }

  it('renders one native radio per account in a labelled group', () => {
    const view = render();
    expect(view.count).toBe(3);
    expect(view.html).toContain('role="radiogroup"');
    expect(view.checked).toEqual(['owner']);
    expect(view.disabled).toEqual(['r2']);
    expect(view.html).toContain('Registry suspended');
  });

  it('shows the exact time and leaves only the owner enabled while locked', () => {
    const view = render({ nowMs: UNLOCK - 61_000 });
    expect(view.disabled).toEqual(['r1', 'r2']);
    expect(view.html).toContain('dateTime="2027-01-05T14:03:07.000Z"');
    expect(view.html).toContain('2027-01-05 14:03:07 UTC');
    expect(view.html).toContain('00:01:01');
  });

  it('selects nothing by default, even with a single account', () => {
    const view = render({ value: '', recipients: [] });
    expect(view.count).toBe(1);
    expect(view.checked).toEqual([]);
    expect(view.disabled).toEqual([]);
    expect(view.html).toContain('No destination selected.');
  });

  it.each([
    ['locked', { value: 'r1', nowMs: UNLOCK - 1 }],
    ['unavailable', { value: 'r2' }],
    ['missing', { value: 'gone' }],
  ])('unchecks and explains a choice that is %s', (_label, props) => {
    const view = render(props);
    expect(view.checked).toEqual([]);
    expect(view.disabled).not.toContain('owner');
    expect(view.html).toContain('Choice withdrawn:');
    expect(view.html).toContain('aria-invalid="true"');
    expect(view.onChange).not.toHaveBeenCalled();
  });

  it('disables every radio while busy without losing the selection', () => {
    const view = render({ busy: true, value: 'r1' });
    expect(view.disabled).toEqual(['owner', 'r1', 'r2']);
    expect(view.checked).toEqual(['r1']);
    expect(view.html).toContain('aria-busy="true"');
  });

  it('isolates and escapes names, and tells homonyms apart by code', () => {
    const name = `<b>${'Long'.repeat(100)}</b>`;
    const view = render({
      recipients: [
        { id: 'r1', name, available: true },
        { id: 'r2', name, available: true },
      ],
    });
    const codes = shortCodes(['owner', 'r1', 'r2']);
    expect(view.html).not.toContain('<b>');
    expect(view.html).toContain('<bdi class="desti-name">&lt;b&gt;Long');
    expect(codes.get('r1')).not.toBe(codes.get('r2'));
    expect(view.html).toContain(`#${codes.get('r1')}`);
    expect(view.html).toContain(`#${codes.get('r2')}`);
  });

  it('states in both languages that the server may refuse', () => {
    expect(render({ lang: 'en' }).html).toContain('may refuse it');
    const french = render({ lang: 'fr' }).html;
    expect(french).toContain('peut la refuser');
    expect(french).toContain('lang="fr"');
  });

  it('survives an unusable unlock time by staying locked', () => {
    const view = render({ unlockMs: Number.NaN });
    expect(view.disabled).toEqual(['r1', 'r2']);
    expect(view.html).toContain('Unlock time unknown');
  });
});
