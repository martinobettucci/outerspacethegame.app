/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** The camera console on a low screen: one bar while a panel shares its column. */
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { LOW_SCREEN } from '../hooks/useLowScreen';
import { FoldingConsole } from './FoldingConsole';

/** A screen whose height the test decides, and can change. */
function height(low: boolean) {
  const heard = new Set<() => void>();
  const media = {
    matches: low,
    addEventListener: (_: string, run: () => void) => { heard.add(run); },
    removeEventListener: (_: string, run: () => void) => { heard.delete(run); },
  };
  const none = { matches: false, addEventListener() {}, removeEventListener() {} };
  return {
    media,
    set: () => { window.matchMedia = ((query: string) => (query === LOW_SCREEN ? media : none)) as typeof window.matchMedia; },
    change: (next: boolean) => { media.matches = next; heard.forEach((run) => run()); },
  };
}

function Bench({ first = null, turn }: { first?: string | null; turn?: (move: () => void) => void }) {
  const [panel, open] = useState<string | null>(first);
  const [zoom, set] = useState('1.00×');
  return (
    <>
      <button type="button" onClick={() => open('mine')}>mine</button>
      <button type="button" onClick={() => open('farm')}>farm</button>
      <button type="button" onClick={() => open(null)}>close</button>
      <button type="button" onClick={() => set('2.00×')}>nearer</button>
      <FoldingConsole panel={panel} title="Surface optics" magnification={zoom} heading className="surface-console">
        <button type="button" onClick={() => turn?.(() => open('mine'))}>Zoom out</button>
        <button type="button">Rotate left</button>
      </FoldingConsole>
    </>
  );
}

describe('the camera console on a low screen', () => {
  let screen: LiveScreen;
  afterEach(() => screen?.close());
  const mount = (at: ReturnType<typeof height>, first: string | null = 'mine', turn?: (move: () => void) => void) =>
    mountScreen(() => { at.set(); return <Bench first={first} turn={turn} />; });
  const line = () => screen.all('.console-line')[0]!;
  const body = () => screen.all('.console-body')[0]!;
  const console = () => screen.all('.surface-console')[0]!;
  const press = (name: string) => screen.press(screen.find('button', name));
  const folded = () => [console().getAttribute('data-fold'), body().getAttribute('hidden') !== null,
    line().getAttribute('aria-expanded')];

  it('leaves a desk as it was, with or without a panel', async () => {
    screen = await mount(height(false));
    for (const step of ['farm', 'close', 'mine']) {
      await press(step);
      expect(console().getAttribute('data-fold')).toBeNull();
      expect(line().getAttribute('hidden')).not.toBeNull();
      expect(body().getAttribute('hidden')).toBeNull();
      expect(screen.all('.surface-code').map((code) => code.textContent)).toEqual(['Surface optics']);
    }
  });

  it('keeps the whole console while no panel is open', async () => {
    screen = await mount(height(true), null);
    expect(console().getAttribute('data-fold')).toBeNull();
    expect(body().getAttribute('hidden')).toBeNull();
  });

  it('folds to one bar with its title, its magnification and one key', async () => {
    screen = await mount(height(true));
    expect(folded()).toEqual(['closed', true, 'false']);
    expect(line().getAttribute('hidden')).toBeNull();
    expect(line().textContent).toBe('Surface optics1.00×');
    // The bar is the title: it is not written a second time.
    expect(screen.all('.surface-code')).toEqual([]);
    await press('nearer');
    expect(line().textContent).toBe('Surface optics2.00×');
  });

  it('opens by hand, stays open, and folds again at the next panel', async () => {
    screen = await mount(height(true));
    await screen.press(line());
    expect(folded()).toEqual(['open', false, 'true']);
    // The figure leaves the open line, as on a block of the panel.
    expect(line().textContent).toBe('Surface optics');
    expect(screen.focused()).toBe(line());
    await press('nearer');
    expect(folded()).toEqual(['open', false, 'true']);
    await press('farm');
    expect(folded()).toEqual(['closed', true, 'false']);
    await screen.press(line());
    await press('close');
    await press('farm');
    expect(folded()).toEqual(['closed', true, 'false']);
  });

  it('closes again from the same line', async () => {
    screen = await mount(height(true));
    await screen.press(line());
    await screen.press(line());
    expect(folded()).toEqual(['closed', true, 'false']);
    expect(screen.focused()).toBe(line());
  });

  it('keeps the focus when it folds under it', async () => {
    let later = () => {};
    screen = await mount(height(true), null, (move) => { later = move; });
    await press('Zoom out');
    expect(screen.focused().textContent).toBe('Zoom out');
    const { act } = await import('react');
    await act(async () => later());
    expect(folded()).toEqual(['closed', true, 'false']);
    expect(screen.focused()).toBe(line());
  });

  it('keeps the focus when the panel closes on the bar', async () => {
    const at = height(true);
    screen = await mount(at);
    line().focus();
    const { act } = await import('react');
    await act(async () => at.change(false));
    expect(console().getAttribute('data-fold')).toBeNull();
    expect(screen.focused().textContent).toBe('Zoom out');
    await act(async () => at.change(true));
    expect(folded()).toEqual(['closed', true, 'false']);
  });
});
