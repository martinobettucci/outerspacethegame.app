/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @verifies docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @verifies docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import {
  ALL_BUILDING_KEYS, ALL_RESOURCE_IDS, buildHours, BUILDINGS, purposeOf, resolveCost, type BuildingKey,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { durationPair } from '../hooks/durations';
import { withStore } from '../testkit/fixtures';
import { mountScreen } from '../testkit/liveScreen';
import { LevelUpReview } from './LevelUpReview';

const world = (key: BuildingKey, level: 1 | 2, over: object = {}, stock = 1_000_000, store: object = {}) =>
  withStore({
    id: 'home', name: 'Aube', climate: 'temperate', tiles: 6, population: 2_000, deposits: [], colony: {},
    buildings: [{ id: 'b', key, level, status: 'active', recipe: null }],
    stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount: stock, ratePerDay: 0 }])),
    tech: { governingArchetypes: ['industrialist', 'mercantile', 'civic'], worksFactor: 1, maxLevel: {}, unlocked: [] },
    ...over,
  } as unknown as PlanetDetail, store);

let screen: Awaited<ReturnType<typeof mountScreen>>;
let mounted = false;
const unmount = async () => {
  if (mounted) await screen.close();
  mounted = false;
};
afterEach(unmount);

async function open(planet: PlanetDetail, extra: { pay?: () => Promise<void> } = {}) {
  const pay = vi.fn(extra.pay ?? (async () => {}));
  const close = vi.fn();
  screen = await mountScreen(
    <LevelUpReview world={planet} buildingId="b" scale={1} pay={pay} close={close} />,
  );
  mounted = true;
  return { pay, close };
}
const words = (selector: string) => screen.all(selector).map((node) => node.textContent ?? '').join(' ').replace(/\s/gu, ' ');
const confirm = () => screen.all('.unlock-confirm')[0]!;

/** A government that may raise the building, so that only the price decides. */
const governed = (key: BuildingKey) => ({
  tech: { governingArchetypes: [BUILDINGS[key].politicsFromLevel?.archetype ?? 'civic'], worksFactor: 1, maxLevel: {}, unlocked: [] },
});

describe('LevelUpReview', () => {
  it('opens for every building and both level changes: purpose, table, price, time, then pays once', async () => {
    for (const key of ALL_BUILDING_KEYS) {
      for (const level of [1, 2] as const) {
        const { pay, close } = await open(world(key, level, governed(key)));
        const where = `${key} ${level}`;
        expect(words('.unlock-review'), where).toContain(purposeOf('building', key, 'en'));
        expect(screen.all('.level-table tbody tr').length, where).toBeGreaterThan(0);
        for (const [resource, amount] of Object.entries(resolveCost(BUILDINGS[key].levelUpCost[level - 1]!, 'temperate'))) {
          expect(words('.unlock-confirm'), where).toContain(amount!.toLocaleString('en-US'));
          expect(resource).toBeTruthy();
        }
        expect(words('.unlock-review'), where).toContain(durationPair(buildHours(key, level + 1) * 3_600_000, 1, 'en').replace(/\s/gu, ' '));
        expect(pay, where).not.toHaveBeenCalled();
        await screen.press(screen.all('.unlock-cancel')[0]!);
        expect(close, where).toHaveBeenCalledTimes(1);
        expect(pay, where).not.toHaveBeenCalled();
        await screen.press(confirm());
        await screen.press(confirm());
        expect(pay, where).toHaveBeenCalledTimes(1);
        await unmount();
      }
    }
  }, 30_000);

  it('shows the forecast in the telescope purpose and the first upgrade in both languages', async () => {
    await open(world('telescope', 1));
    for (const lang of ['en', 'fr'] as const) {
      await screen.speak(lang);
      const forecast = lang === 'fr' ? 'prévisions météo' : 'weather forecasts';
      expect(purposeOf('building', 'telescope', lang)).toContain(forecast);
      expect(words('.unlock-review')).toContain(purposeOf('building', 'telescope', lang));
      expect(words('.unlock-review')).toContain(lang === 'fr'
        ? 'Donne les prévisions météo des mondes à portée.' : 'Shows weather forecasts for worlds in range.');
    }
  });

  it('opens on Cancel and speaks the active language', async () => {
    await open(world('mine', 1));
    expect(screen.focused()).toBe(screen.all('.unlock-cancel')[0]);
    await screen.speak('fr');
    expect(words('.unlock-review')).toContain(purposeOf('building', 'mine', 'fr'));
    expect(words('.unlock-confirm')).toContain('Améliorer');
  });

  // @verifies docs/BACKLOG.md#O5-28 | docs/BACKLOG.md#O5-32 | docs/DESIGN_SYSTEM_APP.md §14.149
  it('warns that an empty store makes the works wait, names what it lacks, and still sends the order', async () => {
    const { pay } = await open(world('mine', 1, {}, 0));
    expect(words('[data-testid=works-short]')).toMatch(/does not cover the first hour of the works: .* needed, 0 T available.*You can start them now/);
    expect(words('.unlock-answer')).toMatch(/^Will wait for: /);
    await screen.speak('fr');
    expect(words('[data-testid=works-short]')).toMatch(/Vous pouvez les lancer maintenant/);
    expect(words('.unlock-answer')).toMatch(/^Attendra : /);
    expect(confirm().getAttribute('aria-disabled')).not.toBe('true');
    await screen.press(confirm());
    expect(pay).toHaveBeenCalledTimes(1);
  });

  it('warns that the store runs short, and still sends the order', async () => {
    const price = resolveCost(BUILDINGS.mine.levelUpCost[0]!, 'temperate');
    const goods = Object.entries(price) as [string, number][];
    // Half of one good, all of the others: a whole day of works stops at its middle.
    const store = { stock: Object.fromEntries(goods.map(([k, t], i) => [k, i ? t : t / 2])) };
    const { pay } = await open(world('mine', 1, {}, 0, store));
    expect(words('[data-testid=works-short]')).toMatch(/runs short in 11 h 59 min real time.*no end can be foreseen/);
    expect(words('.unlock-answer')).toMatch(/^Runs short in 11 h 59 min real time: /);
    expect(words('.unlock-review')).toContain('Before you confirm');
    await screen.speak('fr');
    expect(words('[data-testid=works-short]')).toMatch(/Le stock manque dans 11 h 59 min en temps réel/);
    await screen.press(confirm());
    expect(pay).toHaveBeenCalledTimes(1);
  });

  it('gives the end when the flows bring the good back, and keeps the reserve of the residents apart', async () => {
    const price = resolveCost(BUILDINGS.mine.levelUpCost[0]!, 'temperate');
    const [first] = Object.keys(price) as [keyof typeof price];
    const full = Object.fromEntries(Object.entries(price).map(([k, t]) => [k, t! * 2]));
    await open(world('mine', 1, {}, 0, { stock: { ...full, [first]: price[first]! / 2 }, base: { [first]: price[first]! / 4 } }));
    expect(words('[data-testid=works-short]')).toContain('Expected end in');
    await unmount();
    await open(world('mine', 1, {}, 0, { stock: full, kept: { [first]: price[first]! } }));
    expect(words('.unlock-review')).toContain('What the residents use in three days');
    expect(words('.unlock-bill')).toContain(price[first]!.toLocaleString('en-US') + ' T available');
    expect(screen.all('[data-testid=works-covered]')).toHaveLength(1);
  });

  it('names the government that the level asks for', async () => {
    const { pay } = await open(world('market', 1, {
      tech: { governingArchetypes: ['civic'], worksFactor: 1, maxLevel: {}, unlocked: [] },
    }));
    expect(confirm().getAttribute('aria-disabled')).toBe('true');
    expect(words('.unlock-answer')).toMatch(/mercantile/i);
    await screen.press(confirm());
    expect(pay).not.toHaveBeenCalled();
  });

  it('refuses a level that this world does not reach', async () => {
    const { pay } = await open(world('mine', 1, {
      tech: { governingArchetypes: ['civic'], worksFactor: 1, maxLevel: { mine: 1 }, unlocked: [] },
    }));
    expect(confirm().getAttribute('aria-disabled')).toBe('true');
    expect(words('.unlock-answer')).toContain('This world cannot take this building to L2.');
    await screen.press(confirm());
    expect(pay).not.toHaveBeenCalled();
  });

  it('keeps the window open on a refusal', async () => {
    const { close } = await open(world('depot', 1), {
      pay: () => Promise.reject({ status: 409, error: 'insufficient_resources', message: '' }),
    });
    await act(async () => { await screen.press(confirm()); });
    expect(words('.unlock-answer')).toBe('Insufficient resources. Check available stock.');
    expect(close).not.toHaveBeenCalled();
  });
});
