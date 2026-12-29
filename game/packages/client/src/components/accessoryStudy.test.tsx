/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/MANUAL_PLAN.md §10.187 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** An accessory is studied like any other technology: from the tree or from the site that makes it. */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ACCESSORY_NODES, ACCESSORY_STUDY_COPIES, ALL_BUILDING_KEYS, ALL_RESOURCE_IDS, ALL_TECH_KEYS, GEAR, purposeOf, TECH_NODES, technologySubject, titleTerm,
  type TechNodeKey,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { LanguageScope } from '../i18n/session';
import { readWorksite } from '../scenes/three/worksite/site';
import { mountScreen } from '../testkit/liveScreen';
import { CODEX_SECTIONS } from '../codex/sections';
import { BuildingPanel } from './BuildingPanel';
import { TechTree } from './TechTree';

vi.mock('../engineering/ResearchDelivery', () => ({ Ledger: () => null }));

const learnable = ACCESSORY_NODES.filter((key) => key !== 'gear_claim_rig');
const site = (key: string, level = 1): PlanetBuilding => ({
  key, id: key, level, status: 'active', tileIndex: 0, workforce: 0, runPct: 0, recipe: null, completesAt: null,
  effBatchesPerDay: null, workforceOptimal: 0, workforceU: null, limiting: null, landing: null,
  dwellHours: null, reservedForSelf: null, visibility: null, marketSlots: null,
}) as PlanetBuilding;
const world = (unlocked: TechNodeKey[], amount = 900, buildings = [site('workshop')]) => ({
  id: 'home', name: 'Aube', climate: 'temperate', tiles: 8, buildings, deposits: [], hibernation: null,
  peoples: { counts: { forged: { children: 0, actives: 0, seniors: 0 } },
    workshop: { capacity: 0, order: 0, overhauls: 0, hold: null, crew: { state: 'empty', crew: 0, best: 28 },
      recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } } },
  colony: { issued: false, stored: 0, port: false, researched: false, cost: { ore: 5 } },
  stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount, ratePerDay: 0 }])),
  tech: {
    available: [...ALL_BUILDING_KEYS, ...learnable], maskAllowed: ALL_TECH_KEYS, unlocked, maxLevel: {},
    governingArchetypes: [],
  },
}) as unknown as PlanetDetail;

let screen: Awaited<ReturnType<typeof mountScreen>>;
afterEach(() => screen?.close());
const words = (selector: string) => (screen.all(selector)[0]?.textContent ?? '').replace(/\s/gu, ' ');

describe('the tree', () => {
  const open = (planet: PlanetDetail, lang: 'en' | 'fr' = 'en', onUnlock = vi.fn(async () => {})) =>
    mountScreen(<LanguageScope lang={lang}><TechTree planet={planet} lang={lang} onUnlock={onUnlock} onClose={() => {}} /></LanguageScope>);

  // @verifies docs/BACKLOG.md#O1-87 | docs/DESIGN_SYSTEM_APP.md §14.141
  it('draws every technology, and its header counts the same keys', async () => {
    screen = await open(world(['mine', 'workshop', 'gear_junk_collector']));
    expect(screen.all('.tech-tree-node')).toHaveLength(ALL_TECH_KEYS.length);
    expect(screen.all('.tech-tree-node--accessory')).toHaveLength(ACCESSORY_NODES.length);
    expect(screen.all('.tech-tree-node[data-state="unlocked"]')).toHaveLength(3);
    expect(words('.tech-tree-counts')).toContain('3');
    // @verifies docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM_APP.md §14.192. The kind keys share out every key.
    expect(screen.all('.tech-filter__kind strong').reduce((sum, n) => sum + Number(n.textContent), 0))
      .toBe(ALL_TECH_KEYS.length);
  });

  it.each(['en', 'fr'] as const)('opens the file of an accessory from its key on the chart (%s)', async (lang) => {
    screen = await open(world(['mine', 'workshop', 'gear_junk_collector']), lang);
    const name = titleTerm(lang, 'hull_patch_kit');
    const key = screen.all('.tech-tree-node--accessory').find((n) => n.textContent.includes(name))!;
    expect(key.getAttribute('aria-label')).toContain(lang === 'en' ? 'accessory, Made at' : 'accessoire, Fabriqué par');
    expect(key.getAttribute('data-state')).toBe('unlockable');
    await screen.press(key);
    expect(words('.tech-dossier__header')).toContain(name);
    expect(words('.tech-dossier')).toContain(purposeOf('gear', 'hull_patch_kit', lang));
    expect(screen.all('.tech-dossier__unlock')).toHaveLength(1);
  });

  it('lists on a site what it can learn to make, with the state in words', async () => {
    screen = await open(world(['mine', 'workshop', 'gear_junk_collector']));
    await screen.press(screen.all('.tech-tree-node').find((n) => n.textContent.includes('Workshop'))!);
    const made = Object.values(TECH_NODES).filter((n) => n.kind === 'accessory' && n.prerequisites[0] === 'workshop');
    const rows = screen.all('.tech-dossier__accessories button').map((row) => row.textContent);
    expect(rows).toHaveLength(made.length);
    expect(rows.find((row) => row.includes('Junk collector'))).toContain('Unlocked');
    expect(rows.find((row) => row.includes('Hull patch kit'))).toContain('Ready');
    // What this world will never learn closes the list.
    expect(rows.at(-1)).toMatch(/Claim rig.*No DNA/);
  });

  it('unlocks an accessory through the same review as a building', async () => {
    const onUnlock = vi.fn(async () => {});
    screen = await open(world(['mine', 'workshop']), 'en', onUnlock);
    await screen.press(screen.all('.tech-tree-node').find((n) => n.textContent.includes('Workshop'))!);
    await screen.press(screen.all('.tech-dossier__accessories button').find((r) => r.textContent.includes('Hull patch kit'))!);
    expect(words('.tech-dossier h3')).toBe('Hull patch kit');
    expect(words('.tech-dossier__header')).toContain('accessory');
    await screen.press(screen.all('.tech-dossier__unlock')[0]!);
    expect(onUnlock).not.toHaveBeenCalled();
    expect(words('[data-part=grant]')).toContain('Only Aube learns to make Hull patch kit, for good.');
    expect(words('.unlock-confirm')).toBe('Unlock Hull patch kit · 40 T Light steel');
    await screen.press(screen.all('.unlock-confirm')[0]!);
    expect(onUnlock).toHaveBeenCalledWith('gear_hull_patch_kit');
  });

  it('names the missing site in French', async () => {
    screen = await open(world(['mine']), 'fr');
    await screen.press(screen.all('.tech-tree-node').find((n) => n.textContent.includes('Atelier'))!);
    await screen.press(screen.all('.tech-dossier__accessories button').find((r) => r.textContent.includes(titleTerm('fr', 'hull_patch_kit')))!);
    expect(words('.tech-dossier__header')).toContain('accessoire');
    // @verifies docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM_APP.md §14.192. The key writes the state.
    expect(words('.tech-dossier__unlock')).toContain('Prérequis manquant');
    expect(words('.tech-dossier__links')).toContain('Atelier');
  });
});

describe('the site that makes it', () => {
  const panel = (planet: PlanetDetail, level = 1, onStudy = vi.fn(), onFabricate = vi.fn(), lang: 'en' | 'fr' = 'en') => {
    const building = site('workshop', level);
    const idle = () => {};
    return mountScreen(
      <LanguageScope lang={lang}><BuildingPanel lang={lang} bodyId="home" refresh={async () => {}} world={planet}
        site={readWorksite(planet, building, 1)} building={building} scale={1} ore={0} repairBlocked={false}
        gearInventory={{ items: [], capacity: 50, privateFree: 50, fabricating: [] }}
        storage={{ storageUsedT: 0, storageCapT: 100, storagePooledT: 0, storageU: 0, storageNext: null }}
        workforceAssignable={0} workforceAssigned={0} maxLevelBySeed={3} onApply={idle} onLocate={idle}
        onRepair={async () => {}} onLevelUp={idle} onDemolish={idle} onClose={idle}
        colony={{ researched: true, issued: false, stored: 0, port: true, cost: {} }}
        onFabricate={onFabricate} onStudy={onStudy} /></LanguageScope>,
    );
  };
  const card = (label: string) =>
    screen.all('.cmd-fabrication-recipe').find((c) => c.querySelector('.cmd-fabrication-recipe__copy')?.querySelector('strong')?.textContent === label)!;
  const order = (label: string) => card(label).querySelector('button')!;

  it('offers the unlock where the order will be, then the order', async () => {
    const study = vi.fn(), make = vi.fn();
    screen = await panel(world(['mine', 'workshop', 'gear_junk_collector']), 2, study, make);
    expect(order('hull patch kit').textContent.trim()).toBe('Unlock');
    expect(order('hull patch kit').getAttribute('aria-label')).toBe('Unlock hull patch kit');
    await screen.press(order('hull patch kit'));
    expect(study).toHaveBeenCalledWith('gear_hull_patch_kit');
    expect(make).not.toHaveBeenCalled();
    expect(order('junk collector').textContent).toBe('Fabricate');
    await screen.press(order('junk collector'));
    expect(make).toHaveBeenCalledWith('junk_collector');
  });

  it('shows on each known card the workshop level the accessory needs, and not on a locked one', async () => {
    screen = await panel(world(['mine', 'workshop', 'gear_junk_collector']), 2);
    expect(card('junk collector').querySelector('small')!.textContent).toContain('workshop L2');
    expect(card('junk collector').querySelector('.cmd-gear-unavailable')).toBeNull();
    expect(card('hull patch kit').querySelector('small')!.textContent).not.toContain('L2');
  });

  it('names the level at a level-1 workshop, on the card and on the order', async () => {
    screen = await panel(world(['mine', 'workshop', 'gear_junk_collector']), 1);
    expect(card('junk collector').querySelector('small')!.textContent).toContain('workshop L2');
    expect(card('junk collector').querySelector('.cmd-gear-unavailable')!.textContent).toContain('L2');
  });

  it('says that the DNA of the world does not hold it, and puts it last', async () => {
    screen = await panel(world(['mine', 'workshop']));
    expect(card('claim rig').textContent).toContain('Absent from world DNA');
    expect(order('claim rig').hasAttribute('disabled')).toBe(true);
    const names = screen.all('.cmd-fabrication-recipe__copy').map((n) => n.querySelector('strong')!.textContent);
    expect(names.at(-1)).toBe('claim rig');
  });

  it('never asks a study for the three common items, for an upgrade or for the enhanced grade once the base is known', async () => {
    const mark = Object.values(GEAR).find((d) => d.fabricator === 'workshop' && d.key.endsWith('_enhanced')
      && d.key.slice(0, -9) !== 'claim_rig')!;
    const base = `gear_${mark.key.slice(0, -9)}` as TechNodeKey;
    screen = await panel(world(['mine', 'workshop', base]), 3);
    for (const d of Object.values(GEAR).filter((g) => g.fabricator === 'workshop' && !g.design && !ACCESSORY_NODES.some((n) => technologySubject(n) === g.key.replace(/_enhanced$/, ''))))
      expect(screen.all('.cmd-fabrication-recipe button').some((b) => b.getAttribute('aria-label') === 'Fabricate ' + d.key.replaceAll('_', ' ')
        || b.textContent === 'Fabricate'), d.key).toBe(true);
    const label = titleTerm('en', mark.key).toLowerCase();
    expect(screen.all('.cmd-fabrication-recipe').find((c) => c.querySelector('strong')!.textContent.toLowerCase() === label)!
      .querySelector('button')!.textContent).toBe('Fabricate');
  });

  it('uses the same words in French', async () => {
    screen = await panel(world(['mine', 'workshop']), 1, vi.fn(), vi.fn(), 'fr');
    expect(order('trousse de réparation').textContent.trim()).toBe('Débloquer');
    expect(screen.all('.cmd-fabrication-recipe').at(-1)!.textContent).toContain('Absent de l’ADN');
  });
});

describe('the Codex', () => {
  const chapter = (lang: 'en' | 'fr') => {
    const { Body } = CODEX_SECTIONS.find((part) => part.id === 'gear')!;
    return renderToStaticMarkup(<LanguageScope lang={lang}><Body planetId={null} lang={lang} /></LanguageScope>);
  };
  it('teaches the unlock with its live price, and names no accessory the player has to discover', () => {
    expect(chapter('en')).toContain('A world must unlock an accessory once before it makes the first one.');
    expect(chapter('fr')).toContain('Un monde doit débloquer un accessoire une fois');
    for (const lang of ['en', 'fr'] as const) {
      expect(chapter(lang)).toContain(`×${ACCESSORY_STUDY_COPIES}</strong>`);
      expect(chapter(lang)).not.toMatch(/separate research step|recherche séparée/);
    }
  });
});
