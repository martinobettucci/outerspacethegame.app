/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @verifies docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
/** The block of the stock inspection and the board it opens. */
import { act, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ResourceId } from '@atg/shared';
import { mountScreen, type Service } from '../testkit/liveScreen';
import { StockMonitor } from '../components/StockMonitor';
import { StockUsesContext, type StockUsesSource } from './context';
import type { UsePlace } from './stockUses';
import { building, reading, unlocked, world } from './world.fixture';

vi.mock('../scenes/three/VesselStage', () => ({ ObjectStage: () => null }));

let screen: Awaited<ReturnType<typeof mountScreen>>;
afterEach(() => screen?.close());

const service: Service = ({ path }) =>
  path === '/npcs/pods/prices' || path.includes('pod')
    ? { body: { prices: {}, eligibility: { eligible: false } } }
    : path === '/diplomacy/assembly' ? { body: { factions: [], seats: [] } } : undefined;

const mineWorld = (stock = 1_000_000) =>
  world({ buildings: [building('mine', { level: 1 })], tech: unlocked('mine'), stock });

async function open(lang: 'en' | 'fr' = 'en', source: Partial<StockUsesSource> = {}, stock?: number) {
  const went: UsePlace[] = [];
  const closed = vi.fn();
  const planet = mineWorld(stock);
  function Inspection() {
    const [good, select] = useState<ResourceId | null>(null);
    return <StockUsesContext.Provider value={{ reading: reading(planet), go: (place) => went.push(place), ...source }}>
      <button type="button" onClick={() => select('ore')}>cell</button>
      {good && <StockMonitor world={planet} selected={good} select={select} close={() => { closed(); select(null); }} />}
    </StockUsesContext.Provider>;
  }
  screen = await mountScreen(<Inspection />, service, lang);
  await screen.press(screen.find('button', 'cell'));
  return { went, closed };
}

const key = () => screen.all('[data-stock="uses"]')[0]!;
const sourceKey = () => screen.all('[data-stock="sources"]')[0]!;
const windows = () => screen.all('[role="dialog"]').length;
const keydown = async (name: string, shiftKey = false) => {
  const target = screen.focused();
  await act(async () => {
    target.dispatchEvent({ type: 'keydown', key: name, shiftKey, bubbles: true, target } as never);
  });
  await screen.wait(0);
};
const escape = () => keydown('Escape');
const tiles = () => screen.all('.uses-tile');

describe.each(['en', 'fr'] as const)('both keys of the stock window (%s)', (lang) => {
  it('opens the two boards in turn and returns to the right key on Escape and close', async () => {
    const planet = world({ buildings: [building('mine', { recipe: 'extract:ore' })], tech: unlocked('mine'),
      planet: { deposits: [{ resource: 'ore', remainingT: 200 }] } });
    const { closed } = await open(lang, { reading: reading(planet) });
    expect(screen.all('.uses-key').map((el) => el.getAttribute('data-stock'))).toEqual(['sources', 'uses']);
    // A long breakdown can scroll on a short screen. Both keys stay just
    // under the product selector, before any variable-height readings.
    expect(screen.all('.sample-panel > .uses-block,.sample-panel > .sample-readings')
      .map((el) => el.getAttribute('class'))).toEqual(['uses-block', 'sample-readings']);
    const name = lang === 'fr' ? 'Où en trouver' : 'Where to get it';
    expect(sourceKey().textContent).toContain(name);
    await screen.press(sourceKey());
    expect(windows()).toBe(2);
    expect(sourceKey().getAttribute('aria-expanded')).toBe('true');
    expect(key().getAttribute('aria-expanded')).toBe('false');
    expect(tiles()).toHaveLength(Number(sourceKey().textContent.match(/\d+/)![0]));
    const cross = screen.find('.uses-window .hw-key');
    expect(screen.focused()).toBe(cross);
    await keydown('Tab', true);
    expect(screen.focused()).toBe(tiles().at(-1));
    await keydown('Tab');
    expect(screen.focused()).toBe(cross);
    expect(screen.all('.uses-window [data-resource-picture]')).toHaveLength(1);
    expect(screen.all('.uses-window h2')[0]!.textContent).toContain(name);
    expect(screen.all('.uses-group h3')[0]!.textContent).toBe(lang === 'fr' ? 'Produire ici' : 'Produce here');
    // The day is a maximum, in the figures of the window behind.
    expect(tiles()[0]!.textContent).toContain(lang === 'fr' ? 'jusqu’à 10,0\u00a0T/jour' : 'up to 10.0\u00a0T/day');
    const before = screen.all('.sample-name h3')[0]!.textContent;
    await keydown('ArrowRight');
    expect(screen.all('.sample-name h3')[0]!.textContent).toBe(before);
    await escape();
    expect(screen.focused()).toBe(sourceKey());
    await screen.press(key());
    await screen.press(screen.all('.uses-window .hw-key')[0]!);
    expect(screen.focused()).toBe(key());
    expect(closed).not.toHaveBeenCalled();
    await escape();
    expect(screen.focused().textContent).toBe('cell');
    expect(screen.orders()).toEqual([]);
  });

  it('writes what recycling returns in kilograms, and keeps a price exact', async () => {
    const none = { actives: 0, seniors: 0, children: 0 };
    const forged = { actives: 40, seniors: 8, children: 0 };
    const planet = world({ buildings: [building('workshop')], planet: {
      population: 48, peoples: { counts: { human: none, vess: none, forged }, forged: { awakeShare: 1, maintained: 1 }, workshop: { capacity: 4 } },
    } });
    await open(lang, { reading: reading(planet) });
    vi.stubGlobal('HTMLCanvasElement', class {});
    for (let i = 0; i < 40 && !screen.all('.sample-name h3')[0]!.textContent.match(/^(Light steel|Acier léger)$/); i++) {
      await keydown('ArrowRight');
    }
    await screen.press(sourceKey());
    const back = screen.all('.uses-tile[data-use="recycle"] .uses-amount')[0]!.textContent;
    expect(back).toMatch(/^\d+([.,]\d)?\u00a0(kg|T)$/);
    await escape();
    await screen.press(key());
    for (const el of screen.all('.uses-amount')) expect(el.textContent).not.toMatch(/up to|jusqu’à/);
  });

  it('gives a locked file the keyboard without submitting an order', async () => {
    const { went, closed } = await open(lang, { reading: reading(world({ planet: {
      deposits: [{ resource: 'ore', remainingT: 200 }],
    } })) });
    await screen.press(sourceKey());
    const tile = screen.all('.uses-tile[data-locked]')[0]!;
    expect(tile.querySelectorAll('svg')).toHaveLength(1);
    expect(tile.textContent).toContain(lang === 'fr' ? 'À débloquer' : 'Unlock first');
    await screen.press(tile);
    expect(went).toEqual([{ at: 'tech', node: 'mine' }]);
    expect(windows()).toBe(0);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(screen.orders()).toEqual([]);
  });

  it('only replaces the missing key by its own message', async () => {
    const planet = world({ tech: unlocked('mine') });
    await open(lang, { reading: reading(planet) });
    expect(screen.all('[data-stock="sources"]')).toHaveLength(0);
    expect(screen.all('.uses-none')[0]!.textContent).toBe(lang === 'fr' ? 'Aucune source connue.' : 'No known source.');
    expect(key()).toBeDefined();
  });
});

describe.each([
  ['en', 'Can be spent', 'Build', 'Level up'],
  ['fr', 'Peut être dépensé', 'Construire', 'Monter de niveau'],
] as const)('where a stock can be spent (%s)', (lang, title, build, level) => {
  it('counts the uses on one key and draws them in their groups', async () => {
    await open(lang);
    const n = Number(key().textContent.match(/\d+/)![0]);
    expect(key().textContent).toContain(title);
    expect(windows()).toBe(1);
    await screen.press(key());
    expect(windows()).toBe(2);
    expect(tiles()).toHaveLength(n);
    const heads = screen.all('.uses-group h3').map((h) => h.textContent);
    expect(heads).toContain(build);
    expect(heads).toContain(level);
    // The good is drawn once, at the head; a tile draws the thing and its amount.
    expect(screen.all('.uses-window [data-resource-picture]')).toHaveLength(1);
    for (const tile of tiles()) expect(tile.querySelectorAll('img')).toHaveLength(1);
  });

  it('closes with Escape and gives the keyboard back, one window at a time', async () => {
    const { closed } = await open(lang);
    await screen.press(key());
    expect(screen.focused().closest('.uses-window')).not.toBeNull();
    await escape();
    expect(windows()).toBe(1);
    expect(screen.focused()).toBe(key());
    expect(closed).not.toHaveBeenCalled();
    await escape();
    expect(windows()).toBe(0);
    expect(screen.focused().textContent).toBe('cell');
  });
});

describe('the board', () => {
  it('leaves by its cross with the keyboard on the key', async () => {
    await open();
    await screen.press(key());
    await screen.press(screen.all('.uses-window .hw-key')[0]!);
    expect(windows()).toBe(1);
    expect(screen.focused()).toBe(key());
  });

  it('closes both windows on a press and goes to the place, ordering nothing', async () => {
    const { went, closed } = await open();
    await screen.press(key());
    await screen.press(tiles().find((tile) => tile.getAttribute('data-use') === 'level:mine:2')!);
    expect(windows()).toBe(0);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(went).toEqual([{ at: 'panel', buildingId: 'b-mine', mark: 'level' }]);
    expect(screen.orders()).toEqual([]);
  });

  it('keeps the arrows of the board away from the product behind it', async () => {
    await open();
    await screen.press(key());
    const head = () => screen.all('.sample-name h3')[0]!.textContent;
    const before = head();
    await keydown('ArrowRight');
    expect(head()).toBe(before);
    expect(windows()).toBe(2);
  });

  it('says in amber and in words that the store is short', async () => {
    await open('en', {}, 0);
    await screen.press(key());
    const tile = tiles().find((t) => t.getAttribute('data-use') === 'level:mine:2')!;
    expect(tile.getAttribute('data-short')).toBe('true');
    expect(tile.textContent).toContain('Not enough in store');
    expect(tile.querySelectorAll('svg')).toHaveLength(1);
  });

  it('says that nothing takes a good, with no key', async () => {
    const planet = world({ tech: { available: [], maskAllowed: [] } });
    await open('en', { reading: reading(planet) });
    await screen.wait(0);
    expect(screen.all('[data-stock="uses"]')).toHaveLength(0);
    expect(screen.all('.uses-none').map((el) => el.textContent)).toContain('Nothing here takes it.');
  });
});

describe('the inspection window says each thing once', () => {
  it.each(['en', 'fr'] as const)('writes the class of the good over its name only (%s)', async (lang) => {
    await open(lang);
    expect(screen.all('.sample-family')).toHaveLength(0);
    expect(screen.all('.sample-name small')).toHaveLength(1);
    expect(screen.all('.sample-panel > p')).toHaveLength(0);
    // The help of the arrows stays for a screen reader.
    const help = screen.all('[role="dialog"]')[0]!.getAttribute('aria-describedby')!;
    expect(document.getElementById(help)!.textContent)
      .toContain(lang === 'en' ? 'Arrow keys change product' : 'Flèches pour changer de produit');
  });

  it('has no block where the world cannot be read', async () => {
    const planet = mineWorld();
    screen = await mountScreen(<StockMonitor world={planet} selected="ore" select={() => {}} close={() => {}} />);
    expect(screen.all('.uses-block')).toHaveLength(0);
  });
});
