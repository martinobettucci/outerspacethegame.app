/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @verifies docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @verifies docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DESIGN_SYSTEM_APP.md §14.121 | docs/MANUAL_PLAN.md §10.102 */
/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
// @vitest-environment node
import { isValidElement, useState } from 'react';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { acceptReading, forgetClock } from '../hooks/devClock';
import { CustodyArchive } from './CustodyArchive';
import type { CustodyArchiveProps, CustodyEntry, CustodyKind, CustodyPhase } from './CustodyArchive';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 24, 12, 0);
const ID = '7f3a91c2-5b1e-4f0a-9d77-secret000001';
const OTHER_ID = 'b04d22e8-1c9f-4a63-8e10-secret000002';
const NBSP = '\u00a0';

const PHASES: readonly CustodyPhase[] = [
  'packing',
  'sealed',
  'released',
  'interrupted',
  'lost',
  'conquered',
];

const KINDS: readonly CustodyKind[] = ['world', 'ship', 'unit', 'npc', 'article', 'card'];

const KNOWN_REASONS = [
  'damage',
  'loss',
  'combat',
  'capture',
  'expired',
  'removed',
  'missing',
  'forbidden',
  'changed',
  'destruction',
  'conquest',
];

function makeEntry(overrides: Partial<CustodyEntry> = {}): CustodyEntry {
  return {
    id: ID,
    kind: 'ship',
    label: 'Aurora',
    phase: 'sealed',
    revision: 2,
    orderedMs: NOW - 11 * DAY,
    dueMs: NOW - 10 * DAY,
    sealedMs: NOW - 10 * DAY,
    unlockMs: NOW + 50 * DAY,
    endedMs: null,
    reason: null,
    maker: { state: 'account', name: 'Nadia', own: false, shareBp: 500 },
    superseded: false,
    events: [
      { revision: 1, phase: 'packing', atMs: NOW - 11 * DAY, reason: null },
      { revision: 2, phase: 'sealed', atMs: NOW - 10 * DAY, reason: null },
    ],
    ...overrides,
  };
}

function makeProps(
  entries: readonly CustodyEntry[],
  overrides: Partial<CustodyArchiveProps> = {},
): CustodyArchiveProps {
  return {
    language: 'en',
    history: { page: 0, total: entries.length, entries, namedIn: [] },
    limit: 24,
    busy: false,
    onPage: () => undefined,
    onRelease: () => undefined,
    nowMs: NOW,
    ...overrides,
  };
}

function render(entries: readonly CustodyEntry[], overrides: Partial<CustodyArchiveProps> = {}): string {
  return renderToStaticMarkup(<CustodyArchive {...makeProps(entries, overrides)} />);
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

interface HostProps {
  readonly children?: ReactNode;
  readonly onClick?: () => void;
  readonly 'aria-disabled'?: boolean;
}

interface CapturedButton {
  readonly text: string;
  readonly disabled: boolean;
  readonly click: () => void;
}

/** Flattens a tree into text and buttons. Child components must be hook-free. */
function inspect(node: ReactNode, buttons: CapturedButton[]): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) {
    return node.map((child: ReactNode) => inspect(child, buttons)).join('');
  }
  if (!isValidElement<HostProps>(node)) return '';
  if (typeof node.type === 'function') {
    const component = node.type as (props: HostProps) => ReactNode;
    return inspect(component(node.props), buttons);
  }
  const text = inspect(node.props.children, buttons);
  if (node.type === 'button') {
    buttons.push({
      text,
      disabled: node.props['aria-disabled'] === true,
      click: () => node.props.onClick?.(),
    });
  }
  return text;
}

function buttonNamed(buttons: readonly CapturedButton[], start: string): CapturedButton {
  const button = buttons.find(({ text }) => text.startsWith(start));
  if (!button) throw new Error(`No button starting with "${start}"`);
  return button;
}

interface Step {
  readonly props: CustodyArchiveProps;
  readonly act?: (buttons: readonly CapturedButton[]) => void;
}

/**
 * Renders successive props through one component instance without a DOM. State
 * set while the harness renders is applied by React in another pass of that same
 * instance, so real click handlers and state retention are both exercised.
 */
function renderSteps(steps: readonly Step[]): string {
  function Harness() {
    const [index, setIndex] = useState(0);
    const step = steps[index];
    if (!step) throw new Error('Missing step');
    const tree = CustodyArchive(step.props);
    if (step.act) {
      const buttons: CapturedButton[] = [];
      inspect(tree, buttons);
      step.act(buttons);
    }
    if (index < steps.length - 1) setIndex(index + 1);
    return tree;
  }
  return renderToStaticMarkup(<Harness />);
}

describe('CustodyArchive rendering', () => {
  it('renders without any DOM global', () => {
    expect(typeof document).toBe('undefined');
    expect(typeof window).toBe('undefined');
    expect(render([makeEntry()])).toContain('Custody archive');
  });

  it.each(['en', 'fr'] as const)('renders every kind in every phase in %s', (language) => {
    for (const phase of PHASES) {
      const entries = KINDS.map((kind, index) =>
        makeEntry({ id: `${index}-entry-identifier`, phase, kind }),
      );
      const html = render(entries, { language });
      expect(html).toContain(`lang="${language}"`);
      expect(count(html, `ca-receipt--${phase}"`)).toBe(KINDS.length);
      expect(html).not.toContain('undefined');
    }
  });

  it('localises states', () => {
    const labels = PHASES.map((phase) => {
      const html = render([makeEntry({ phase, events: [] })], { language: 'fr' });
      return /class="ca-stamp">([^<]*)</.exec(html)?.[1];
    });
    expect(labels).toEqual(['Emballage', 'Scellé', 'Libéré', 'Interrompu', 'Perdu', 'Conquis']);
  });

  it('exposes real machine-readable instants', () => {
    const entry = makeEntry({ phase: 'released', endedMs: NOW - DAY });
    const html = render([entry]);
    for (const atMs of [entry.orderedMs, entry.dueMs, entry.sealedMs, entry.unlockMs, entry.endedMs]) {
      if (atMs === null) throw new Error('Fixture instant missing');
      expect(html).toContain(`dateTime="${new Date(atMs).toISOString()}"`);
    }
  });

  it('survives missing and out-of-range instants', () => {
    const html = render([
      makeEntry({ orderedMs: Number.NaN, dueMs: 9e15, sealedMs: null, unlockMs: null }),
    ]);
    expect(html).toContain('Not recorded');
    expect(html).toContain('Unlock date not recorded');
  });
});

describe('CustodyArchive privacy', () => {
  it('shows only the first eight characters of an identifier', () => {
    const html = render([makeEntry()]);
    expect(html).toContain('Decree no. 7f3a91c2<');
    expect(html).not.toContain(ID.slice(0, 9));
    expect(html).not.toContain('secret');
  });

  it('replaces a label that leaks the identifier', () => {
    const html = render([makeEntry({ label: `ship:${ID}` })]);
    expect(html).toContain('Unnamed ship');
    expect(html).not.toContain(ID);
  });

  it.each(['en', 'fr'] as const)('maps every known reason in %s', (language) => {
    const generic = language === 'en' ? 'Other reason on file' : 'Autre motif au dossier';
    const prefix = language === 'en' ? 'Reason:' : `Motif${NBSP}:`;
    for (const reason of KNOWN_REASONS) {
      const html = render([makeEntry({ phase: 'interrupted', reason, events: [] })], {
        language,
      });
      expect(html).toContain(prefix);
      expect(html).not.toContain(generic);
      expect(html).not.toContain(`${prefix} ${reason}<`);
    }
  });

  it.each(['warrant_internal_x9', 'constructor', '__proto__'])(
    'hides the unknown reason %s behind a generic wording',
    (reason) => {
      const html = render([
        makeEntry({
          phase: 'interrupted',
          reason,
          events: [{ revision: 3, phase: 'interrupted', atMs: NOW, reason }],
        }),
      ]);
      expect(count(html, 'Other reason on file')).toBe(2);
      expect(html).not.toContain(reason);
    },
  );
});

describe('CustodyArchive states', () => {
  it('changes the packing forecast while a transfer stays on its human calendar', () => {
    const clock = { speed: 240, base: 60, revision: 1, nowMs: NOW, wallMs: NOW - 2 * DAY, remainder: 0 };
    const packing = makeEntry({ phase: 'packing', dueMs: NOW + 4 * HOUR, sealedMs: null, unlockMs: null });
    try {
      acceptReading('owner', clock);
      const html = render([packing, makeEntry({ id: OTHER_ID })]);
      expect(html).toContain(`Seal due in 1${NBSP}h`);
      expect(html).toContain(new Date(clock.wallMs + HOUR).toISOString());
      expect(html).toContain(`Other recipients in 52${NBSP}d`);
      acceptReading('owner', { ...clock, revision: 2, speed: 0 });
      const stopped = render([packing]);
      expect(stopped).toContain('Paused');
      expect(stopped).not.toContain(new Date(packing.dueMs).toISOString());
    } finally { forgetClock(); }
  });

  it('counts down real time while packing', () => {
    const html = render([
      makeEntry({
        phase: 'packing',
        dueMs: NOW + 3 * HOUR + 20 * 60_000,
        sealedMs: null,
        unlockMs: null,
      }),
    ]);
    expect(html).toContain(`Seal due in 3${NBSP}h 20${NBSP}min`);
    expect(html).toContain('Scheduled: seal');
  });

  it('does not claim a seal when only the packing deadline has passed', () => {
    const html = render([
      makeEntry({
        phase: 'packing',
        dueMs: NOW,
        sealedMs: null,
        unlockMs: null,
        events: [],
      }),
    ]);
    expect(html).toContain('Packing time elapsed, awaiting the seal');
    expect(html).toContain('class="ca-stamp">Packing<');
  });

  it('distinguishes a running seal from a reached unlock date', () => {
    expect(render([makeEntry()])).toContain(`Other recipients in 50${NBSP}d`);
    expect(render([makeEntry({ unlockMs: NOW })])).toContain('Unlock date reached');
  });

  it('orders the tape by revision without mutating the history', () => {
    const events = Object.freeze([
      { revision: 2, phase: 'sealed', atMs: NOW - 10 * DAY, reason: null },
      { revision: 1, phase: 'packing', atMs: NOW - 11 * DAY, reason: null },
    ] as const);
    const html = render([makeEntry({ events })]);
    const first = html.indexOf('ca-tape__event--packing');
    expect(first).toBeGreaterThan(-1);
    expect(first).toBeLessThan(html.indexOf('ca-tape__event--sealed'));
    expect(html).toContain(`1${NBSP}d after the previous stamp`);
  });
});

describe('CustodyArchive release', () => {
  it.each(PHASES)('offers release only when sealed: %s', (phase) => {
    const html = render([makeEntry({ phase })]);
    expect(count(html, 'aria-haspopup="dialog"')).toBe(phase === 'sealed' ? 1 : 0);
  });

  it('hands the full receipt id to the parent', () => {
    const onRelease = vi.fn();
    renderSteps([
      {
        props: makeProps([makeEntry()], { onRelease }),
        act: (buttons) => buttonNamed(buttons, 'Release… Aurora').click(),
      },
    ]);
    expect(onRelease.mock.calls).toEqual([[ID]]);
  });

  it('ignores release while busy', () => {
    const onRelease = vi.fn();
    renderSteps([
      {
        props: makeProps([makeEntry()], { onRelease, busy: true }),
        act: (buttons) => {
          const release = buttonNamed(buttons, 'Release');
          expect(release.disabled).toBe(true);
          release.click();
        },
      },
    ]);
    expect(onRelease).not.toHaveBeenCalled();
  });
});

describe('CustodyArchive expansion', () => {
  it('starts collapsed and links each toggle to its tape', () => {
    const html = render([makeEntry()]);
    const tapeId = /aria-controls="([^"]+)"/.exec(html)?.[1];
    expect(tapeId).toBeDefined();
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain(`id="${tapeId}" class="ca-tape" hidden=""`);
  });

  it('keeps the same receipt open when a poll replaces and reorders entries', () => {
    const other = makeEntry({ id: OTHER_ID, label: 'Borealis' });
    const html = renderSteps([
      {
        props: makeProps([makeEntry(), other]),
        act: (buttons) => buttonNamed(buttons, 'Aurora').click(),
      },
      { props: makeProps([makeEntry(), other], { busy: true }) },
      { props: makeProps([{ ...other }, makeEntry({ revision: 3 })]) },
    ]);
    expect(count(html, 'aria-expanded="true"')).toBe(1);
    const [borealis, aurora] = html.split('<li class="ca-receipt ').slice(1);
    expect(borealis).toContain('Borealis');
    expect(borealis).toContain('aria-expanded="false"');
    expect(aurora).toContain('Aurora');
    expect(aurora).toContain('aria-expanded="true"');
    expect(aurora).not.toContain('hidden=""');
  });

  it('keeps a receipt open after leaving and returning to its page', () => {
    const other = makeEntry({ id: OTHER_ID, label: 'Borealis' });
    const html = renderSteps([
      {
        props: makeProps([makeEntry()]),
        act: (buttons) => buttonNamed(buttons, 'Aurora').click(),
      },
      { props: makeProps([other]) },
      { props: makeProps([makeEntry()]) },
    ]);
    expect(html).toContain('aria-expanded="true"');
  });

  it('closes an open receipt', () => {
    const step: Step = {
      props: makeProps([makeEntry()]),
      act: (buttons) => buttonNamed(buttons, 'Aurora').click(),
    };
    const html = renderSteps([step, step, { props: step.props }]);
    expect(html).toContain('aria-expanded="false"');
  });
});

describe('CustodyArchive pagination', () => {
  function pagerProps(
    page: number,
    onPage: (page: number) => void,
    overrides: Partial<CustodyArchiveProps> = {},
  ): CustodyArchiveProps {
    return makeProps([], {
      history: { page, total: 60, entries: [makeEntry()], namedIn: [] },
      onPage,
      ...overrides,
    });
  }

  function press(props: CustodyArchiveProps): void {
    renderSteps([
      {
        props,
        act: (buttons) => {
          buttonNamed(buttons, 'Previous').click();
          buttonNamed(buttons, 'Next').click();
        },
      },
    ]);
  }

  it('requests zero-based neighbouring pages', () => {
    const onPage = vi.fn();
    press(pagerProps(1, onPage));
    expect(onPage.mock.calls).toEqual([[0], [2]]);
  });

  it('stops at both ends', () => {
    const onPage = vi.fn();
    press(pagerProps(0, onPage));
    press(pagerProps(2, onPage));
    expect(onPage.mock.calls).toEqual([[1], [1]]);
  });

  it('requests nothing while busy', () => {
    const onPage = vi.fn();
    press(pagerProps(1, onPage, { busy: true }));
    expect(onPage).not.toHaveBeenCalled();
  });

  it('returns to the last real page after the archive shrinks', () => {
    const onPage = vi.fn();
    const props = makeProps([], { history: { page: 9, total: 60, entries: [], namedIn: [] }, onPage });
    press(props);
    expect(onPage.mock.calls).toEqual([[2]]);
    const html = renderToStaticMarkup(<CustodyArchive {...props} />);
    expect(html).toContain('No receipts on this page');
    expect(html).toContain('Past the last page');
  });

  it.each([100, 0, Number.NaN])('caps a page at 24 receipts for limit %s', (limit) => {
    const entries = Array.from({ length: 30 }, (_, index) =>
      makeEntry({ id: `${index}-entry-identifier` }),
    );
    const html = render(entries, { limit });
    expect(count(html, '<h3')).toBe(24);
    expect(html).toContain('Receipts 1–24 of 30');
    expect(html).toContain('Page 1 of 2');
  });

  it('describes the current range with a smaller limit', () => {
    const entries = [makeEntry(), makeEntry({ id: OTHER_ID })];
    const html = render(entries, { limit: 10, history: { page: 1, total: 12, entries, namedIn: [] } });
    expect(html).toContain('Receipts 11–12 of 12');
    expect(html).toContain('Page 2 of 2');
  });
});

describe('CustodyArchive pending and empty states', () => {
  it('shows an empty file without a pager', () => {
    const html = render([]);
    expect(html).toContain('No receipts on file');
    expect(html).not.toContain('<nav');
  });

  it('shows loading, not emptiness, before the first answer', () => {
    const html = render([], { busy: true });
    expect(html).toContain('Retrieving receipts…');
    expect(html).not.toContain('No receipts on file');
  });

  it('keeps an empty archive empty during later polls', () => {
    const html = renderSteps([
      { props: makeProps([], { busy: true }) },
      { props: makeProps([]) },
      { props: makeProps([], { busy: true }) },
    ]);
    expect(html).toContain('No receipts on file');
    expect(html).toContain('Updating the file…');
    expect(html).not.toContain('Retrieving receipts…');
  });

  it('keeps receipts visible and controls focusable while busy', () => {
    const html = render([makeEntry()], { busy: true });
    expect(html).toContain('Aurora');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('Updating the file…');
    expect(html).not.toMatch(/\sdisabled=/);
  });
});

describe('CustodyArchive maker and share', () => {
  const none = { state: 'none', name: null, own: false, shareBp: 0 } as const;
  it('repeats the maker and the share on each receipt', () => {
    const html = render([makeEntry(), makeEntry({ id: OTHER_ID, maker: none })]);
    expect(html).toContain('Nadia · 5% of each resale');
    expect(html).toContain('Nobody made it · no share');
  });

  it('marks a receipt followed by another export as void, in both languages', () => {
    const entries = [makeEntry({ phase: 'released', endedMs: NOW, superseded: true })];
    expect(render(entries)).toContain('Void: exported again since');
    expect(render(entries, { language: 'fr' })).toContain('exporté de nouveau depuis');
    expect(render([makeEntry()])).not.toContain('Void:');
  });

  it('tells a maker how many receipts name them, even with no receipt of their own', () => {
    const history = { page: 0, total: 0, entries: [], namedIn: [{ shareBp: 500, claims: 2 }] };
    expect(render([], { history })).toContain('2 receipts under seal name you as maker · 5% of each resale');
    expect(render([])).not.toContain('name you as maker');
  });
});
