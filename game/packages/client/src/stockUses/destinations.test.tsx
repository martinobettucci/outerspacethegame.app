/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @verifies docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** Each place of a use, on the real screen: the keyboard arrives on its order key. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { GEAR, powerSummary, type BuildingKey, type CombatBoard, type GroundWorld, type ResourceId } from '@atg/shared';
import { BourseStation } from '../bourse/Channel';
import { cargoWords } from '../i18n/debrisLabels';
import { resourceName } from '../i18n/terms';
import { CombatScreen } from '../combat/CombatScreen';
import { ProbeRack } from '../components/ProbeRack';
import { WorkshopDesk } from '../components/WorkshopDesk';
import { YardDesk } from '../engineering/OrbitalInstruments';
import { DesignPress } from '../plans/DesignPress';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { BuildingPanel } from '../components/BuildingPanel';
import { CardHand } from '../components/CardHand';
import { PlanetStats } from '../components/PlanetStats';
import { TechTree } from '../components/TechTree';
import { MarketScreen } from '../screens/MarketScreen';
import { GalaxyMap } from '../scenes/GalaxyMap';
import { readWorksite } from '../scenes/three/worksite/site';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { hull, pilot, sun } from '../testkit/fixtures';
import { statsWorld } from '../testkit/statsWorld';
import { podList } from '../testkit/pods';
import type { View } from '../state';
import { arriveAt } from './arrive';
import { screenOf } from './go';
import { building, unlocked, world } from './world.fixture';

const bridge = vi.hoisted(() => ({ view: { kind: 'galaxy' } as unknown }));
vi.mock('../scenes/three/VesselStage', async (original) => ({
  ...await original<typeof import('../scenes/three/VesselStage')>(), ObjectStage: () => null,
}));
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { ...pilot, planets: [{ id: 'w', name: 'Ryne' }] }, view: bridge.view as View,
    setView: () => {}, refreshMe: async () => {}, groundEntries: new Map() }),
}));
vi.mock('../scenes/three/orrery', async () => {
  const still = () => {};
  const scene = new (await import('three')).Scene();
  return { createChart: () => ({ scene, populate: still, transit: still, nova: still, scoop: still, invalidate: still,
    select: still, focus: still, key: still, zoom: still, dispose: still,
    rig: { view: {}, set: still, focus: still, width: 900, height: 600, project: (x: number, y: number) => ({ x, y }) } }) };
});
const quiet = vi.hoisted(() => ({
  manager: { openExchange: () => {}, closeExchange: () => {}, playEffect: () => {}, playSelection: () => {}, listener: { field: () => {}, clear: () => {}, register: () => {} } },
}));
vi.mock('../audio/useAudio.tsx', () => ({ useAudio: () => quiet }));

let screen: LiveScreen;
afterEach(() => screen?.close());

async function arrive(mark: string) {
  arriveAt(mark);
  await screen.wait(3000);
  const held = screen.focused();
  expect(held.closest('[data-use-target="' + mark + '"]'), 'nothing arrived at ' + mark).not.toBeNull();
  return held;
}
/** The order key itself holds the keyboard, and nothing was ordered on the way. */
async function onKey(mark: string) {
  const held = await arrive(mark);
  expect(held.hasAttribute('data-use-key'), mark + ' holds ' + held.textContent).toBe(true);
  expect(screen.orders()).toEqual([]);
  return held;
}

const idle = () => {};
function panel(planet: PlanetDetail, site: PlanetBuilding, more: Record<string, unknown> = {}) {
  return mountScreen(<BuildingPanel lang="en" bodyId="w" refresh={async () => {}} world={planet}
    site={readWorksite(planet, site, 1)} building={site} scale={1} ore={1e6} repairBlocked={false}
    gearInventory={{ items: [], capacity: 50, privateFree: 50, fabricating: [] }}
    storage={{ storageUsedT: 0, storageCapT: 100, storagePooledT: 0, storageU: 0, storageNext: null }}
    workforceAssignable={100} workforceAssigned={0} maxLevelBySeed={3} onApply={idle} onLocate={idle}
    onRepair={async () => {}} onLevelUp={idle} onDemolish={idle} onClose={idle}
    colony={{ researched: true, issued: false, stored: 0, port: true, cost: {} }}
    onFabricate={idle} onStudy={idle} onBuildShip={idle} onRetool={idle} onGenericMine={idle}
    onSaveMarketSlot={idle} onSeedAmm={idle} onAmmLiquidity={idle}
    farmOrders={{ choose: idle, switchLine: idle }} {...more} />);
}
const one = (key: BuildingKey, changes: Partial<PlanetBuilding> = {}, more: Record<string, unknown> = {}) => {
  const site = building(key, changes);
  return panel(world({ buildings: [site], tech: unlocked(key) }), site, more);
};
const marketSlots = [null, null, null] as unknown as PlanetBuilding['marketSlots'];

describe('the building panel', () => {
  it('reaches the exact piece in the warehouse without asking for dismantling', async () => {
    const item = 'arc_furnace', onDisassemble = vi.fn();
    screen = await one('warehouse', { visibility: 'private' }, { storedAsked: item, onDisassemble,
      gearInventory: { items: [{ itemKey: 'cargo_l1', count: 1 }, { itemKey: item, count: 2 }],
        capacity: 50, privateFree: 47, fabricating: [] } });
    const key = await onKey('disassemble:' + item);
    expect(key.closest('.cmd-warehouse-modal')).not.toBeNull();
    expect(onDisassemble).not.toHaveBeenCalled();
    await screen.press(key);
    expect(onDisassemble).toHaveBeenCalledWith(item);
  });

  it('opens the actual switch of a sky generator', async () => {
    const site = building('solar_field');
    const power = powerSummary({ sites: [{ buildingId: site.id, key: 'solar_field', level: 1, stop: null }],
      placementStop: null, day: [{ fromMinute: 0, toMinute: 1440, sunMinutes: 600, weather: 'clear', windSpeed: 0 }] });
    screen = await panel(world({ buildings: [site], planet: { power } }), site);
    expect((await onKey('power')).closest('[data-generator="solar_field"]')).not.toBeNull();
  });

  it('reads the posted buying slot that supplied the tile', async () => {
    const save = vi.fn();
    const post = { give: 'water', get: 'ore', rate: 4, dailyLimitT: 10, absoluteLimitT: 120,
      whitelist: ['11111111-1111-4111-8111-111111111111'] };
    const slots = [{ ...post, give: 'ore', get: 'water', rate: 1, rateUpdatedAtMs: 200 }, { ...post, rateUpdatedAtMs: 300 }];
    screen = await one('market', { level: 2, marketSlots: slots },
      { goodAsked: 'water', slotAsked: 1, onSaveMarketSlot: save });
    const key = await onKey('market');
    expect(save).not.toHaveBeenCalled();
    await screen.press(key);
    expect(save).toHaveBeenCalledWith({ slotIndex: 1, ...post });
  });

  it('fills only the unused post and keeps the goods of a new purchase different', async () => {
    const save = vi.fn();
    const slots = [{ give: 'ore', get: 'water', rate: 1, dailyLimitT: 4 }, null];
    screen = await one('market', { level: 2, marketSlots: slots as never },
      { goodAsked: 'water', slotAsked: 1, onSaveMarketSlot: save });
    const key = await onKey('market');
    expect(save).not.toHaveBeenCalled();
    await screen.press(key);
    expect(save).toHaveBeenCalledWith({ slotIndex: 1, give: 'water', get: 'ore', rate: 0.5, dailyLimitT: 0 });
  });

  it('the level key and the retool key', async () => {
    screen = await one('mine', { recipe: 'extract:ore' });
    await onKey('level');
    await onKey('recipe');
    await onKey('pace');
  });

  it('the article of a workshop', async () => {
    const maker = Object.values(GEAR).find((d) => !d.design && !d.dormant)!;
    const site = building(maker.fabricator as BuildingKey, { level: 3 });
    screen = await panel(world({ buildings: [site], tech: unlocked(site.key, 'gear_' + maker.key) }), site);
    await onKey('make:' + maker.key);
  });

  it('the hull asked for on the yard', async () => {
    const order = vi.fn();
    screen = await one('shipyard', { level: 3 }, { hullAsked: { category: 'combat', size: 'm' }, onBuildShip: order });
    const key = await onKey('hull');
    expect(order).not.toHaveBeenCalled();
    await screen.press(key);
    expect(order).toHaveBeenCalledWith(expect.objectContaining({ category: 'combat', size: 'm' }));
  });

  it('the market post and the pool', async () => {
    screen = await one('market', { level: 2, marketSlots });
    await onKey('market');
    await onKey('pool');
  });

  it('the forms of a market open on the good that led there', async () => {
    const save = vi.fn(), seed = vi.fn();
    screen = await one('market', { level: 2, marketSlots }, { goodAsked: 'water', onSaveMarketSlot: save, onSeedAmm: seed });
    await screen.press(await onKey('market'));
    // The good is offered, and what is asked for stays another one.
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ give: 'water', get: 'ore' }));
    await screen.press(await onKey('pool'));
    expect(seed).toHaveBeenCalledWith(expect.objectContaining({ x: 'water', y: 'ore' }));
  });

  it('a market already posting an offer keeps it on screen', async () => {
    const save = vi.fn();
    const posted = [{ give: 'ore', get: 'water', rate: 1, dailyLimitT: 0 }, null, null] as unknown as PlanetBuilding['marketSlots'];
    screen = await one('market', { level: 2, marketSlots: posted }, { goodAsked: 'ice', onSaveMarketSlot: save });
    await screen.press(await onKey('market'));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ give: 'ore', get: 'water' }));
  });

  it('the repair', async () => {
    screen = await one('mine', { condition: { hp: 40, maxHp: 100, repairOre: 3, repairDueAt: null, revision: 1,
      abandoned: false, fireUntil: null } as never });
    await onKey('repair');
  });

  it('both forms of a gate yard', async () => {
    const gates = { bodyId: 'w', ownerId: 'me', gates: [], bodyName: (id: string) => id, onBuild: idle, onPropose: idle,
      onSetToll: idle, myPlanets: [{ id: 'w', name: 'Ryne' }, { id: 'x', name: 'Aube' }],
      foreignPlanets: [{ id: 'y', name: 'Far', ownerName: 'Other' }] };
    screen = await one('stargate_yard', {}, { stargateContext: gates });
    await arrive('gate');
    await arrive('gate-guest');
    expect(screen.orders()).toEqual([]);
  });

  it('the lines of a farm, and the line to add', async () => {
    screen = await one('farm', { level: 3, lines: [{ recipe: 'food_1', on: true }] as never });
    await onKey('line:food_1');
    expect((await onKey('line-change')).textContent).toContain('Change');
    await onKey('line-add');
  });
});

describe('the other screens of the colony', () => {
  it('the card in the hand', async () => {
    const planet = world({ tech: unlocked('mine') });
    screen = await mountScreen(<CardHand lang="en" planet={planet} selectedCard={null} onAction={idle}
      onResearch={idle} onFleet={idle} />);
    const key = await onKey('card:mine');
    expect(key.textContent).toContain('Place');
  });

  it('the file of a technology', async () => {
    screen = await mountScreen(<TechTree planet={world()} lang="en" focusNode="market" onUnlock={idle} onClose={idle} />);
    const held = await arrive('tech:market');
    expect(held.textContent).not.toBe('');
  });

  it('gives the plan review the keyboard when the plan alone teaches this design', async () => {
    const readPlan = vi.fn();
    const planet = world({ tech: { available: ['mine'], ...unlocked('mine'), plans: { smelter: 1 } } });
    screen = await mountScreen(<TechTree planet={planet} lang="en" readPlan={readPlan}
      focusNode="smelter" onUnlock={idle} onClose={idle} />);
    expect((await onKey('tech:smelter')).matches('.plan-reader__button')).toBe(true);
    expect(readPlan).not.toHaveBeenCalled();
  });

  it('keeps focus in the locked accessory file even without a study key', async () => {
    const unlock = vi.fn();
    screen = await mountScreen(<TechTree planet={world({ tech: { available: [] } })} lang="fr"
      focusNode="gear_arc_furnace" onUnlock={unlock} onClose={idle} />);
    expect((await arrive('tech:gear_arc_furnace')).getAttribute('tabindex')).toBe('-1');
    expect(unlock).not.toHaveBeenCalled();
    expect(screen.orders()).toEqual([]);
  });

  it('the training of Planet stats', async () => {
    screen = await mountScreen(<PlanetStats planet={statsWorld()} lang="en" onClose={idle} first="population" />);
    await onKey('training');
  });
});

const service = (ships: unknown[], junkFields: unknown[] = []) => (r: Request) => {
  if (r.path === '/galaxy') return { body: { bodies: [{ ...sun() }, home], junkFields, derelicts: [],
    stargates: [], starfall: [] } };
  if (r.path === '/fleet') return { body: { ships } };
  if (r.method === 'POST' && r.path.endsWith('/cargo')) return { body: { cargo: {} } };
  if (r.path.endsWith('/items')) return { body: { items: [{ itemKey: 'hull_patch_kit', count: 1 }], capacity: 50,
    privateFree: 49, fabricating: [] } };
  return undefined;
};
const home = { ...sun(), id: 'w', name: 'Ryne', bodyType: 'planet', owned: true, ownerId: pilot.player.id,
  ownerName: 'me' };

describe('the craft on the chart', () => {
  const ship = hull({ status: 'docked', dockedBodyId: 'w', hullCategory: 'cargo', hullSize: 's', tankU: 100,
    fuel: { cold: 1 }, crewCount: 2 } as never);

  it('the fuel and the supplies', async () => {
    bridge.view = { kind: 'galaxy', shipId: ship.id, bank: 'Berth' };
    screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([ship]));
    await onKey('refuel');
    await onKey('provision');
  });

  it('the accessory chosen for a stored hull', async () => {
    const stored = { ...ship, status: 'warehoused' } as typeof ship;
    bridge.view = { kind: 'galaxy', shipId: stored.id, bank: 'Hold', fit: 'hull_patch_kit' };
    screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([stored]));
    await onKey('fit');
  });

  it('the chosen cargo on Unload, on the Hold tab', async () => {
    bridge.view = screenOf({ at: 'ship', shipId: ship.id, mark: 'unload', good: 'steel_l' }, 'w');
    screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([{ ...ship, cargo: { steel_l: 4 } }]));
    const key = await onKey('unload');
    expect(key.closest('[data-bank=Hold]')).not.toBeNull();
    expect(key.textContent).toContain('Unload');
    // The test surface has no native select. Check the actual choice when
    // the captain deliberately presses the key, after the order-free arrival.
    await screen.press(key);
    expect(screen.orders()).toEqual([{ method: 'POST', path: '/ships/' + ship.id + '/cargo',
      body: { resource: 'steel_l', tons: 1, direction: 'unload' } }]);
  });

  it.each(['smelting_run', 'arc_furnace', 'electrolyzer_l2'])('the actual control for %s on Systems', async (item) => {
    bridge.view = screenOf({ at: 'ship', shipId: ship.id, mark: `convert:${item}`, reverse: item === 'electrolyzer_l2' }, 'w');
    screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([{ ...ship, accessories: ['vivarium', item] }]));
    const key = await onKey('convert:' + item);
    expect(key.closest('[data-bank=Systems]')).not.toBeNull();
    if (item === 'electrolyzer_l2') expect(screen.all('[data-use-target="convert:electrolyzer_l2"] input')[0]!.checked).toBe(true);
  });

  it('the debris collector above a visible field', async () => {
    const collector = { ...ship, status: 'hovering', dockedBodyId: null, hoverBodyId: home.id,
      accessories: ['junk_collector'], junkCollector: true };
    bridge.view = screenOf({ at: 'ship', shipId: ship.id, mark: 'scoop' }, 'w');
    screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([collector],
      [{ id: '22222222-2222-4222-8222-222222222222', amountT: 12, x: ship.x, y: ship.y }]));
    expect((await onKey('scoop')).closest('[data-bank=Systems]')).not.toBeNull();
  });

  it.each(['en', 'fr'] as const)('goes from the field to a free hold without a collector in %s', async lang => {
    const boat = hull({ status: 'hovering', hoverBodyId: home.id });
    const field = { id: '22222222-2222-4222-8222-222222222222', amountT: 0, x: boat.x, y: boat.y,
      floating: { ore: 0.15, carbon: 0.15 } };
    const station = service([boat], [field]), words = cargoWords[lang];
    bridge.view = { kind: 'galaxy' };
    screen = await mountScreen((language) => <GalaxyMap lang={language} />, station, lang);
    await screen.wait(100);
    const index = screen.find('.galaxy-contact-index select');
    expect(index.textContent).toContain(words.closed);
    await screen.type(index, 'junk:' + field.id);
    expect(screen.all('.recovery-watch .drift-pile').length).toBe(2);
    await screen.press(screen.find('button', words.here));
    const craft = screen.find('.watch-fleet button');
    expect(craft.textContent).toContain(words.room);
    await screen.press(craft);
    await screen.wait(100);
    expect(screen.all('.recovery-watch').length).toBe(0);
    expect(screen.find('[data-bank=Systems]').hasAttribute('hidden')).toBe(false);
    expect(screen.all('[data-use-target="scoop"] .drift-pile').length).toBe(2);
    await screen.press(screen.find('.drift-pile', lang === 'fr' ? /^Minerai/ : /^Ore/));
    expect(screen.find('button', words.take).disabled).toBe(false);
    expect(screen.orders()).toEqual([]);
  });

  it.each(['en', 'fr'] as const)('loads the last box and waits for a new order on the same field in %s', async lang => {
    const boat = hull({ junkCollector: true, accessories: ['junk_collector'] });
    const field = { id: '22222222-2222-4222-8222-222222222222', amountT: 5, x: boat.x, y: boat.y };
    const tons = lang === 'fr' ? '0,025' : '0.025';
    const words = cargoWords[lang];
    const before = service([boat], [{ ...field, floating: { ore: 0.12 } }]);
    const after = service([{ ...boat, cargo: { ore: 0.025 } }], [field]);
    let taken = false;
    bridge.view = { kind: 'galaxy', shipId: boat.id, bank: 'Systems' };
    screen = await mountScreen((language) => <GalaxyMap lang={language} />, r => {
      if (r.method === 'POST' && r.path.endsWith('/collect-junk')) {
        taken = true;
        return { body: { collected: 0.025, fieldLeftT: field.amountT } };
      }
      return taken ? after(r) : before(r);
    }, lang);
    await screen.wait(100);
    await screen.press(screen.find('.drift-pile'));
    await screen.type(screen.find('.drift-max input'), tons);
    await screen.press(screen.find('button', words.take));
    await screen.wait(100);
    expect(screen.orders()).toEqual([{ method: 'POST', path: '/ships/' + boat.id + '/collect-junk',
      body: { fieldId: field.id, resource: 'ore', tons: 0.025 } }]);
    expect(screen.find('.galaxy-notice').textContent).toContain(tons);
    expect(screen.find('[data-bank=Hold]').textContent).toContain(tons);
    expect(screen.all('.drift-pile').length).toBe(0);
    expect(screen.all('[data-use-target="scoop"] .gx-start').length).toBe(0);
    const fragments = screen.find('.drift-fragments');
    expect(fragments.getAttribute('aria-pressed')).toBe('false');
    await screen.press(fragments);
    expect(screen.all('[data-use-target="scoop"] .gx-start').length).toBe(1);
    expect(screen.orders()).toHaveLength(1);
  });

  it('closes the field and the order on a change of session', async () => {
    const boat = hull();
    const site = { id: '22222222-2222-4222-8222-222222222222', amountT: 5, x: boat.x, y: boat.y, floating: { ore: 1.5 } };
    const station = service([boat], [site]);
    bridge.view = { kind: 'galaxy', shipId: boat.id, bank: 'Systems' };
    let changed = false;
    screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, r =>
      changed && r.path === '/galaxy' ? { status: 403, body: { error: 'session_changed' } } : station(r));
    await screen.wait(100);
    expect(screen.all('.drift-pile').length).toBe(1);
    await screen.press(screen.find('.drift-pile'));
    expect(screen.all('.drift-max').length).toBe(1);
    changed = true;
    await screen.wait(5100);
    expect(screen.all('.drift-pile').length).toBe(0);
    expect(screen.all('[data-use-target="scoop"]').length).toBe(0);
    expect(screen.orders()).toEqual([]);
  });

  it('the Nox winch on a hovering ship', async () => {
    const rig = { ...ship, status: 'hovering', dockedBodyId: null, hoverBodyId: home.id, harvestRig: true,
      accessories: ['harvest_rig'], noxSource: { id: home.id, name: home.name } };
    bridge.view = screenOf({ at: 'ship', shipId: ship.id, mark: 'nox' }, 'w');
    screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([rig]));
    expect((await onKey('nox')).closest('.nox-console')).not.toBeNull();
  });
});

describe('the market', () => {
  it.each(['steel_l', 'water'] as const)('opens the exchange on the receiving side for %s', async (good) => {
    vi.stubGlobal('navigator', { onLine: true });
    const desk = { places: [], positions: [], orders: [], options: [], trips: [], carrierOffers: [], depots: [], ships: [],
      serverNow: '2035-02-04T09:30:00Z', timeScale: 1 };
    screen = await mountScreen(<BourseStation lang="en" guide={idle} viewer="pilot" get={good} world="w" />,
      (request) => request.path === '/bourse' ? { body: desk } : undefined);
    const held = await onKey('bourse');
    const [give, get] = screen.all('.b4-pair select');
    expect(held).toBe(get);
    expect(get!.getAttribute('title')).toBe(resourceName('en', good));
    expect(give!.getAttribute('title')).not.toBe(get!.getAttribute('title'));
  });

  it('the recruit pod, paid with the good asked for', async () => {
    bridge.view = { kind: 'market', tab: 'recruit', bodyId: 'w', pay: 'water' as ResourceId };
    screen = await mountScreen(<MarketScreen />, (r) => r.path === '/pods/prices'
      ? { body: podList({ prices: { water: 3, ore: 5 } }) }
      : r.path === '/npcs' ? { body: { npcs: [] } }
      : r.path === '/planets/w' ? { body: world() } : undefined);
    const key = await onKey('recruit');
    expect(key.textContent).toBe('Open a pod · 3\u00a0T of water');
  });
});

const NOBODY = { children: 0, actives: 0, seniors: 0 };

describe('the desks of a building', () => {
  it('the permanent mine', async () => {
    screen = await one('mine', { level: 3, recipe: 'extract:ore' });
    await onKey('generic');
  });

  it('the Forged of the workshop', async () => {
    const planet = world({ buildings: [building('workshop')], planet: { peoples: { counts: { forged: NOBODY }, school: null,
      workshop: { capacity: 2, order: 0, overhauls: 0, hold: null, crew: { state: 'best', crew: 28, best: 28 },
        recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } } } } });
    screen = await mountScreen(<WorkshopDesk planet={planet} lang="en" />);
    await onKey('workshop');
  });

  it('the recycling key of the workshop, separate from the construction key', async () => {
    const planet = world({ buildings: [building('workshop')], planet: { peoples: {
      counts: { forged: { ...NOBODY, seniors: 3 } },
      workshop: { capacity: 2, order: 0, overhauls: 0, hold: null, crew: { state: 'best' }, recycle: { order: 0 } },
    } } });
    screen = await mountScreen(<WorkshopDesk planet={planet} lang="en" />);
    expect((await onKey('recycle')).closest('[data-testid="recycle-order"]')).not.toBeNull();
    expect(screen.all('[role=dialog]')).toHaveLength(0);
  });

  it('the hull of an artificial world', async () => {
    const hull = { id: null, assembling: false, startedAt: null, readyAt: null,
      total: { steel: 9, cells: 9, crystal: 9, cores: 1 }, paid: { steel: 0, cells: 0, crystal: 0, cores: 0 } };
    const planet = world({ buildings: [building('artificial_planet_yard')], planet: { orbital: { hull } } });
    screen = await mountScreen(<YardDesk world={planet} site="b-artificial_planet_yard" open={idle} deliver={idle} />);
    await onKey('habitat');
  });

  it('the plan asked for on the press', async () => {
    const designs = ['plan_a', 'plan_b'].map((key) => ({ key, label: key, image: '', hours: 1, materials: [] }));
    screen = await mountScreen(<div data-use-target="press">
      <DesignPress locale="en" designs={designs} initial="plan_b" onPrint={async () => {}} stage={null} /></div>);
    const key = await onKey('press');
    await screen.press(key);
    expect(screen.all('.design-press__summary')[0]!.textContent).toContain('plan_b');
  });

  it('the probe of the mark asked for', async () => {
    const planet = world({ planet: { probes: { built: 0, capacity: 3, nextAt: null, maxLevel: 3 } } });
    screen = await mountScreen(<ProbeRack bodyId="w" ships={[]} send={idle} refresh={async () => {}}
      feedback={idle} initialLevel={2} />, (r) => r.path === '/planets/w' ? { body: planet } : undefined);
    await onKey('probe');
    const chosen = screen.all('.probe-grade button').map((b) => b.getAttribute('aria-pressed'));
    expect(chosen).toEqual(['false', 'true', 'false']);
  });
});

describe('the garrison', () => {
  const unit = { id: 'v', name: 'Ryne', own: true, key: 'turret_light', level: 1, size: 's', hp: 150, status: 'stored',
    powered: false, transitionAt: null, serviceAt: null, warehouse: true, posture: 'respond', priority: 'focus' };
  const ground = { x: 0, y: 0, id: 'w', name: 'Ryne', own: true, siege: false, nowMs: 100, timeScale: 1,
    canInstall: true, sanctuary: false, military: true, bindUntil: null, graceUntil: null,
    capacity: { s: 8, m: 6, l: 2 }, stored: { s: 1, m: 0, l: 0 }, slots: 24, occupied: 0, transitions: 0,
    units: [unit], structures: [], visitors: [], supplies: { ore: 500, steel_l: 500, steel_h: 500, fuel_cells: 500 },
    lines: [{ id: 'line', workforce: 10, optimal: 10, runPct: 100, level: 1, durationMs: 36000, jobs: [] }],
    cards: [{ key: 'turret_light', unlocked: true, available: true, missing: [], unlockCost: { ore: 24 } }],
  } as unknown as GroundWorld;
  const board: CombatBoard = { nowMs: 100, timeScale: 1, shieldUntil: 0, shieldVoided: false, primary: null,
    receivedToday: 0, militaryAuthority: false, ships: [], contacts: [], worlds: [ground], targets: [],
    operations: [], harvesting: [] };
  const open = (view: View) => {
    bridge.view = view;
    return mountScreen(<CombatScreen />, (r) => r.path === '/combat' ? { body: board }
      : r.path === '/combat/world/w' ? { body: ground }
      : r.path === '/combat/reports' ? { body: [] } : undefined);
  };

  it('the unit that fires', async () => {
    screen = await open({ kind: 'combat', tab: 'garrison', bodyId: 'w', unitId: 'v' });
    await onKey('garrison');
  });

  it('the line of the unit asked for', async () => {
    screen = await open({ kind: 'combat', tab: 'garrison', bodyId: 'w', make: { key: 'turret_light', level: 1 } });
    await onKey('production');
  });
});

/** A new kind of place without its mark would be a tile that goes nowhere. */
describe('every mark is written somewhere', () => {
  const root = join(__dirname, '..');
  const sources = (dir: string): string => readdirSync(dir, { withFileTypes: true }).map((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.name.endsWith('.tsx') && !entry.name.includes('.test.') ? readFileSync(path, 'utf8') : '';
  }).join('');
  const all = sources(root);

  it.each(['level', 'recipe', 'pace', 'press', 'hull', 'gate', 'gate-guest', 'market', 'pool', 'repair', 'generic',
    'habitat', 'workshop', 'line-add', 'line-change', 'training', 'course', 'hospitality', 'refuel', 'provision',
    'fit', 'probe', 'production', 'garrison', 'auction', 'recruit', 'bourse', 'charter'])('%s', (mark) => {
    expect(all).toMatch(new RegExp('(?:data-use-)?target=(\\{[^}]*)?["\']' + mark + '["\']'));
  });

  it.each(['card:', 'make:', 'tech:', 'line:', 'proposal:', 'offer:'])('%s…', (mark) => {
    expect(all).toMatch(new RegExp('data-use-target=\\{\'' + mark));
  });
});
