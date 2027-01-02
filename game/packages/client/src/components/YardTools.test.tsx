/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import { BUILDING_LEVELS, levelMark, titleTerm } from '@atg/shared';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, WorkReading } from '../api';
import { BookLanguage, bookFor } from '../codex/language';
import { CODEX_SECTIONS } from '../codex/sections';
import type { MachinePart } from '../i18n/productionTools';
import { waterPlant } from '../i18n/waterPlant';
import { yardGuide, yardParts, yardStages, yardTools } from '../i18n/yardTools';
import { yardKeys, yardOrders } from '../scenes/three/architecture/yardOrders';
import { articles, loaded, productionOrders, ticket, yardCases, yardPlant, yardWorld } from '../scenes/three/yardCases';
import { readWorksite } from '../scenes/three/worksite/site';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { MachineTools } from './WaterTools';
import { WorkshopMonitor } from './WorkshopMonitor';

vi.mock('../scenes/three/worksite/workStage', () => ({ inspectWorksite: async () => undefined }));
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

describe.each(['en', 'fr'] as const)('assembly floors in %s', lang => {
  const words = yardTools[lang], actions = waterPlant[lang];
  it.each(yardCases)('$key $recipe L$level offers exactly its fitted parts with one sentence each', async ({ key, level, recipe }) => {
    const building = yardPlant(key, level, recipe), parts = yardParts(key, level, recipe)!;
    function Inspector() {
      const [part, pick] = useState<MachinePart>();
      return <MachineTools lang={lang} building={building} choose={pick} selected={part} />;
    }
    const page = screen = await mountScreen(<Inspector />, undefined, lang);
    const names = parts.map(id => words[id][0]);
    expect(new Set(names).size).toBe(parts.length);
    if (level > 1) expect(parts).toEqual(expect.arrayContaining(yardParts(key, level - 1, recipe)!));
    for (const id of parts) {
      await page.press(page.find('button', actions.key));
      expect(page.all('.work-tools-list button').map(b => b.textContent)).toEqual(names);
      await page.press(page.find('button', words[id][0]));
      expect(words[id][1]).toMatch(/^[^.!?0-9]+\.$/);
      expect(page.find('status').textContent).toBe(words[id][0] + words[id][1]);
      await page.press(page.find('button', actions.clear));
    }
  });

  it.each(yardKeys)('%s names every loaded product separately and removes the entry with the job', async key => {
    const b = yardPlant(key);
    const jobs = [...productionOrders(b), ...(key === 'weapon_foundry' ? [] : articles(b))];
    for (const job of jobs) {
      const fit = yardOrders(b, yardWorld(b,[job])).fit;
      const id = fit.part ? 'yardWork' : 'benchWork', p = fit.part;
      const name = p?.kind === 'hull' ? titleTerm(lang, p.category + '_' + p.size)
        : p?.kind === 'unit' ? titleTerm(lang, p.key) + ' · ' + levelMark(lang, p.level)
        : p?.kind === 'sector' ? (lang === 'fr' ? 'Tronçon de porte' : 'Gate section')
        : titleTerm(lang, job.subject!.name);
      const html = (loaded: boolean) => renderToStaticMarkup(<MachineTools lang={lang} building={b}
        choose={() => {}} selected={id} fit={loaded ? fit : {}} />);
      const loaded = html(true);
      expect(loaded).toContain(name);
      expect(loaded).not.toContain('Blue');
      expect(loaded).toMatch(/<\/strong>[^.!?0-9]+\.<\/div>/);
      expect(html(false)).not.toContain('role="status"');
    }
  });

  async function spoken(b: PlanetBuilding, orders: WorkReading[], expected: string) {
    const site = readWorksite(yardWorld(b, orders), b, 1);
    const page = screen = await mountScreen(<WorkshopMonitor lang={lang} source="still" reason=""
      site={site} close={() => {}} />, undefined, lang);
    expect(page.all('.work-duty [aria-live="polite"]').map(s => s.textContent)).toEqual([expected]);
    expect(document.body.textContent!.split(expected)).toHaveLength(2);
    await page.close();
    screen = undefined;
  }
  it.each(yardKeys)('%s gives exactly one reason at the stop', async key => {
    const b = yardPlant(key);
    await spoken(b, [], words.stops.order);
    await spoken({ ...b, workforce: 0 }, loaded(b), words.stops.crew);
    await spoken(b, [{ ...loaded(b)[0]!, state: 'suspended' }], words.stops.suspended);
    await spoken(b, [{ ...loaded(b)[0]!, state: 'waiting', waitingFor: ['water'] }],
      lang === 'fr' ? 'Ressource manquante · eau' : 'Missing supply · water');
    if (key === 'stargate_yard')
      await spoken(b, [{ ...ticket(b, 'gate', 'gate', { shared: true }), doneMs: 90000 }], words.stops.partner);
  });

  it('names the blocked fixture once while the other still runs', async () => {
    const b = yardPlant('shipyard');
    const [main,bench] = loaded(b).map(job => ({ ...job, asOf: new Date().toISOString() }));
    await spoken(b,[{...main!,state:'waiting',waitingFor:['water']},bench!],
      lang === 'fr' ? 'Ligne · Ressource manquante · eau' : 'Line · Missing supply · water');
    await spoken(b,[main!,{...bench!,state:'held'}],
      lang === 'fr' ? 'Établi · Commande en attente' : 'Bench · Order on hold');
  });

  it('teaches every stage and engine fitting in the building chapter', () => {
    const section = CODEX_SECTIONS.find(s => s.id === 'buildings')!;
    const book = renderToStaticMarkup(<BookLanguage lang={lang}><section.Body lang={lang} planetId={null} /></BookLanguage>);
    const lesson = book.match(/<section data-part="assembly-floors">([\s\S]*?)<\/section>/)?.[1] ?? '';
    for (const key of yardKeys) {
      const entry = lesson.split('<h4>' + titleTerm(lang, key) + '</h4>')[1]?.split('</div>')[0] ?? '';
      expect(entry).toContain(yardGuide(lang, bookFor(lang).pct)[key]);
      for (const l of BUILDING_LEVELS) {
        const names = yardStages[key][l - 1]!.map(id => words[id][0]);
        expect(entry).toContain('<strong>' + levelMark(lang, l) + '</strong> ' + names.join(' · '));
      }
    }
    for (const { key, level, recipe } of yardCases)
      for (const part of yardParts(key, level, recipe)!) expect(lesson).toContain(words[part][0]);
  });
});
