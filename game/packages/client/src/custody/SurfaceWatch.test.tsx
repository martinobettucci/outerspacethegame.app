/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { Children, isValidElement } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SurfaceWatch } from './SurfaceWatch';
import type { SurfaceWatchProps } from './SurfaceWatch';

const NOW = Date.UTC(2026, 0, 15, 12, 0, 0);
const DAY_MS = 86_400_000;

function propsWith(overrides: Partial<SurfaceWatchProps> = {}): SurfaceWatchProps {
  return {
    lang: 'en',
    mode: 'packing',
    dueMs: NOW + 90_000,
    nowMs: NOW,
    world: 'Vesta',
    open: () => undefined,
    ...overrides,
  };
}

function render(overrides: Partial<SurfaceWatchProps> = {}): string {
  return renderToStaticMarkup(<SurfaceWatch {...propsWith(overrides)} />);
}

function capture(markup: string, pattern: RegExp): string {
  const found = pattern.exec(markup)?.[1];
  if (found === undefined) throw new Error(`No match for ${String(pattern)}`);
  return found;
}

function textOf(markup: string): string {
  return markup.replace(/<[^>]+>/g, '');
}

function statusOf(markup: string): string {
  return textOf(capture(markup, /<p[^>]*role="status"[^>]*>(.*?)<\/p>/s));
}

function phaseOf(markup: string): string {
  return capture(markup, /data-phase="([^"]+)"/);
}

function spokenTimerOf(markup: string): string {
  return capture(markup, /role="timer"[^>]*><span class="world-hold-indicator__sr">([^<]*)</);
}

function faceOf(markup: string): string {
  return Array.from(
    markup.matchAll(/world-hold-indicator__glyph">([^<]*)</g),
    (match) => match[1] ?? '',
  ).join('');
}

function countdown(remainingMs: number): string {
  return faceOf(render({ dueMs: NOW + remainingMs }));
}

interface InspectableProps {
  children?: ReactNode;
  onClick?: () => void;
}

function findButton(node: ReactNode): ReactElement<InspectableProps> | null {
  let found: ReactElement<InspectableProps> | null = null;
  Children.forEach(node, (child) => {
    if (found !== null || !isValidElement<InspectableProps>(child)) return;
    found = child.type === 'button' ? child : findButton(child.props.children);
  });
  return found;
}

describe('SurfaceWatch countdown', () => {
  it.each([
    [1, '000001'],
    [1_000, '000001'],
    [1_001, '000002'],
    [59_001, '000100'],
    [3_661_000, '010101'],
    [DAY_MS - 1_000, '235959'],
  ])('rounds %i ms up to the next second', (remainingMs, face) => {
    expect(countdown(remainingMs)).toBe(face);
  });

  it('switches to days and rounds up to the minute from one day', () => {
    expect(countdown(DAY_MS)).toBe('10000');
    expect(countdown(DAY_MS + 1)).toBe('10001');
    expect(countdown(12 * DAY_MS + 3 * 3_600_000)).toBe('120300');
  });

  it('never goes negative', () => {
    expect(countdown(0)).toBe('000000');
    expect(countdown(-5_000)).toBe('000000');
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'treats %s as an unknown deadline, not an elapsed one',
    (dueMs) => {
      const markup = render({ dueMs });
      expect(faceOf(markup)).toBe('------');
      expect(phaseOf(markup)).toBe('packing');
      expect(spokenTimerOf(markup)).toBe('Deadline unknown');
    },
  );

  it('provides a readable duration with singular and plural units', () => {
    expect(spokenTimerOf(render({ dueMs: NOW + 3_661_000 }))).toBe(
      'Seal expected in 1 hour 1 minute 1 second',
    );
    expect(
      spokenTimerOf(
        render({ lang: 'fr', mode: 'sealed', dueMs: NOW + 2 * DAY_MS + 3 * 3_600_000 }),
      ),
    ).toBe('Échéance dans 2 jours 3 heures');
  });

  it('hides the flip cells from assistive technology and keeps the timer silent', () => {
    const markup = render();
    expect(markup).toMatch(/class="world-hold-indicator__deck" aria-hidden="true"/);
    expect(markup).toMatch(/role="timer" aria-live="off"/);
  });

  it('exempts only the seconds dial from the flap animation', () => {
    expect(render().match(/__dial--still/g)).toHaveLength(1);
    expect(render({ dueMs: NOW + DAY_MS })).not.toContain('__dial--still');
  });
});

describe('SurfaceWatch status', () => {
  it('describes a pending packing operation', () => {
    expect(statusOf(render())).toBe(
      'Vesta: Packing Pending Consumption stays normal. A real hit interrupts packing.',
    );
    expect(statusOf(render({ lang: 'fr' }))).toBe(
      'Vesta\u00a0: Mise sous scellé En attente Consommation normale. Un impact réel interrompt l’opération.',
    );
  });

  it('warns about every consequence of a confirmed seal', () => {
    expect(statusOf(render({ mode: 'sealed' }))).toBe(
      'Vesta: Sealed Confirmed No production. No growth. Attacks remain possible.',
    );
    expect(statusOf(render({ mode: 'sealed', lang: 'fr' }))).toBe(
      'Vesta\u00a0: Sous scellé Confirmé Aucune production. Aucune croissance. Attaques toujours possibles.',
    );
  });

  it('does not claim a seal when only the local countdown has ended', () => {
    const markup = render({ dueMs: NOW });
    expect(phaseOf(markup)).toBe('confirming');
    expect(statusOf(markup)).toContain('Awaiting confirmation');
    expect(statusOf(markup)).not.toContain('Sealed');
    expect(statusOf(markup)).not.toContain('No production');
  });

  it('keeps the seal and its warning until the host reports a change', () => {
    const markup = render({ mode: 'sealed', dueMs: NOW - 1 });
    expect(phaseOf(markup)).toBe('overdue');
    expect(statusOf(markup)).toContain('Deadline to be confirmed');
    expect(statusOf(markup)).toContain('No production. No growth.');
  });

  it('keeps the live region identical between ticks', () => {
    const texts = [90_000, 89_000, 30_000, 1].map((remainingMs) =>
      statusOf(render({ dueMs: NOW + remainingMs })),
    );
    expect(new Set(texts).size).toBe(1);
  });

  it('changes the live region with each status', () => {
    const texts = [
      render(),
      render({ dueMs: NOW }),
      render({ mode: 'sealed' }),
      render({ mode: 'sealed', dueMs: NOW }),
    ].map(statusOf);
    expect(new Set(texts).size).toBe(4);
  });

  it('exposes exactly one polite and atomic status region', () => {
    const markup = render();
    expect(markup.match(/role="status"/g)).toHaveLength(1);
    expect(markup).toMatch(/role="status" aria-live="polite" aria-atomic="true"/);
  });
});

describe('SurfaceWatch identity and action', () => {
  it.each([
    ['en', 'Deed watch: Vesta', 'Inspect deed', 'Inspect'],
    ['fr', 'Suivi du titre\u00a0: Vesta', 'Inspecter le titre', 'Inspecter'],
  ] as const)('names the group and the button in %s', (lang, group, name, label) => {
    const markup = render({ lang });
    const button = capture(markup, /(<button.*<\/button>)/s);
    expect(markup).toContain(`aria-label="${group}"`);
    expect(markup).toContain(`lang="${lang}"`);
    expect(button).toContain(`aria-label="${name}"`);
    expect(button).toContain('type="button"');
    expect(button).toContain('aria-keyshortcuts="R"');
    expect(textOf(button)).toBe(`${label}R`);
  });

  it('calls open once, without forwarding the event', () => {
    const open = vi.fn<() => void>();
    const button = findButton(SurfaceWatch(propsWith({ open })));
    expect(open).not.toHaveBeenCalled();
    button?.props.onClick?.();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith();
  });

  it('escapes the world name and replaces a blank one', () => {
    const markup = render({ world: '<b>Io</b>' });
    expect(markup).not.toContain('<b>');
    expect(markup).toContain('&lt;b&gt;Io&lt;/b&gt;');
    expect(render({ world: '  ' })).toContain('Unnamed world');
    expect(render({ world: '', lang: 'fr' })).toContain('Monde sans nom');
  });
});
