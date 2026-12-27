/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 | docs/DESIGN_SYSTEM.md §7/9 */
import { useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { MotionHold } from './MotionHold';
import { setMotion } from './motionSignal';
import { useReducedMotion } from './useReducedMotion';

let screen: LiveScreen | undefined;
afterEach(async () => {
  setMotion('system');
  await screen?.close();
  screen = undefined;
});

const text = () => screen!.all('.motion-hold, button').map((node) => node.textContent).join(' | ');
const pause = (
  <button type="button" className="still-key">
    Still frame
  </button>
);

describe.each([
  { lang: 'en' as const, sentence: 'Motion is set to Reduce.', key: 'Play' },
  { lang: 'fr' as const, sentence: 'Les animations sont réglées sur «\u00a0Réduire\u00a0».', key: 'Animer' },
])('a held picture in $lang', ({ lang, sentence, key }) => {
  it('says why, and its live key moves the picture for the whole game', async () => {
    screen = await mountScreen(<MotionHold lang={lang}>{pause}</MotionHold>, undefined, lang);
    setMotion('reduce');
    await screen.wait(0);
    expect(text()).toContain(sentence);
    expect(screen.all('.still-key')).toHaveLength(0);
    const play = screen.find('button', key);
    expect(play.disabled).toBe(false);
    expect(play.getAttribute('aria-describedby')).toBe(screen.all('.motion-hold p')[0]!.id);

    await screen.press(play);
    expect(screen.all('.motion-hold')).toHaveLength(0);
    expect(screen.focused()).toBe(screen.all('.still-key')[0]);
  });
});

describe('without a control of its own', () => {
  it('keeps the focus on the line that says motion is on', async () => {
    screen = await mountScreen(<MotionHold lang="en" />);
    expect(screen.all('.motion-hold')).toHaveLength(0);
    setMotion('reduce');
    await screen.wait(0);
    await screen.press(screen.find('button', 'Play'));
    expect(screen.focused().textContent).toBe('Motion is on.');
  });

  it('leaves the control of the screen while a replay moves a held picture', async () => {
    setMotion('reduce');
    screen = await mountScreen(
      <MotionHold lang="en" playing>
        {pause}
      </MotionHold>,
    );
    expect(screen.all('.motion-hold')).toHaveLength(0);
    expect(screen.all('.still-key')).toHaveLength(1);
  });

  it('can hand the focus to a control that stands elsewhere', async () => {
    function Elsewhere() {
      const key = useRef<HTMLButtonElement>(null);
      const held = useReducedMotion();
      return (
        <div>
          <div>{!held && <button ref={key} type="button">Sweep</button>}</div>
          <MotionHold lang="en" focusTo={key} />
        </div>
      );
    }
    setMotion('reduce');
    screen = await mountScreen(<Elsewhere />);
    await screen.press(screen.find('button', 'Play'));
    expect(screen.focused().textContent).toBe('Sweep');
    expect(screen.all('.motion-hold-done')).toHaveLength(0);
  });

  it('lets the key carry the name that the screen already uses', async () => {
    screen = await mountScreen(<MotionHold lang="en" label="Play animation" />);
    setMotion('reduce');
    await screen.wait(0);
    expect(screen.find('button', 'Play animation').disabled).toBe(false);
  });
});
