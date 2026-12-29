/** @spec docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @verifies docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  ALL_BUILDING_KEYS, ALL_RESOURCE_IDS, ALL_TECH_KEYS, blueprint, BUILDINGS, earnsSanctuary, levelLines, MAX_RESEARCH_DISCOUNT,
  purposeOf, type BuildingKey, type LevelContext,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import type { Language } from '../i18n/terms';
import { levelFigure } from '../unlock/levelFigure';
import { spendCopy } from '../unlock/spendCopy';
import { UnlockReview } from '../unlock/UnlockReview';
import { PlanetSpends } from '../scenes/PlanetSpends';
import { withStore } from '../testkit/fixtures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { About } from './About';
import { TechTree } from './TechTree';

/** A wording that only the designer of the rules can read. */
const SHORTHAND = [/\d\s*[/·]\s*\d/u, /×\s*E\b/u, /\b(?:bp|pb)\b/u, /\bOBS\b/u, /\bLP\b/u];
/** These two lines count three sizes at once, as the level review writes them. */
const BY_SIZE = new Set(['docks', 'places']);

const LIMITS: Partial<Record<BuildingKey, Record<Language, string>>> = {
  solar_field: { en: 'One per planet, no crew.', fr: 'Un par planète, sans équipe.' },
  wind_turbine: { en: 'One per planet, no crew. Needs weather.', fr: 'Une par planète, sans équipe. Il faut une météo.' },
  artificial_land: { en: 'One per planet, no crew.', fr: 'Une par planète, sans équipe.' },
  telescope: { en: 'One per planet.', fr: 'Un par planète.' },
  clinic: { en: 'One per planet.', fr: 'Une par planète.' },
  probe_pad: { en: 'One per planet, takes no plot.', fr: 'Une par planète, ne prend aucune parcelle.' },
  mine: { en: 'One per deposit.', fr: 'Une par gisement.' },
  crystal_extractor: { en: 'One per deposit.', fr: 'Un par gisement.' },
  waterworks: { en: 'One recipe at a time.', fr: 'Une seule recette à la fois.' },
  smelter: { en: 'One recipe at a time.', fr: 'Une seule recette à la fois.' },
  lab: { en: 'One recipe at a time.', fr: 'Une seule recette à la fois.' },
  workshop: { en: 'Colonizers are made at the spaceport.', fr: 'Les colonisateurs se font au spatioport.' },
  residential: { en: 'No births without it.', fr: 'Aucune naissance sans lui.' },
  research_center: { en: 'All discounts together: half price at most.', fr: 'Toutes les remises réunies : moitié prix au mieux.' },
  diplomatic_district: {
    en: 'Sanctuary needs level 3 and only Diplomat governors.',
    fr: 'Sanctuaire : niveau 3 et seulement des gouverneurs diplomates.',
  },
  terraformer: { en: 'Its research uses up stored colonizers.', fr: 'Sa recherche consomme des colonisateurs en stock.' },
};

const world = (over: object = {}, tech: object = {}) =>
  withStore({
    id: 'home', name: 'Aube', climate: 'temperate', tiles: 6, population: 2_000, buildings: [], deposits: [],
    colony: { issued: false, stored: 0, port: false, researched: false, cost: { ore: 5 } },
    hibernation: null, civil: {
      projects: { terraformer: blueprint('terraformer', 1), artificial_planet_yard: blueprint('artificial_planet_yard', 1) },
      cycle: null,
    },
    stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount: 100_000, ratePerDay: 0 }])),
    tech: { available: ALL_TECH_KEYS, maskAllowed: ALL_TECH_KEYS, unlocked: [], maxLevel: {}, governingArchetypes: [], worksFactor: 1, ...tech },
    ...over,
  } as unknown as PlanetDetail);
const context: LevelContext = { population: 2_000, tiles: 6, otherDistrictLevels: 0 };

let screen: LiveScreen | null = null;
afterEach(async () => {
  await screen?.close();
  screen = null;
});
const plain = (value: string) => value.replace(/\s/gu, ' ');
const texts = (selector: string) => screen!.all(selector).map((node) => plain(node.textContent ?? ''));
/** Each line of the table: its name, then its cells. */
const lines = () => screen!.all('.about-levels tbody tr').map((row) =>
  (row.childNodes as unknown as { textContent: string }[]).map((cell) => plain(cell.textContent)));
const once = (names: string[]) => expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);

/** What the table must read, straight from the rules. */
function expected(key: BuildingKey, lang: Language) {
  return levelLines(key, context).map(({ id, values }) => {
    const cells = values.map((value) => (value ? plain(levelFigure(value, id, lang)) : '—'));
    return [plain(spendCopy[lang].rows[id]), ...(cells.every((cell) => cell === cells[0]) ? [cells[0]!] : cells)];
  });
}

describe('What a building gives, as figures (O1.106)', () => {
  it.each(ALL_BUILDING_KEYS)('reads %s in both languages: purpose, table of the rules, limit', async (key) => {
    screen = await mountScreen(<About kind="building" itemKey={key} world={world()} />);
    for (const lang of ['en', 'fr'] as const) {
      await screen.speak(lang);
      const purpose = plain(purposeOf('building', key, lang));
      expect(purpose.length).toBeGreaterThan(10);
      expect(texts('.about-purpose')).toEqual([purpose]);
      expect(texts('.about-levels thead th')).toEqual([
        spendCopy[lang].level.figure,
        ...[1, 2, 3].map((n) => (lang === 'fr' ? 'Niveau ' : 'Level ') + n),
      ]);
      expect(lines()).toEqual(expected(key, lang));
      once(lines().map((line) => line[0]!));
      const limit = LIMITS[key]?.[lang];
      expect(texts('.about-limit')).toEqual(limit ? [plain(limit)] : []);
      const prose = [purpose, ...texts('.about-limit'), ...levelLines(key, context)
        .filter((line) => !BY_SIZE.has(line.id)).flatMap((line) => expected(key, lang)
          .find((row) => row[0] === plain(spendCopy[lang].rows[line.id]))!)];
      for (const text of prose)
        for (const form of SHORTHAND) expect(text).not.toMatch(form);
    }
  });

  it('says what a level opens, with the words of the level review', async () => {
    screen = await mountScreen(<About kind="building" itemKey="market" world={world()} />);
    const { pools, auctions, hullL, bulkM } = spendCopy.en.gain;
    const opened = texts('.about-opens').join(' ');
    expect(opened).toContain(plain(pools));
    expect(opened).toContain(plain(auctions));
    await screen.close();
    screen = await mountScreen(<About kind="building" itemKey="shipyard" world={world()} />);
    expect(texts('.about-opens').join(' ')).toContain(plain(hullL));
    expect(texts('.about-opens').join(' ')).toContain(plain(bulkM));
  });

  it('merges a figure that stays the same and dashes one that a level lacks', async () => {
    screen = await mountScreen(<About kind="building" itemKey="market" world={world()} />);
    const fee = lines().find((line) => line[0] === spendCopy.en.rows.fee)!;
    expect(fee).toHaveLength(4);
    expect(fee[1]).toBe('—');
    await screen.close();
    screen = await mountScreen(<About kind="building" itemKey="farm" world={world()} recipe="food_1" />);
    const made = lines().find((line) => line[0] === spendCopy.en.rows.made)!;
    expect(made).toHaveLength(4);
    expect(lines().some((line) => line[0] === spendCopy.en.rows.batches)).toBe(false);
  });

  it('leaves out what depends on a world where none is read', async () => {
    screen = await mountScreen(<About kind="building" itemKey="military_district" />);
    const names = lines().map((line) => line[0]);
    expect(names).not.toContain(spendCopy.en.rows.crew);
    expect(names).not.toContain(spendCopy.en.rows.garrison);
    expect(names).toContain(spendCopy.en.rows.unitHours);
  });

  it('leaves out of the limit what the window already says', async () => {
    const limit = async (key: BuildingKey, said: object) => {
      await screen?.close();
      screen = await mountScreen(<About kind="building" itemKey={key} said={said} />);
      return texts('.about-limit').join('');
    };
    expect(await limit('telescope', { one: true })).toBe('');
    expect(await limit('solar_field', { one: true })).toBe('No crew.');
    expect(await limit('probe_pad', { plot: true })).toBe('One per planet.');
    expect(await limit('probe_pad', { one: true })).toBe('Takes no plot.');
    expect(await limit('probe_pad', { one: true, plot: true })).toBe('');
    expect(await limit('terraformer', { cores: true })).toBe('');
    expect(await limit('mine', { one: true })).toBe('One per deposit.');
  });

  it('keeps its two sentences with a figure true to the rules', () => {
    expect(MAX_RESEARCH_DISCOUNT).toBe(0.5);
    expect(earnsSanctuary('m', ['diplomat'], 3)).toBe(true);
    expect(earnsSanctuary('m', ['diplomat'], 2)).toBe(false);
    expect(earnsSanctuary('m', ['soldier'], 3)).toBe(false);
  });
});

describe('The windows that show the table', () => {
  it.each(ALL_BUILDING_KEYS)('states each thing once in the review before placing %s', async (key) => {
    const recipe = BUILDINGS[key].batchesPerDayByLevel
      ? ({ mine: 'extract:ore', farm: 'food_1', waterworks: 'water', smelter: 'steel_l', crystal_extractor: 'extract:crystal_hot',
        refinery: 'cells_from_hot', fuelcell_plant: 'cells_from_hot', lab: 'med_1' } as Partial<Record<BuildingKey, string>>)[key]!
      : null;
    screen = await mountScreen(<PlanetSpends planet={world()} asked={{ kind: 'build', building: key, tile: 1, recipe }}
      scale={1} close={() => {}} accepted={() => {}} />);
    for (const lang of ['en', 'fr'] as const) {
      await screen.speak(lang);
      expect(screen.all('.about-levels')).toHaveLength(1);
      expect(screen.all('[data-part=about] table')).toHaveLength(1);
      once(texts('[data-part=about] tbody th'));
      once(texts('.unlock-review h3'));
      if (recipe) {
        expect(texts('[data-part=about] tbody th')).toContain(plain(spendCopy[lang].rows.made));
        expect(texts('[data-part=about]').join()).not.toMatch(/It will make|Production choisie/u);
      }
    }
  });

  it('does not repeat in the unlock review the plot and the refusal already written there', async () => {
    screen = await mountScreen(<UnlockReview world={world()} node="probe_pad" pay={async () => {}} close={() => {}} />);
    expect(texts('.about-limit')).toEqual(['One per planet.']);
    await screen.close();
    const standing = world({ buildings: [{ id: 't', key: 'telescope', level: 1, status: 'active', tileIndex: 0 }] });
    screen = await mountScreen(<UnlockReview world={standing} node="telescope" pay={async () => {}} close={() => {}} />);
    expect(texts('.unlock-review').join()).toContain('One per planet: this world already has it.');
    expect(texts('.about-limit')).toEqual([]);
    expect(screen.all('.about-levels')).toHaveLength(1);
  });

  it('gives the technology dossier the table, programmes included, beside the research ledger', async () => {
    screen = await mountScreen(<TechTree planet={world()} onClose={() => {}} onUnlock={() => {}} />);
    await screen.press(screen.find('button', /^Terraformer/i));
    expect(screen.all('.tech-dossier .about-levels')).toHaveLength(1);
    expect(texts('.tech-dossier .about-limit')).toEqual([]);
    await screen.press(screen.find('button', /^Probe pad/i));
    expect(texts('.tech-dossier .about-limit')).toEqual(['One per planet.']);
  });
});
