/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookLanguage } from '../codex/language';
import { CODEX_SECTIONS } from '../codex/sections';
import { factoryParts, factoryTools } from '../i18n/factoryTools';
import type { MachinePart } from '../i18n/productionTools';
import { waterPlant } from '../i18n/waterPlant';
import type { Factory } from '../scenes/three/colonyModels';
import { factoryPlant, factoryRecipes } from '../scenes/three/factoryCases';
import type { SiteReading } from '../scenes/three/worksite/site';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { MachineTools } from './WaterTools';
import { WorkshopMonitor } from './WorkshopMonitor';

vi.mock('../scenes/three/worksite/workStage', () => ({ inspectWorksite: async () => undefined }));
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

const fitted: Record<Factory, readonly [number, number, number]> = {
  smelter: [6, 7, 8], refinery: [7, 9, 11], crystal_extractor: [6, 7, 9], fuelcell_plant: [5, 6, 7], workshop: [5, 7, 9],
};
describe.each(['en', 'fr'] as const)('factory inspection in %s', lang => {
  const words = factoryTools[lang], actions = waterPlant[lang];
  for (const key of Object.keys(factoryRecipes) as Factory[]) {
    it.each([1, 2, 3])('names and explains every part of the ' + key + ' at level %i', async level => {
      const building = factoryPlant(key, factoryRecipes[key][0]!, level), parts = factoryParts(key, level)!;
      function Inspector() {
        const [part, pick] = useState<MachinePart>();
        return <MachineTools lang={lang} building={building} choose={pick} selected={part} />;
      }
      const page = screen = await mountScreen(<Inspector />, undefined, lang);
      expect(parts).toHaveLength(fitted[key][level - 1]!);
      for (const id of parts) {
        await page.press(page.find('button', actions.key));
        expect(page.all('.work-tools-list button').map(b => b.textContent)).toEqual(parts.map(p => words[p][0]));
        await page.press(page.find('button', words[id][0]));
        const told = page.find('status').textContent!;
        expect(told).toContain(words[id][1]);
        expect(told).not.toMatch(/\d|Ignis|Glace|Virid|Nox/);
        await page.press(page.find('button', actions.clear));
      }
    });
  }

  const speak = async (site: Partial<SiteReading>, reason = '') => {
    const building = { ...factoryPlant('workshop', null, 2), ...site.building };
    const page = screen = await mountScreen(<WorkshopMonitor lang={lang} reason={reason} source="still" close={() => {}} site={{
      name: 'ATG', climate: 'temperate', orbital: false, load: 0, staffed: true, frozenAt: null, scale: 1, ...site, building,
    }} />, undefined, lang);
    const text = document.body.textContent!;
    await page.close();
    screen = undefined;
    return text;
  };
  it('gives one reason for an empty fixture', async () => {
    const reasons = [words.noOrder, words.noRoom, words.noShop, words.noPart];
    for (const [idle, said] of [['order', words.noOrder], ['room', words.noRoom], ['workshop', words.noShop], ['steel_l', words.noPart]] as const) {
      const text = await speak({ idle });
      expect(reasons.filter(r => text.includes(r))).toEqual([said]);
    }
    // A thin crew slows a workshop. It is the missing order that stops it.
    const thin = { idle: 'order', building: { workforce: 5, workforceOptimal: 90, runPct: 100, limiting: 'understaffed' } as never } as const;
    expect(await speak(thin, 'short crew')).toContain(words.noOrder);
    expect(await speak({ ...thin, building: { workforce: 0, runPct: 100, limiting: 'understaffed' } as never }, 'short crew')).toContain('short crew');
    const asleep = await speak({ idle: 'order', building: { workforce: 0 } as never });
    expect(reasons.some(r => asleep.includes(r))).toBe(false);
    expect(asleep).toContain(lang === 'fr' ? 'Sans personnel' : 'Unstaffed');
    expect(await speak({ idle: null, load: 1 })).toContain(lang === 'fr' ? 'En service' : 'Running');
  });

  it('teaches the five factories in the Codex without a figure', () => {
    const section = CODEX_SECTIONS.find(s => s.id === 'buildings')!;
    const book = renderToStaticMarkup(<BookLanguage lang={lang}><section.Body lang={lang} planetId={null} /></BookLanguage>);
    const lesson = book.match(/<section data-part="factories">([\s\S]*?)<\/section>/)?.[1] ?? '';
    for (const sentence of words.guide) expect(lesson).toContain(sentence.replaceAll("'", '&#x27;'));
    expect(lesson.replace(/<[^>]*>|&#x27;/g, '')).not.toMatch(/\d/);
  });
});
