/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PortClearance } from './PortClearance';
import type {
  HullSize,
  PortClearanceLang,
  PortClearanceProps,
  PortRole,
  PortState,
} from './PortClearance';

const LANGS: readonly PortClearanceLang[] = ['fr', 'en'];
const HULLS: readonly HullSize[] = ['s', 'm', 'l'];
const ROLES: readonly PortRole[] = ['departure', 'arrival'];
const STATES: readonly PortState[] = ['ok', 'full', 'too-small'];

const BASE: PortClearanceProps = {
  lang: 'fr',
  destination: 'Kepler-186 f',
  hull: 'm',
  total: { s: 4, m: 2, l: 1 },
  occupied: { s: 3, m: 1, l: 0 },
  role: 'arrival',
  state: 'ok',
  minLevel: 2,
};

function render(overrides: Partial<PortClearanceProps> = {}): string {
  return renderToStaticMarkup(<PortClearance {...BASE} {...overrides} />);
}

/** Collapses every kind of space, including French no-break spaces. */
function normalise(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function text(html: string): string {
  return normalise(html.replace(/<[^>]*>/g, ''));
}

function occurrences(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

/** Text of the first element of that class, up to its own closing tag. */
function textOfClass(html: string, tag: string, className: string): string {
  const match = new RegExp(`<${tag}[^>]*class="${className}"[^>]*>([\\s\\S]*?)</${tag}>`).exec(html);
  if (match === null) throw new Error(`Missing <${tag} class="${className}">`);
  return text(match[1] ?? '');
}

function verdict(html: string): string {
  return textOfClass(html, 'p', 'port-clearance__verdict');
}

function stateLabel(html: string): string {
  return textOfClass(html, 'span', 'port-clearance__state-label');
}

function cells(html: string): string[] {
  return Array.from(html.matchAll(/<td[^>]*>([^<]*)<\/td>/g), (match) => normalise(match[1] ?? ''));
}

function bay(html: string, size: HullSize): string {
  const match = new RegExp(`<g data-bay="${size}"[^>]*>[\\s\\S]*?</g>`).exec(html);
  if (match === null) throw new Error(`Missing bay ${size}`);
  return match[0];
}

function allCombinations(): PortClearanceProps[] {
  return LANGS.flatMap((lang) =>
    HULLS.flatMap((hull) =>
      ROLES.flatMap((role) => STATES.map((state) => ({ ...BASE, lang, hull, role, state }))),
    ),
  );
}

describe('PortClearance: verdict', () => {
  it.each([
    ['fr', 'departure', 'ok', 'Peut accoster', 'Retour possible à ce relevé ; cela peut changer.'],
    ['fr', 'departure', 'full', 'Complet', 'Complet pour le retour à ce relevé ; cela peut changer.'],
    ['fr', 'departure', 'too-small', 'Trop petit', 'Quais trop petits pour le retour de cette coque.'],
    ['fr', 'arrival', 'ok', 'Peut accoster', 'Accueil possible à ce relevé ; cela peut changer.'],
    ['fr', 'arrival', 'full', 'Complet', 'Complet pour l’arrivée à ce relevé ; cela peut changer.'],
    ['fr', 'arrival', 'too-small', 'Trop petit', 'Quais trop petits pour accueillir cette coque.'],
    ['en', 'departure', 'ok', 'Can dock', 'Return possible as of this reading; this may change.'],
    ['en', 'departure', 'full', 'Full', 'Full for the return as of this reading; this may change.'],
    ['en', 'departure', 'too-small', 'Too small', 'Docks too small for this hull to return.'],
    ['en', 'arrival', 'ok', 'Can dock', 'Docking possible as of this reading; this may change.'],
    ['en', 'arrival', 'full', 'Full', 'Full for the arrival as of this reading; this may change.'],
    ['en', 'arrival', 'too-small', 'Too small', 'Docks too small to take this hull.'],
  ] as const)('%s / %s / %s', (lang, role, state, label, sentence) => {
    const html = render({ lang, role, state });
    expect(stateLabel(html)).toBe(label);
    expect(verdict(html).endsWith(sentence)).toBe(true);
  });

  it.each([
    ['fr', 's', 1, 'Coque S : port de niveau 1 minimum.'],
    ['fr', 'l', 5, 'Coque L : port de niveau 5 minimum.'],
    ['en', 'm', 3, 'M hull: port level 3 minimum.'],
  ] as const)('states the hull and minimum level (%s, %s)', (lang, hull, minLevel, start) => {
    expect(verdict(render({ lang, hull, minLevel })).startsWith(start)).toBe(true);
  });

  it('displays the supplied state even when the counts suggest another one', () => {
    const empty = { s: 0, m: 0, l: 0 };
    expect(stateLabel(render({ state: 'full', occupied: empty }))).toBe('Complet');
    expect(stateLabel(render({ state: 'ok', total: empty }))).toBe('Peut accoster');
  });

  it('never promises or mentions a reservation', () => {
    for (const props of allCombinations()) {
      expect(text(render(props))).not.toMatch(/réserv|reserv|garanti|guarante/i);
    }
  });
});

describe('PortClearance: counts', () => {
  it('shows docks then hulls, by size, with their units', () => {
    expect(cells(render())).toEqual(['4 quais', '2 quais', '1 quai', '3 coques', '1 coque', '0 coque']);
    expect(cells(render({ lang: 'en' }))).toEqual([
      '4 docks',
      '2 docks',
      '1 dock',
      '3 hulls',
      '1 hull',
      '0 hulls',
    ]);
  });

  it('keeps more hulls than docks of one size, without a derived free count', () => {
    const html = render({ total: { s: 1, m: 0, l: 6 }, occupied: { s: 5, m: 0, l: 0 } });
    expect(cells(html)).toEqual(['1 quai', '0 quai', '6 quais', '5 coques', '0 coque', '0 coque']);
    expect(text(html)).not.toContain('-4');
    expect(text(html)).toContain('ne donne pas le nombre de quais libres');
  });

  it('groups large numbers according to the language', () => {
    const total = { s: 1200, m: 0, l: 0 };
    expect(cells(render({ total }))[0]).toBe('1 200 quais');
    expect(cells(render({ total, lang: 'en' }))[0]).toBe('1,200 docks');
  });

  it.each([Number.NaN, -1, 1.5, Number.POSITIVE_INFINITY])(
    'shows the invalid value %s as unknown',
    (value) => {
      const html = render({
        lang: 'en',
        total: { s: value, m: 1, l: 1 },
        minLevel: value,
      });
      expect(cells(html)[0]).toBe('— docks');
      expect(verdict(html)).toContain('port level — minimum');
    },
  );

  it('marks the column of the current hull visually and in words', () => {
    const html = render({ hull: 'l', lang: 'en' });
    expect(html.match(/<th scope="col" data-required="true">/g)).toHaveLength(1);
    expect(html.match(/<td data-required="true">/g)).toHaveLength(2);
    expect(text(html)).toContain('L, large, size of this hull');
    expect(text(html)).not.toContain('S, small, size of this hull');
  });
});

describe('PortClearance: role', () => {
  it('says that a departure includes the current ship, which must come back', () => {
    expect(text(render({ role: 'departure' }))).toContain(
      'Ce vaisseau est compté parmi les coques au port. Il doit pouvoir y revenir.',
    );
    expect(text(render({ role: 'departure', lang: 'en' }))).toContain(
      'This ship is counted among the hulls in port. It must be able to come back here.',
    );
  });

  it('does not claim that an arriving ship is already counted', () => {
    const french = text(render({ role: 'arrival' }));
    expect(french).toContain('Ce port est la destination de ce trajet.');
    expect(french).not.toContain('Ce vaisseau est compté');
    expect(text(render({ role: 'arrival', lang: 'en' }))).not.toContain('This ship is counted');
  });
});

describe('PortClearance: world name', () => {
  it('keeps a long name complete in the summary and in the details', () => {
    const destination = 'Nouvelle-Alexandrie-des-Confins '.repeat(8).trim();
    const html = render({ destination });
    expect(occurrences(html, destination)).toBe(2);
    expect(textOfClass(html, 'summary', 'port-clearance__world')).toBe(`${destination}, détails du port`);
    expect(textOfClass(html, 'p', 'port-clearance__full-name')).toBe(destination);
  });

  it('is closed by default and scrollable from the keyboard once open', () => {
    const html = render();
    expect(html).toMatch(/<details class="port-clearance__details">/);
    expect(html).toMatch(/role="region" aria-label="détails du port" tabindex="0"/);
  });

  it('escapes markup', () => {
    const html = render({ destination: '<img src=x onerror="alert(1)">' });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });

  it('names an empty world in the selected language', () => {
    expect(text(render({ destination: '  ' }))).toContain('Monde sans nom');
    expect(text(render({ destination: '', lang: 'en' }))).toContain('Unnamed world');
  });
});

describe('PortClearance: accessibility', () => {
  it('declares its language', () => {
    for (const lang of LANGS) {
      expect(render({ lang })).toMatch(new RegExp(`^<section[^>]* lang="${lang}"`));
    }
  });

  it('resolves every ARIA reference, with unique ids across instances', () => {
    const html = renderToStaticMarkup(
      <>
        <PortClearance {...BASE} />
        <PortClearance {...BASE} role="departure" />
      </>,
    );
    const ids = Array.from(html.matchAll(/ id="([^"]+)"/g), (match) => match[1] ?? '');
    const references = Array.from(html.matchAll(/ aria-(?:labelledby|describedby)="([^"]+)"/g), (match) =>
      (match[1] ?? '').split(' '),
    ).flat();

    expect(ids).toHaveLength(6);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...references].sort()).toEqual([...ids].sort());
  });

  it('uses a captioned table with column and row headers', () => {
    const html = render();
    expect(textOfClass(html, 'caption', 'port-clearance__sr')).toBe(
      'Quais construits et coques au port, par taille',
    );
    expect(occurrences(html, 'scope="col"')).toBe(4);
    expect(occurrences(html, 'scope="row"')).toBe(2);
  });

  it('hides the drawing and lamps, whose facts are given as text', () => {
    const html = render();
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"[^>]*focusable="false"/);
    expect(html).toMatch(/<span class="port-clearance__lamps" aria-hidden="true">/);
  });
});

describe('PortClearance: drawing', () => {
  it('draws one hull and its clearance arrows, in the bay of the current hull', () => {
    for (const props of allCombinations()) {
      const html = render(props);
      expect(occurrences(html, 'class="port-clearance__hull"')).toBe(1);
      expect(occurrences(html, 'class="port-clearance__arrows"')).toBe(1);
      const required = bay(html, props.hull);
      expect(required).toContain('data-required="true"');
      expect(required).toContain('class="port-clearance__hull"');
      expect(required).toContain('class="port-clearance__arrows"');
    }
  });

  it('lights one lamp and one beacon: blue when docking is possible, else orange', () => {
    for (const props of allCombinations()) {
      const html = render(props);
      const color = props.state === 'ok' ? 'blue' : 'orange';
      expect(occurrences(html, 'port-clearance__lamp--lit')).toBe(1);
      expect(html).toContain(`port-clearance__lamp--${color} port-clearance__lamp--lit`);
      expect(occurrences(html, 'port-clearance__beacon--lit')).toBe(1);
      expect(bay(html, props.hull)).toContain(
        `port-clearance__beacon--${color} port-clearance__beacon--lit`,
      );
    }
  });

  it('distinguishes dock sizes that have not been built', () => {
    const html = render({ total: { s: 2, m: 0, l: 1 } });
    expect(bay(html, 's')).toContain('data-built="true"');
    expect(bay(html, 'm')).toContain('data-built="false"');
    expect(bay(html, 'l')).toContain('data-built="true"');
  });

  it('always draws the three bays with walls and threshold stripes', () => {
    const html = render();
    for (const size of HULLS) {
      expect(bay(html, size)).toContain('class="port-clearance__walls"');
      expect(bay(html, size)).toMatch(/class="port-clearance__stripes" d="M[^"]+"/);
    }
  });

  it('never outputs an invalid coordinate', () => {
    for (const hull of HULLS) {
      expect(render({ hull })).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});
