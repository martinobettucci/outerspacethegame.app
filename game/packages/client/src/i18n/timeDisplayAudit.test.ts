/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
import type { Locator } from './timeDisplayAudit';
import { describe, expect, it } from 'vitest';

import { assertPublicTime, findTimeLeak } from './timeDisplayAudit';

const NARROW_SPACE = '\u202f';
const NO_BREAK_SPACE = '\u00a0';

describe('findTimeLeak: clock settings', () => {
  it.each([
    'Simulation clock',
    'simulation clock ×3600',
    'Durations hold at any game speed',
    'Time multiplier',
    'The clock speed can be changed',
    'About 12 seconds at this speed',
    '1 s real time at this speed',
    'The world runs 60 times faster than real time',
    'Horloge de simulation',
    'HORLOGE DE SIMULATION',
    'Horloge de la simulation',
    'Quelle que soit la vitesse du jeu',
    'Environ 12 secondes à cette vitesse',
    '12 SECONDES À CETTE VITESSE',
    'Le vaisseau arrive dans 12 secondes réelles à cette vitesse',
    'Multiplicateur de temps',
    'Vitesse de l’horloge',
  ])('reports "%s" whatever the rate', (text) => {
    expect(findTimeLeak(text, { forbiddenRate: 1 })?.reason).toBe('clock-setting');
  });
});

describe('findTimeLeak: multipliers tied to the clock', () => {
  it.each([
    'Real time at ×1',
    'Temps réel à ×1',
    'Requested scale ×60',
    'Requested scale ×…',
    'Échelle demandée ×3 600',
    'Development ×',
    'Development ×3600',
    'Développement ×60',
    'Mode développement : ×60',
    'Clock (×60)',
    'Horloge : ×60',
    'Time scale x60',
    'Échelle de temps ×60',
    '×60 real time',
    '60× temps réel',
    'The clock runs 60 times faster',
    'L’horloge tourne 60 fois plus vite',
    'Clock\n×60',
    'Real time\t×1',
    'Temps réel · ×1',
  ])('reports "%s" even when the forbidden rate is 1', (text) => {
    expect(findTimeLeak(text, { forbiddenRate: 1 })?.reason).toBe('clock-rate');
  });
});

describe('findTimeLeak: lone multipliers', () => {
  it.each([
    '×3600',
    'x3600',
    '3600×',
    '×3 600',
    `×${NARROW_SPACE}3${NARROW_SPACE}600`,
    `×3${NO_BREAK_SPACE}600`,
    '×\u200b3600',
    '(×3 600)',
    '×3.6k',
    'Day 12 · ×3 600',
    'Jour 12 ×3 600',
    '12:04 ×3 600',
    'Commandant\n×3 600\nFlotte',
  ])('reports %j by default', (text) => {
    expect(findTimeLeak(text)?.reason).toBe('bare-rate');
  });

  it('reads separators by the conventions of the language', () => {
    expect(findTimeLeak('×3,600', { lang: 'en' })?.reason).toBe('bare-rate');
    expect(findTimeLeak('×3,600', { lang: 'fr' })).toBeNull();
    expect(findTimeLeak('×3,6', { lang: 'fr', forbiddenRate: 3.6 })?.reason).toBe('bare-rate');
    expect(findTimeLeak('×3.600', { lang: 'en' })).toBeNull();
    expect(findTimeLeak(`×3${NARROW_SPACE}600`, { lang: 'fr' })?.reason).toBe('bare-rate');
  });

  it('accepts either reading when the language is unknown', () => {
    expect(findTimeLeak('×3,600')?.reason).toBe('bare-rate');
    expect(findTimeLeak('×3,600', { forbiddenRate: 3.6 })?.reason).toBe('bare-rate');
  });

  it('matches only the forbidden rate', () => {
    expect(findTimeLeak('×60')).toBeNull();
    expect(findTimeLeak('×60', { forbiddenRate: 60 })?.reason).toBe('bare-rate');
    expect(findTimeLeak('×36000')).toBeNull();
  });

  it.each(['×1', '×2', '×3 600', '3600×', 'Day 12 · ×3 600'])(
    'leaves "%s" alone when the forbidden rate is 1',
    (text) => {
      expect(findTimeLeak(text, { forbiddenRate: 1 })).toBeNull();
    },
  );
});

describe('findTimeLeak: legitimate game text', () => {
  const legitimate = [
    '',
    '1 game hour · 1 s real time',
    '1 heure de jeu · 1 s de temps réel',
    '1 s real time\nG ×1',
    '1 s real time\n×2',
    'G ×1',
    'G ×1 Clock 12:04',
    'Clock: 12:04',
    'Horloge : 12:04',
    'Cruise speed ×2',
    'Vitesse du vaisseau ×3',
    'Vitesse de croisière ×1,5',
    'The ship reaches the gate in 40 seconds at this speed',
    'Le vaisseau atteint la porte en 40 secondes à cette vitesse',
    '120 metres per second at this speed',
    'Engine upgrade: thrust ×1.5',
    'Amélioration du moteur : poussée ×1,5',
    'Build time ×0.8',
    'Travel time multiplier ×0.5',
    'Temps de construction ×0,8',
    'Multiplicateur du temps de construction ×0,8',
    'Price ×1.2',
    'Prix ×1,2',
    '+3 600 cr',
    'Cargo ×3,600',
    'Fret ×3 600',
    'Iron ore\t×3,600',
    'Atomic clock ×2',
    'Zoom ×4',
    'Zoom · ×3,600',
    'Map zoom, requested scale ×2',
    'Colony development ×1.5',
    'Development level 3',
    'Berth #3600',
    '3.6k t',
    '3 × 600 t',
    '1920×1080',
  ];

  it.each(legitimate)('accepts %j at the default rate', (text) => {
    expect(findTimeLeak(text)).toBeNull();
  });

  it.each(legitimate)('accepts %j when the forbidden rate is 1', (text) => {
    expect(findTimeLeak(text, { forbiddenRate: 1 })).toBeNull();
  });
});

describe('findTimeLeak: result and options', () => {
  it('quotes the original spelling and nothing around it', () => {
    expect(findTimeLeak('Vega · 9 120 cr · Échelle demandée ×60 · Quai 4')).toEqual({
      reason: 'clock-rate',
      excerpt: 'Échelle demandée ×60',
    });
  });

  it('locates the excerpt on later lines', () => {
    expect(findTimeLeak('Éléonore\r\n\r\nQuai  4\n  Horloge de simulation : 12')?.excerpt).toBe(
      'Horloge de simulation',
    );
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('refuses a rate of %s', (rate) => {
    expect(() => findTimeLeak('', { forbiddenRate: rate })).toThrow(/forbiddenRate/);
  });
});

// ---------------------------------------------------------------------------
// Assertion, against a fake that allows observations only
// ---------------------------------------------------------------------------

interface FakeNode {
  text?: string;
  attributes?: Readonly<Record<string, string>>;
  /** Hides the node and everything under it. */
  hidden?: boolean;
  /** No box of its own, while its children still show. */
  boxless?: boolean;
  /** Listed by a query, then removed before it is read. */
  gone?: boolean;
  /** Present, but reading it fails. */
  broken?: boolean;
  children?: readonly FakeNode[];
}

function shownDescendants(node: FakeNode): FakeNode[] {
  if (node.hidden === true) return [];
  return (node.children ?? [])
    .filter((child) => child.hidden !== true)
    .flatMap((child) => [child, ...shownDescendants(child)]);
}

function renderedText(node: FakeNode): string {
  return [node, ...shownDescendants(node)]
    .map((shown) => shown.text ?? '')
    .filter((text) => text !== '')
    .join('\n');
}

function select(node: FakeNode, selector: string): FakeNode[] {
  const shown = shownDescendants(node).filter((child) => child.boxless !== true);
  if (selector === '*:visible') return shown;
  const attribute = /^\[([a-z-]+)\]:visible$/.exec(selector)?.[1];
  if (attribute === undefined) throw new Error(`Unexpected selector: ${selector}`);
  return shown.filter((child) => child.attributes?.[attribute] !== undefined);
}

function fakeLocator(nodes: readonly FakeNode[], calls: string[] = []): Locator {
  const single = (): FakeNode => {
    const [node, ...others] = nodes;
    if (node === undefined || others.length > 0) throw new Error('Strict mode violation');
    return node;
  };

  const observations = {
    count: () => Promise.resolve(nodes.filter((node) => node.gone !== true).length),
    all: () => Promise.resolve(nodes.map((node) => fakeLocator([node], calls))),
    isVisible: () => {
      const node = single();
      return Promise.resolve(node.hidden !== true && node.boxless !== true);
    },
    innerText: () => Promise.resolve(renderedText(single())),
    getAttribute: (name: string) => {
      const node = single();
      return node.gone === true || node.broken === true
        ? Promise.reject(new Error('Attribute read failed'))
        : Promise.resolve(node.attributes?.[name] ?? null);
    },
    locator: (selector: string) => fakeLocator(select(single(), selector), calls),
  };

  return new Proxy(observations, {
    get(target, property) {
      if (property === 'then') return undefined;
      if (!Object.hasOwn(target, property)) {
        throw new Error(`Not a permitted observation: ${String(property)}`);
      }
      calls.push(String(property));
      return Reflect.get(target, property) as unknown;
    },
  }) as unknown as Locator;
}

describe('assertPublicTime', () => {
  it('accepts a public page in either language', async () => {
    const english = fakeLocator([
      {
        text: '1 game hour · 1 s real time',
        children: [{ text: 'G ×1', attributes: { title: 'Cruise speed ×2' } }],
      },
    ]);
    const french = fakeLocator([
      {
        text: '1 heure de jeu · 1 s de temps réel',
        children: [{ text: 'Zoom ×4', attributes: { 'aria-label': 'Poussée ×1,5' } }],
      },
    ]);

    await expect(assertPublicTime(english, { lang: 'en' })).resolves.toBeUndefined();
    await expect(assertPublicTime(french, { lang: 'fr' })).resolves.toBeUndefined();
  });

  it('reports visible text with a minimal excerpt', async () => {
    const root = fakeLocator([{ text: 'Commander Vega · Real time at ×1 · 9,120 cr' }]);

    await expect(assertPublicTime(root)).rejects.toThrow(
      new Error('Public time leak in visible text [clock-rate]: "Real time at ×1"'),
    );
  });

  it.each(['title', 'aria-label'])('reports a leaking %s on a descendant', async (name) => {
    const root = fakeLocator([
      { children: [{ children: [{ attributes: { [name]: 'Horloge de simulation' } }] }] },
    ]);

    await expect(assertPublicTime(root, { lang: 'fr' })).rejects.toThrow(
      `Public time leak in ${name} [clock-setting]: "Horloge de simulation"`,
    );
  });

  it.each(['title', 'aria-label'])('reports a leaking %s on the root itself', async (name) => {
    const root = fakeLocator([{ attributes: { [name]: 'Development ×3600' } }]);

    await expect(assertPublicTime(root)).rejects.toThrow(`Public time leak in ${name}`);
  });

  it('passes the options on to the classifier', async () => {
    const root = fakeLocator([{ text: '×3,600' }]);

    await expect(assertPublicTime(root, { lang: 'en' })).rejects.toThrow('[bare-rate]');
    await expect(assertPublicTime(root, { lang: 'fr' })).resolves.toBeUndefined();
    await expect(
      assertPublicTime(root, { lang: 'en', forbiddenRate: 1 }),
    ).resolves.toBeUndefined();
  });

  it('ignores hidden content', async () => {
    const root = fakeLocator([
      {
        text: 'Quai 4',
        children: [
          {
            hidden: true,
            text: 'Horloge de simulation',
            children: [{ attributes: { title: 'Simulation clock ×3600' } }],
          },
        ],
      },
    ]);

    await expect(assertPublicTime(root)).resolves.toBeUndefined();
  });

  it('checks a root without a box whose children are visible', async () => {
    const root = fakeLocator([{ boxless: true, children: [{ text: 'Game speed' }] }]);

    await expect(assertPublicTime(root)).rejects.toThrow('[clock-setting]');
  });

  it('refuses a root that would check nothing', async () => {
    await expect(assertPublicTime(fakeLocator([]))).rejects.toThrow('found 0');
    await expect(assertPublicTime(fakeLocator([{}, {}]))).rejects.toThrow('found 2');
    await expect(assertPublicTime(fakeLocator([{ hidden: true }]))).rejects.toThrow('visible root');
  });

  it('skips an element that left the page and still reads the others', async () => {
    const gone: FakeNode = { gone: true, attributes: { title: 'Quai 4' } };
    const leaking: FakeNode = { attributes: { title: 'Game speed' } };

    await expect(assertPublicTime(fakeLocator([{ children: [gone] }]))).resolves.toBeUndefined();
    await expect(assertPublicTime(fakeLocator([{ children: [gone, leaking] }]))).rejects.toThrow(
      'Public time leak in title',
    );
  });

  it('does not hide a read failure on an element that is still present', async () => {
    const root = fakeLocator([{ children: [{ broken: true, attributes: { title: 'Quai 4' } }] }]);

    await expect(assertPublicTime(root)).rejects.toThrow('Attribute read failed');
  });

  it('reads each attribute once on a page of 1,000 labelled nodes', async () => {
    const calls: string[] = [];
    const children = Array.from({ length: 1_000 }, (_, index) => ({
      text: `Berth ${index}`,
      attributes: { title: `Berth ${index}` },
    }));

    await assertPublicTime(fakeLocator([{ children }], calls));

    // One read per titled node, plus one per attribute on the root.
    expect(calls.filter((call) => call === 'getAttribute')).toHaveLength(1_002);
    expect(calls.filter((call) => call === 'innerText')).toHaveLength(1);
    expect(calls.length).toBeLessThan(1_020);
  });
});
