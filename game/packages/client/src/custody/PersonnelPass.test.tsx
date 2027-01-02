/** @verifies docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  PersonnelPass,
  formatRemaining,
  formatUtc,
  readDeadline,
  safeLocalPortrait,
  shortSerial,
  type PersonnelCondition,
  type PersonnelPassProps,
  type PersonnelPassSubject,
} from './PersonnelPass';

const NOW = Date.UTC(2026, 11, 24, 14, 3, 9);
const NBSP = '\u00a0';

const SUBJECT: PersonnelPassSubject = {
  id: '0190c3f2-7a11-7c3e-9b52-4e1fd7e0ab12',
  displayName: 'Ilse Varga',
  species: 'human',
  level: 7,
  role: 'Navigator',
  owner: true,
  condition: 'free',
};

function render(
  subject: Partial<PersonnelPassSubject> = {},
  props: Partial<Omit<PersonnelPassProps, 'subject'>> = {},
): string {
  return renderToStaticMarkup(
    <PersonnelPass lang="en" nowMs={NOW} {...props} subject={{ ...SUBJECT, ...subject }} />,
  );
}

function holesOf(html: string): string | undefined {
  return /class="ppass-strip-holes" d="([^"]*)"/.exec(html)?.[1];
}

describe('readDeadline', () => {
  it('ends a term at its exact millisecond', () => {
    expect(readDeadline(NOW + 1, NOW)).toEqual({ state: 'active', at: NOW + 1, remainingMs: 1 });
    expect(readDeadline(NOW, NOW)).toEqual({ state: 'expired', at: NOW });
    expect(readDeadline(NOW - 1, NOW)).toEqual({ state: 'expired', at: NOW - 1 });
  });

  it('treats the epoch itself as a date, not as a missing value', () => {
    expect(readDeadline(0, NOW)).toEqual({ state: 'expired', at: 0 });
    expect(readDeadline(undefined, NOW)).toEqual({ state: 'none' });
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, 8.64e15 + 1])('refuses the date %s', (at) => {
    expect(readDeadline(at, NOW)).toEqual({ state: 'unreadable' });
  });

  it('does not judge a term against an unreadable clock', () => {
    expect(readDeadline(NOW, Number.NaN)).toEqual({ state: 'undetermined', at: NOW });
  });
});

describe('formatUtc', () => {
  it('writes the date in both languages', () => {
    expect(formatUtc(NOW, 'en')).toBe(`24${NBSP}Dec${NBSP}2026, 14:03:09${NBSP}UTC`);
    expect(formatUtc(NOW, 'fr')).toBe(`24${NBSP}déc.${NBSP}2026, 14:03:09${NBSP}UTC`);
  });

  it('shows milliseconds only when there are some', () => {
    expect(formatUtc(NOW + 45, 'en')).toContain('14:03:09.045');
    expect(formatUtc(NOW + 45, 'fr')).toContain('14:03:09,045');
  });

  it('returns nothing for a date that cannot be represented', () => {
    expect(formatUtc(Number.NaN, 'en')).toBeUndefined();
    expect(formatUtc(-8.64e15 - 1, 'en')).toBeUndefined();
  });
});

describe('formatRemaining', () => {
  it('never announces zero while a term is running', () => {
    expect(formatRemaining(1, 'en')).toBe(`1${NBSP}s`);
    expect(formatRemaining(1_001, 'en')).toBe(`2${NBSP}s`);
  });

  it('carries rounded seconds into the larger units', () => {
    expect(formatRemaining(59_999, 'en')).toBe(`1${NBSP}min 00${NBSP}s`);
  });

  it('keeps every unit below the first', () => {
    expect(formatRemaining(90_061_000, 'en')).toBe(
      `1${NBSP}d 01${NBSP}h 01${NBSP}min 01${NBSP}s`,
    );
    expect(formatRemaining(86_400_000, 'fr')).toBe(
      `1${NBSP}j 00${NBSP}h 00${NBSP}min 00${NBSP}s`,
    );
  });
});

describe('safeLocalPortrait', () => {
  it.each(['/portraits/ilse.webp', '/assets/a-B3_x.v2.PNG', '/p.jpeg', '/p/ilse.avif?v=3f2a'])(
    'accepts %s',
    (url) => {
      expect(safeLocalPortrait(url)).toBe(url);
    },
  );

  it.each([
    '',
    'portraits/ilse.webp',
    'https://example.com/a.png',
    '//example.com/a.png',
    '/\\example.com/a.png',
    '/a//b.png',
    'javascript:alert(1)//a.png',
    'data:image/png;base64,AAAA',
    'blob:https://example.com/a.png',
    '/portraits/../secret.png',
    '/./a.png',
    '/%2e%2e/a.png',
    '/a.svg',
    '/a.png#x',
    '/a.png?next=//example.com',
    '/a.png\n',
    ' /a.png',
    `/${'a'.repeat(600)}.png`,
  ])('refuses %j', (url) => {
    expect(safeLocalPortrait(url)).toBeUndefined();
  });
});

describe('shortSerial', () => {
  it('uses the last eight letters or digits', () => {
    expect(shortSerial(SUBJECT.id)).toBe('D7E0-AB12');
  });

  it('copes with short and empty identifiers', () => {
    expect(shortSerial('a1')).toBe('A1');
    expect(shortSerial('--')).toBe('—');
    expect(shortSerial('')).toBe('—');
  });
});

describe('PersonnelPass', () => {
  const labels: readonly (readonly [PersonnelCondition, string, string])[] = [
    ['free', 'Available', 'Disponible'],
    ['posted', 'On post', 'En poste'],
    ['training', 'In training', 'En formation'],
    ['listed', 'On the market', 'Sur le marché'],
    ['packing', 'Being sealed', 'Mise sous scellés'],
    ['sealed', 'Sealed', 'Sous scellés'],
    ['lost', 'Reported lost', 'Perte déclarée'],
  ];

  it.each(labels)('states the condition %s in words', (condition, en, fr) => {
    const english = render({ condition });
    expect(english).toContain(`data-condition="${condition}"`);
    expect(english).toContain(`Status </span>${en}</span>`);
    expect(render({ condition }, { lang: 'fr' })).toContain(`État </span>${fr}</span>`);
  });

  it('is an article named by its heading', () => {
    const html = render();
    const labelledBy = /<article[^>]*aria-labelledby="([^"]+)"/.exec(html)?.[1];
    const headingId = /<h3[^>]*\sid="([^"]+)"/.exec(html)?.[1];
    expect(labelledBy).toBeDefined();
    expect(headingId).toBe(labelledBy);
  });

  it('follows the heading level of its host', () => {
    const html = render({}, { headingLevel: 2 });
    expect(html).toContain('<h2');
    expect(html).not.toContain('<h3');
  });

  it('offers one closed disclosure and no other control', () => {
    const html = render();
    expect(html.match(/<summary/g)).toHaveLength(1);
    expect(html).not.toMatch(/<details[^>]*\sopen/);
    expect(html).not.toMatch(/<(?:a|button|input|select|textarea|form)[\s>]/);
  });

  it.each([
    '宇宙'.repeat(60),
    'عبد الرحمن بن محمد',
    '👩🏽‍🚀 Zoë Ångström',
    'Z\u0351\u036b\u0343a\u0329\u032bl\u0348g\u0353o',
  ])('keeps the whole name %s', (displayName) => {
    expect(render({ displayName })).toContain(`<bdi>${displayName}</bdi>`);
  });

  it('escapes supplied text', () => {
    const html = render({ displayName: '<script>x</script>', role: '<b>r</b>' });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>');
  });

  it('shows a safe portrait with a text alternative', () => {
    const html = render({ portraitUrl: '/portraits/ilse.webp' });
    expect(html).toContain('src="/portraits/ilse.webp"');
    expect(html).toContain('alt="Identity photograph of Ilse Varga"');
  });

  it('replaces a remote portrait with the blank bust', () => {
    const html = render({ portraitUrl: 'https://example.com/a.png' });
    expect(html).not.toContain('example.com');
    expect(html).not.toContain('<img');
    expect(html).toContain('aria-label="No photograph on file"');
  });

  it('fills gaps in words and omits an absent or blank reason', () => {
    const html = render({ displayName: '  ', location: '', availabilityReason: ' ' });
    expect(html).toContain('Name not recorded');
    expect(html).toContain('Not recorded');
    expect(html).not.toContain('ppass-reason');
    expect(render({ availabilityReason: 'On leave' })).toContain('<bdi>On leave</bdi>');
  });

  it('tells the holder apart', () => {
    expect(render({ owner: true })).toContain('<dd>You</dd>');
    expect(render({ owner: false })).toContain('<dd>Another holder</dd>');
  });

  it('gives machine-readable instants to the millisecond', () => {
    const html = render({ bindingExpiresAt: NOW + 1_500 });
    expect(html).toContain('dateTime="2026-12-24T14:03:10.500Z"');
    expect(html).toContain(`Remaining: 2${NBSP}s`);
    expect(html).toContain('Cannot be sold yet');
  });

  it('flags an ended binding without opening the foldout', () => {
    const html = render({ bindingExpiresAt: NOW });
    expect(html).toContain('Can be sold');
    expect(html).toContain('ppass-led--amber" data-lit="true"');
  });

  it('expires the pass without rewriting the condition', () => {
    const html = render({ condition: 'listed' }, { validUntil: NOW });
    expect(html).toContain('data-validity="expired"');
    expect(html).toContain('data-condition="listed"');
    expect(html).toContain('>Expired</strong>');
  });

  it('survives unreadable dates', () => {
    expect(render({}, { validUntil: Number.NaN })).toContain('Unreadable date');
    expect(render({}, { validUntil: NOW, nowMs: Number.NaN })).toContain(
      'Reference clock unreadable',
    );
  });

  it('punches a stable strip that depends on the identifier', () => {
    const first = holesOf(render());
    expect(first).toBeTruthy();
    expect(holesOf(render({ displayName: 'Other' }))).toBe(first);
    expect(holesOf(render({ id: 'another-id' }))).not.toBe(first);
  });
});
