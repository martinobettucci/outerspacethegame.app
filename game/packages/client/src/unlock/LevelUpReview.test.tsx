/** @verifies docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import {
  ALL_BUILDING_KEYS, ALL_RESOURCE_IDS, BUILD_HOURS_BY_LEVEL, BUILDINGS, purposeOf, resolveCost, type BuildingKey,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { durationPair } from '../hooks/durations';
import { mountScreen } from '../testkit/liveScreen';
import { LevelUpReview } from './LevelUpReview';

const world = (key: BuildingKey, level: 1 | 2, over: object = {}, stock = 1_000_000) =>
  ({
    id: 'home', name: 'Aube', climate: 'temperate', tiles: 6, population: 2_000, deposits: [], colony: {},
    buildings: [{ id: 'b', key, level, status: 'active', recipe: null }],
    stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount: stock, ratePerDay: 0 }])),
    tech: { governingArchetypes: ['industrialist', 'mercantile', 'civic'], worksFactor: 1, maxLevel: {}, unlocked: [] },
    ...over,
  }) as unknown as PlanetDetail;

let screen: Awaited<ReturnType<typeof mountScreen>>;
let mounted = false;
const unmount = async () => {
  if (mounted) await screen.close();
  mounted = false;
};
afterEach(unmount);

async function open(planet: PlanetDetail, extra: { instalments?: boolean; pay?: () => Promise<void> } = {}) {
  const pay = vi.fn(extra.pay ?? (async () => {}));
  const close = vi.fn();
  screen = await mountScreen(
    <LevelUpReview world={planet} buildingId="b" instalments={extra.instalments} scale={1} pay={pay} close={close} />,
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
        expect(words('.unlock-review'), where).toContain(durationPair(BUILD_HOURS_BY_LEVEL[level]! * 3_600_000, 1, 'en').replace(/\s/gu, ' '));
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

  it('opens on Cancel and speaks the active language', async () => {
    await open(world('mine', 1));
    expect(screen.focused()).toBe(screen.all('.unlock-cancel')[0]);
    await screen.speak('fr');
    expect(words('.unlock-review')).toContain(purposeOf('building', 'mine', 'fr'));
    expect(words('.unlock-confirm')).toContain('Améliorer');
  });

  it('names the missing goods before the payment and does not send it', async () => {
    const { pay } = await open(world('mine', 1, {}, 1));
    expect(confirm().getAttribute('aria-disabled')).toBe('true');
    expect(words('.unlock-answer')).toContain('short');
    await screen.press(confirm());
    expect(pay).not.toHaveBeenCalled();
  });

  it('asks nothing now from a world that pays in instalments', async () => {
    const { pay } = await open(world('mine', 1, {}, 0), { instalments: true });
    expect(words('.unlock-review')).toContain('instalments');
    await screen.press(confirm());
    expect(pay).toHaveBeenCalledTimes(1);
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
