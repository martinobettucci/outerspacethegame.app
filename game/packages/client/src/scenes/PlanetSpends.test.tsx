/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM_APP.md §14.198 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM_APP.md §14.198 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @verifies docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.150 */
/** @verifies docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/** @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 */
/** @verifies docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_RESOURCE_IDS, BUILDINGS, EFFICIENCY_MU, GEAR, constructionPace, disassemblyRefund, efficiency, purposeOf } from '@atg/shared';
import { durationPair } from '../hooks/durations';
import type { PlanetDetail } from '../api';
import { characterName, postWords } from '../i18n/buildingPosts';
import { withStore } from '../testkit/fixtures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { PlanetSpends, type ColonyAsk } from './PlanetSpends';

const world = (building: object = {}, store: object = {}) =>
  withStore({
    id: 'home', name: 'Aube', climate: 'temperate', tiles: 6, population: 2_000, deposits: [], colony: null,
    buildings: [{
      id: 'b', key: 'clinic', level: 1, status: 'active', recipe: null, tileIndex: 2, upgradeTo: null,
      demolition: { paid: { ore: 40, carbon: 7 }, returns: { ore: 20, carbon: 3.5 } },
      ...building,
    }],
    stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount: 100, ratePerDay: 0 }])),
    tech: { governingArchetypes: ['civic'], worksFactor: 1, maxLevel: {}, unlocked: [] },
  } as unknown as PlanetDetail, store);

let screen: LiveScreen;
afterEach(async () => screen?.close());

async function open(asked: ColonyAsk, planet = world()) {
  const close = vi.fn();
  const accepted = vi.fn();
  screen = await mountScreen(
    <PlanetSpends planet={planet} asked={asked} scale={1} close={close} accepted={accepted} />,
    () => ({ body: { ok: true, refunded: { ore: 20, carbon: 3.5 } } }),
  );
  return { close, accepted };
}
const words = (selector: string) => screen.all(selector).map((node) => node.textContent ?? '').join(' ').replace(/\s/gu, ' ');
const confirm = () => screen.all('.unlock-confirm')[0]!;
const rows = () => screen.all('.level-table tbody tr').map((row) => row.textContent!.replace(/\s/gu, ' '));

describe('PlanetSpends', () => {
  it.each(['build', 'levelUp'] as const)('quotes a crew for %s without sending it until approval', async kind => {
    const planet = world({ key: 'mine' }, { freeWorkers: 25 });
    planet.tech.construction = { industry: 0.75, engineer: 0.2, trade: 0.1, rank: 0 };
    planet.tech.available = ['mine', 'smelter', 'prefabrication_1'];
    planet.tech.maskAllowed = planet.tech.available;
    planet.tech.unlocked = ['mine'];
    await open(kind === 'build' ? { kind, building: 'mine', tile: 1, recipe: 'extract:ore' } : { kind, buildingId: 'b' }, planet);
    const quote = () => words('[data-testid=construction-pace]');
    expect(quote()).toContain('Normal duration');
    expect(quote()).toMatch(/25%.*20%/);
    expect(words('.unlock-review')).not.toMatch(/prefabrication/i);
    const dial = screen.all('input[type=range]')[0]!;
    expect(dial.getAttribute('max')).toBe(kind === 'build' ? '20' : '25');
    const before = words('.unlock-bill'), price = words('.unlock-confirm');
    await screen.type(dial, '10');
    // The crew is written once, in its own field.
    expect(screen.all('.crew-slider input[type=number]')[0]!.value).toBe('10');
    expect(dial.getAttribute('aria-valuetext')).toBe('10k');
    expect(quote()).toContain('Engineers by trade');
    expect(words('.unlock-bill')).not.toBe(before);
    expect(words('.unlock-bill')).toMatch(/an hour/);
    expect(words('.unlock-confirm')).toBe(price);
    expect(screen.orders()).toEqual([]);
    await screen.speak('fr');
    expect(quote()).toContain('Durée normale');
    expect(dial.getAttribute('aria-valuetext')).toBe('10k');
    expect(words('.unlock-bill')).toContain('par heure');
    // What stops meanwhile is said once: not again as « the building stays closed ».
    if (kind === 'levelUp') {
      expect(words('.unlock-review')).toContain('rien n’est produit ni consommé');
      expect(words('.unlock-review')).not.toContain('reste fermé');
    }
    await screen.press(confirm());
    expect(screen.orders()).toMatchObject([{ method: 'POST', path: kind === 'build'
      ? '/planets/home/build' : '/planets/home/buildings/b/levelup', body: { workers: 10 } }]);
  });
  it.each([true, false])('only offers a better post or another industrial voice when already seen (%s)', async known => {
    const planet = world({}, { freeWorkers: 0 });
    planet.tech.governingArchetypes = [known ? 'industrialist' : 'civic'];
    planet.governance = { ...planet.governance, governors: [], max: 1 };
    planet.tech.construction = { industry: known ? 0.75 : 1, engineer: known ? 0.05 : 0, trade: 0, rank: 0 };
    await open({ kind: 'build', building: 'mine', tile: 1, recipe: 'extract:ore' }, planet);
    if (!known) {
      expect(screen.all('[data-testid=pace-hints]')).toHaveLength(0);
      return;
    }
    const hints = () => words('[data-testid=pace-hints]');
    expect(hints()).toMatch(/industrial.*20%/i);
    expect(hints()).toMatch(/engineer.*dock/i);
    await screen.speak('fr');
    expect(hints()).toMatch(/industriel.*20\s*%/i);
    expect(hints()).toMatch(/ingénieur.*quai/i);
  });
  it('only names the next visible study and explains the lower bound', async () => {
    const planet = world({}, { freeWorkers: 20 });
    planet.tech.construction = { industry: 0.5, engineer: 0.3, trade: 0.1, rank: 1 };
    planet.tech.available = ['smelter', 'prefabrication_1', 'prefabrication_2', 'prefabrication_3'];
    planet.tech.maskAllowed = planet.tech.available;
    planet.tech.unlocked = ['smelter', 'prefabrication_1'];
    await open({ kind: 'build', building: 'mine', tile: 1, recipe: 'extract:ore' }, planet);
    expect(words('[data-testid=pace-hints]')).toMatch(/Prefabrication II\b/);
    expect(words('.unlock-review')).not.toContain('Prefabrication III');
    await screen.type(screen.all('input[type=range]')[0]!, '20');
    expect(words('[data-testid=construction-pace]')).toContain('1 h 30 min');
    expect(words('[data-testid=construction-pace]')).toMatch(/minimum/i);
    expect(screen.all('[data-testid=pace-hints]')).toHaveLength(0);
  });
  it('switches the open review from a timed stop to the ship’s instant change', async () => {
    const planet = world({ key: 'mine', recipe: 'extract:ore' });
    planet.tech.governingArchetypes = ['industrialist'];
    planet.tech.worksFactor = 0.75;
    planet.governance = { ...planet.governance, governors: [], personalShipParked: true };
    // A captain's local clock may be well ahead of this world.
    planet.receivedAtMs = Date.now();
    planet.serverNowMs = planet.receivedAtMs - 60_000;
    planet.nextInstantRetoolMs = planet.serverNowMs + 1800;
    await open({ kind: 'retool', buildingId: 'b', recipe: 'extract:carbon' }, planet);
    const review = () => words('.unlock-review');
    expect(review()).toContain('18 h');
    expect(review()).toContain('this building does not work');
    expect(review()).toMatch(/Next instant change on this world in \d+ s\./);
    await screen.wait(3000);
    expect(review()).toContain('At once');
    expect(review()).toContain('personal ship on the ground');
    expect(review()).toContain('24 game hours');
    expect(review()).not.toMatch(/does not work|cannot be cancelled|18 h/);
    await screen.speak('fr');
    expect(review()).toContain('Immédiatement');
    expect(review()).toContain('vaisseau personnel au sol');
    expect(review()).not.toContain('ne fonctionne pas');
    expect(screen.orders()).toEqual([]);
  });

  it('names the governors and promises no stop to a farm line when free', async () => {
    const planet = world({ key: 'farm', recipe: 'food_1', lines: [{ recipe: 'food_1', on: true }] });
    planet.tech.governingArchetypes = ['industrialist'];
    planet.governance = { ...planet.governance, personalShipParked: false };
    planet.nextInstantRetoolMs = 0;
    await open({ kind: 'retool', buildingId: 'b', recipe: 'food_3', line: 0 }, planet);
    expect(words('.unlock-review')).toContain('Industrialist governors');
    expect(words('.unlock-review')).not.toMatch(/makes nothing|stands still|personal ship/);
  });

  it('shows only the shortened yard stop under mixed government', async () => {
    const planet = world({ key: 'shipyard', recipe: 'engine_cold' });
    planet.tech.governingArchetypes = ['industrialist', 'scientific'];
    planet.tech.worksFactor = 0.75;
    planet.nextInstantRetoolMs = null;
    await open({ kind: 'retool', buildingId: 'b', recipe: 'engine_hot' }, planet);
    expect(words('.unlock-review')).toContain('18 h');
    expect(words('.unlock-review')).toContain('this building does not work');
    expect(words('.unlock-review')).not.toMatch(/instant change|At once/);
  });

  it('names the engine of its star for a yard that was never retooled', async () => {
    const planet = world({ key: 'shipyard', recipe: null });
    planet.natalEngine = 'cold';
    planet.nextInstantRetoolMs = null;
    await open({ kind: 'retool', buildingId: 'b', recipe: 'engine_hot' }, planet);
    expect(words('.unlock-review')).toContain('cold');
    expect(words('.unlock-review')).not.toContain('from —');
  });

  /** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 */
  it.each([['mine', 'extract:ore', 'extract:carbon', undefined], ['farm', 'food_1', 'food_3', 0]] as const)(
    'puts a crew on the timed retool of a %s and sends it with the order', async (key, from, recipe, line) => {
      const planet = world({ key, recipe: from, ...(line === 0 && { lines: [{ recipe: from, on: true }] }) }, { freeWorkers: 25 });
      const terms = { industry: 1, engineer: 0, trade: 0, rank: 0 };
      planet.tech.construction = terms;
      planet.nextInstantRetoolMs = null;
      await open({ kind: 'retool', buildingId: 'b', recipe, line }, planet);
      const pace = () => words('[data-testid=construction-pace]');
      const time = (workers: number) => durationPair(constructionPace(1, terms, workers, undefined, 'retool').hours * 3_600_000, 1, 'en')
        .replace(/\s/gu, ' ');
      expect(pace()).toContain(time(0));
      const dial = screen.all('input[type=range]')[0]!;
      expect(dial.getAttribute('max')).toBe('20');
      await screen.type(dial, '20');
      expect(pace()).toContain('With this crew' + time(20));
      // The duration is in the block of the crew and nowhere else.
      const review = words('.unlock-review');
      expect(review.split(time(20))).toHaveLength(2);
      expect(review).not.toMatch(/cannot be cancelled|same goods/);
      await screen.press(confirm());
      expect(screen.orders()).toMatchObject([{ path: '/planets/home/buildings/b/retool', body: { recipe, workers: 20 } }]);
    });

  it('shows no crew for an instant change and sends none', async () => {
    const planet = world({ key: 'mine', recipe: 'extract:ore' }, { freeWorkers: 25 });
    planet.tech.governingArchetypes = ['industrialist'];
    planet.nextInstantRetoolMs = 0;
    await open({ kind: 'retool', buildingId: 'b', recipe: 'extract:carbon' }, planet);
    expect(screen.all('[data-testid=construction-pace]')).toHaveLength(0);
    await screen.press(confirm());
    expect(screen.orders()[0]!.body).toEqual({ recipe: 'extract:carbon' });
  });

  it('takes one level of artificial land and says what closes', async () => {
    const land = world({ key: 'artificial_land', level: 2, tileIndex: null });
    await open({ kind: 'demolish', buildingId: 'b' }, land);
    expect(words('.unlock-review')).toMatch(/Dismantle .*L2/);
    expect(words('.unlock-review')).toMatch(/Artificial plot 2 closes at once.*goes down to L1.*used a day after this: 4/);
    expect(words('[data-part=refund], .unlock-review')).toContain('20');
    await screen.press(confirm());
    expect(screen.orders()).toHaveLength(1);
  });

  it('keeps artificial land while a building stands on its last plot', async () => {
    const land = world({ key: 'artificial_land', level: 2, tileIndex: null });
    land.buildings.push({ ...land.buildings[0]!, id: 'c', key: 'clinic', tileIndex: 6 + 1 });
    await open({ kind: 'demolish', buildingId: 'b' }, land);
    expect(words('.unlock-answer')).toBeTruthy();
    await screen.press(confirm());
    expect(screen.orders()).toEqual([]);
    land.buildings[1] = { ...land.buildings[1]!, tileIndex: 6 };
    await screen.close();
    await open({ kind: 'demolish', buildingId: 'b' }, land);
    await screen.press(confirm());
    expect(screen.orders()).toHaveLength(1);
  });

  it('names the holder of a building before demolition and sends that identity exactly once', async () => {
    const holderId = 'keeper';
    await open({ kind: 'demolish', buildingId: 'b', holderId }, world({ holder: { id: holderId } }));
    const name = characterName(holderId);
    expect(words('.unlock-review')).toContain(postWords.en.lose(name));
    await screen.speak('fr');
    expect(words('.unlock-review')).toContain(postWords.fr.lose(name));
    await screen.press(confirm());
    await screen.press(confirm());
    expect(screen.orders()).toEqual([{ method: 'POST', path: '/planets/home/buildings/b/demolish', body: { holderId } }]);
  });

  it('stops a demolition reviewed as vacant when a holder appears', async () => {
    await open({ kind: 'demolish', buildingId: 'b' }, world({ holder: { id: 'later' } }));
    expect(words('.unlock-answer')).toContain(postWords.en.changed);
    await screen.press(confirm());
    expect(screen.orders()).toEqual([]);
  });

  it('never promises an order at base speed while a foundry is stopped', async () => {
    await open({ kind: 'fabricate', hostId: 'b', itemKey: 'weapon_l2' },
      world({ key: 'weapon_foundry', level: 2, runPct: 0, service: { rate: 1 } }));
    expect(words('.unlock-answer')).toContain('Raise the production rate of the foundry.');
    await screen.press(confirm());
    expect(screen.orders()).toHaveLength(0);
  });

  it('shows what a demolition gives back, good by good, with the store afterwards', async () => {
    const { close, accepted } = await open({ kind: 'demolish', buildingId: 'b' });
    expect(rows()).toHaveLength(2);
    expect(rows()[0]).toMatch(/40.*20.*120/);
    expect(words('.unlock-review')).toContain('free after 6 hours');
    expect(words('.unlock-review')).toContain('unlock of its technology is not part of it');
    expect(words('.unlock-review')).toContain('Lost with the building');
    expect(screen.focused()).toBe(screen.all('.unlock-cancel')[0]);
    await screen.press(screen.all('.unlock-cancel')[0]!);
    expect(close).toHaveBeenCalledTimes(1);
    expect(screen.orders()).toEqual([]);
    await screen.press(confirm());
    await screen.press(confirm());
    expect(screen.orders()).toHaveLength(1);
    expect(screen.orders()[0]!.path).toBe('/planets/home/buildings/b/demolish');
    expect(accepted).toHaveBeenCalledWith({ ask: { kind: 'demolish', buildingId: 'b' }, refunded: { ore: 20, carbon: 3.5 } });
  });

  /** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.150 */
  it('changes one food of a farm and says who keeps working', async () => {
    const growing = (recipe: string, on = true) => ({ recipe, on, startedAt: null, readyAt: null, effBatchesPerDay: on ? 5 : 0, limiting: null });
    const farm = (on: boolean) => world({ key: 'farm', level: 2, recipe: 'food_1', lines: [growing('food_1'), growing('food_2', on)] });
    const ask: ColonyAsk = { kind: 'retool', buildingId: 'b', recipe: 'food_3', line: 0 };
    await open(ask, farm(false));
    expect(words('.unlock-review')).toContain('the farm makes nothing');
    await screen.close();
    await open(ask, farm(true));
    expect(words('.unlock-review')).toContain('this food stands still. The other foods of the farm keep working');
    await screen.press(confirm());
    expect(screen.orders()).toMatchObject([{ path: '/planets/home/buildings/b/retool', body: { recipe: 'food_3', line: 0 } }]);
  });

  it('says that nothing comes back, and why', async () => {
    await open({ kind: 'demolish', buildingId: 'b' }, world({ demolition: { paid: {}, returns: {} } }));
    expect(rows()).toEqual([]);
    expect(words('.unlock-review')).toContain('Nothing comes back.');
    expect(words('.unlock-review')).toContain('Nobody paid for this building');
  });

  // @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149
  describe('giving works up', () => {
    const works = {
      id: 'w1', kind: 'build', state: 'running', prepaid: false, totalMs: 1000, doneMs: 500, asOf: new Date().toISOString(),
      price: { ore: 40, carbon: 7 }, taken: { ore: 20, carbon: 3.5 }, perDay: { ore: 160, carbon: 28 }, waitingFor: [], stop: null,
      endsAt: null, returns: { ore: 10, carbon: 1.75 },
    };
    const asked = { kind: 'abandon', buildingId: 'b', workId: 'w1' } as const;

    it('shortens the paid and returned columns without losing a positive return', async () => {
      await open(asked, world({ status: 'constructing', works: { ...works,
        taken: { ore: 0.329947, carbon: 0.0012 }, returns: { ore: 0.164973, carbon: 0.0006 } } }));
      expect(rows().join(' ')).toContain('0.33 T');
      expect(rows().join(' ')).toContain('less than 1 kg');
      await screen.speak('fr');
      expect(rows().join(' ')).toContain('0,165 T');
      expect(rows().join(' ')).toContain('moins de 1 kg');
      expect(screen.orders()).toEqual([]);
    });

    it('shows what was taken and what comes back, and gives up the named work once', async () => {
      const { close, accepted } = await open(asked, world({ status: 'constructing', works }));
      expect(rows()[0]).toMatch(/20.*10.*110/);
      expect(words('.unlock-review')).toContain('Half of what the works took comes back');
      expect(words('.unlock-review')).toContain('The plot is free after 6 h');
      expect(screen.focused()!.textContent).toBe('Keep the works');
      await screen.press(screen.all('.unlock-cancel')[0]!);
      expect(close).toHaveBeenCalledTimes(1);
      expect(screen.orders()).toEqual([]);
      await screen.press(confirm());
      await screen.press(confirm());
      expect(screen.orders().map((o) => o.path)).toEqual(['/planets/home/works/w1/abandon']);
      expect(accepted).toHaveBeenCalledTimes(1);
    });
    it('gives a level back at once, and says what was paid in advance', async () => {
      await open(asked, world({ status: 'constructing', level: 1, upgradeTo: 2, works: { ...works, kind: 'level', prepaid: true } }));
      expect(words('.unlock-review')).toContain('goes back to work at once, at level L1');
      expect(words('.unlock-review')).toContain('paid in advance');
    });
    it('says it when nothing was taken, and closes on another work', async () => {
      await open(asked, world({ status: 'constructing', works: { ...works, taken: { ore: 0, carbon: 0 }, returns: {} } }));
      expect(rows()).toEqual([]);
      expect(words('.unlock-review')).toContain('the works have taken nothing yet');
      await screen.close();
      await open(asked, world({ status: 'constructing', works: { ...works, id: 'other' } }));
      expect(screen.all('.unlock-review')).toHaveLength(0);
    });
  });

  it('shows the purpose and the price before a placement, and orders only from the key', async () => {
    await open({ kind: 'build', building: 'mine', tile: 1, recipe: null });
    expect(words('.unlock-review')).toContain(purposeOf('building', 'mine', 'en'));
    expect(words('.unlock-confirm')).toContain(String(BUILDINGS.mine.placementCost.ore));
    expect(screen.orders()).toEqual([]);
    await screen.press(confirm());
    expect(screen.orders()).toHaveLength(1);
  });

  // @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149
  it('counts the older works before it says when the store runs short', async () => {
    const queue = [{ id: 'old', price: { ore: 96_000_000 }, totalMs: 86_400_000, doneMs: 0, state: 'running', waitingFor: [] }];
    await open({ kind: 'build', building: 'mine', tile: 1, recipe: null }, world());
    expect(screen.all('[data-testid=works-covered]')).toHaveLength(1);
    await screen.close();
    await open({ kind: 'build', building: 'mine', tile: 1, recipe: null }, world({}, { queue, stock: { ore: 8 } }));
    expect(words('[data-testid=works-short]')).toMatch(/runs short in .*Ore/);
    expect(confirm().getAttribute('aria-disabled')).not.toBe('true');
  });

  // @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139
  // @verifies docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139
  it('gives the figures of level 1 before a placement', async () => {
    await open({ kind: 'build', building: 'mine', tile: 1, recipe: 'extract:ore' });
    const made = BUILDINGS.mine.batchesPerDayByLevel![0]! * efficiency(EFFICIENCY_MU);
    const table = words('.about-levels tbody tr');
    expect(table).toContain('Made a day, full staff' + `${made} T Ore`);
    expect(table).toContain('Armour');
    // One table only: the figures of level 1 are its first column.
    expect(screen.all('.level-table')).toHaveLength(0);
  });

  it('shows half of the fabrication cost before an accessory is recycled', async () => {
    await open({ kind: 'disassemble', itemKey: 'cargo_netting' });
    const back = disassemblyRefund(GEAR.cargo_netting!);
    expect(rows()).toHaveLength(Object.keys(back).length);
    for (const amount of Object.values(back)) expect(rows().join(' ')).toContain(amount!.toLocaleString('en-US'));
    expect(screen.orders()).toEqual([]);
  });
});
