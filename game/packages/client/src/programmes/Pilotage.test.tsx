/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Pilotage, passages } from './Pilotage';
import type { Anchorage, Passage, PilotageProps, Via } from './Pilotage';

const dock = (id: string, x: number, y: number, own = false): Anchorage => ({
  id,
  name: `Dock ${id}`,
  x,
  y,
  own,
});
const link = (id: string, a: string, b: string, more: Partial<Passage> = {}): Passage => ({
  id,
  a,
  b,
  resource: 'he',
  toll: 12,
  ...more,
});

describe('passages', () => {
  const home = dock('home', 0, 0);
  const away = dock('away', 100, 0);
  const p = dock('p', 10, 0);
  const q = dock('q', 90, 0);
  const find = (
    gates: readonly Passage[],
    discount = 1,
    points: readonly Anchorage[] = [home, away, p, q],
  ) => passages(home, away, points, gates, discount);

  it('offers both orientations, nearest first, with one way flown distances', () => {
    const list = find([link('g', 'q', 'p')]);
    expect(list.map(({ key, distance }) => [key, distance])).toEqual([
      ['g:p', 20],
      ['g:q', 180],
    ]);
    expect(list[0]).toMatchObject({ entry: p, exit: q, fee: 12, exempt: false });
  });

  it('never enters at the destination nor exits at the origin, and breaks ties by key', () => {
    const list = find([link('g2', 'away', 'p'), link('g1', 'q', 'home')]);
    expect(list.map((via) => via.key)).toEqual(['g1:home', 'g2:p']);
  });

  it('keeps a direct pair in its only legal orientation', () => {
    const list = find([link('g', 'away', 'home')]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ key: 'g:home', distance: 0, fee: 12 });
  });

  it('applies the discount multiplier to a single toll', () => {
    expect(find([link('g', 'p', 'q')], 0.5)[0]?.fee).toBe(6);
  });

  it.each(['p', 'q'])('waives the toll when dock %s is owned', (id) => {
    const points = [p, q].map((point) => ({ ...point, own: point.id === id }));
    expect(find([link('g', 'p', 'q')], 1, points)[0]).toMatchObject({ fee: 0, exempt: true });
  });

  it('keeps a free gate that names no resource', () => {
    expect(find([link('g', 'p', 'q', { resource: null, toll: 0 })])[0]).toMatchObject({
      fee: 0,
      exempt: false,
    });
  });

  it.each([
    ['an unknown dock', link('g', 'p', 'nowhere')],
    ['a gate looping on one dock', link('g', 'p', 'p')],
    ['an unreadable toll', link('g', 'p', 'q', { toll: Number.NaN })],
    ['a negative toll', link('g', 'p', 'q', { toll: -1 })],
    ['a toll without resource', link('g', 'p', 'q', { resource: null })],
  ])('leaves out %s', (_label, gate) => {
    expect(find([gate])).toEqual([]);
  });

  it('leaves out unusable discounts, positions and destinations', () => {
    const gates = [link('g', 'p', 'q')];
    for (const discount of [Number.NaN, -0.1, 1.2]) expect(find(gates, discount)).toEqual([]);
    expect(find(gates, 1, [p, dock('q', Number.NaN, 0)])).toEqual([]);
    expect(passages(home, home, [p, q], gates, 1)).toEqual([]);
  });
});

describe('Pilotage', () => {
  const home = dock('H', 0, 0);
  const away = dock('A', 103, 16);
  const entry = dock('E', 3, 4);
  const exit = dock('X', 103, 4);
  const gate = link('g', 'E', 'X', { toll: 10 });
  const via: Via = { key: 'g:E', gate, entry, exit, distance: 17, fee: 10, exempt: false };
  const markup = (more: Partial<PilotageProps> = {}) =>
    renderToStaticMarkup(
      <Pilotage
        home={home}
        away={away}
        via={via}
        lang="en"
        hold={{ he: 12 }}
        cap={15}
        resourceName={(id) => (id === 'he' ? 'Helium' : id)}
        {...more}
      />,
    );
  const read = (more?: Partial<PilotageProps>) =>
    markup(more)
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ');

  it('counts only the remaining passages and reports the protected amount separately', () => {
    const quote = { ...via, fee: 0.25, gate: { ...gate, toll: 0.25 } };
    const aboard = { via: quote, protectedT: 1, cap: 0.25, hold: { he: 0.25 } };
    const leg = read({ ...aboard, remaining: 1 });
    expect(leg).toContain('Protected cargo 1 Helium');
    expect(leg).toContain('Spare cargo already aboard 0.25 Helium');
    expect(leg).toContain('Return toll covered up to the signed limit.');
    expect(read({ ...aboard, remaining: 2 })).toContain('Missing: 0.25 Helium');
    expect(read({ ...aboard, remaining: 1, hold: {} })).toContain('Missing for the return · 0.25 Helium');
    expect(read({ ...aboard, remaining: 0, hold: {} })).toContain(
      'All crossings on this circuit have cleared.',
    );
    expect(read({ ...aboard, remaining: 1, lang: 'fr' })).toContain(
      'Retour couvert jusqu’au plafond signé.',
    );
  });

  it('reads both journeys with their distances, directions and unknown dispersion', () => {
    const text = read();
    const [outward = '', back = ''] = text.slice(text.indexOf('Outward')).split(' Return ');
    expect(outward).toContain('Dock H to Dock E 5 pc · bearing 143°');
    expect(outward).toContain(
      'Dock E to Dock X Gate transit, arrival dispersion unknown · toll 10 Helium',
    );
    expect(outward).toContain('Dock X to Dock A 12 pc · bearing 180° · nominal, dispersion unknown');
    expect(back).toContain('Dock A to Dock X 12 pc · bearing 000°');
    expect(back).toContain('Dock X to Dock E Gate transit');
    expect(back).toContain('Dock E to Dock H 5 pc · bearing 323° · nominal, dispersion unknown');
    expect(text).toContain('17 pc flown each way, plus unknown dispersion');
  });

  it('separates the quote, the signed maximum, the spare cargo and the shortfall', () => {
    const text = read();
    expect(text).toContain('Toll today, both passages 20 Helium');
    expect(text).toContain('Most payable, both passages 30 Helium');
    expect(text).toContain('Spare cargo already aboard 12 Helium');
    expect(text).toContain('Shortfall at today’s toll 8 Helium');
    expect(text).toContain('covers one passage, not both. Missing: 8 Helium.');
    expect(text).toContain('Cargo carried for sale and expected return receipts are not counted.');
  });

  const holds: [Record<string, number>, string][] = [
    [{}, 'does not cover one passage. Missing for both: 20 Helium.'],
    [{ he: 20 }, 'At the signed limit, 10 Helium would be missing.'],
    [{ he: 30 }, 'Covers both tolls, up to the signed limit.'],
    [{ he: Number.NaN }, 'Spare cargo is unreadable.'],
  ];
  it.each(holds)('judges the spare cargo %j', (hold, expected) => {
    expect(read({ hold })).toContain(expected);
  });

  it('ignores inherited properties and discount rounding noise', () => {
    const odd = { ...via, gate: { ...gate, resource: 'constructor' } };
    expect(read({ via: odd, hold: {} })).toContain('Spare cargo already aboard 0 constructor');
    const noisy = read({ via: { ...via, fee: 7 * 0.1 }, hold: { he: 1.4 }, cap: 0.7 });
    expect(noisy).toContain('Covers both tolls, up to');
  });

  it('reports a toll above the signed limit even with enough cargo', () => {
    const text = read({ cap: 9, hold: { he: 500 } });
    expect(text).toContain('the order does not authorise this payment');
    expect(text).not.toContain('Covers both tolls');
  });

  it('shows an exemption as today’s state and keeps the signed exposure', () => {
    const text = read({ via: { ...via, entry: { ...entry, own: true }, fee: 0, exempt: true } });
    expect(text).toContain('0 Helium (listed 10 Helium)');
    expect(text).toContain('No toll today: you own a gate dock (Dock E).');
    expect(text).toContain('Most payable, both passages 30 Helium');
  });

  it('keeps unreadable figures unknown', () => {
    expect(read({ cap: Number.NaN })).toContain('Most payable, both passages unknown');
    const undeclared = read({ via: { ...via, gate: { ...gate, resource: null } } });
    expect(undeclared).toContain('Shortfall at today’s toll unknown');
    const lost = markup({ home: { ...home, x: Number.NaN } });
    expect(lost).toContain('Positions unreadable');
    expect(lost).not.toContain('pilotage-chart');
  });

  it('draws no flight for a direct pair but keeps the dispersion', () => {
    const direct = { via: { ...via, entry: home, exit: away, distance: 0 } };
    expect(markup()).toContain('pilotage-flow');
    expect(markup(direct)).not.toMatch(/pilotage-flow|NaN/);
    expect(read(direct)).toContain('Already at the gate dock, no flight');
    expect(read(direct)).toContain('After each crossing, allow up to 15 pc to reach the dock.');
  });

  it('reads in French with French figures', () => {
    const text = read({ lang: 'fr', via: { ...via, fee: 7.5 } });
    expect(text).toContain('Dock H vers Dock E 5 pc · cap 143°');
    expect(text).toContain('Péage actuel, un passage 7,5 Helium (affiché 10 Helium)');
    expect(text).toContain('couvre un passage, pas les deux. Manque : 3 Helium.');
  });

  it('keeps long names whole, escapes them and labels the panel', () => {
    const long = 'Interminable'.repeat(12);
    const html = markup({ home: { ...home, name: `${long}<b>` } });
    expect(html).toContain(`${long}&lt;b&gt;`);
    const id = /aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(html).toContain(`<h3 id="${id}">Port pilotage</h3>`);
  });
});
