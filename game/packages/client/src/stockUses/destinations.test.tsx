/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @verifies docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** Each place of a use, on the real screen: the keyboard arrives on its order key. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { GEAR, type BuildingKey, type CombatBoard, type GroundWorld, type ResourceId } from '@atg/shared';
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
import { building, unlocked, world } from './world.fixture';

const bridge = vi.hoisted(() => ({ view: { kind: 'galaxy' } as unknown }));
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
  manager: { playEffect: () => {}, playSelection: () => {}, listener: { field: () => {}, clear: () => {}, register: () => {} } },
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
    await onKey('line-change');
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

  it('the training of Planet stats', async () => {
    screen = await mountScreen(<PlanetStats planet={statsWorld()} lang="en" onClose={idle} first="population" />);
    await onKey('training');
  });
});

const service = (ships: unknown[]) => (r: Request) => {
  if (r.path === '/galaxy') return { body: { bodies: [{ ...sun() }, home], junkFields: [], derelicts: [],
    stargates: [], starfall: [] } };
  if (r.path === '/fleet') return { body: { ships } };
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
});

describe('the market', () => {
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
