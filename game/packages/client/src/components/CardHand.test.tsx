/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @verifies docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @verifies docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2 “Card hand UI”/“Card hand v2”; docs/GAME_BOOK.md §17/§18; docs/DESIGN_SYSTEM_APP.md §5. */
/**
 * Régression « probe invisible » (2026-07-20) : une carte DÉVERROUILLÉE mais
 * momentanément impossible à poser (placement trop cher, pas de tuile, max
 * atteint) doit rester dans la main, désactivée — jamais filtrée. Avant le
 * correctif, tout blocage collapsait en `status: 'blocked'` et le filtre de la
 * main jetait ces cartes, rendant `probe_pad` introuvable après unlock.
 *
 * Test de module pur (pas de DOM) : le client n'a que vitest.
 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, powerSummary, type BuildingKey } from '@atg/shared';
import type { PlanetDetail } from '../api.js';
import { withStore } from '../testkit/fixtures';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageScope } from '../i18n/session';
import { textFor } from '../i18n/language';
import { CardHand, computeCardStates, firstFreight, canReachWorkshop } from './CardHand.tsx';

/** Planète minimale : on ne renseigne que ce que lit computeCardStates. */
function planet(over: {
  available: BuildingKey[];
  unlocked: BuildingKey[];
  maskAllowed: BuildingKey[];
  stock?: Record<string, number>;
  tiles?: number;
  buildings?: { key: BuildingKey; tileIndex: number | null }[];
}): PlanetDetail {
  const stock: PlanetDetail['stock'] = {};
  for (const [k, amount] of Object.entries(over.stock ?? {})) {
    stock[k] = { amount, ratePerDay: 0 };
  }
  return withStore({
    climate: 'temperate',
    tiles: over.tiles ?? 12,
    stock,
    buildings: (over.buildings ?? []).map((b) => ({
      key: b.key,
      tileIndex: b.tileIndex,
    })),
    tech: {
      available: over.available,
      unlocked: over.unlocked,
      maskAllowed: over.maskAllowed,
      maxLevel: {},
      governingArchetypes: [],
    },
  } as unknown as PlanetDetail);
}

/** Le filtre de la main, tel qu'appliqué par le composant CardHand. */
const inHand = (c: { status: string; unlocked: boolean }) =>
  c.status === 'placeable' || c.status === 'unlockable' || (c.status === 'blocked' && c.unlocked);

describe('computeCardStates — probe déverrouillée mais bloquée', () => {
  const KEY: BuildingKey = 'probe_pad';
  const meta = { available: [KEY], unlocked: [KEY], maskAllowed: [KEY] };

  it('placement finançable → placeable et dans la main', () => {
    const p = planet({ ...meta, stock: { ore: 999, carbon: 999 } });
    const card = computeCardStates(p).find((c) => c.key === KEY)!;
    expect(card.status).toBe('placeable');
    expect(card.unlocked).toBe(true);
    expect(inHand(card)).toBe(true);
  });

  // @verifies docs/BACKLOG.md#O5-32 | docs/DESIGN_GUIDE.md §6.0
  it('déverrouillée sans stock → placeable, reste dans la main', () => {
    const p = planet({ ...meta, stock: { ore: 0, carbon: 0 } });
    const card = computeCardStates(p).find((c) => c.key === KEY)!;
    expect(card.status).toBe('placeable');
    expect(card.unlocked).toBe(true);
    expect(inHand(card)).toBe(true);
    expect(card.reason).toBeUndefined();
  });

  it('non déverrouillée → blocked+unlocked=false, filtrée hors de la main', () => {
    const p = planet({
      available: [KEY],
      unlocked: [],
      maskAllowed: [KEY],
      stock: { ore: 0, carbon: 0 },
    });
    const card = computeCardStates(p).find((c) => c.key === KEY)!;
    expect(card.status).toBe('blocked');
    expect(card.unlocked).toBe(false);
    // Pré-unlock trop cher : appartient à l'arbre tech, pas à la main.
    expect(inHand(card)).toBe(false);
  });
});

describe('computeCardStates — blocages POST-unlock à tuile', () => {
  it('bâtiment à tuile déverrouillé sans tuile libre → reste dans la main', () => {
    const KEY: BuildingKey = 'mine';
    expect(BUILDINGS[KEY].usesTile).toBe(true);
    const p = planet({
      available: [KEY],
      unlocked: [KEY],
      maskAllowed: [KEY],
      stock: { ore: 999, silicon: 999, carbon: 999 },
      tiles: 1,
      buildings: [{ key: KEY, tileIndex: 0 }], // seule tuile occupée
    });
    const card = computeCardStates(p).find((c) => c.key === KEY)!;
    expect(card.status).toBe('blocked');
    expect(card.unlocked).toBe(true);
    expect(inHand(card)).toBe(true);
  });

  it('télescope unique sur tuile : sans tuile libre puis au plafond, il reste visible', () => {
    const KEY: BuildingKey = 'telescope';
    expect(BUILDINGS[KEY].usesTile).toBe(true);
    expect(BUILDINGS[KEY].maxInstances).toBe(1);
    const common = {
      available: [KEY],
      unlocked: [KEY],
      maskAllowed: [KEY],
      stock: { ore: 999, silicon: 999 },
      tiles: 1,
    };

    const noTile = computeCardStates(
      planet({
        ...common,
        buildings: [{ key: 'mine', tileIndex: 0 }],
      }),
    ).find((card) => card.key === KEY)!;
    expect(noTile).toMatchObject({
      status: 'blocked',
      unlocked: true,
    });
    expect(noTile.reason).toMatch(/tile/i);
    expect(inHand(noTile)).toBe(true);

    const maxed = computeCardStates(
      planet({
        ...common,
        buildings: [{ key: KEY, tileIndex: 0 }],
      }),
    ).find((card) => card.key === KEY)!;
    expect(maxed).toMatchObject({
      status: 'blocked',
      unlocked: true,
      reason: 'One per planet: this world already has it.',
    });
    expect(inHand(maxed)).toBe(true);
  });
});

// @verifies docs/BACKLOG.md#O5-25 | docs/GAME_BOOK.md §18
it('refuses a second probe pad in words, in both languages', () => {
  const full = planet({ available: ['probe_pad'], unlocked: ['probe_pad'], maskAllowed: ['probe_pad'],
    stock: { ore: 999, carbon: 999 }, buildings: [{ key: 'probe_pad', tileIndex: null }] });
  const reason = (lang: 'en' | 'fr') => computeCardStates(full, textFor(lang), lang).find((c) => c.key === 'probe_pad')!.reason;
  expect(reason('en')).toBe('One per planet: this world already has it.');
  expect(reason('fr')).toBe('Un seul par planète : ce monde l’a déjà.');
});

// @verifies docs/BACKLOG.md#O5-25 | docs/DESIGN_SYSTEM_APP.md §14.139
it('says « one per planet » on the card before the click, on a single building only', () => {
  const world = planet({ available: ['probe_pad', 'mine'], unlocked: ['probe_pad', 'mine'], maskAllowed: ['probe_pad', 'mine'],
    stock: { ore: 999, carbon: 999, silicon: 999 } });
  Object.assign(world, { deposits: [] });
  for (const [lang, words] of [['en', 'One per planet'], ['fr', 'Un seul par planète']] as const) {
    const page = renderToStaticMarkup(<LanguageScope lang={lang}><CardHand lang={lang} planet={world} selectedCard={null}
      onAction={() => {}} onResearch={() => {}} onFleet={() => {}} /></LanguageScope>);
    const card = (key: string) => new RegExp(`data-plan="${key}".*?</article>`, 'su').exec(page)![0];
    expect(card('probe_pad')).toContain(`class="ls-card-single">${words}<`);
    expect(card('mine')).not.toContain('ls-card-single');
  }
});

// @verifies docs/BACKLOG.md#O5-28 | docs/BACKLOG.md#O5-32 | docs/DESIGN_SYSTEM_APP.md §14.149
it('keeps a card open whatever the store holds', () => {
  const key = 'stargate_yard';
  const world = planet({ available: [key], unlocked: [key], maskAllowed: [key], tiles: 2, buildings: [{ key: 'smelter', tileIndex: 0 }] });
  const ticket = () => computeCardStates(world).find((c) => c.key === key)!;
  const line = world.buildings[0]!;
  line.level = 3;
  line.status = 'active';
  expect(ticket()).toMatchObject({ status: 'placeable' });
  world.tiles = 1;
  expect(ticket().status).toBe('blocked');
});

describe('First freight on a bare settlement', () => {
  const common: BuildingKey[] = ['depot', 'mine', 'market'];
  const bare = () => planet({ available: common, maskAllowed: common, unlocked: [] });
  it('keeps technology checks separate from the freight advisory', () => {
    const p = bare();
    expect(computeCardStates(p).filter(inHand)).toHaveLength(0);
    expect(firstFreight(p).map((v) => v.id)).toEqual(['mine', 'depot']);
    expect(firstFreight(p)[0]?.entries).toEqual([
      { key: 'ore', label: 'Ore', research: 15, placement: 8, available: 0 },
    ]);
    expect(firstFreight(p)[1]?.entries).toEqual([
      { key: 'ore', label: 'Ore', research: 10, placement: 10, available: 0 },
    ]);
  });
  it('reserves one ground plan for learning without hiding the placement bill or changing stock', () => {
    const p = bare();
    p.stock.ore = { amount: 8, ratePerDay: 0 };
    p.tech.plans = { mine: 1, market: 1 };
    const before = JSON.stringify(p);
    expect(firstFreight(p)[0]).toMatchObject({
      id: 'mine',
      printed: true,
      entries: [{ key: 'ore', label: 'Ore', research: 0, placement: 8, available: 8 }],
    });
    expect(firstFreight(p).find((x) => x.id === 'market')).toBeUndefined();
    expect(firstFreight(p)[1]?.entries[0]?.research).toBe(10);
    expect(computeCardStates(p).find((c) => c.key === 'mine')?.status).toBe('blocked');
    expect(JSON.stringify(p)).toBe(before);
    p.tech.plans = { mine: 0 };
    expect(firstFreight(p)[0]?.entries[0]?.research).toBe(15);
    p.tech.plans = { mine: 1 };
    p.tech.maskAllowed = ['depot'];
    expect(firstFreight(p).map((x) => x.id)).toEqual(['depot']);
  });
  it('counts an unloaded parcel once and leaves ordinary purchase and placement up to the hand', () => {
    const p = bare();
    p.stock.ore = { amount: 4.7, ratePerDay: 0 };
    p.tech.researchCostFactor = 0.9;
    expect(firstFreight(p)[0]?.entries).toEqual([
      { key: 'ore', label: 'Ore', research: 13.5, placement: 8, available: 4.7 },
    ]);
    p.stock.ore.amount = 21.5;
    expect(firstFreight(p)).toEqual([]);
    expect(computeCardStates(p).find((c) => c.key === 'mine')?.status).toBe('unlockable');
    p.stock.ore.amount -= 13.5;
    p.tech.unlocked = ['mine'];
    expect(computeCardStates(p).find((c) => c.key === 'mine')?.status).toBe('placeable');
  });
  it('does not expose missing, masked, learned or prerequisite-blocked research or offer impossible construction', () => {
    const p = bare();
    p.tech.maskAllowed = ['mine', 'market'];
    expect(firstFreight(p).map((x) => x.id)).toEqual(['mine']);
    p.tech.available = ['market', 'depot'];
    expect(firstFreight(p)).toEqual([]);
    p.tech.available = ['mine'];
    p.tech.unlocked = ['mine'];
    expect(firstFreight(p)).toEqual([]);
    p.tech.unlocked = [];
    p.civil = { artificial: true } as NonNullable<PlanetDetail['civil']>;
    expect(firstFreight(p)).toEqual([]);
    const full = planet({
      tiles: 1,
      buildings: [{ key: 'depot', tileIndex: 0 }],
      available: common,
      maskAllowed: common,
      unlocked: [],
    });
    expect(firstFreight(full)).toEqual([]);
    expect(firstFreight({ ...bare(), tiles: 0 })).toEqual([]);
  });
  it('quotes the crystal that grows on this world', () => {
    const p = planet({
      available: ['fuelcell_plant'],
      maskAllowed: ['fuelcell_plant'],
      unlocked: ['refinery'],
    });
    p.climate = 'cold';
    const [offer] = firstFreight(p);
    expect(offer?.entries).toContainEqual(
      expect.objectContaining({ key: 'crystal_cold', research: 20, placement: 10 }),
    );
    expect(offer?.entries.map((e) => e.key)).toEqual(['ore', 'steel_l', 'crystal_cold']);
  });
});

it.each(['en', 'fr'] as const)('shows both automatic sites with the limit and a reading before placement in %s', lang => {
  const keys: BuildingKey[] = ['solar_field', 'wind_turbine'];
  const world = planet({ available: keys, unlocked: keys, maskAllowed: keys, stock: { ore: 100, carbon: 50, silicon: 25 } });
  Object.assign(world, { deposits: [], power: powerSummary({
    day: [{ fromMinute: 0, toMinute: 1440, sunMinutes: 144, weather: 'clear', windSpeed: .25 }],
    placementStop: null, sites: [],
  }) });
  const html = renderToStaticMarkup(<LanguageScope lang={lang}><CardHand planet={world} lang={lang}
    onResearch={() => {}} onAction={() => {}} onFleet={() => {}} selectedCard={null} /></LanguageScope>);
  for (const key of keys) {
    expect(html).toContain('data-preview-power="' + key + '"');
    // Keyboard and touch readers hear the yield on the order itself.
    const preview = new RegExp('id="([^"]+-yield-' + key + ')"').exec(html)?.[1];
    expect(preview).toBeTruthy();
    expect(html).toMatch(new RegExp('aria-describedby="[^"]*' + preview + '"'));
    world.buildings.push({ key, tileIndex: world.buildings.length } as PlanetDetail['buildings'][number]);
    expect(computeCardStates(world, textFor(lang), lang).find(c => c.key === key)).toMatchObject({
      status: 'blocked', unlocked: true,
    });
  }
  expect(html.match(/ls-card-single/g)).toHaveLength(2);
  expect(html).toContain(lang === 'fr' ? '0,063' : '0.063');
  expect(html).toContain(lang === 'fr' ? '0,1' : '0.1');
});

it('offers the workshop route only to a site or a plan the captain can use', () => {
  const keys: BuildingKey[] = ['mine', 'workshop'];
  const ready = { available: keys, unlocked: keys, maskAllowed: keys };
  expect(canReachWorkshop(planet(ready))).toBe(true);
  expect(canReachWorkshop(planet({ ...ready, available: [] }))).toBe(false);
  expect(canReachWorkshop(planet({ ...ready, maskAllowed: [] }))).toBe(false);
  expect(canReachWorkshop(planet({ ...ready, unlocked: [] }))).toBe(false);
  expect(canReachWorkshop(planet({ ...ready, tiles: 0 }))).toBe(false);
  expect(canReachWorkshop(planet({ ...ready, tiles: 1, buildings: [{ key: 'workshop', tileIndex: 0 }] }))).toBe(true);
});
