/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { BUILDING_LEVELS, levelMark, titleTerm } from '@atg/shared';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookLanguage } from '../codex/language';
import { CODEX_SECTIONS } from '../codex/sections';
import { civicGuide, civicParts, civicReason, civicStages, civicTools } from '../i18n/civicTools';
import type { MachinePart } from '../i18n/productionTools';
import { waterPlant } from '../i18n/waterPlant';
import { civicWork, type CivicState } from '../scenes/three/architecture/civicWork';
import { assembly, civicCases, civicKeys, civicPlant, civicWorld } from '../scenes/three/civicCases';
import { readWorksite, type SiteReading } from '../scenes/three/worksite/site';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { MachineTools } from './WaterTools';
import { WorkshopMonitor } from './WorkshopMonitor';

// Exercise the keyboard fallback too, with no graphics context.
vi.mock('../scenes/three/worksite/workStage', () => ({
  inspectWorksite: async (_surface: unknown, _feed: unknown, _signal: unknown, fail: () => void) => fail(),
}));
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

describe.each(['en', 'fr'] as const)('civic machinery in %s', lang => {
  const words = civicTools[lang], actions = waterPlant[lang];
  it.each(civicCases)('$key L$level keeps each name, one sentence and focus', async ({ key, level }) => {
    const building = civicPlant(key, level), world = civicWorld(building);
    if (key === 'artificial_planet_yard') world.orders = [assembly(building, 8)];
    const state = civicWork(building, world), parts = civicParts(key, level, state)!;
    function Inspector() {
      const [part, pick] = useState<MachinePart>();
      return <MachineTools lang={lang} building={building} civic={state} choose={pick} selected={part} />;
    }
    const page = screen = await mountScreen(<Inspector />, undefined, lang);
    const names = parts.map(id => words[id][0]);
    expect(new Set(names).size).toBe(parts.length);
    if (level > 1) expect(parts).toEqual(expect.arrayContaining(civicParts(key, level - 1, state)!));
    for (const id of parts) {
      const button = page.find('button', actions.key);
      await page.press(button);
      expect(page.all('.work-tools-list button').map(b => b.textContent)).toEqual(names);
      const [name, sentence] = words[id];
      await page.press(page.find('button', name));
      expect(page.focused() === button).toBe(true);
      expect(sentence).toMatch(/^[^.!?0-9]+\.$/);
      expect(page.find('status').textContent).toBe(name + sentence);
      await page.press(page.find('button', actions.clear));
      expect(page.focused() === button).toBe(true);
    }
  });

  it('removes a departed workpiece from both the list and the explanation', () => {
    for (const part of ['hullFrame', 'reactorPod', 'hullCores', 'airField'] as const) {
      const key = part === 'airField' ? 'terraformer' : 'artificial_planet_yard';
      const b = civicPlant(key), w = civicWorld(b);
      if (key === 'artificial_planet_yard') w.orders = [assembly(b, 8)];
      const current = civicWork(b, w);
      const detail = (civic?: CivicState) => renderToStaticMarkup(<MachineTools lang={lang}
        building={b} choose={() => {}} selected={part} civic={civic} />);
      expect(civicParts(key, 3, current)).toContain(part);
      expect(detail(current)).toContain(words[part][0]);
      expect(civicParts(key, 3)).not.toContain(part);
      expect(detail()).not.toContain('role="status"');
    }
    expect(civicParts('artificial_planet_yard', 1, { load: 1, piece: 'truss' }))
      .toEqual(['hullStocks', 'seamTrack', 'hullFrame', 'civicDesk', 'civicDeck']);
  });

  async function spoken(site: SiteReading, expected: string) {
    const page = screen = await mountScreen(<WorkshopMonitor lang={lang} source="still" site={site}
      reason="duplicate" close={() => {}} />, undefined, lang);
    const label = page.all('.work-duty [aria-live="polite"]');
    expect(label.map(s => s.textContent)).toEqual([expected]);
    expect(document.body.textContent!.split(expected)).toHaveLength(2);
    expect(document.body.textContent).not.toContain('duplicate');
    await page.press(page.find('button', actions.key));
    expect(page.all('.work-tools-list button').length).toBeGreaterThan(0);
    await page.close();
    screen = undefined;
  }

  it.each(civicKeys)('%s announces one cause and retains the list offline', async key => {
    const b = civicPlant(key), w = civicWorld(b);
    if (w.land) w.land.powered = false;
    await spoken(readWorksite(w, { ...b, workforce: 0 }, 1), key === 'artificial_land'
      ? lang === 'fr' ? 'Sans alimentation' : 'No power'
      : lang === 'fr' ? 'Personne au pupitre' : 'No crew at the controls');
    if (key === 'terraformer' || key === 'artificial_planet_yard') {
      w.orders = [];
      w.orbital = null;
      w.civil.cycle = null;
      await spoken(readWorksite(w, b, 3600), civicReason(lang, { load: 0, stop: key === 'terraformer' ? 'cycle' : 'hull' }));
    }
    if (key === 'artificial_planet_yard') {
      w.orders = [{ ...assembly(b), state: 'waiting', waitingFor: ['water'] }];
      await spoken(readWorksite(w, b, 1), lang === 'fr' ? 'Ressource manquante · eau' : 'Missing supply · water');
    }
  });

  it('teaches every fitted and conditional part next to the correct building', () => {
    const section = CODEX_SECTIONS.find(s => s.id === 'buildings')!;
    const book = renderToStaticMarkup(<BookLanguage lang={lang}><section.Body lang={lang} planetId={null} /></BookLanguage>);
    const lesson = book.match(/<section data-part="civic-machinery">([\s\S]*?)<\/section>/)?.[1] ?? '';
    for (const key of civicKeys) {
      const entry = lesson.split('<h4>' + titleTerm(lang, key) + '</h4>')[1]?.split('</div>')[0] ?? '';
      expect(entry).toContain(civicGuide[lang][key]);
      for (const level of BUILDING_LEVELS) {
        const names = civicStages[key][level - 1]!.map(id => words[id][0]);
        expect(entry).toContain('<strong>' + levelMark(lang, level) + '</strong> ' + names.join(' · '));
      }
    }
    for (const value of Object.values(words))
      if (typeof value !== 'string') expect(lesson).toContain(value[0]);
    expect(book).not.toMatch(/wager-house|part des mises/);
  });
});
