/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM_APP.md §14.198 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM_APP.md §14.198 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3/§5.1 | docs/DESIGN_SYSTEM_APP.md §14.150 | docs/MANUAL_PLAN.md §§5/10.128 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bestFed, DINERS, FOOD_VALUE, FOODS, mealDays } from '@atg/shared';
import type { FarmLineReading, PlanetBuilding, PlanetDetail } from '../api';
import { peopleLabels } from '../i18n/peopleLabels';
import { resourceName, type Language } from '../i18n/terms';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { FarmLines, type FarmOrders } from './FarmLines';
import { RecipePicker } from './RecipePicker';

const line = (recipe: FarmLineReading['recipe'], change: Partial<FarmLineReading> = {}): FarmLineReading =>
  ({ recipe, on: true, startedAt: null, readyAt: null, effBatchesPerDay: 5, limiting: null, ...change });
const farm = (level: number, lines: FarmLineReading[], change: Partial<PlanetBuilding> = {}) =>
  ({ id: 'farm', key: 'farm', level, status: 'active', recipe: lines[0]!.recipe, lines, ...change }) as unknown as PlanetBuilding;

let screen: LiveScreen;
afterEach(async () => screen?.close());
const read = (selector: string) => screen.all(selector).map((node) => (node.textContent ?? '').replace(/\s+/g, ' ').trim());
async function show(building: PlanetBuilding, lang: Language = 'en') {
  const orders = { choose: vi.fn<FarmOrders['choose']>(), switchLine: vi.fn<FarmOrders['switchLine']>() };
  screen = await mountScreen((now) => <FarmLines building={building} levelCap={3} lang={now} orders={orders} />, () => undefined);
  if (lang !== 'en') await screen.speak(lang);
  return orders;
}
const key = (name: RegExp) => screen.all('button').find((node) => name.test(node.getAttribute('aria-label') ?? node.textContent ?? ''))!;

describe('the foods of a farm', () => {
  it('says for each food what goes in, what comes out and whom it feeds best', async () => {
    await show(farm(2, [line('food_1'), line('food_3')]));
    const [first, second] = read('.farm-line');
    expect(first).toMatch(/Food 1 · Staple rations.*Working.*Goes in.*Carbon 5\.0 T\/day.*Water 5\.0 T\/day.*Phosphor 5\.0 T\/day.*Comes out ?5\.0 T\/day/);
    expect(first).toMatch(/Feeds both peoples alike ?75%/);
    expect(first).not.toMatch(/Humans|Vess/);
    expect(second).toMatch(/Food 2 · Cultured meals.*Silicon 5\.0 T\/day.*Feeds the Vess best.*Humans 50%.*Vess 100%/);
    expect(read('.farm-lines > .ls-help-row')[0]).toContain('2 of 2');
    expect(read('.farm-line__locked')).toEqual(['Opens at level 3']);
  });

  it('counts what a saving team really takes, and leaves what comes out', async () => {
    await show(farm(1, [line('food_1', { inputShare: 0.8 })]));
    expect(read('.farm-line')[0]).toMatch(/Carbon 4\.0 T\/day.*Water 4\.0 T\/day.*Comes out ?5\.0 T\/day/);
  });

  it('names the resource that a food lacks, and who takes its share', async () => {
    await show(farm(2, [line('food_1'), line('food_2', { effBatchesPerDay: 0, limiting: 'input:sulfur' })]));
    expect(read('.farm-line')[1]).toMatch(/Standing still ?The other foods take its share\. It resumes when the resource comes back\./);
    expect(screen.all('.farm-line__good').filter((node) => node.getAttribute('data-lacks')).map((node) => node.textContent)).toEqual(['Sulfur · missing']);
    await screen.speak('fr');
    expect(read('.farm-line')[1]).toMatch(/À l’arrêt ?Les autres nourritures prennent sa part.*Soufre · manque/);
  });

  it('promises no help from a food that does not work either', async () => {
    await show(farm(2, [line('food_1', { on: false, effBatchesPerDay: 0, limiting: 'stopped' }),
      line('food_2', { effBatchesPerDay: 0, limiting: 'input:sulfur' })]));
    expect(read('.farm-line')[0]).toContain('Stopped by you');
    expect(read('.farm-line')[1]).not.toContain('The other foods take its share');
    expect(read('.farm-line')[1]).toContain('It resumes when the resource comes back.');
  });

  it('stops, starts and changes one line, and adds the next one', async () => {
    const orders = await show(farm(3, [line('food_1'), line('food_2', { on: false, effBatchesPerDay: 0 })]));
    await screen.press(key(/^Stop Staple rations$/));
    await screen.press(key(/^Start Preserved food$/));
    expect(orders.switchLine.mock.calls).toEqual([[0, false], [1, true]]);
    await screen.press(key(/^Change Preserved food$/));
    await screen.press(key(/Add a food/));
    expect(orders.choose.mock.calls).toEqual([[1, true], [2, false]]);
  });

  /** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_SYSTEM_APP.md §14.198 */
  it('leaves the countdown to the account of the works when the panel shows it', async () => {
    const refit = farm(1, [line('food_1', { readyAt: '2999-01-01T00:00:00.000Z', effBatchesPerDay: 0 })]);
    screen = await mountScreen((now) => <FarmLines building={refit} levelCap={3} lang={now} timedAbove />, () => undefined);
    expect(screen.all('[role=timer]')).toHaveLength(0);
    expect(read('.farm-line')[0]).toContain('Retooling');
  });

  it('keeps no key that cannot work', async () => {
    // Every food is on a line: none is left to change to, none to add.
    await show(farm(3, FOODS.map((food) => line(food))));
    expect(screen.all('button').map((node) => node.getAttribute('aria-label') ?? '').filter((name) => /^Change/.test(name))).toEqual([]);
    expect(key(/Add a food/)).toBeUndefined();
    await screen.close();
    // A line at the workshop shows its time, the farm at the works gives no order.
    await show(farm(1, [line('food_1', { readyAt: '2999-01-01T00:00:00.000Z', effBatchesPerDay: 0 })]));
    expect(read('.farm-line')[0]).toContain('Retooling');
    expect(key(/^(Stop|Start|Change) /)).toBeUndefined();
    await screen.close();
    await show(farm(2, [line('food_1')], { status: 'constructing' }));
    expect(key(/Add a food|^(Stop|Start|Change) /)).toBeUndefined();
  });
});

const world = (change: object = {}) => ({
  id: 'home', name: 'Aube', climate: 'temperate',
  stock: { carbon: { amount: 40, ratePerDay: 0 }, water: { amount: 12, ratePerDay: 3 }, food_1: { amount: 80, ratePerDay: 0 }, food_3: { amount: 10, ratePerDay: 0 } },
  deposits: [{ resource: 'silicon', remainingT: 900 }],
  table: { needs: { human: 10, vess: 0 }, arrivals: {}, guests: {} },
  ...change,
}) as unknown as PlanetDetail;

describe('the choice of a food', () => {
  it('gives the value of each food for both peoples and what this world has', async () => {
    const pick = vi.fn();
    screen = await mountScreen((lang) => <RecipePicker key={lang} planet={world()} building="farm" onPick={pick} onCancel={() => undefined} />, () => undefined);
    for (const lang of ['en', 'fr'] as const) {
      await screen.speak(lang);
      const options = read('.ls-recipe-option');
      expect(options).toHaveLength(FOODS.length);
      FOODS.forEach((food, i) => {
        expect(options[i]).toContain(resourceName(lang, food).toLowerCase());
        const people = bestFed(food);
        // One figure when both peoples get the same.
        for (const diner of DINERS) expect(options[i]).toMatch(new RegExp(`${people ? peopleLabels[lang].names[diner] + ' ' : ''}${FOOD_VALUE[food][diner] * 100}\\s?%`));
        if (people) expect(options[i]).toContain(lang === 'en' ? 'Feeds' : 'Nourrit le mieux');
      });
    }
    await screen.speak('en');
    const [staple, , cultured] = read('.ls-recipe-option');
    expect(staple).toMatch(/Carbon 40\.0 T in store.*Water 12\.0 T in store · \+3\.0 T\/day.*Phosphor none here, a mine finds traces of it/);
    expect(cultured).toContain('Silicon 900 T in the ground');
    await screen.press(screen.all('.ls-recipe-option')[2]!);
    expect(pick).toHaveBeenCalledWith('food_3');
  });

  it('asks an orbital platform to bring in what it has not: no mine works there', async () => {
    screen = await mountScreen(() => <RecipePicker planet={{ ...world(), orbital: {} } as never} building="farm" onPick={() => undefined} onCancel={() => undefined} />, () => undefined);
    expect(read('.ls-recipe-option')[0]).toContain('Phosphor none here, bring it in');
  });

  it('leaves out the foods that the farm already grows', async () => {
    screen = await mountScreen((lang) => <RecipePicker key={lang} planet={world()} building="farm" taken={['food_1', 'food_2']} onPick={() => undefined} onCancel={() => undefined} />, () => undefined);
    expect(read('.ls-recipe-option')).toHaveLength(1);
    // @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.150
    expect(read('.ls-recipe-option__label')).toEqual(['Cultured meals']);
    expect(read('.ls-recipe-option__hint')[0]).toBe('1 T carbon + 1 T water + 1 T silicon → 1 T cultured meals');
  });
});

describe('the value of a closed pantry', () => {
  const available = (world: PlanetDetail) => {
    const stock = Object.fromEntries(Object.entries(world.stock).map(([k, v]) => [k, v.amount]));
    return mealDays(stock, world.table.needs);
  };
  it('counts real meals, in the order of the table', () => {
    // 80 T of staple rations are 60 meals, 10 T of cultured meals are 5 for Humans.
    expect(available(world())).toBeCloseTo(6.5);
    // The Vess eat their fine food first, the Humans then have staple rations alone.
    expect(available(world({ table: { needs: { human: 10, vess: 5 }, arrivals: {}, guests: {} } }))).toBeLessThan(6.5);
    expect(available(world({ table: { needs: { human: 0, vess: 0 }, arrivals: {}, guests: {} } }))).toBe(Infinity);
  });
});
