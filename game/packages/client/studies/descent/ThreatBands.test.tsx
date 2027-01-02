/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  THREAT_PHASES,
  THREAT_ROWS,
  ThreatBands,
  eligibleThreats,
  threatReach,
  threatSummary,
} from './ThreatBands';
import type { ThreatBandsProps, ThreatLang, ThreatPhase, ThreatReach } from './ThreatBands';

const LANGS: readonly ThreatLang[] = ['en', 'fr'];
const TRIALS: readonly boolean[] = [false, true];

/** The rules restated by hand. Columns: orbit, hover, descent, surface. */
const STANDARD: readonly (readonly [string, string])[] = [
  ['fighters', 'XX..'],
  ['orbitalCannon', '.X..'],
  ['turrets', '.X..'],
  ['antiAirTank', '.XXX'],
  ['combinedTank', '.XXX'],
  ['groundTank', '..XX'],
];
const EXPERIMENTAL = STANDARD.map(
  ([weapon, marks]) => [weapon, weapon === 'orbitalCannon' ? 'TX..' : marks] as const,
);
const MARKS: Readonly<Record<ThreatReach, string>> = { engages: 'X', trial: 'T', none: '.' };

const CASES: readonly ThreatBandsProps[] = LANGS.flatMap((lang) =>
  THREAT_PHASES.flatMap((phase) => TRIALS.map((trial) => ({ lang, phase, trial }))),
);

interface Tag {
  readonly attributes: string;
  readonly content: string;
}

function render(props: ThreatBandsProps): string {
  return renderToStaticMarkup(<ThreatBands {...props} />);
}

/** Good enough for elements that never nest inside themselves, which is all we query. */
function tags(html: string, name: string): Tag[] {
  const pattern = new RegExp(`<${name}(\\s[^>]*)?>(.*?)</${name}>`, 'gs');
  return [...html.matchAll(pattern)].map((match) => ({
    attributes: match[1] ?? '',
    content: match[2] ?? '',
  }));
}

function attribute(tag: Tag | undefined, name: string): string | undefined {
  return tag?.attributes.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
}

function text(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/[ \n]+/g, ' ')
    .trim();
}

function weaponRows(html: string): Tag[] {
  return tags(html, 'tr').filter((row) => attribute(row, 'data-weapon') !== undefined);
}

function phaseHeaders(html: string): Tag[] {
  return tags(html, 'th').filter((header) => attribute(header, 'data-phase') !== undefined);
}

describe('threat rules', () => {
  it('orders the phases from orbit to surface', () => {
    expect(THREAT_PHASES).toEqual(['orbit', 'hover', 'descent', 'surface']);
  });

  it.each([
    { trial: false, expected: STANDARD },
    { trial: true, expected: EXPERIMENTAL },
  ])('matches the engagement table when trial is $trial', ({ trial, expected }) => {
    const actual = THREAT_ROWS.map((row) => [
      row.weapon,
      THREAT_PHASES.map((phase) => MARKS[threatReach(row, phase, trial)]).join(''),
    ]);
    expect(actual).toEqual(expected);
  });

  it.each<{ phase: ThreatPhase; expected: string[] }>([
    { phase: 'orbit', expected: ['fighters'] },
    {
      phase: 'hover',
      expected: ['fighters', 'orbitalCannon', 'turrets', 'antiAirTank', 'combinedTank'],
    },
    { phase: 'descent', expected: ['antiAirTank', 'combinedTank', 'groundTank'] },
    { phase: 'surface', expected: ['antiAirTank', 'combinedTank', 'groundTank'] },
  ])('lists the eligible weapons in $phase', ({ phase, expected }) => {
    expect(eligibleThreats(phase, false)).toEqual(expected);
  });

  it('lets the trial add the orbital cannon in orbit and change nothing else', () => {
    expect(eligibleThreats('orbit', true)).toEqual(['fighters', 'orbitalCannon']);
    for (const phase of THREAT_PHASES.filter((candidate) => candidate !== 'orbit')) {
      expect(eligibleThreats(phase, true)).toEqual(eligibleThreats(phase, false));
    }
  });
});

describe('threatSummary', () => {
  it.each<ThreatBandsProps & { expected: string }>([
    {
      lang: 'en',
      phase: 'orbit',
      trial: false,
      expected: 'Can engage in orbit: defending fighters.',
    },
    {
      lang: 'en',
      phase: 'orbit',
      trial: true,
      expected: 'Can engage in orbit: defending fighters and orbital cannon (experimental).',
    },
    {
      lang: 'en',
      phase: 'hover',
      trial: false,
      expected:
        'Can engage in hover: defending fighters, orbital cannon, light and heavy turrets, anti-air tank, and combined tank.',
    },
    {
      lang: 'en',
      phase: 'descent',
      trial: false,
      expected: 'Can engage during descent: anti-air tank, combined tank, and ground tank.',
    },
    {
      lang: 'en',
      phase: 'surface',
      trial: false,
      expected: 'Can engage on the surface: anti-air tank, combined tank, and ground tank.',
    },
    {
      lang: 'fr',
      phase: 'orbit',
      trial: false,
      expected: 'Peuvent engager en orbite\u00a0: chasseurs défenseurs.',
    },
    {
      lang: 'fr',
      phase: 'orbit',
      trial: true,
      expected:
        'Peuvent engager en orbite\u00a0: chasseurs défenseurs et canon orbital (expérimental).',
    },
    {
      lang: 'fr',
      phase: 'hover',
      trial: false,
      expected:
        'Peuvent engager en survol\u00a0: chasseurs défenseurs, canon orbital, tourelles légères et lourdes, char antiaérien et char combiné.',
    },
    {
      lang: 'fr',
      phase: 'descent',
      trial: false,
      expected:
        'Peuvent engager en descente\u00a0: char antiaérien, char combiné et char terrestre.',
    },
    {
      lang: 'fr',
      phase: 'surface',
      trial: false,
      expected:
        'Peuvent engager en surface\u00a0: char antiaérien, char combiné et char terrestre.',
    },
  ])('$lang, $phase, trial $trial', ({ lang, phase, trial, expected }) => {
    expect(threatSummary(lang, phase, trial)).toBe(expected);
  });

  it('calls the cannon experimental only where the trial is what lets it engage', () => {
    for (const lang of LANGS) {
      expect(threatSummary(lang, 'hover', true)).toBe(threatSummary(lang, 'hover', false));
    }
  });
});

describe('ThreatBands markup', () => {
  it.each(CASES)('draws the whole grid: $lang, $phase, trial $trial', (props) => {
    const rows = weaponRows(render(props));
    const drawn = rows.map((row) => [
      attribute(row, 'data-weapon'),
      tags(row.content, 'td')
        .map((cell) => MARKS[attribute(cell, 'data-reach') as ThreatReach])
        .join(''),
    ]);
    expect(drawn).toEqual(props.trial ? EXPERIMENTAL : STANDARD);
  });

  it.each(CASES)('highlights one column only: $lang, $phase, trial $trial', (props) => {
    const html = render(props);
    const current = phaseHeaders(html).filter(
      (header) => attribute(header, 'aria-current') === 'step',
    );
    expect(current.map((header) => attribute(header, 'data-phase'))).toEqual([props.phase]);

    for (const row of weaponRows(html)) {
      const cells = tags(row.content, 'td').filter(
        (cell) => attribute(cell, 'data-current') === 'true',
      );
      expect(cells.map((cell) => attribute(cell, 'data-phase'))).toEqual([props.phase]);
    }
  });

  it.each(CASES)('describes the table by its summary: $lang, $phase, trial $trial', (props) => {
    const html = render(props);
    const summaryId = attribute(tags(html, 'table')[0], 'aria-describedby');
    const summary = tags(html, 'p').find((paragraph) => attribute(paragraph, 'id') === summaryId);
    expect(summaryId).toBeTruthy();
    expect(summary?.content).toBe(threatSummary(props.lang, props.phase, props.trial));
  });

  it.each<{ lang: ThreatLang; words: Record<ThreatReach, string> }>([
    {
      lang: 'en',
      words: {
        engages: 'can engage',
        trial: 'can engage, experimental range',
        none: 'cannot engage',
      },
    },
    {
      lang: 'fr',
      words: {
        engages: 'peut engager',
        trial: 'peut engager, portée expérimentale',
        none: 'ne peut pas engager',
      },
    },
  ])('states every cell in words, not only as a drawing: $lang', ({ lang, words }) => {
    const cells = tags(render({ lang, phase: 'orbit', trial: true }), 'td');
    expect(cells).toHaveLength(24);
    for (const cell of cells) {
      expect(text(cell.content)).toBe(words[attribute(cell, 'data-reach') as ThreatReach]);
    }
  });

  it('gives each state a different drawing', () => {
    const drawings = new Map<string, Set<string>>();
    for (const cell of tags(render({ lang: 'en', phase: 'hover', trial: true }), 'td')) {
      const reach = attribute(cell, 'data-reach') ?? '';
      const path = attribute(tags(cell.content, 'path')[0], 'd') ?? '';
      drawings.set(reach, (drawings.get(reach) ?? new Set<string>()).add(path));
    }
    expect([...drawings.keys()].sort()).toEqual(['engages', 'none', 'trial']);
    expect([...drawings.values()].every((paths) => paths.size === 1)).toBe(true);
    expect(new Set([...drawings.values()].flatMap((paths) => [...paths])).size).toBe(3);
  });

  it('hides every drawing from assistive technology', () => {
    const drawings = tags(render({ lang: 'fr', phase: 'hover', trial: true }), 'svg');
    expect(drawings.length).toBeGreaterThan(0);
    expect(drawings.every((svg) => attribute(svg, 'aria-hidden') === 'true')).toBe(true);
  });

  it.each<{ lang: ThreatLang; title: string; phases: string[]; weapons: string[] }>([
    {
      lang: 'en',
      title: 'Threat envelope',
      phases: ['Orbit', 'Hover', 'Descent', 'Surface'],
      weapons: [
        'Defending fighters',
        'Orbital cannon',
        'Light and heavy turrets',
        'Anti-air tank',
        'Combined tank',
        'Ground tank',
      ],
    },
    {
      lang: 'fr',
      title: 'Enveloppe de menace',
      phases: ['Orbite', 'Survol', 'Descente', 'Surface'],
      weapons: [
        'Chasseurs défenseurs',
        'Canon orbital',
        'Tourelles légères et lourdes',
        'Char antiaérien',
        'Char combiné',
        'Char terrestre',
      ],
    },
  ])('labels the table and its headers: $lang', ({ lang, title, phases, weapons }) => {
    const html = render({ lang, phase: 'orbit', trial: false });
    expect(html).toMatch(new RegExp(`^<div[^>]* lang="${lang}"`));
    expect(tags(html, 'caption').map((caption) => caption.content)).toEqual([title]);
    expect(phaseHeaders(html).map((header) => header.content)).toEqual(phases);

    const headers = tags(html, 'th');
    const rowHeaders = headers.filter((header) => attribute(header, 'scope') === 'row');
    const columnHeaders = headers.filter((header) => attribute(header, 'scope') === 'col');
    expect(rowHeaders.map((header) => text(header.content))).toEqual(weapons);
    expect(columnHeaders).toHaveLength(5);
  });

  it.each([
    { lang: 'en', word: 'experimental' },
    { lang: 'fr', word: 'expérimental' },
  ] as const)('marks the experimental cannon only during the trial: $lang', ({ lang, word }) => {
    const on = render({ lang, phase: 'surface', trial: true });
    const off = render({ lang, phase: 'surface', trial: false });

    const tagged = weaponRows(on).filter((row) => row.content.includes('threat-bands__tag'));
    expect(tagged.map((row) => attribute(row, 'data-weapon'))).toEqual(['orbitalCannon']);
    expect(text(tags(tagged[0]?.content ?? '', 'th')[0]?.content ?? '')).toContain(word);

    expect(tags(on, 'td').filter((cell) => attribute(cell, 'data-reach') === 'trial')).toHaveLength(
      1,
    );
    expect(text(off)).not.toContain(word);
    expect(off).not.toContain('threat-bands__glyph--trial');
  });

  it('exposes the chart as one named, keyboard-reachable group', () => {
    const html = render({ lang: 'en', phase: 'hover', trial: false });
    const group = html.match(/<div([^>]*role="group"[^>]*)>/)?.[1] ?? '';
    const label = group.match(/aria-labelledby="([^"]+)"/)?.[1];
    expect(label).toBeTruthy();
    expect(attribute(tags(html, 'caption')[0], 'id')).toBe(label);
    expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
    expect(html).not.toMatch(/<(?:button|a|input|select|form|script|style|img)\b/);
  });

  it('keeps ids unique when two charts share a page', () => {
    const html = renderToStaticMarkup(
      <>
        <ThreatBands lang="en" phase="orbit" trial={false} />
        <ThreatBands lang="fr" phase="surface" trial />
      </>,
    );
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
  });

  it.each(CASES)('shows no figures and no pace: $lang, $phase, trial $trial', (props) => {
    const copy = text(render(props));
    expect(copy).not.toMatch(/\d/);
    expect(copy).not.toMatch(/simulat|speed|vitesse|multipl|accél|×/i);
  });
});
