/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** @verifies docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
import { describe, expect, it, vi } from 'vitest';
import { screenAction, toggleScreen, installOffer } from './rule';

function browser(agent = 'Android', mode = 'browser') {
  const requestFullscreen = vi.fn(async () => {});
  const exitFullscreen = vi.fn(async () => {});
  const page = Object.assign(new EventTarget(), {
    fullscreenEnabled: true, documentElement: { requestFullscreen }, exitFullscreen,
  });
  const view = Object.assign(new EventTarget(), {
    document: page, navigator: { userAgent: agent }, screen: { width: 412, height: 915 },
    matchMedia: (query: string) => ({ matches: query === '(display-mode: ' + mode + ')' }),
  }) as unknown as Window;
  return { view, page, requestFullscreen, exitFullscreen };
}

describe('the full screen key', () => {
  it('uses the document for both directions, including after a swipe', async () => {
    const { view, page, requestFullscreen, exitFullscreen } = browser();
    expect(screenAction(view)).toBe('enter');
    await toggleScreen(view);
    expect(requestFullscreen).toHaveBeenCalledOnce();
    expect(screenAction(view)).toBe('enter');
    Object.assign(page, { fullscreenElement: page.documentElement });
    expect(screenAction(view)).toBe('leave');
    await toggleScreen(view);
    expect(exitFullscreen).toHaveBeenCalledOnce();
    Object.assign(page, { fullscreenElement: null });
    expect(screenAction(view)).toBe('enter');
  });

  it('handles refusal and can try again', async () => {
    const { view, requestFullscreen } = browser();
    requestFullscreen.mockRejectedValueOnce(new Error('No'));
    expect(await toggleScreen(view)).toBe(false);
    expect(screenAction(view)).toBe('enter');
    expect(await toggleScreen(view)).toBe(true);
  });

  it('distinguishes a missing or blocked function from a refusal', async () => {
    const { view, page, requestFullscreen } = browser();
    page.fullscreenEnabled = false;
    expect(screenAction(view)).toBe('unavailable');
    expect(await toggleScreen(view)).toBe(false);
    expect(requestFullscreen).not.toHaveBeenCalled();
    page.fullscreenEnabled = true;
    Object.assign(page.documentElement, { requestFullscreen: undefined });
    expect(screenAction(view)).toBe('unavailable');
  });

  it.each(['standalone', 'fullscreen'])('omits a redundant key when launched in %s', (mode) => {
    expect(screenAction(browser('Android', mode).view)).toBe('hidden');
  });

  it('offers the two steps only in the iPhone tab', () => {
    const { view } = browser('iPhone');
    expect(screenAction(view)).toBe('share');
    Object.assign(view.navigator, { standalone: true });
    expect(screenAction(view)).toBe('hidden');
    expect(screenAction(browser('iPhone', 'standalone').view)).toBe('hidden');
  });

  it('recognises an iPhone asking for the desktop page and keeps full screen on iPad', () => {
    const { view } = browser('Macintosh');
    Object.assign(view.navigator, { maxTouchPoints: 5 });
    Object.assign(view.document, { fullscreenEnabled: false });
    expect(screenAction(view)).toBe('share');
    // A small iPad can also announce Macintosh and have a short side below 768.
    Object.assign(view.screen, { width: 744 });
    Object.assign(view.document, { fullscreenEnabled: true });
    expect(screenAction(view)).toBe('enter');
  });
});

describe('one installation offer across the two pages', () => {
  const offer = () => Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(async () => {}) });
  it('waits for the browser, consumes its offer once and drops it on appinstalled', async () => {
    const { view } = browser();
    const store = installOffer(view);
    const frame = Object.assign(browser().view, { top: view });
    expect(installOffer(frame)).toBe(store);
    expect(store.available()).toBe(false);
    const first = offer();
    view.dispatchEvent(first);
    expect(first.defaultPrevented).toBe(true);
    expect(store.available()).toBe(true);
    await installOffer(frame).prompt();
    await store.prompt();
    expect(first.prompt).toHaveBeenCalledOnce();
    expect(store.available()).toBe(false);
    view.dispatchEvent(offer());
    expect(store.available()).toBe(true);
    view.dispatchEvent(new Event('appinstalled'));
    expect(store.available()).toBe(false);
    view.dispatchEvent(offer());
    expect(store.available()).toBe(false);
  });

  it('ignores a prompt when already installed', () => {
    const { view } = browser('Android', 'standalone');
    const store = installOffer(view);
    view.dispatchEvent(offer());
    expect(store.available()).toBe(false);
  });
});
