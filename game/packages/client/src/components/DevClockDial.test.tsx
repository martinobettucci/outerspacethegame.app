/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @verifies docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { readFileSync } from 'node:fs';
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { DevClockReading } from '@atg/shared';
import { AppStateProvider, useAppState } from '../state';
import { forgetClock } from '../hooks/devClock';
import { DurationProvider } from '../hooks/durations';
import { dialWords } from '../i18n/devClock';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { SimulationClock } from './SimulationClock';
import { OperationTimer } from './OperationTimer';
import { DwellIndicator } from './PortWatch';
import { FleetOrders } from '../watch/FleetOrders';

// Exercise the real range without a graphics context.
vi.mock('../scenes/three/panelHardware', () => ({
  mountPart: () => ({ set() {}, unmount() {} }),
}));

const epoch = 1800000000000;
const work = new Date(epoch + 60000).toISOString();
let screen: LiveScreen;
afterEach(async () => {
  await screen?.close();
  forgetClock();
});

function Bridge({ lang }: { lang: 'en' | 'fr' }) {
  const { me } = useAppState();
  return me && <DurationProvider value={me.timeScale}>
    <SimulationClock lang={lang} speed={me.timeScale} viewer={me.player.id} />
    <OperationTimer label="A" completesAt={work} />
    <DwellIndicator at={work} lang={lang} now={epoch} />
    <FleetOrders focus={{ title: 'Journey', departMs: epoch, arrivalMs: Date.parse(work) }}
      nowMs={epoch} speed={me.timeScale} lang={lang} />
  </DurationProvider>;
}

async function cabin(active: boolean) {
  const server = {
    clock: { base: 60, revision: 1, speed: 60, nowMs: epoch, wallMs: epoch, remainder: 0 } as DevClockReading,
    refuse: 0,
    reason: 'refused',
  };
  screen = await mountScreen(lang => <AppStateProvider><Bridge lang={lang} /></AppStateProvider>, request => {
    if (request.path === '/me') return { body: {
      player: { id: 'one' }, timeScale: 60, planets: [], ...(active && { devClock: server.clock }),
    } };
    if (request.path === '/meetings') return { body: { appointments: [] } };
    if (request.path !== '/dev-clock') return;
    if (server.refuse) return { status: server.refuse, body: { error: server.reason, devClock: server.clock } };
    const { speed, revision } = request.body as DevClockReading;
    server.clock = { ...server.clock, speed, revision: revision + 1 };
    return { body: server.clock };
  });
  await screen.press(screen.find('button', 'Durations'));
  if (active) await act(async () => { await vi.dynamicImportSettled(); });
  return server;
}

async function wheel(deltaY: number, ctrlKey = false) {
  const target = screen.find('input', dialWords.en.name);
  let page = false;
  await act(async () => {
    page = target.dispatchEvent({ type: 'wheel', target, bubbles: true, deltaY, ctrlKey, defaultPrevented: false });
  });
  return page;
}

it('leaves the ordinary window and account watch unchanged', async () => {
  await cabin(false);
  expect(screen.all('input')).toHaveLength(0);
  expect(screen.all('.dev-dial')).toHaveLength(0);
  expect(screen.find('[role="dialog"]').textContent).not.toContain('×');
  await screen.wait(4100);
  expect(screen.requests.map(r => [r.method, r.path])).toEqual([['GET', '/me'], ['GET', '/meetings']]);
  expect(screen.find('[role="dialog"]').textContent).toContain('No meetings scheduled.');
  await screen.press(screen.find('button', 'Close durations'));
  await screen.wait(5100);
  // The account watch continues on its own cadence. The closed calendar is silent.
  expect(screen.requests.map(r => r.path)).toEqual(['/me', '/meetings', '/me']);
});

it('follows a remote turn, holds work on pause and restores the starting stop in French', async () => {
  const server = await cabin(true);
  const input = screen.find('input', dialWords.en.name);
  expect(input.type).toBe('range');
  expect(input.getAttribute('aria-valuetext')).toBe('×60');
  expect(await wheel(-120, true)).toBe(true);
  expect(await wheel(-120)).toBe(false);
  expect(screen.orders().map(o => o.body)).toEqual([{ speed: 240, revision: 1 }]);
  expect(input.getAttribute('aria-valuetext')).toBe('×240');
  expect(screen.find('[role="timer"]').textContent).toContain('00:00:15');
  server.clock = { ...server.clock, revision: 3, speed: 0 };
  await screen.wait(1000);
  expect(input.getAttribute('aria-valuetext')).toContain(dialWords.en.pause);
  expect(screen.find('[role="timer"]').textContent).toContain(dialWords.en.pause);
  expect(screen.all('.ls-operation-timer__deadline')).toHaveLength(0);
  await screen.speak('fr');
  expect(screen.find('[role="timer"]').textContent).toContain(dialWords.fr.pause);
  await screen.press(screen.find('button', /Rétablir/));
  expect(screen.orders().at(-1)?.body).toEqual({ speed: 60, revision: 3 });
  expect(screen.find('input', dialWords.fr.name).getAttribute('aria-valuetext')).toBe('×60');
});

it('shows the same due instant on the worksite, bridge and quay, with no promise on hold', async () => {
  const server = await cabin(true);
  await wheel(-120);
  const due = new Date(epoch + 15000).toISOString();
  expect(screen.all('time').map(t => t.getAttribute('dateTime'))).toEqual([due, due, due]);
  expect(screen.find('.port-watch').textContent).toContain('00:00:15');
  server.clock = { ...server.clock, revision: 3, speed: 0 };
  await screen.wait(1000);
  expect(screen.all('time')).toHaveLength(0);
  expect(screen.find('.port-watch').textContent).toContain(dialWords.en.pause);
});

it('gives a specific reason and leaves the accepted setting in charge', async () => {
  const server = await cabin(true);
  for (const [status, reason] of [[400, 'invalid'], [401, 'session'], [403, 'forbidden'], [409, 'stale'], [500, 'failed']] as const) {
    server.refuse = status;
    await wheel(1);
    expect(screen.find('alert').textContent).toBe(dialWords.en[reason]);
    expect(screen.find('input', dialWords.en.name).getAttribute('aria-valuetext')).toBe('×60');
  }
});

it('covers the engraved arc with the native input', () => {
  const css = readFileSync(new URL('../styles/dev-clock.css', import.meta.url), 'utf8');
  const range = css.match(/\.dev-dial__ring \.hw-rotary\s*\{([^}]+)\}/)?.[1];
  expect(range).toMatch(/width:\s*100%/);
  expect(range).toMatch(/height:\s*100%/);
});

it('previews a drag, cancels cleanly, sends once on release and respects a concurrent turn', async () => {
  const server = await cabin(true);
  const target = screen.find('input', dialWords.en.name);
  Object.assign(target, {
    offsetWidth: 100,
    getBoundingClientRect: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    hasPointerCapture: () => true,
    releasePointerCapture() {},
  });
  const point = (type: string, clientX: number, clientY: number) => act(async () => {
    target.dispatchEvent({
      type, pointerId: 7, isPrimary: true, button: 0, clientX, clientY,
      target, bubbles: true, defaultPrevented: false,
    });
  });
  await point('pointerdown', 18, 82);
  expect(target.getAttribute('aria-valuetext')).toContain(dialWords.en.pause);
  await point('pointercancel', 18, 82);
  expect(target.getAttribute('aria-valuetext')).toBe('×60');
  await point('pointerdown', 50, 5);
  await point('pointermove', 95, 50);
  await point('pointermove', 82, 82);
  expect(target.getAttribute('aria-valuetext')).toBe('×3600');
  expect(screen.orders()).toHaveLength(0);
  await point('pointerup', 82, 82);
  expect(screen.orders().map(o => o.body)).toEqual([{ speed: 3600, revision: 1 }]);
  await point('pointerdown', 18, 82);
  server.clock = { ...server.clock, speed: 4, revision: 3 };
  await screen.wait(1000);
  await point('pointerup', 18, 82);
  expect(screen.orders()).toHaveLength(1);
  expect(screen.find('alert').textContent).toBe(dialWords.en.stale);
  expect(target.getAttribute('aria-valuetext')).toBe('×4');
});

it('asks for a fresh session if the cookie has changed in another window', async () => {
  const server = await cabin(true);
  server.refuse = 403;
  server.reason = 'session_changed';
  await wheel(-120);
  expect(screen.find('alert').textContent).toBe(dialWords.en.session);
});

// A native range also follows the finger from side to side: it would undo the arc.
it('keeps the phone from moving the range by itself under the finger', async () => {
  await cabin(true);
  const target = screen.find('input', dialWords.en.name);
  let native = true;
  await act(async () => {
    native = target.dispatchEvent({ type: 'touchstart', target, bubbles: true, cancelable: true, defaultPrevented: false });
  });
  expect(native).toBe(false);
});
