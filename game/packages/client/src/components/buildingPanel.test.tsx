/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** One coherent panel for the whole catalogue. A block made otherwise, another
 * order, a fact written twice, a second help mark in a block or a forbidden word
 * stops here. */
import { BUILDINGS, type BuildingKey } from '@atg/shared';
import { Hammer } from 'lucide-react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { doubles, phrases, shapes } from '../../studies/panel/census';
import { Sample } from '../../studies/panel/Sample';
import { KEYS, NOW, STATES } from '../../studies/panel/states';
import { PANEL_BLOCKS, panelWords, type PanelBlockId } from '../i18n/panelBlocks';
import type { Language } from '../i18n/terms';
import { HelpContext } from '../codex/help';
import { showDesk } from '../interior/useInterior';
import { arriveAt } from '../stockUses/arrive';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { BlockChoices, PanelBlock } from './panel/PanelBlock';
import { focusCrew } from './teamWatch';

vi.mock('../audio/useAudio', () => ({ useAudio: () => ({
  manager: { listener: { field() {}, clear() {} }, action: { visible() {} } },
}) }));

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; vi.useRealTimers(); });

/** The parts that may stand above the first block: the head never folds. */
const HEAD = ['ls-inspector-header', 'panel-stop', 'land-dark', 'room-key'];
/** What the building makes and its works open by themselves. */
const OPEN: readonly PanelBlockId[] = ['works', 'make', 'shift', 'power'];
const FORBIDDEN: Record<Language, RegExp> = {
  en: /\b[ueUE] = |tilted bell|utili[sz]ation|sweet spot|optimal|undefined|NaN|\/level\b/,
  fr: /\b[ueUE] = |cloche inclinée|utilisation|point idéal|optimal|undefined|NaN|\/niveau\b/,
};
/** The one set of controls. */
const SHAPES = new Set(['button.ls-button', 'button.ls-button.ls-button--danger', 'button.ls-button.crew-slider__best',
  'button.work-loupe', 'input.ls-input', 'input[range]', 'select.ls-select', 'select.ls-select.design-press__select', 'summary']);

/** The bridge that opens the Codex: without it no help mark is drawn. */
const desk = { open: () => {}, station: { current: null } };

const cases = (['en', 'fr'] as const).flatMap((lang) => KEYS.map((key) => [lang, key] as const));

describe('the panel of every building', () => {
  it('covers the whole catalogue in five states', () => {
    expect([...KEYS].sort()).toEqual(Object.keys(BUILDINGS).sort());
    expect(KEYS).toHaveLength(32);
    expect(STATES).toHaveLength(5);
  });

  it.each(cases)('%s · %s', async (lang, key) => {
    for (const state of STATES) {
      const at = `${lang} ${key} ${state}`;
      vi.useFakeTimers({ now: NOW });
      screen = await mountScreen(
        <HelpContext.Provider value={desk}><Sample of={key as BuildingKey} state={state} /></HelpContext.Provider>,
        undefined, lang);
      const panel = screen.all('.ls-building-panel')[0]!;
      const read = panel as unknown as Parameters<typeof doubles>[0];

      // One component for every block, under a head that never folds.
      const rows = panel.children.filter((row) => row.localName !== 'style');
      const first = rows.findIndex((row) => row.matches('.panel-block'));
      expect(first, at).toBeGreaterThan(0);
      for (const row of rows.slice(0, first)) expect(HEAD.some((name) => row.matches('.' + name)), `${at} · ${row.className}`).toBe(true);
      const blocks = rows.slice(first);
      for (const block of blocks) expect(block.matches('details.panel-block'), `${at} · ${block.className}`).toBe(true);
      expect(panel.querySelectorAll('.panel-block'), at).toHaveLength(blocks.length);

      // The same order everywhere, each block once, under its own name.
      const ids = blocks.map((block) => block.getAttribute('data-block') as PanelBlockId);
      expect(ids, at).toEqual(PANEL_BLOCKS.filter((id) => ids.includes(id)));
      for (const block of blocks) {
        const [line, body] = block.children;
        const id = block.getAttribute('data-block') as PanelBlockId;
        expect(line!.localName, at).toBe('summary');
        expect(line!.querySelector('.panel-block__name')!.textContent, at).toBe(panelWords[lang].block[id]);
        expect(line!.querySelectorAll('.panel-block__figure').length, at).toBeLessThan(2);
        expect(body!.textContent!.trim(), `${at} · ${id}`).not.toBe('');
      }

      // One help mark a block at most, the one that explains the most.
      expect(blocks.flatMap((block) => {
        const marks = block.querySelectorAll('.ls-help-mark').map((mark) => mark.getAttribute('data-help'));
        return marks.length > 1 ? [`${block.getAttribute('data-block')}: ${marks.join(' + ')}`] : [];
      }), at).toEqual([]);

      // Closed, except the works and what the building makes. A site under works makes nothing.
      const under = state === 'building' || state === 'retool';
      const open = ids.filter((_, i) => blocks[i]!.open);
      expect(open, at).toEqual(ids.filter((id) => OPEN.includes(id) && !(under && id !== 'works')));

      // One vocabulary, one set of controls, each fact once: as it opens, then with every block unfolded.
      expect(doubles(read), at).toEqual([]);
      expect(doubles(read, true), at + ' · unfolded').toEqual([]);
      expect(phrases(read, true).map((phrase) => phrase.text).join(' | '), at).not.toMatch(FORBIDDEN[lang]);
      expect(shapes(read).filter((shape) => !SHAPES.has(shape)), at).toEqual([]);
      await screen.close();
      screen = undefined;
      vi.useRealTimers();
    }
  });
});

describe('one block', () => {
  const line = () => screen!.all('.panel-block > summary')[0]!;
  const block = () => screen!.all('.panel-block')[0]!;
  const settle = () => screen!.wait(5);

  it('names itself, gives one figure while it is closed, and calls the captain in amber', async () => {
    screen = await mountScreen(<PanelBlock id="gear" icon={Hammer} figure="3 free" warn><p>in</p></PanelBlock>);
    expect(block().open).toBe(false);
    expect(block().hasAttribute('data-warn')).toBe(true);
    expect(line().textContent).toBe('Gear fabrication3 free');
    await screen.press(line());
    await settle();
    expect(block().open).toBe(true);
  });

  it('keeps the choice of the player when the site changes, and forgets it with the panel', async () => {
    const choices = new Map<PanelBlockId, boolean>();
    let makes = true;
    screen = await mountScreen(() => <BlockChoices.Provider value={choices}>
      <PanelBlock id="make" icon={Hammer} open={makes}><p>in</p></PanelBlock></BlockChoices.Provider>);
    expect(block().open).toBe(true);
    // Nothing chosen yet: the block follows the site.
    makes = false;
    await screen.speak('fr');
    await settle();
    expect(block().open).toBe(false);
    await screen.press(line());
    await settle();
    expect(choices.get('make')).toBe(true);
    await screen.speak('en');
    expect(block().open).toBe(true);
  });

  it('gives the keyboard to its line when it folds around the focus', async () => {
    screen = await mountScreen(<PanelBlock id="landing" icon={Hammer} open><input aria-label="stay" /></PanelBlock>);
    const field = screen.find('input');
    await screen.press(field);
    field.focus();
    field.dispatchEvent({ type: 'focusin', target: field, bubbles: true, defaultPrevented: false } as never);
    block().open = false;
    await settle();
    expect(screen.focused()).toBe(line());
  });

  it('leaves an inner list alone', async () => {
    screen = await mountScreen(<PanelBlock id="post" icon={Hammer} open><details className="inner"><summary>more</summary></details></PanelBlock>);
    const inner = screen.all('.inner')[0]!;
    await screen.press(inner.children[0]!);
    await settle();
    expect(inner.open).toBe(true);
    expect(block().open).toBe(true);
  });
});

describe('a place that opens a block by itself', () => {
  function Panel() {
    const [crew, set] = useState('4');
    return <section className="ls-building-panel">
      <PanelBlock id="shift" icon={Hammer}>
        <label className="production-workforce" data-room-desk="shift"><input value={crew} onChange={(e) => set(e.target.value)} /></label>
      </PanelBlock>
      <PanelBlock id="landing" icon={Hammer} target="hospitality">
        <button type="button" className="ls-help-mark">?</button>
        <button type="button" disabled>no</button>
        <button type="button" data-use-key>yes</button>
      </PanelBlock>
    </section>;
  }
  const at = (id: PanelBlockId) => screen!.all(`[data-block=${id}]`)[0]!;

  it('unfolds the crew for a room, a lamp or an alert', async () => {
    screen = await mountScreen(<Panel />);
    const panel = screen.all('.ls-building-panel')[0]! as unknown as HTMLElement;
    expect(at('shift').open).toBe(false);
    expect(showDesk(panel, 'shift')).toBe(true);
    expect(at('shift').open).toBe(true);
    expect(screen.focused()).toBe(screen.find('input'));
    at('shift').open = false;
    await screen.wait(5);
    focusCrew(panel);
    expect(at('shift').open).toBe(true);
    expect(screen.focused()).toBe(screen.find('input'));
    expect(at('landing').open).toBe(false);
  });

  it('unfolds the block that « can be spent » leads to, and gives its order key', async () => {
    screen = await mountScreen(<Panel />);
    const stop = arriveAt('hospitality');
    await screen.wait(200);
    stop();
    expect(at('landing').open).toBe(true);
    expect(screen.focused()!.textContent).toBe('yes');
    expect(at('shift').open).toBe(false);
  });
});
