/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GENERIC_MINE, type FoodId } from '@atg/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { specimen } from '../../studies/yard/specimen';
import { BookLanguage } from '../codex/language';
import { CODEX_SECTIONS } from '../codex/sections';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { waterPlant } from '../i18n/waterPlant';
import { productionTools, type MachinePart, type ProductionPart } from '../i18n/productionTools';
import { MachineTools } from './WaterTools';

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

const cases: [number, string, ProductionPart[], FoodId[]?][] = [
  [1, 'extract:ore', ['face', 'drill', 'lift', 'winch', 'belt', 'jaw', 'hopper', 'truck']],
  [2, 'extract:gold', ['face', 'drill', 'lift', 'winch', 'belt', 'jaw', 'hopper', 'split', 'truck']],
  [3, 'extract:aluminium', ['face', 'drill', 'lift', 'winch', 'belt', 'jaw', 'hopper', 'split', 'collector', 'truck']],
  [1, 'extract:hydrogen', ['hydrogen', 'compressor', 'relief', 'coupler', 'truck']],
  [2, 'extract:oxygen', ['oxygen', 'compressor', 'relief', 'coupler', 'column', 'truck']],
  [3, 'extract:deuterium', ['deuterium', 'compressor', 'relief', 'coupler', 'column', 'cooler', 'truck']],
  [GENERIC_MINE.level, GENERIC_MINE.recipe, ['head', 'outlet', 'bins']],
  [1, 'food_3', ['food_3', 'gutter', 'vent', 'shutter']],
  [2, 'food_2', ['food_2', 'food_1', 'gutter', 'vent', 'shutter', 'nursery'], ['food_2', 'food_1']],
  [3, 'food_1', ['food_1', 'food_3', 'food_2', 'gutter', 'vent', 'shutter', 'nursery', 'tanks'],
    ['food_1', 'food_3', 'food_2']],
];

describe.each(['en', 'fr'] as const)('Inspection in %s', lang => {
  const words = productionTools[lang], actions = waterPlant[lang];
  it.each(cases)('offers just the fitted parts at level %i for %s, including idle beds', async (level, recipe, wanted, foods) => {
    const b = specimen(recipe.startsWith('food') ? 'farm' : 'mine', 'temperate', recipe, level, 1).building;
    const building = { ...b, lines: foods?.map((food, i) => ({
      recipe: food, startedAt: null, readyAt: null, on: i === 0, effBatchesPerDay: i ? 0 : 1, limiting: 'ok' as const,
    })) };
    function Inspector() {
      const [part, pick] = useState<MachinePart>();
      return <MachineTools lang={lang} building={building} choose={pick} selected={part} />;
    }
    const page = screen = await mountScreen(<Inspector />, undefined, lang);
    const key = () => page.find('button', actions.key);
    for (const id of wanted) {
      await page.press(key());
      expect(page.all('.work-tools-list button').map(b => b.textContent)).toEqual(wanted.map(p => words[p][0]));
      await page.press(page.find('button', words[id][0]));
      expect(page.find('status').textContent).toContain(words[id][1]);
      expect(key().getAttribute('aria-expanded')).toBe('false');
      expect(page.focused() === key()).toBe(true);
      await page.press(page.find('button', actions.clear));
      expect(page.all('[role="status"]')).toHaveLength(0);
    }
  });

  it('shows the same part again when the player opens the list and touches that part', async () => {
    const building = specimen('mine', 'temperate', 'extract:ore', 1, 1).building;
    function Inspector() {
      const [part, pick] = useState<MachinePart>();
      return <>
        <button onClick={() => pick('lift')}>Cable</button>
        <MachineTools lang={lang} building={building} choose={pick} selected={part} />
      </>;
    }
    const page = screen = await mountScreen(<Inspector />, undefined, lang);
    const key = () => page.find('button', actions.key);
    await page.press(page.find('button', 'Cable'));
    for (const close of [true, false]) {
      await page.press(key());
      expect(page.find('button', words.lift[0]).getAttribute('aria-pressed')).toBe('true');
      await page.press(close ? key() : page.find('button', 'Cable'));
      expect(key().getAttribute('aria-expanded')).toBe('false');
      expect(page.find('status').textContent).toContain(words.lift[1]);
    }
  });

  it('explains both processes, the controls and individual stops without a selected planet', () => {
    const item = CODEX_SECTIONS.find(section => section.id === 'buildings')!;
    const book = renderToStaticMarkup(<BookLanguage lang={lang}><item.Body lang={lang} planetId={null} /></BookLanguage>);
    const lesson = book.match(/<section data-part="mine-farm">([\s\S]*?)<\/section>/)?.[1] ?? '';
    for (const word of lang === 'fr' ? ['pièces', 'benne', 'générique', 'deutérium', 'ferme', 'ingrédient', 'plateau', 'son'] :
      ['parts', 'skip', 'generic', 'deuterium', 'farm', 'ingredient', 'tray', 'sound'])
      expect(lesson.toLowerCase()).toContain(word);
    expect(lesson.replace(/<[^>]*>/g, '')).not.toMatch(/\d/);
    expect(lesson).toContain(lang === 'fr' ? 'Mine générique autonome' : 'Autonomous Generic Mine');
    expect(lesson).not.toMatch(/dernière personne|last worker/i);
  });
});
