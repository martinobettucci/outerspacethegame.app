/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { afterEach, describe, expect, it } from 'vitest';
import { setMotion } from '../access/motionSignal';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { CharterPlot } from './CharterPlot';

let screen: LiveScreen | undefined;
afterEach(async () => {
  setMotion('system');
  await screen?.close();
  screen = undefined;
});

const plot = (origin: { x: number; y: number } | null) => (
  <CharterPlot lang="en" origin={origin} existing={[]} issued={[]} />
);

describe('the charter chart while motion is reduced', () => {
  it('says why its sweep is held, and its key hands the focus to the sweep switch', async () => {
    setMotion('reduce');
    screen = await mountScreen(plot({ x: 10, y: 20 }));
    expect(screen.all('.cht-sweep-switch')).toHaveLength(0);
    expect(screen.all('.cht-hold p')[0]!.textContent).toBe('Motion is set to Reduce.');

    await screen.press(screen.find('button', 'Play'));
    expect(screen.all('.cht-hold')).toHaveLength(0);
    expect(screen.focused()).toBe(screen.all('.cht-sweep-switch')[0]);
  });

  it('offers no plate where there is no chart to sweep', async () => {
    setMotion('reduce');
    screen = await mountScreen(plot(null));
    expect(screen.all('.motion-hold')).toHaveLength(0);
  });
});
