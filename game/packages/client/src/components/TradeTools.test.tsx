/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { BUILDING_LEVELS, COMMERCE_DAILY_BONUS, RESEARCH_CENTER_DISCOUNT, levelMark, titleTerm } from '@atg/shared';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { BookLanguage, bookFor } from '../codex/language';
import { CODEX_SECTIONS } from '../codex/sections';
import { tradeParts, tradeTools } from '../i18n/tradeTools';
import type { MachinePart } from '../i18n/productionTools';
import { waterPlant } from '../i18n/waterPlant';
import { doseFittings } from '../tradeSites';
import { tradeCases, tradeKeys, tradePlant } from '../scenes/three/tradeCases';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { readWorksite } from '../scenes/three/worksite/site';
import { WorkshopMonitor } from './WorkshopMonitor';
import { limitWords } from './panel/PanelHead';
import { MachineTools } from './WaterTools';

vi.mock('../scenes/three/worksite/workStage', () => ({ inspectWorksite: async () => undefined }));
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

const counts = {
  lab: [7, 8, 10], research_center: [5, 6, 7], clinic: [5, 6, 7], market: [4, 7, 9], commerce_district: [5, 6, 7],
};

describe.each(['en', 'fr'] as const)('medicine, study, care and trade in %s', lang => {
  it('counts the five buildings and names any missing Parts key at any level', () => {
    const missing = tradeKeys.filter(k => tradeCases.filter(c => c.key === k).some(({ key, recipe, level }) => {
      const building = tradePlant(key, recipe, level);
      return !renderToStaticMarkup(<MachineTools building={building} lang={lang} choose={() => {}} />)
        .includes('>' + waterPlant[lang].key + '</button>');
    }));
    expect({ fitted: tradeKeys.length - missing.length, missing }).toEqual({ fitted: 5, missing: [] });
  });
  const words = tradeTools[lang], actions = waterPlant[lang];
  it.each(tradeCases)('names the fitted parts of $key $recipe level $level once each', async ({ key, level, recipe }) => {
    const building = tradePlant(key, recipe, level), parts = tradeParts(key, level, recipe)!;
    function Inspector() {
      const [part, pick] = useState<MachinePart>();
      return <MachineTools lang={lang} building={building} choose={pick} selected={part} />;
    }
    const page = screen = await mountScreen(<Inspector />, undefined, lang);
    const names = parts.map(id => words[id][0]);
    expect(new Set(names).size).toBe(counts[key][level - 1]);
    if (level > 1) expect(parts).toEqual(expect.arrayContaining(tradeParts(key, level - 1, recipe)!));
    for (const id of parts) {
      await page.press(page.find('button', actions.key));
      expect(page.all('.work-tools-list button').map(b => b.textContent)).toEqual(names);
      await page.press(page.find('button', words[id][0]));
      expect(words[id][1]).toMatch(/^[^.!?0-9]+\.$/);
      expect(page.find('status').textContent).toBe(words[id][0] + words[id][1]);
      await page.press(page.find('button', actions.clear));
    }
  });

  async function spoken(building: PlanetBuilding, expected: string, patch: object = {}) {
    const world = { id: 'W', population: 900, popCap: 1000, tiles: 1, climate: 'temperate', name: 'ATG',
      planetEfficiency: 1, buildings: [building], machining: [], ...patch } as unknown as PlanetDetail;
    const site = readWorksite(world, building, 1);
    const reason = building.limiting ? limitWords(lang, building.limiting) : '';
    const page = screen = await mountScreen(<WorkshopMonitor lang={lang} source="still" reason={reason}
      site={site} close={() => {}} />, undefined, lang);
    const region = page.all('.work-duty [aria-live="polite"]');
    expect(region.map(s => s.textContent)).toEqual([expected]);
    expect(document.body.textContent!.split(expected)).toHaveLength(2);
    await page.close();
    screen = undefined;
  }
  it.each(tradeKeys)('announces one stop at an empty %s despite a shared service floor', async key => {
    const plant = tradePlant(key, key === 'lab' ? 'med_1' : null, 2);
    await spoken({ ...plant, workforce: 0, workforceU: 0, limiting: 'understaffed' }, words.noHands);
    await spoken(plant, words.noHands, { shift: { assigned: 20, attending: 20, actives: 30 } });
    await spoken(plant, lang === 'fr' ? 'En service' : 'Running');
    await spoken(plant, lang === 'fr' ? 'Monde sous scellés' : 'World sealed',
      { hibernation: { mode: 'sealed', sealedMs: 1 } });
  });
  it('distinguishes pausing, a shortage, a full store and the absence of a recipe', async () => {
    for (const recipe of ['med_1', 'med_2', 'med_3']) {
      const lab = { ...tradePlant('lab', recipe, 2), effBatchesPerDay: 0 };
      for (const limiting of ['input:water', 'input:' + ({ med_1: 'lithium', med_2: 'sulfur', med_3: 'phosphor' }[recipe]),
        'storage_full', 'paused']) await spoken({ ...lab, limiting }, limitWords(lang, limiting));
    }
    await spoken(tradePlant('lab', null, 1), words.noRecipe);
  });

  it('teaches every fitted part and recipe in the building chapter', () => {
    const section = CODEX_SECTIONS.find(s => s.id === 'buildings')!;
    const book = renderToStaticMarkup(<BookLanguage lang={lang}><section.Body lang={lang} planetId={null} /></BookLanguage>);
    const lesson = book.match(/<section data-part="trade-stations">([\s\S]*?)<\/section>/)?.[1] ?? '';
    const { pct } = bookFor(lang);
    expect(words.guide.research_center).toContain(pct(RESEARCH_CENTER_DISCOUNT));
    expect(words.guide.commerce_district).toContain(pct(COMMERCE_DAILY_BONUS));
    for (const key of tradeKeys) {
      const entry = lesson.split('<h4>' + titleTerm(lang, key) + '</h4>')[1]?.split('</div>')[0] ?? '';
      const common = ['stationDesk', 'tradeDeck'];
      for (const level of BUILDING_LEVELS) {
        const previous = level > 1 ? tradeParts(key, level - 1)! : [];
        const additions = tradeParts(key, level)!.filter(id => !previous.includes(id) && !common.includes(id));
        expect(entry).toContain('<strong>' + levelMark(lang, level) + '</strong> ' + additions.map(id => words[id][0]).join(' · '));
      }
      if (key === 'lab') for (const [recipe, fittings] of Object.entries(doseFittings)) {
        const names = fittings.map(id => words[id][0]).join(' · ');
        expect(entry).toContain('<strong>' + titleTerm(lang, recipe) + '</strong> ' + names);
      }
    }
    for (const { key, level, recipe } of tradeCases) {
      expect(lesson).toContain(words.guide[key]);
      for (const id of tradeParts(key, level, recipe)!) expect(lesson).toContain(words[id][0]);
    }
  });
});
