/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DurationFace } from './DurationFace';

type Lang = 'en' | 'fr';
type RealMs = readonly [number, number, number];

const HOUR = 3_600_000;
const DAY = 86_400_000;
const WEEK = 604_800_000;
const PARITY: RealMs = [HOUR, DAY, WEEK];

interface CellReading {
  readonly visible: string;
  readonly spoken: string;
  readonly html: string;
}

interface RowReading {
  readonly game: CellReading;
  readonly real: CellReading;
}

const SPOKEN = /<span class="duration-face__spoken">([^<]*)<\/span>/;

function render(lang: Lang, realMs: RealMs): string {
  return renderToStaticMarkup(<DurationFace lang={lang} realMs={realMs} />);
}

function textOf(html: string): string {
  return html
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function captures(html: string, pattern: RegExp): string[] {
  return [...html.matchAll(pattern)].map((match) => match[1] ?? '');
}

function readCell(html: string): CellReading {
  return {
    visible: textOf(html.replace(SPOKEN, '')),
    spoken: textOf(SPOKEN.exec(html)?.[1] ?? ''),
    html,
  };
}

function rowsOf(markup: string): RowReading[] {
  const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(markup)?.[1] ?? '';
  return captures(body, /<tr>([\s\S]*?)<\/tr>/g).map((row) => ({
    game: readCell(/<th scope="row">([\s\S]*?)<\/th>/.exec(row)?.[1] ?? ''),
    real: readCell(/<td>([\s\S]*?)<\/td>/.exec(row)?.[1] ?? ''),
  }));
}

function visibleDelays(lang: Lang, realMs: RealMs): string[] {
  return rowsOf(render(lang, realMs)).map(({ real }) => real.visible);
}

function spokenDelays(lang: Lang, realMs: RealMs): string[] {
  return rowsOf(render(lang, realMs)).map(({ real }) => real.spoken);
}

function columnHeadings(markup: string): string[] {
  return captures(markup, /<th scope="col">([^<]*)<\/th>/g);
}

/** Number of segments drawn with the given class, for each digit of a cell. */
function segmentCounts(cellHtml: string, className: string): number[] {
  const digits = captures(
    cellHtml,
    /<g class="duration-face__digit"[^>]*>([\s\S]*?)<\/g>/g,
  );
  return digits.map((digit) => {
    const path = new RegExp(`<path class="${className}" d="([^"]*)"`).exec(digit);
    return (path?.[1] ?? '').split('Z').length - 1;
  });
}

describe('DurationFace structure', () => {
  it.each([
    ['en', ['Game time', 'Real time'], ['1 hour', '1 day', '1 week']],
    ['fr', ['Temps de jeu', 'Temps réel'], ['1 heure', '1 jour', '1 semaine']],
  ] as const)('labels both columns and three rows in %s', (lang, columns, rows) => {
    const markup = render(lang, [1_000, 24_000, 168_000]);

    expect(columnHeadings(markup)).toEqual(columns);
    expect(rowsOf(markup).map(({ game }) => game.visible)).toEqual(rows);
    expect(markup).toContain(`lang="${lang}"`);
  });

  it('names each row as game time for assistive technology', () => {
    const spoken = (lang: Lang): string[] =>
      rowsOf(render(lang, PARITY)).map(({ game }) => game.spoken);

    expect(spoken('en')).toEqual(['1 game hour', '1 game day', '1 game week']);
    expect(spoken('fr')).toEqual([
      '1 heure de jeu',
      '1 jour de jeu',
      '1 semaine de jeu',
    ]);
  });

  it('gives the table a localized name', () => {
    const nameOf = (lang: Lang): string =>
      textOf(
        /<caption[^>]*>([\s\S]*?)<\/caption>/.exec(render(lang, PARITY))?.[1] ?? '',
      );

    expect(nameOf('en')).toBe('Real time for each span of game time');
    expect(nameOf('fr')).toBe('Temps réel pour chaque durée de jeu');
  });

  it('keeps every heading when game time and real time are equal', () => {
    const markup = render('en', PARITY);

    expect(columnHeadings(markup)).toEqual(['Game time', 'Real time']);
    expect(markup.match(/<th scope="row">/g)).toHaveLength(3);
    expect(visibleDelays('en', PARITY)).toEqual(['1 h', '1 d', '7 d']);
    expect(visibleDelays('fr', PARITY)).toEqual(['1 h', '1 j', '7 j']);
  });

  it('leaves the dialog, its title and its controls to the host', () => {
    expect(render('en', PARITY)).not.toMatch(
      /<(?:dialog|button|input|select|textarea|a|h[1-6]|canvas|img)\b|role=|tabindex=/i,
    );
  });
});

describe('DurationFace delays', () => {
  it('reads one second, twenty-four seconds and 168 seconds', () => {
    const realMs: RealMs = [1_000, 24_000, 168_000];

    expect(visibleDelays('en', realMs)).toEqual(['1 s', '24 s', '2 min 48 s']);
    expect(visibleDelays('fr', realMs)).toEqual(['1 s', '24 s', '2 min 48 s']);
    expect(spokenDelays('en', realMs)).toEqual([
      '1 second',
      '24 seconds',
      '2 minutes 48 seconds',
    ]);
    expect(spokenDelays('fr', realMs)).toEqual([
      '1 seconde',
      '24 secondes',
      '2 minutes 48 secondes',
    ]);
  });

  it.each([
    [0.6, '1 ms'],
    [42, '42 ms'],
    [142.857, '143 ms'],
    [999.6, '1 s'],
    [1_500, '1 s 500 ms'],
    [3_428.571, '3 s 429 ms'],
    [59_999.7, '1 min'],
    [90_400, '1 min 30 s'],
    [3_599_600, '1 h'],
    [DAY - 1_000, '23 h 59 min 59 s'],
    [DAY - 400, '1 d'],
    [DAY + 20_000, '1 d 20 s'],
    [93_784_000, '1 d 2 h 3 min 4 s'],
    [6 * WEEK, '42 d'],
    [400 * DAY + 12 * HOUR, '400 d 12 h'],
  ] as const)('reads %d milliseconds as "%s"', (ms, expected) => {
    expect(visibleDelays('en', [ms, ms, ms])).toEqual([
      expected,
      expected,
      expected,
    ]);
  });

  it('localizes days in short and spoken forms', () => {
    const realMs: RealMs = [DAY, 93_784_000, 6 * WEEK];

    expect(visibleDelays('fr', realMs)).toEqual([
      '1 j',
      '1 j 2 h 3 min 4 s',
      '42 j',
    ]);
    expect(spokenDelays('fr', realMs)).toEqual([
      '1 jour',
      '1 jour 2 heures 3 minutes 4 secondes',
      '42 jours',
    ]);
    expect(spokenDelays('en', realMs)).toEqual([
      '1 day',
      '1 day 2 hours 3 minutes 4 seconds',
      '42 days',
    ]);
  });

  it('never shows a positive delay as zero', () => {
    const realMs: RealMs = [Number.MIN_VALUE, 0.001, 0.49];

    expect(visibleDelays('en', realMs)).toEqual(['< 1 ms', '< 1 ms', '< 1 ms']);
    expect(spokenDelays('en', realMs)[0]).toBe('less than 1 millisecond');
    expect(spokenDelays('fr', realMs)[0]).toBe('moins de 1 milliseconde');
  });

  it.each([
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    0,
    -1,
    Number.MAX_VALUE,
  ])('reports %d as unavailable without affecting the other rows', (ms) => {
    expect(visibleDelays('en', [1_000, ms, 5_000])).toEqual([
      '1 s',
      'Unavailable',
      '5 s',
    ]);
    expect(visibleDelays('fr', [1_000, ms, 5_000])).toEqual([
      '1 s',
      'Indisponible',
      '5 s',
    ]);
  });

  it('keeps three rows when delays are missing at run time', () => {
    const incomplete = [1_000] as unknown as RealMs;

    expect(visibleDelays('en', incomplete)).toEqual([
      '1 s',
      'Unavailable',
      'Unavailable',
    ]);
  });
});

describe('DurationFace numerals', () => {
  it('lights the segments of every digit', () => {
    const [first, second, third] = rowsOf(render('en', [123, 456, 789]));
    const [ten] = rowsOf(render('en', [10, 10, 10]));
    const lit = (row: RowReading | undefined): number[] =>
      segmentCounts(row?.real.html ?? '', 'duration-face__lit');
    const unlit = (row: RowReading | undefined): number[] =>
      segmentCounts(row?.real.html ?? '', 'duration-face__unlit');

    expect(lit(first)).toEqual([2, 5, 5]);
    expect(lit(second)).toEqual([4, 5, 6]);
    expect(lit(third)).toEqual([3, 7, 6]);
    expect(lit(ten)).toEqual([2, 6]);
    expect(unlit(third)).toEqual([4, 0, 1]);
  });

  it('draws a distinct shape for each digit', () => {
    const drawings = [10, 23, 45, 67, 89].flatMap((ms) => {
      const [row] = rowsOf(render('en', [ms, ms, ms]));
      return captures(
        row?.real.html ?? '',
        /<path class="duration-face__lit" d="([^"]*)"/g,
      );
    });

    expect(drawings).toHaveLength(10);
    expect(new Set(drawings).size).toBe(10);
  });

  it('hides the short form whenever a spoken form is present', () => {
    const [row] = rowsOf(render('en', PARITY));

    expect(row?.real.html).toMatch(
      /^<span class="duration-face__spoken">1 hour<\/span><span class="duration-face__value" aria-hidden="true">/,
    );
  });
});

describe('DurationFace discretion', () => {
  it.each(['en', 'fr'] as const)('states durations and nothing else in %s', (lang) => {
    const samples: readonly RealMs[] = [
      PARITY,
      [1_000, 24_000, 168_000],
      [HOUR / 7, DAY / 7, WEEK / 7],
    ];

    for (const realMs of samples) {
      const markup = render(lang, realMs);
      const text = textOf(markup);

      expect(text).not.toMatch(/[×✕✖*%:/]|\d\s*x\b|\bx\s*\d/i);
      expect(text).not.toMatch(
        /\brate|ratio|speed|factor|multipl|accel|setting|develop/i,
      );
      expect(text).not.toMatch(
        /vitesse|rythme|facteur|cadence|accélér|réglage|développ/i,
      );
      expect(markup).not.toMatch(/\sdata-|\stitle=|\sstyle=|<!--/);
    }
  });

  it('does not carry the unrounded input into the markup', () => {
    const markup = render('en', [HOUR / 7, DAY / 7, WEEK / 7]);

    expect(visibleDelays('en', [HOUR / 7, DAY / 7, WEEK / 7])).toEqual([
      '8 min 34 s',
      '3 h 25 min 43 s',
      '1 d',
    ]);
    expect(markup).not.toContain('514285');
    expect(markup).not.toContain('12342857');
  });
});
