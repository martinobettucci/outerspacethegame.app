/** @verifies docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SiteConditionBar } from './SiteConditionBar';
import type { SiteConditionBarProps } from './SiteConditionBar';

const NBSP = '\u00a0';
const NARROW_NBSP = '\u202f';

const BASE: SiteConditionBarProps = {
  site: 'Port Meridian',
  building: 'Refinery',
  level: 3,
  operation: 'Active',
  hp: 1240,
  maxHp: 5000,
  phase: 'fire',
  abandoned: false,
  lang: 'en',
};

function render(overrides: Partial<SiteConditionBarProps> = {}): string {
  return renderToStaticMarkup(<SiteConditionBar {...BASE} {...overrides} />);
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

/** Text on screen: drops the screen-reader-only labels. */
function visibleText(html: string): string {
  return stripTags(html.replace(/<span class="scb__sr">[^<]*<\/span>/g, ''));
}

/** Text exposed to assistive technology: drops the aria-hidden text. */
function spokenText(html: string): string {
  return stripTags(html.replace(/<span aria-hidden="true">[^<]*<\/span>/g, ''));
}

function countSegments(html: string, state: string): number {
  return html.split(`data-state="${state}"`).length - 1;
}

describe('SiteConditionBar states', () => {
  it('shows condition and operation as separate tags, before any number', () => {
    const html = render({ site: 'Sector 7' });
    const text = visibleText(html);
    const fire = text.indexOf('Fire');
    const active = text.indexOf('Active');

    expect(fire).toBeGreaterThanOrEqual(0);
    expect(active).toBeGreaterThan(fire);
    expect(text.search(/\d/)).toBeGreaterThan(active);
    expect(html).toContain('scb__tag--phase');
    expect(html).toContain('scb__tag--operation');
  });

  it('adds abandonment without replacing condition or operation', () => {
    const text = visibleText(render({ abandoned: true }));

    expect(text).toContain('Fire');
    expect(text).toContain('Active');
    expect(text).toContain('Abandoned');
    expect(text.search(/\d/)).toBeGreaterThan(text.indexOf('Abandoned'));
    expect(visibleText(render())).not.toContain('Abandoned');
  });

  it.each([
    ['fire', 'Fire', 'Incendie'],
    ['ruins', 'Ruins', 'Ruines'],
    ['damage', 'Damage', 'Dégâts'],
    ['repair', 'Repair', 'Réparation'],
    ['awaiting', 'Awaiting', 'En attente'],
  ] as const)('labels phase %s in both languages', (phase, en, fr) => {
    expect(visibleText(render({ phase, lang: 'en' }))).toContain(en);
    expect(visibleText(render({ phase, lang: 'fr' }))).toContain(fr);
    expect(render({ phase })).toContain(`data-phase="${phase}"`);
  });

  it('names a blank operation as unknown', () => {
    expect(visibleText(render({ operation: '  ' }))).toContain('Unknown');
    expect(visibleText(render({ operation: '', lang: 'fr' }))).toContain('Inconnue');
  });
});

describe('SiteConditionBar numbers', () => {
  it('groups digits with fixed separators for each language', () => {
    expect(visibleText(render())).toContain(`1,240 / 5,000${NBSP}HP`);
    expect(visibleText(render({ lang: 'fr' }))).toContain(
      `1${NARROW_NBSP}240 / 5${NARROW_NBSP}000${NBSP}PV`,
    );
  });

  it.each([
    [0, 100, '0 / 100'],
    [-0, 100, '0 / 100'],
    [999, 1000, '999 / 1,000'],
    [-1500, 100, '-1,500 / 100'],
    [150, 100, '150 / 100'],
    [0, 0, '0 / 0'],
    [1234.5, 2000, '1,234.5 / 2,000'],
    [1e-7, 1, '1e-7 / 1'],
    [Number.MAX_SAFE_INTEGER, 1e21, '9,007,199,254,740,991 / 1,000,000,000,000,000,000,000'],
    [Number.NaN, 100, 'unknown / 100'],
    [10, Number.POSITIVE_INFINITY, '10 / unknown'],
  ])('prints hp=%s maxHp=%s without rounding or clamping', (hp, maxHp, expected) => {
    // The level precedes HP, so anchor on it to catch stray leading characters.
    expect(visibleText(render({ hp, maxHp }))).toContain(`Lv${NBSP}3${expected}${NBSP}HP`);
  });

  it('uses the French decimal comma', () => {
    expect(visibleText(render({ hp: 1234567.25, lang: 'fr' }))).toContain(
      `1${NARROW_NBSP}234${NARROW_NBSP}567,25 / `,
    );
  });

  it('shows the building level, including zero', () => {
    expect(visibleText(render({ level: 0 }))).toContain(`Refinery Lv${NBSP}0`);
    // @verifies docs/BACKLOG.md#O1-74 | docs/DESIGN_SYSTEM_APP.md §14.128
    expect(visibleText(render({ level: 12, lang: 'fr' }))).toContain('Refinery N12');
    expect(spokenText(render({ level: 12, lang: 'fr' }))).toContain(`niveau${NBSP}12`);
  });
});

describe('SiteConditionBar rail', () => {
  it.each([
    // hp, maxHp, intact, cracked, lost
    [0, 100, 0, 0, 12],
    [-5, 100, 0, 0, 12],
    [1, 100_000, 0, 1, 11],
    [25, 100, 3, 0, 9],
    [5, 12, 5, 0, 7],
    [50, 100, 6, 0, 6],
    [51, 100, 6, 1, 5],
    [99_999, 100_000, 11, 1, 0],
    [100, 100, 12, 0, 0],
    [150, 100, 12, 0, 0],
    [Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER, 11, 1, 0],
    [Number.MIN_VALUE, 1e300, 0, 1, 11],
  ])('maps %s/%s to %s intact, %s cracked, %s lost', (hp, maxHp, intact, cracked, lost) => {
    const html = render({ hp, maxHp });

    expect(countSegments(html, 'intact')).toBe(intact);
    expect(countSegments(html, 'cracked')).toBe(cracked);
    expect(countSegments(html, 'lost')).toBe(lost);
    expect(countSegments(html, 'unknown')).toBe(0);
  });

  it.each([
    [0, 0],
    [10, -1],
    [Number.NaN, 100],
    [10, Number.NaN],
    [10, Number.POSITIVE_INFINITY],
  ])('does not invent a ratio for %s/%s', (hp, maxHp) => {
    expect(countSegments(render({ hp, maxHp }), 'unknown')).toBe(12);
  });
});

describe('SiteConditionBar content and accessibility', () => {
  it('keeps very long names complete', () => {
    const site = 'Observatoire-'.repeat(20);
    const building = 'Raffinerie orbitale '.repeat(15).trim();
    const operation = 'Production ralentie '.repeat(8).trim();
    const text = visibleText(render({ site, building, operation }));

    expect(text).toContain(site);
    expect(text).toContain(building);
    expect(text).toContain(operation);
  });

  it('escapes markup in names', () => {
    const html = render({ site: '<b>Δ & Co</b>' });

    expect(html).toContain('&lt;b&gt;Δ &amp; Co&lt;/b&gt;');
    expect(html).not.toContain('<b>');
  });

  it('labels the group and declares its language', () => {
    const en = render();
    const fr = render({ lang: 'fr' });

    expect(en).toContain('role="group"');
    expect(en).toContain('aria-label="Site condition"');
    expect(en).toContain('lang="en"');
    expect(fr).toContain('aria-label="État du site"');
    expect(fr).toContain('lang="fr"');
  });

  it('gives assistive technology labelled values in words', () => {
    const en = spokenText(render());
    const fr = spokenText(render({ lang: 'fr' }));

    expect(en).toContain('Condition: Fire');
    expect(en).toContain('Operation: Active');
    expect(en).toContain(`Refinery level${NBSP}3`);
    expect(en).toContain('Hit points: 1,240 of 5,000');
    expect(fr).toContain(`Condition${NBSP}: Incendie`);
    expect(fr).toContain(
      `Points de vie${NBSP}: 1${NARROW_NBSP}240 sur 5${NARROW_NBSP}000`,
    );
  });

  it('is neither interactive nor a live region', () => {
    const html = render({ abandoned: true });

    expect(html).not.toMatch(/aria-live|role="(?:status|alert|log|timer)"/);
    expect(html).not.toMatch(/tabindex|<(?:a|button|input|select|textarea)[\s>]/i);
  });

  it('renders identical markup for identical props', () => {
    expect(render()).toBe(render());
  });
});
