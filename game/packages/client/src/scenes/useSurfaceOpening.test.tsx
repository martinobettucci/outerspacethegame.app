/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
import { StrictMode, useEffect, useRef, useState } from 'react';
import { expect, it, vi } from 'vitest';
import { useDialogFocus } from '../components/useDialogFocus';
import { mountScreen } from '../testkit/liveScreen';
import { useCrewRequest, useSurfaceOpening } from './useSurfaceOpening';

function Recipe({ choose }: { choose: () => void }) {
  const panel = useDialogFocus(() => {});
  return <div ref={panel} role="dialog"><button onClick={choose}>Water</button></div>;
}

function Colony() {
  const [dialog, open] = useState(false);
  const [placing, place] = useState(false);
  const scene = useSurfaceOpening(placing ? 'waterworks' : null, null);
  return (
    <div ref={scene} className="planet-scene">
      <div className="planet-canvas"><canvas tabIndex={0} /></div>
      <section className="ls-card-dock"><button onClick={() => open(true)}>Plan</button></section>
      {dialog && <Recipe choose={() => { open(false); place(true); }} />}
    </div>
  );
}

it.each([true, false])('opens the plot after the recipe picker gives focus back to the card · stacked %s', async stacked => {
  const screen = await mountScreen(<Colony />);
  try {
    const scene = screen.all('.planet-scene')[0]!;
    Object.assign(scene, { clientHeight: 640, scrollHeight: stacked ? 1400 : 640 });
    const card = screen.find('button', 'Plan');
    // Focus scrolls a card into view on the real bridge. The small test
    // document has no layout engine, so give this one key that behaviour.
    const focus = card.focus.bind(card);
    card.focus = () => { focus(); if (stacked) scene.scrollTop = 760; };
    await screen.press(card);
    expect(scene.scrollTop).toBe(stacked ? 760 : 0);
    await screen.press(screen.find('button', 'Water'));
    expect(scene.scrollTop).toBe(0);
    expect(screen.focused() === (stacked ? screen.all('canvas')[0] : card)).toBe(true);
    expect(screen.orders()).toEqual([]);
  } finally {
    await screen.close();
  }
});

/** The settings panel gives its close key the focus each time it opens. */
function Settings() {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus();
    return () => before?.focus();
  }, []);
  return <aside><button ref={close}>Close</button>
    <label className="production-workforce"><input aria-label="Workforce" /></label></aside>;
}

function Watch() {
  const [building, open] = useState<string | null>(null);
  const scene = useRef<HTMLDivElement>(null);
  const askCrew = useCrewRequest(scene, building);
  return <div ref={scene}>
    <button onClick={() => { open('mine'); askCrew('mine'); }}>No team</button>
    {building && <Settings />}
  </div>;
}

it.each([true, false])('an alert keeps the cursor in the crew field · opened twice %s', async twice => {
  const screen = await mountScreen(twice ? <StrictMode><Watch /></StrictMode> : <Watch />);
  // The test document paints nothing: hold each frame and give it by hand.
  const frames: FrameRequestCallback[] = [];
  const frame = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(draw => frames.push(draw));
  try {
    for (let n = 0; n < 2; n++) {
      await screen.press(screen.find('button', 'No team'));
      for (const draw of frames.splice(0)) draw(0);
      expect(screen.focused() === screen.all('.production-workforce input')[0]).toBe(true);
    }
  } finally {
    frame.mockRestore();
    await screen.close();
  }
});
