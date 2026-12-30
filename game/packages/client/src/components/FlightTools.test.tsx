/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { BUILDING_LEVELS } from '@atg/shared';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { specimen } from '../../studies/yard/specimen';
import { BookLanguage } from '../codex/language';
import { CODEX_SECTIONS } from '../codex/sections';
import { flightParts, flightTools } from '../i18n/flightTools';
import type { MachinePart } from '../i18n/productionTools';
import { waterPlant } from '../i18n/waterPlant';
import { flightKeys, type FlightStop } from '../scenes/three/architecture/flightService';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { MachineTools } from './WaterTools';
import { WorkshopMonitor } from './WorkshopMonitor';

vi.mock('../scenes/three/worksite/workStage', () => ({ inspectWorksite: async () => undefined }));
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

describe.each(['en', 'fr'] as const)('flight instruments in %s', lang => {
  const words = flightTools[lang], labels = waterPlant[lang];
  it.each(flightKeys)('uses the same names at the %s and in the manual, retaining earlier fittings', async key => {
    const section = CODEX_SECTIONS.find(s => s.id === 'buildings')!;
    const book = renderToStaticMarkup(<BookLanguage lang={lang}><section.Body lang={lang} planetId={null} /></BookLanguage>);
    const lesson = book.match(/<section data-part="flight">([\s\S]*?)<\/section>/)?.[1] ?? '';
    expect(lesson).toContain(words.lessons[key]);
    expect(lesson).toContain(words.guide);
    for (const level of BUILDING_LEVELS) {
      const { building } = specimen(key, 'temperate', null, level, 1);
      const parts = flightParts(key, level)!;
      expect(parts.slice(0, -1)).toEqual(level === 1 ? parts.slice(0, 3) : flightParts(key, level - 1));
      expect(new Set(parts).size).toBe(3 + level);
      function Inspect() {
        const [part, pick] = useState<MachinePart>();
        return <MachineTools building={building} lang={lang} choose={pick} selected={part} />;
      }
      const page = screen = await mountScreen(<Inspect />, undefined, lang);
      for (const id of parts) {
        const [name, sentence] = words[id];
        expect(lesson).toContain(name);
        expect(sentence).toMatch(/^[^.!?\d]+\.$/);
        await page.press(page.find('button', labels.key));
        expect(page.all('.work-tools-list button').map(b => b.textContent)).toEqual(parts.map(p => words[p][0]));
        await page.press(page.find('button', name));
        expect(page.find('status').textContent).toBe(name + sentence);
        await page.press(page.find('button', labels.clear));
      }
      await page.close();
      screen = undefined;
    }
  });

  it('names the blocked test once while the basic test can still run', async () => {
    for (const waiting of ['ore','silicon'] as const) for (const grade of [1,2]) {
      const site = specimen('probe_pad', 'temperate', null, 3, 1);
      site.flight = { grade, occupied: 0, load: 1, waiting };
      const page = screen = await mountScreen(<WorkshopMonitor lang={lang} site={site}
        close={() => {}} source="still" />, undefined, lang);
      expect(page.all('.work-duty[data-on="true"] strong')[0]!.textContent)
        .toBe(words.waiting[grade === 1 ? 'optics' : 'fuel'][waiting]);
      await page.close();
      screen = undefined;
    }
  });

  it('announces one cause in the header, even with a second constraint', async () => {
    for (const stop of Object.keys(words.stops) as FlightStop[]) {
      const site = specimen('probe_pad', 'temperate', null, 3, 0);
      site.building.workforce = stop === 'crew' ? 0 : 5;
      site.building.limiting = 'understaffed';
      site.flight = { grade: 0, occupied: 0, load: 0, stop };
      const page = screen = await mountScreen(<WorkshopMonitor lang={lang} site={site}
        close={() => {}} source="still" reason="other constraint" />, undefined, lang);
      const text = document.body.textContent!;
      const duty = page.all('.work-duty [aria-live="polite"]');
      expect(duty).toHaveLength(1);
      expect(duty[0]!.textContent).toBe(words.stops[stop]);
      expect(text.split(words.stops[stop])).toHaveLength(2);
      expect(text).not.toContain('other constraint');
      expect(text).not.toContain('Personnel 0');
      await page.close();
      screen = undefined;
    }
  });
});
