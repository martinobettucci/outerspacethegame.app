/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_GUIDE.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** A level that the world can never reach is not asked for as if it could. */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ACCESSORY_NODES, ALL_BUILDING_KEYS, ALL_RESOURCE_IDS, ALL_TECH_KEYS, refusalDetail, refusalText, refusals, type TechNodeKey,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { LanguageScope } from '../i18n/session';
import { readWorksite } from '../scenes/three/worksite/site';
import { mountScreen } from '../testkit/liveScreen';
import { CODEX_SECTIONS } from '../codex/sections';
import { BuildingPanel } from './BuildingPanel';
import { TechTree } from './TechTree';

const BEYOND = { en: 'This world cannot raise it that far.', fr: 'Ce monde ne permet pas d’atteindre ce niveau.' };
const site = (key: string, level = 1): PlanetBuilding => ({
  key, id: key, level, status: 'active', tileIndex: 0, workforce: 0, runPct: 0, recipe: null, completesAt: null,
  effBatchesPerDay: null, workforceOptimal: 0, workforceU: null, limiting: null, landing: null,
  dwellHours: null, reservedForSelf: null, visibility: null, marketSlots: null,
}) as PlanetBuilding;
const world = (unlocked: TechNodeKey[], maxLevel: Record<string, number>, buildings = [site('workshop')]) => ({
  id: 'home', name: 'Aube', climate: 'temperate', tiles: 8, buildings, deposits: [], hibernation: null,
  peoples: { counts: { forged: { children: 0, actives: 0, seniors: 0 } },
    workshop: { capacity: 0, order: 0, overhauls: 0, hold: null, crew: { state: 'empty', crew: 0, best: 28 },
      recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } } },
  colony: { issued: false, stored: 0, port: false, researched: false, cost: { ore: 5 } },
  stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount: 900, ratePerDay: 0 }])),
  tech: {
    available: [...ALL_BUILDING_KEYS, ...ACCESSORY_NODES], maskAllowed: ALL_TECH_KEYS, unlocked, maxLevel,
    governingArchetypes: [],
  },
}) as unknown as PlanetDetail;

let screen: Awaited<ReturnType<typeof mountScreen>>;
afterEach(() => screen?.close());
const text = () => document.body.textContent!.replace(/\s/gu, ' ');

const panel = (key: string, cap: number, lang: 'en' | 'fr', level = 1) => {
  const building = site(key, level), idle = () => {};
  const planet = world(['mine', 'workshop', 'gear_junk_collector'], { [key]: cap }, [building]);
  return mountScreen(
    <LanguageScope lang={lang}><BuildingPanel lang={lang} bodyId="home" refresh={async () => {}} world={planet}
      site={readWorksite(planet, building, 1)} building={building} scale={1} ore={0} repairBlocked={false}
      gearInventory={{ items: [], capacity: 50, privateFree: 50, fabricating: [] }}
      storage={{ storageUsedT: 0, storageCapT: 100, storagePooledT: 0, storageU: 0, storageNext: null }}
      workforceAssignable={0} workforceAssigned={0} maxLevelBySeed={cap} onApply={idle} onLocate={idle}
      onRepair={async () => {}} onLevelUp={idle} onDemolish={idle} onClose={idle}
      colony={{ researched: true, issued: false, stored: 0, port: true, cost: {} }}
      onFabricate={idle} onStudy={idle} onBuildShip={idle} /></LanguageScope>,
  );
};

describe.each(['en', 'fr'] as const)('the order of a site (%s)', (lang) => {
  const limit = () => screen.all('#junk_collector-limit')[0]!.textContent!;
  it('says that a capped workshop cannot be raised to the level asked for', async () => {
    screen = await panel('workshop', 1, lang);
    expect(limit()).toContain(lang === 'en' ? 'workshop L2' : 'atelier N2');
    expect(limit()).toContain(BEYOND[lang]);
  });
  it('asks for the level alone when the world can reach it', async () => {
    screen = await panel('workshop', 2, lang);
    expect(limit()).not.toContain(BEYOND[lang]);
  });
});

describe('the sizes of a yard', () => {
  const large = () => screen.all('option').find((o) => o.getAttribute('value') === 'l')!.textContent!;
  it.each(['en', 'fr'] as const)('says that a capped yard will never lay a large keel (%s)', async (lang) => {
    screen = await panel('shipyard', 2, lang);
    expect(large()).toContain(BEYOND[lang]);
  });
  it('keeps the plain requirement on a world that can reach it', async () => {
    screen = await panel('shipyard', 3, 'en');
    expect(large()).toContain('L hulls need a level 3 yard');
    expect(large()).not.toContain(BEYOND.en);
  });
});

describe('the dossier of an accessory', () => {
  const open = async (cap: number, lang: 'en' | 'fr') => {
    screen = await mountScreen(<LanguageScope lang={lang}><TechTree planet={world(['mine', 'workshop'], { workshop: cap })}
      lang={lang} onUnlock={async () => {}} onClose={() => {}} /></LanguageScope>);
    await screen.press(screen.all('.tech-tree-node').find((n) => n.textContent.includes(lang === 'en' ? 'Workshop' : 'Atelier'))!);
    await screen.press(screen.all('.tech-dossier__accessories button')
      .find((r) => r.textContent.includes(lang === 'en' ? 'Junk collector' : 'Collecteur de débris'))!);
  };
  it.each(['en', 'fr'] as const)('says beside « made at » that the world stops below (%s)', async (lang) => {
    await open(1, lang);
    expect(text()).toContain(BEYOND[lang]);
  });
  it('says nothing more when the world can reach the level', async () => {
    await open(2, 'en');
    expect(text()).not.toContain(BEYOND.en);
  });
});

describe('the refusals of a capped world', () => {
  const { notices } = refusals;
  const capped = [
    notices.fabricationBeyondWorld('workshop', ' L2+'),
    notices.yardGradeBeyondWorld(2, 'L'),
    notices.probePadBeyondWorld(2, 2),
    notices.districtBeyondWorld(3),
    notices.mediumBerthBeyondWorld,
    notices.largeBerthBeyondWorld,
    notices.liquidityPoolsBeyondWorld,
    notices.sealedBiddingBeyondWorld,
  ];
  it('end on the same sentence and reach the client in both languages', () => {
    for (const notice of capped)
      for (const lang of ['en', 'fr'] as const) {
        expect(notice[lang], notice.key).toContain(BEYOND[lang]);
        expect(refusalText(refusalDetail(notice), lang), notice.key).toBe(notice[lang]);
      }
  });
  it('no longer send the captain to a spaceport level this world lacks', () => {
    expect(notices.mediumBerthBeyondWorld.en).not.toContain('open a level 2');
    expect(notices.largeBerthBeyondWorld.fr).not.toContain('ouvrez un spatioport');
  });
});

describe('the Codex', () => {
  it.each(['en', 'fr'] as const)('tells what the sentence means (%s)', (lang) => {
    const { Body } = CODEX_SECTIONS.find((part) => part.id === 'gear')!;
    const chapter = renderToStaticMarkup(<LanguageScope lang={lang}><Body planetId={null} lang={lang} /></LanguageScope>);
    expect(chapter).toContain(lang === 'en' ? 'cannot raise it that far' : 'ne permet pas d’atteindre ce niveau');
  });
});
