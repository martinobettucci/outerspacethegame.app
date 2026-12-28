/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { GENERATOR_KEYS } from '@atg/shared';
import { specimen } from '../../studies/yard/specimen';
import { BookLanguage } from '../codex/language';
import { CODEX_SECTIONS } from '../codex/sections';
import { generatorParts, generatorTools } from '../i18n/generatorTools';
import type { MachinePart } from '../i18n/productionTools';
import { waterPlant } from '../i18n/waterPlant';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { MachineTools } from './WaterTools';

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

describe.each(['fr', 'en'] as const)('generator inspection in %s', lang => {
  const words = generatorTools[lang], actions = waterPlant[lang];
  for (const key of GENERATOR_KEYS) {
    it.each([1, 2, 3])('explains just the fitted parts of ' + key + ' at level %i', async level => {
      const building = specimen(key, 'temperate', null, level, 1).building;
      function Inspector() {
        const [part, pick] = useState<MachinePart>();
        return <MachineTools lang={lang} building={building} choose={pick} selected={part} />;
      }
      const page = screen = await mountScreen(<Inspector />, undefined, lang);
      const toggle = () => page.find('button', actions.key);
      const fitted = generatorParts(key, level)!;
      expect(fitted).toHaveLength((key === 'solar_field' ? 4 : 5) + level);
      for (const id of fitted) {
        await page.press(toggle());
        expect(page.all('.work-tools-list button').map(b => b.textContent)).toEqual(fitted.map(p => words[p][0]));
        await page.press(page.find('button', words[id][0]));
        expect(page.find('status').textContent).toBe(words[id].join(''));
        expect(page.focused() === toggle()).toBe(true);
        await page.press(page.find('button', actions.clear));
        expect(page.all('[role="status"]')).toHaveLength(0);
      }
    });
  }
  it('explains the link with the sky and the cell stock without hard-coded figures', () => {
    const section = CODEX_SECTIONS.find(s => s.id === 'buildings')!;
    const book = renderToStaticMarkup(<BookLanguage lang={lang}><section.Body lang={lang} planetId={null} /></BookLanguage>);
    const lesson = book.match(/<section data-part="generators">([\s\S]*?)<\/section>/)?.[1] ?? '';
    for (const text of words.guide) expect(lesson).toContain(text);
    expect(lesson.replace(/<[^>]*>/g, '')).not.toMatch(/\d/);
  });
});
