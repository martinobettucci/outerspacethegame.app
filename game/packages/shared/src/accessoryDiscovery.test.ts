/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
import { PREFABRICATION } from './constructionPace.js';
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DESIGN_GUIDE.md §5 | docs/BALANCE_LOG.md Round 45 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, type BuildingKey } from './buildings.js';
import { discountedUnlockCost } from './diplomacy.js';
import { GEAR } from './items.js';
import {
  ACCESSORY_NODES, ALL_TECH_KEYS, accessoryNode, effectiveMask, planetTechAvailability, SEED_KEEP_PROBABILITY,
  TECH_NODES, technologySubject, withLearnableAccessories, type AccessoryNodeKey,
} from './techtree.js';

const always = ['colonizer', 'metamorphic_hull', 'harvest_rig'];
/** A world learns an accessory only if its host can reach the level the item asks for. */
const reaches = (world: ReturnType<typeof planetTechAvailability>, key: AccessoryNodeKey) =>
  (world.maxLevel.get(TECH_NODES[key].prerequisites[0]!) ?? 0) >= (GEAR[technologySubject(key)]!.fabricatorMinLevel ?? 1);
const SHOP = ACCESSORY_NODES.filter((key) => TECH_NODES[key].prerequisites[0] === 'workshop');
const seeds = Array.from({ length: 300 }, (_, i) => `discovery:wild:captain-${i}`);

describe('an accessory is a technology of the common tree', () => {
  it('gives one node to every accessory of the catalogue, and to nothing else', () => {
    const expected = Object.values(GEAR)
      .filter((def) => def.kind === 'accessory' && !def.design && !def.key.endsWith('_enhanced') && !always.includes(def.key))
      .map((def) => `gear_${def.key}`);
    expect([...ACCESSORY_NODES].sort()).toEqual(expected.sort());
    expect(ACCESSORY_NODES).toHaveLength(46);
  });

  it('hangs each one behind its host, one tier above, without politics of its own', () => {
    for (const key of ACCESSORY_NODES) {
      const node = TECH_NODES[key], host = GEAR[technologySubject(key)]!.fabricator;
      expect(node.kind).toBe('accessory');
      expect(node.prerequisites, key).toEqual([host]);
      expect(node.tier, key).toBe(Math.min(5, BUILDINGS[host].tier + 1));
      expect(node.politics).toBeNull();
      expect(node.neverMasked).toBe(false);
    }
  });

  it('asks for two copies, less the research discount', () => {
    for (const key of ACCESSORY_NODES) {
      const copy = GEAR[technologySubject(key)]!.fabricationCost;
      expect(Object.keys(TECH_NODES[key].unlockCost)).toEqual(Object.keys(copy));
      for (const [resource, amount] of Object.entries(copy))
        expect(TECH_NODES[key].unlockCost[resource as keyof typeof copy], `${key} ${resource}`).toBe(amount! * 2);
    }
    expect(discountedUnlockCost(TECH_NODES.gear_hull_patch_kit.unlockCost, 0.9)).toEqual({ steel_l: 36 });
  });

  it('keeps the ratio measured on the buildings', () => {
    const ratios = (Object.keys(BUILDINGS) as BuildingKey[]).map((key) => {
      const sum = (cost: object) => Object.values(cost).reduce((a: number, b: number) => a + b, 0);
      return sum(BUILDINGS[key].unlockCost) / sum(BUILDINGS[key].placementCost);
    });
    expect(ratios.filter((ratio) => ratio > 1.8 && ratio <= 2)).toHaveLength(30);
  });

  it('answers for the item a world wants to make', () => {
    expect(accessoryNode('hull_patch_kit')).toBe('gear_hull_patch_kit');
    expect(accessoryNode('hull_patch_kit_enhanced')).toBe('gear_hull_patch_kit');
    expect(accessoryNode('electrolyzer_l2')).toBe('gear_electrolyzer_l2');
    for (const free of [...always, 'engine_l2', 'cargo_l1', 'weapon_l3', 'plan_mine', 'unknown', 'constructor'])
      expect(accessoryNode(free), free).toBeNull();
  });
});

describe('the draw of a world', () => {
  it('leaves the technology DNA of every existing world unchanged', async () => {
    const { createHash } = await import('node:crypto');
    const digest = createHash('sha256');
    for (const [kind, rho] of [['starter', 0], ['wild', 0], ['bonus', 0.25], ['bonus', 0.8]] as const)
      for (let i = 0; i < 250; i++) {
        const { maxLevel } = planetTechAvailability(`dna-golden:${kind}:captain-${i}`, rho);
        // The opening designs and Prefabrication add nothing to the old draws.
        // Keep the original fingerprint over exactly the original catalogue.
        for (const study of PREFABRICATION)
          expect(maxLevel.get(study)).toBe(maxLevel.has('smelter') ? 1 : undefined);
        expect(maxLevel.get('solar_field')).toBe(3);
        expect(maxLevel.get('wind_turbine')).toBe(3);
        expect(maxLevel.get('artificial_land')).toBe(3);
        digest.update(JSON.stringify([...maxLevel].filter(([key]) =>
          !key.startsWith('gear_') && key !== 'solar_field' && key !== 'wind_turbine' && key !== 'artificial_land' &&
          !PREFABRICATION.some(study => study === key)).sort()));
      }
    expect(digest.digest('hex').slice(0, 16)).toBe('df592a107bf5079a');
  });

  it('is the same at each reading and never offers an accessory without its host', () => {
    let masked = 0;
    for (const seed of seeds) {
      const a = planetTechAvailability(seed), b = planetTechAvailability(seed);
      expect([...a.available]).toEqual([...b.available]);
      for (const key of ACCESSORY_NODES)
        if (a.available.has(key)) expect(a.available.has(TECH_NODES[key].prerequisites[0]!), `${seed} ${key}`).toBe(true);
        else masked++;
    }
    expect(masked).toBeGreaterThan(0);
  });

  it('follows the probability of the tier', () => {
    const worlds = Array.from({ length: 3000 }, (_, i) => planetTechAvailability(`tiers-${i}`));
    for (const key of ['gear_signal_mirror', 'gear_hull_patch_kit', 'gear_trim_vanes', 'gear_course_optimizer'] as const) {
      const host = TECH_NODES[key].prerequisites[0]!;
      const hosts = worlds.filter((world) => world.available.has(host) && reaches(world, key));
      const share = hosts.filter((world) => world.available.has(key)).length / hosts.length;
      expect(Math.abs(share - SEED_KEEP_PROBABILITY[TECH_NODES[key].tier]!), key).toBeLessThan(0.04);
    }
  });

  it('teaches a rich world at least what the same seed teaches without wealth', () => {
    let gained = 0;
    for (const seed of seeds) {
      const plain = planetTechAvailability(seed), rich = planetTechAvailability(seed, 0.8);
      for (const key of plain.available) expect(rich.available.has(key)).toBe(true);
      gained += rich.available.size - plain.available.size;
    }
    expect(gained).toBeGreaterThan(0);
  });

  it('gives its accessories back to a host that stands without being in the DNA', () => {
    const lost = seeds.map((seed) => planetTechAvailability(seed))
      .filter((world) => !world.available.has('workshop') && world.drawn.has('gear_hull_patch_kit'));
    expect(lost.length).toBeGreaterThan(0);
    for (const world of lost) {
      expect(world.available.has('gear_hull_patch_kit')).toBe(false);
      world.available.add('workshop');
      // A ruin outside the DNA cannot be raised: its cap is the level it stands at.
      world.maxLevel.set('workshop', 1);
      withLearnableAccessories(world);
      for (const key of SHOP) expect(world.available.has(key), key).toBe(false);
      world.maxLevel.set('workshop', 2);
      withLearnableAccessories(world);
      for (const key of SHOP) expect(world.available.has(key), key).toBe(world.drawn.has(key));
    }
  });

  it('draws the accessories of the industry added to a starting world', () => {
    const starters = Array.from({ length: 400 }, (_, i) => planetTechAvailability(`u:starter:captain-${i}`));
    for (const world of starters)
      for (const key of ACCESSORY_NODES)
        expect(world.available.has(key)).toBe(world.drawn.has(key) && reaches(world, key));
  });

  it.each([1, 2, 3] as const)('teaches what a workshop capped at level %i can make', (cap) => {
    const worlds = Array.from({ length: 400 }, (_, i) => planetTechAvailability(`atg-dev-universe-0001:starter:captain-${i}`))
      .filter((world) => world.maxLevel.get('workshop') === cap);
    expect(worlds.length).toBeGreaterThan(0);
    for (const world of worlds)
      for (const key of SHOP) expect(world.available.has(key), key).toBe(cap >= 2 && world.drawn.has(key));
    // The draw itself is untouched: a capped world only loses what it could never make.
    expect(worlds.some((world) => SHOP.some((key) => world.drawn.has(key)))).toBe(true);
  });

  it('applies the level of the item to every kind of host', () => {
    let capped = 0;
    for (const seed of seeds) {
      const world = planetTechAvailability(seed);
      for (const key of ACCESSORY_NODES) {
        const host = TECH_NODES[key].prerequisites[0]!;
        expect(world.available.has(key), `${seed} ${key}`).toBe(world.drawn.has(key) && reaches(world, key));
        if (world.maxLevel.get(host) === 1 && world.available.has(key)) capped++;
      }
    }
    expect(capped).toBeGreaterThan(0);
  });

  it('is never closed by a governor', () => {
    for (const mask of [effectiveMask([]), effectiveMask(['civic', 'militarist', 'mercantile'])])
      for (const key of ACCESSORY_NODES) expect(mask.has(key)).toBe(true);
  });
});

it('keeps every node name apart from the others', () => {
  const subjects = ALL_TECH_KEYS.map(technologySubject);
  expect(new Set(subjects).size).toBe(ALL_TECH_KEYS.length);
  expect(technologySubject('unit_cannon')).toBe('cannon');
  expect(technologySubject('gear_cryo_larder' satisfies AccessoryNodeKey)).toBe('cryo_larder');
  expect(technologySubject('mine')).toBe('mine');
});
