/** @verifies docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OneWayPass, type OneWayPassProps } from './OneWayPass';

const BASE: OneWayPassProps = {
  lang: 'en',
  originName: 'North Relay',
  knownRemnant: 'Vesper Reach',
  maxScatterPc: 1.5,
};

/** Markup with every kind of no-break space turned into a plain space. */
function render(overrides: Partial<OneWayPassProps> = {}): string {
  return renderToStaticMarkup(<OneWayPass {...BASE} {...overrides} />).replace(
    /[\u00A0\u202F]/gu,
    ' ',
  );
}

/** Visible text. React escapes ">" in attributes, so tags can be stripped safely. */
function textOf(html: string): string {
  return html
    .replace(/<[^>]*>/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
}

function firstGroup(html: string, pattern: RegExp): string | undefined {
  return pattern.exec(html)?.[1];
}

function scopeLabel(html: string): string {
  return firstGroup(html, /role="img" aria-label="([^"]*)"/u) ?? '';
}

function scatterRadius(html: string): number | undefined {
  const radius = firstGroup(html, /<circle class="one-way-pass__scatter"[^>]* r="([^"]*)"/u);
  return radius === undefined ? undefined : Number(radius);
}

function pathOf(html: string, element: 'outbound' | 'impulse'): string | undefined {
  return firstGroup(html, new RegExp(`<path class="one-way-pass__${element}" d="([^"]*)"`, 'u'));
}

describe('OneWayPass copy', () => {
  it('states the one-way jump in English', () => {
    const html = render();
    const text = textOf(html);

    expect(html).toContain('lang="en"');
    expect(text).toContain('One-way jump');
    expect(text).toContain('No return gate at the far end');
    expect(text).toContain('From North Relay');
    expect(text).toContain('open space near the last known system Vesper Reach');
    expect(text).toContain('up to 1.5 pc around the lost destination');
    expect(text).toContain('Outer ring: 2 pc');
  });

  it('states the one-way jump in French, with accents and decimal commas', () => {
    const html = render({ lang: 'fr', originName: 'Relais Éole', maxScatterPc: 1.5 });
    const text = textOf(html);

    expect(html).toContain('lang="fr"');
    expect(text).toContain('Saut sans retour');
    expect(text).toContain('Aucune porte de retour à l’arrivée');
    expect(text).toContain('Départ Relais Éole');
    expect(text).toContain('espace ouvert près du dernier système connu Vesper Reach');
    expect(text).toContain('jusqu’à 1,5 pc autour de la destination perdue');
    expect(text).toContain('Cercle extérieur : 2 pc');
    expect(html).not.toContain('1.5 p');
  });

  it('agrees the spoken unit with the number in each language', () => {
    expect(scopeLabel(render({ maxScatterPc: 1 }))).toContain('radius of 1 parsec around');
    expect(scopeLabel(render({ maxScatterPc: 1.5 }))).toContain('radius of 1.5 parsecs around');
    expect(scopeLabel(render({ lang: 'fr', maxScatterPc: 1.5 }))).toContain('de 1,5 parsec autour');
    expect(scopeLabel(render({ lang: 'fr', maxScatterPc: 3 }))).toContain('de 3 parsecs autour');
  });
});

describe('OneWayPass names', () => {
  it.each([undefined, '', '  \n\t ', '\u200B\u202E'])(
    'keeps the open-space statement when the destination name is %j',
    (knownRemnant) => {
      const english = textOf(render({ knownRemnant }));
      const french = textOf(render({ lang: 'fr', knownRemnant }));

      expect(english).toContain('open space near the last known system name unknown');
      expect(french).toContain('espace ouvert près du dernier système connu nom inconnu');
    },
  );

  it('replaces a blank origin with a neutral wording', () => {
    expect(textOf(render({ originName: ' ' }))).toContain('From unnamed origin');
    expect(textOf(render({ lang: 'fr', originName: '' }))).toContain('Départ non identifié');
  });

  it('renders hostile names as inert text', () => {
    const html = render({
      originName: '<img src=x onerror=alert(1)>',
      knownRemnant: '"><script>alert(1)</script>',
    });

    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).toContain('<bdi>&lt;img src=x onerror=alert(1)&gt;</bdi>');
    expect(html).toContain('<bdi>&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;</bdi>');
  });

  it('removes line breaks, control characters and direction overrides', () => {
    const html = render({ originName: 'North\u202E\u0000\nRelay\u2066' });

    expect(html).toContain('<bdi>North Relay</bdi>');
  });

  it('bounds very long names without splitting a character', () => {
    const html = render({ originName: '🛰'.repeat(5000), knownRemnant: 'x'.repeat(5000) });
    const names = Array.from(html.matchAll(/<bdi>([^<]*)<\/bdi>/gu), (match) => match[1] ?? '');

    expect(names).toEqual([`${'🛰'.repeat(119)}…`, `${'x'.repeat(119)}…`]);
  });
});

describe('OneWayPass distance', () => {
  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1])(
    'reports an unknown radius for %d and draws no circle',
    (maxScatterPc) => {
      const english = render({ maxScatterPc });
      const french = render({ lang: 'fr', maxScatterPc });

      expect(textOf(english)).toContain('maximum radius unknown');
      expect(textOf(english)).toContain('Scale unavailable');
      expect(textOf(french)).toContain('rayon maximal inconnu');
      expect(textOf(french)).toContain('Échelle indisponible');
      expect(scatterRadius(english)).toBeUndefined();
      expect(english).toContain('one-way-pass__unbounded');
      expect(english).not.toMatch(/NaN|Infinity|∞|-1 pc/u);
      expect(textOf(english)).toContain('No return gate at the far end');
    },
  );

  it.each([0, -0])('treats %d as a valid zero radius', (maxScatterPc) => {
    const html = render({ maxScatterPc });

    expect(textOf(html)).toContain('up to 0 pc around the lost destination');
    expect(textOf(html)).toContain('Zero radius');
    expect(scatterRadius(html)).toBeUndefined();
    expect(html).not.toContain('one-way-pass__unbounded');
  });

  it.each([
    [1.1, '1.1 pc', '2 pc'],
    [1.234, '1.24 pc', '2 pc'],
    [12.345, '12.4 pc', '20 pc'],
    [7, '7 pc', '10 pc'],
    [1234.5, '1,235 pc', '2,000 pc'],
    [0.0004, '0.001 pc', '0.001 pc'],
    [Number.MIN_VALUE, '0.001 pc', '0.001 pc'],
    [999_999.5, '1E6 pc', '1E6 pc'],
    [Number.MAX_VALUE, '1.8E308 pc', '2E308 pc'],
  ])('never rounds the bound %d down', (maxScatterPc, bound, outerRing) => {
    const text = textOf(render({ maxScatterPc }));

    expect(text).toContain(`up to ${bound} around`);
    expect(text).toContain(`Outer ring: ${outerRing}`);
  });

  it('draws the circle in proportion to the outer ring', () => {
    expect(scatterRadius(render({ maxScatterPc: 1 }))).toBe(30);
    expect(scatterRadius(render({ maxScatterPc: 1.5 }))).toBe(22.5);
    expect(scatterRadius(render({ maxScatterPc: 3 }))).toBe(18);
    expect(scatterRadius(render({ maxScatterPc: Number.MAX_VALUE }))).toBe(27);
  });

  it('runs the impulse on the outbound path only, up to the edge of the zone', () => {
    const html = render({ maxScatterPc: 1.5 });

    expect(pathOf(html, 'outbound')).toBe('M15 36H61.5');
    expect(pathOf(html, 'impulse')).toBe('M15 36H61.5');
    expect(html.match(/one-way-pass__impulse/gu)).toHaveLength(1);
  });
});

describe('OneWayPass accessibility', () => {
  it('names the region and the scope, and hides the drawing', () => {
    const html = render();

    expect(html).toMatch(/^<section [^>]*aria-label="One-way jump"/u);
    expect(html).toContain('<h3 class="one-way-pass__heading">One-way jump</h3>');
    expect(html.match(/<svg /gu)).toHaveLength(1);
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/u);
    expect(html).not.toMatch(/<(?:text|title|desc)[ >]/u);
  });

  it('describes the drawing in full, in both languages', () => {
    const english = scopeLabel(render());
    const french = scopeLabel(render({ lang: 'fr' }));

    expect(english).toContain('maximum radius of 1.5 parsecs around the lost destination');
    expect(english).toContain('a limit, not a probability');
    expect(english).toContain('No line leads back.');
    expect(english).toContain('do not show a map position');
    expect(french).toContain('rayon maximal de 1,5 parsec autour de la destination perdue');
    expect(french).toContain('une limite, pas une probabilité');
    expect(french).toContain('Aucune ligne ne revient.');
    expect(french).toContain('n’indiquent aucune position sur la carte');
  });

  it('contains no control, focus stop or id, even when rendered twice', () => {
    const html = renderToStaticMarkup(
      <>
        <OneWayPass {...BASE} />
        <OneWayPass {...BASE} lang="fr" />
      </>,
    );

    expect(html).not.toMatch(/<(?:button|a|input|select|textarea)[ >]/u);
    expect(html).not.toMatch(/\s(?:id|tabindex|autofocus|href)=/u);
  });
});
