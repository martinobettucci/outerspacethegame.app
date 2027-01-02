/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @verifies docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { When } from '../combat/ground/Readings';
import { combatText } from '../combat/copy';
import { OperationTimer } from '../components/OperationTimer';
import { call } from '../api';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { DurationProvider, remainingPair } from './durations';
import { acceptReading, forgetClock } from './devClock';
import { ReceiptClock } from './useGameClock';

let screen: LiveScreen;
let elapsed = 0;
const start = { base: 60, revision: 1, nowMs: 2000000000000, speed: 240, wallMs: 1800000000000, remainder: 0 };

function begin() {
  elapsed = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => elapsed);
  acceptReading('pilot', start);
}

afterEach(async () => {
  await screen?.close();
  forgetClock();
  vi.restoreAllMocks();
});

it('counts from the ground report when the calendar is years ahead, including a stop', async () => {
  begin();
  // Devices on different UTC dates must see the same remaining game time.
  const at = start.nowMs + 60000;
  let received: number | undefined;
  screen = await mountScreen(() => received == null ? null :
    <ReceiptClock value>
      <When at={at} now={received} scale={60} label="A"/>
      <OperationTimer label="B" completesAt={new Date(at).toISOString()}/>
    </ReceiptClock>, () => ({ body: { nowMs: start.nowMs } }));
  received = (await call<{ nowMs: number }>('GET', '/combat/ground', undefined, 'pilot')).nowMs;
  await screen.speak('en');
  const read = () => screen.find('.gd-when').textContent;
  expect(read()).toContain(remainingPair(60000, 60, 'en'));
  elapsed = 2000;
  await screen.wait(2000);
  expect(read()).toContain(remainingPair(52000, 60, 'en'));
  expect(screen.find('[role="timer"]').textContent).toContain('00:00:13');
  await act(async () => {
    acceptReading('pilot', { ...start, revision: 2, speed: 0, nowMs: start.nowMs + 8000, wallMs: start.wallMs + elapsed });
  });
  elapsed = 45000;
  await screen.wait(2000);
  expect(read()).toContain(remainingPair(52000, 60, 'en'));
  expect(read()).toContain('Paused');
});

it('keeps human protections on UTC when work is frozen, even with coincident deadlines', async () => {
  begin();
  acceptReading('pilot', { ...start, speed: 0, revision: 2 });
  const until = start.wallMs + 70000;
  let shield = 0, bond = 0;
  screen = await mountScreen(lang => !shield ? null :
    <DurationProvider value={60}>
      <OperationTimer label={combatText(lang).copy.quota} completesAt={new Date(shield).toISOString()} />
      <OperationTimer label={combatText(lang).copy.bind} completesAt={new Date(bond).toISOString()} />
      <OperationTimer label="A" completesAt={new Date(bond).toISOString()} />
    </DurationProvider>, () => ({ body: { nowMs: start.nowMs, shieldUntil: until, bindUntil: until } }));
  shield = (await call<{ shieldUntil: number }>('GET', '/combat', undefined, 'pilot')).shieldUntil;
  bond = (await call<{ bindUntil: number }>('GET', '/combat/world/one')).bindUntil;
  expect(Math.min(shield, bond)).toBeGreaterThan(start.nowMs);
  await screen.speak('en');
  const readings = () => screen.all('.ls-operation-timer__value').map(e => e.textContent);
  expect(readings()).toEqual(['00:01:10 real', '00:01:10 real', expect.stringContaining('Paused')]);
  elapsed = 30000;
  await screen.wait(1000);
  await screen.speak('fr');
  expect(readings()).toEqual(['00:00:40 réel', '00:00:40 réel', expect.stringContaining('En pause')]);
  expect(screen.all('time').map(e => e.getAttribute('dateTime'))).toEqual(Array(2).fill(new Date(until).toISOString()));
});
