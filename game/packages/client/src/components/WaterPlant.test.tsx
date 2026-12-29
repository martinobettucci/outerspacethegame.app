/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { BUILDINGS, emptyResidents, jobsOptimal, settleShift, type ShiftInput } from '@atg/shared';
import { noTeam } from '../i18n/noTeam';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { specimen } from '../../studies/yard/specimen';
import { BookLanguage } from '../codex/language';
import { CODEX_SECTIONS } from '../codex/sections';
import { LanguageScope } from '../i18n/session';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import type { PlanetDetail } from '../api';
import { ColonyBoard } from '../scenes/ColonyBoard';
import { BuildingDrives } from '../scenes/three/architecture/buildingDrive';
import { readWorksite } from '../scenes/three/worksite/site';
import { BuildingPanel } from './BuildingPanel';
import { WaterTools } from './WaterTools';
import { useState } from 'react';
import { waterPlant, type WaterPart } from '../i18n/waterPlant';

// Exercise the native ranges and the real draft without mounting GPU finishes.
vi.mock('../scenes/three/panelHardware', () => ({ mountPart: () => ({ set() {}, unmount() {} }) }));

vi.mock('../audio/useAudio', () => ({ useAudio: () => ({
  manager: { listener: { field() {}, clear() {} }, action: { visible() {} } },
}) }));

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

it('shares a bearing even when the inspection opens before the first map frame', async () => {
  const b = { ...specimen('waterworks', 'temperate', 'water', 1, 1).building, effBatchesPerDay: 10 };
  const buildings = [b, { ...b, id: 'W2', tileIndex: 1 }];
  const planet = { id: 'w', name: 'W', climate: 'temperate', tiles: 4, population: 350, buildings } as PlanetDetail;
  const drives = new BuildingDrives(planet.id);
  const idle = () => {};
  // This document does not advance the picture clock. Only the board and
  // the panel can derive their state from the first colony reading.
  screen = await mountScreen(<ColonyBoard planet={planet} drives={drives} card={null} closeUp={null}
    scale={1} selected={b.id} craft={null} command={idle} cancel={idle} inspect={idle} place={idle} />);
  const site = readWorksite(planet, b, 1, drives);
  const early = site.drives?.get(b.id);
  expect(early).toBeDefined();
  early!.sample(0, site.load, false);
  early!.sample(1, site.load, false);
  drives.reconcile(buildings, planet.tiles);
  expect(drives.get(b.id)).toBe(early);
  expect(drives.get(b.id)?.seconds).toBeGreaterThan(0);
  expect(drives.get('W2')?.phase).not.toBe(early?.phase);
});

describe.each(['en', 'fr'] as const)('Water plant controls in %s', lang => {
  const fr = lang === 'fr';
  const site = specimen('waterworks', 'temperate', 'water', 1, 1);
  const apply = vi.fn(), idle = () => {};
  const open = async (crew: number, scale: number) => {
    apply.mockClear();
    const shift: ShiftInput = {
      world: { population: 100, planetMultiplier: 1, stocks: { hydrogen: 80, oxygen: 60, water: 2 },
        residents: { ...emptyResidents(), human: { actives: 100, children: 0, seniors: 0 } }, deposits: {} },
      posts: [{ buildingId: site.building.id, key: 'waterworks', level: 1, recipe: 'water', runPct: 100,
        baseBatchesPerDay: BUILDINGS.waterworks.batchesPerDayByLevel![0], workforce: crew }],
      services: [{ key: 'residential', level: 1, workforce: 70 }], repairs: [], storageBaseT: 1000, depotBonusT: 0,
      actives: 100, assigned: 70 + crew, attending: 0,
    };
    const { workforceU, effBatchesPerDay, limiting } = settleShift(shift).rates.industries[0]!;
    const building = { ...site.building, workforce: crew, workforceU, effBatchesPerDay, limiting,
      workforceOptimal: jobsOptimal('waterworks', 1, shift.world.population) };
    const planet = { id: 'home', buildings: [building], shift, idle: [], tiles: 4, deposits: [],
      stock: { ore: { amount: 100, ratePerDay: 0 } }, tech: { unlocked: [], available: [] } } as unknown as PlanetDetail;
    screen = await mountScreen(<LanguageScope lang={lang}>
      <BuildingPanel lang={lang} bodyId="home" world={planet} refresh={async () => {}}
        site={{ ...site, building, scale }} building={building} scale={scale} ore={0} repairBlocked={false}
        gearInventory={{ items: [], capacity: 50, privateFree: 50, fabricating: [] }}
        storage={{ storageUsedT: 0, storageCapT: 100, storagePooledT: 0, storageU: 0, storageNext: null }}
        workforceAssignable={100} workforceAssigned={70 + crew} maxLevelBySeed={3} onApply={apply} onLocate={idle}
        onRepair={async () => {}} onLevelUp={idle} onDemolish={idle} onClose={idle}
        colony={{ researched: true, issued: false, stored: 0, port: true, cost: {} }}
        onFabricate={idle} onStudy={idle} onBuildShip={idle} />
    </LanguageScope>, undefined, lang);
    return screen;
  };

  it.each([[1, 20, 0], [3600, 0, 20]])('at ×%d sends only the chosen crew from %d to %d on Apply', async (scale, crew, next) => {
    const page = await open(crew, scale);
    const sliders = page.all('[data-block=make] input[type="range"]');
    expect(sliders.length).toBe(2);
    const [hands, rate] = sliders;
    expect(hands!.getAttribute('aria-label')).toContain(fr ? 'Équipe' : 'Crew');
    expect(hands!.getAttribute('max')).toBe('30');
    expect(hands!.value).toBe(String(crew));
    const words = noTeam[lang];
    const reason = () => page.all('.ls-limiting-line')[0]?.textContent ?? '';
    const draft = () => page.all('.shift-forecast')[0]!.textContent;
    const curve = () => page.all('.ls-efficiency__readout')[0]!.textContent;
    expect(reason().includes(words.stop)).toBe(crew === 0);
    // The reason at the top of the panel says it alone, until a draft empties the crew.
    expect(draft()).not.toContain(words.stop);
    expect(curve()!.match(/(Output|Rendement) ?0/) !== null).toBe(crew === 0);
    await page.type(hands!, String(next));
    // The preview moves with the slider. The confirmed setting does not move before Apply.
    expect(reason().includes(words.stop)).toBe(crew === 0);
    expect(draft()!.includes(words.stop)).toBe(next === 0);
    expect(curve()!.match(/(Output|Rendement) ?0/) !== null).toBe(next === 0);
    const rows = page.all('.shift-forecast tbody tr');
    expect(rows.length).toBe(3);
    for (const row of rows) {
      expect(row.children[1]!.textContent === '0').toBe(crew === 0);
      expect(row.children[2]!.textContent === '0').toBe(next === 0);
    }
    const box = page.all('.production-workforce input')[0]!;
    expect(box.value).toBe(String(next));
    expect(rate!.value).toBe('100');
    expect(apply).not.toHaveBeenCalled();
    await page.press(page.all('button[data-preview="true"]')[0]!);
    expect(apply).toHaveBeenCalledWith({ workforce: next });
    await page.type(box, '12');
    expect(hands!.value).toBe('12');
  });

  it.each([1, 2, 3])('names the equipment fitted at level %i without a pointer', async level => {
    const words = waterPlant[lang];
    const heavy = level === 3;
    function Inspector() {
      const [part, pick] = useState<WaterPart>();
      return <WaterTools lang={lang} level={level} recipe={heavy ? 'heavy_water' : 'water'} selected={part} choose={pick} />;
    }
    const page = screen = await mountScreen(<Inspector />, undefined, lang);
    const key = () => page.find('button', words.key);
    await page.press(key());
    const buttons = page.all('button').map(b => b.textContent);
    expect(buttons.includes(words.second[0])).toBe(level >= 2);
    expect(buttons.includes(words.meter[0])).toBe(level >= 3);
    expect(buttons.includes(words.bend[0])).toBe(heavy);
    const wanted = level === 3 ? words.meter : level === 2 ? words.second : words.pump;
    await page.press(page.find('button', wanted[0]));
    expect(page.find('status').textContent).toContain(wanted[1]);
    expect(key().getAttribute('aria-expanded')).toBe('false');
    expect(page.focused() === key()).toBe(true);
    await page.press(page.find('button', words.clear));
    expect(page.all('[role="status"]').length).toBe(0);
  });

  it('reveals a touched part even when the keyboard list is open', async () => {
    const words = waterPlant[lang];
    function Inspector() {
      const [part, pick] = useState<WaterPart>();
      return <>
        <button onClick={() => pick('fans')}>Condenser</button>
        <WaterTools lang={lang} level={1} recipe="water" selected={part} choose={pick} />
      </>;
    }
    const page = screen = await mountScreen(<Inspector />, undefined, lang);
    await page.press(page.find('button', words.key));
    await page.press(page.find('button', 'Condenser'));
    expect(page.find('button', words.key).getAttribute('aria-expanded')).toBe('false');
    expect(page.find('status').textContent).toContain(words.fans[1]);
  });

  it('teaches how to read the station even without a selected world', () => {
    const item = CODEX_SECTIONS.find(section => section.id === 'buildings')!;
    const book = renderToStaticMarkup(<BookLanguage lang={lang}><item.Body lang={lang} planetId={null} /></BookLanguage>);
    const lesson = book.match(/<section data-part="water-plant">([\s\S]*?)<\/section>/)?.[1] ?? '';
    for (const word of fr ? ['sonde', 'eau lourde', 'effectif', 'pompe', 'débitmètre', 'stock', 'voyants'] :
      ['probe', 'heavy water', 'crew', 'pump', 'flow meter', 'stock', 'lights'])
      expect(lesson.toLowerCase()).toContain(word);
    expect(lesson.replace(/<[^>]*>/g, '')).not.toMatch(/\d/);
  });
});
