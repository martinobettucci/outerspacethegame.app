/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { specimen } from '../../studies/yard/specimen';
import { BookLanguage } from '../codex/language';
import { CODEX_SECTIONS } from '../codex/sections';
import { serviceParts, serviceTools } from '../i18n/serviceTools';
import type { MachinePart } from '../i18n/productionTools';
import { waterPlant } from '../i18n/waterPlant';
import { BuildingDrives } from '../scenes/three/architecture/buildingDrive';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { MachineTools } from './WaterTools';
import { WorkshopMonitor } from './WorkshopMonitor';

// The duty indicator reads the live motor on the game clock. The
// geometry and listener have their own tests without a graphics context.
vi.mock('../scenes/three/worksite/workStage', () => ({ inspectWorksite: async () => undefined }));

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

describe.each(['en', 'fr'] as const)('service inspection in %s', lang => {
  const words = serviceTools[lang], actions = waterPlant[lang];
  for (const key of ['residential', 'depot', 'warehouse'] as const) {
    it.each([1, 2, 3])('explains every fitted part of ' + key + ' at level %i without naming a product', async level => {
      const building = specimen(key, 'temperate', null, level, 1).building;
      function Inspector() {
        const [part, pick] = useState<MachinePart>();
        return <MachineTools lang={lang} building={building} choose={pick} selected={part} />;
      }
      const page = screen = await mountScreen(<Inspector />, undefined, lang);
      const toggle = () => page.find('button', actions.key);
      const fitted = serviceParts(key, level)!;
      expect(fitted).toHaveLength((key === 'residential' ? [8, 10, 12] : key === 'depot' ? [8, 9, 11] : [7, 9, 12])[level-1]!);
      for (const id of fitted) {
        await page.press(toggle());
        expect(page.all('.work-tools-list button').map(b => b.textContent)).toEqual(fitted.map(p => words[p][0]));
        await page.press(page.find('button', words[id][0]));
        const job = page.find('status').textContent!;
        expect(job).toContain(words[id][1]);
        expect(job).not.toMatch(/cargo_netting|itemKey|hydrogen|deutérium|recipe|crystal|cristal/i);
        expect(page.focused() === toggle()).toBe(true);
        await page.press(page.find('button', actions.clear));
        expect(page.all('[role="status"]')).toHaveLength(0);
      }
    });
  }

  it('distinguishes a team on duty from a carrier in motion', async () => {
    const site = specimen('warehouse', 'temperate', null, 2, 1);
    const drives = site.drives = new BuildingDrives('colony');
    const b = site.building;
    drives.reconcile([b], 1);
    const page = screen = await mountScreen(<WorkshopMonitor lang={lang} site={site}
      source="still" close={() => {}} />, undefined, lang);
    const read = () => page.all('.work-duty')[0]!.getAttribute('data-on');
    expect(read()).toBe('false');
    const motor = drives.get(b.id)!;
    motor.store!.read({ solid: 0, gas: 0, liquid: 0, items: .24 }, true, { kind: 'items', sign: 1 });
    motor.sample(0, site.load, false, b);
    motor.sample(1, site.load, false, b);
    await page.wait(1100);
    expect(read()).toBe('true');
    for (let t = 2; t < 14; t++) motor.sample(t, site.load, true, b);
    await page.wait(1100);
    expect(read()).toBe('false');
  });

  it('teaches occupancy and world totals without a selected world or fixed figures', () => {
    const section = CODEX_SECTIONS.find(s => s.id === 'buildings')!;
    const book = renderToStaticMarkup(<BookLanguage lang={lang}><section.Body lang={lang} planetId={null} /></BookLanguage>);
    const lesson = book.match(/<section data-part="homes-stores">([\s\S]*?)<\/section>/)?.[1] ?? '';
    for (const sentence of words.guide) expect(lesson).toContain(sentence);
    expect(lesson.replace(/<[^>]*>/g, '')).not.toMatch(/\d/);
  });
});
