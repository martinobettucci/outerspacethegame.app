/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @verifies docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** The one way a use arrives: wait for the place, open it, hand it the keyboard. */
import { act, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { mountScreen } from '../testkit/liveScreen';
import { arriveAt } from './arrive';

let screen: Awaited<ReturnType<typeof mountScreen>>;
afterEach(() => screen?.close());

/** A screen whose place comes late, folded or out of sight. */
let show: (step: 'late' | 'ready') => void = () => {};
function Place({ disabled = false, hidden = false }: { disabled?: boolean; hidden?: boolean }) {
  const [step, setStep] = useState<'late' | 'ready' | null>(null);
  show = setStep;
  return <div>
    <button type="button">elsewhere</button>
    {step && <details>
      <summary>fold</summary>
      <div hidden={hidden && step === 'late'}>
        <section data-use-target="level:mine:2">
          <button type="button">read</button>
          <button type="button" data-use-key disabled={disabled}>order</button>
        </section>
      </div>
    </details>}
  </div>;
}

const at = () => screen.focused().textContent;
const bring = (step: 'late' | 'ready') => act(async () => show(step));

describe('arriving at a place', () => {
  it('waits for the place, opens its fold and gives its order key the keyboard', async () => {
    screen = await mountScreen(<Place />);
    arriveAt('level:mine:2');
    await screen.wait(500);
    expect(screen.focused().localName).toBe('body');
    await bring('ready');
    await screen.wait(500);
    expect(at()).toBe('order');
    expect((screen.all('details')[0] as unknown as { open: boolean }).open).toBe(true);
    expect(screen.orders()).toEqual([]);
  });

  it('waits while the place is out of sight', async () => {
    screen = await mountScreen(<Place hidden />);
    await bring('late');
    arriveAt('level:mine:2');
    await screen.wait(500);
    expect(screen.focused().localName).toBe('body');
    await bring('ready');
    await screen.wait(500);
    expect(at()).toBe('order');
  });

  it('gives the block the keyboard when the key cannot be pressed', async () => {
    screen = await mountScreen(<Place disabled />);
    await bring('ready');
    arriveAt('level:mine:2');
    await screen.wait(3000);
    expect(screen.focused().getAttribute('data-use-target')).toBe('level:mine:2');
    expect(screen.focused().getAttribute('tabindex')).toBe('-1');
  });

  it('leaves the player alone once they act', async () => {
    screen = await mountScreen(<Place />);
    arriveAt('level:mine:2');
    await screen.press(screen.find('button', 'elsewhere'));
    await act(async () => { document.dispatchEvent({ type: 'keydown', bubbles: true } as never); });
    await bring('ready');
    await screen.wait(1000);
    expect(at()).toBe('elsewhere');
  });

  it('gives up on a place that never comes', async () => {
    screen = await mountScreen(<Place />);
    arriveAt('level:mine:2');
    await screen.wait(60_000);
    await bring('ready');
    await screen.wait(1000);
    expect(screen.focused().localName).toBe('body');
  });
});
