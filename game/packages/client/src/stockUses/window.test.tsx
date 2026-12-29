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

const key = () => screen.all('.uses-key')[0]!;
const windows = () => screen.all('[role="dialog"]').length;
const keydown = async (name: string) => {
  const target = screen.focused();
  await act(async () => {
    target.dispatchEvent({ type: 'keydown', key: name, bubbles: true, target } as never);
  });
  await screen.wait(0);
};
const escape = () => keydown('Escape');
const tiles = () => screen.all('.uses-tile');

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
    expect(screen.all('.uses-key')).toHaveLength(0);
    expect(screen.all('.uses-none')[0]!.textContent).toBe('Nothing here takes it.');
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
