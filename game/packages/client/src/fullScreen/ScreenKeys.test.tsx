/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** @verifies docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { CreditsKey } from '../credits/CreditsKey';
import { codexEn } from '../codex/strings';
import { codexFr } from '../codex/stringsFr';
import { FullScreenKey, InstallKey } from './ScreenKeys';

let screen: LiveScreen | undefined;
afterEach(async () => {
  await screen?.close();
  screen = undefined;
});

it('shows refusal, then follows the page through entry and browser exit', async () => {
  const request = vi.fn().mockRejectedValueOnce(new Error('No'));
  screen = await mountScreen((lang) => {
    Object.assign(document.documentElement, { requestFullscreen: request });
    return <FullScreenKey lang={lang} />;
  });
  const button = screen.find('button', 'Full screen');
  expect(button.getAttribute('title')).toBe('Full screen');
  await screen.press(button);
  expect(screen.all('[role="status"]')[0]?.textContent).toContain('refused');
  const changed = async (element: HTMLElement | null) => act(async () => {
    Object.assign(document, { fullscreenElement: element });
    document.dispatchEvent({ type: 'fullscreenchange' } as Event);
  });
  await screen.press(button);
  await changed(document.documentElement);
  expect(screen.find('button', 'Leave full screen').getAttribute('aria-pressed')).toBe('true');
  await screen.speak('fr');
  expect(screen.find('button', 'Quitter le plein écran')).toBe(button);
  await changed(null);
  expect(screen.find('button', 'Plein écran').getAttribute('aria-pressed')).toBe('false');
});

it('explains a missing function on the key', async () => {
  screen = await mountScreen((lang) => <FullScreenKey lang={lang} />);
  await screen.press(screen.find('button', 'Full screen unavailable'));
  expect(screen.all('[role="status"]')[0]?.textContent).toContain('unavailable');
});

it('shows just two illustrated steps on an iPhone and restores focus on Escape', async () => {
  screen = await mountScreen((lang) => {
    Object.assign(window, { navigator: { userAgent: 'iPhone' } });
    return <FullScreenKey lang={lang} />;
  });
  const key = screen.find('button', 'Full screen');
  await screen.press(key);
  expect(screen.all('dialog')).toHaveLength(1);
  expect(screen.focused()).toBe(screen.find('button', 'Close'));
  expect(screen.all('li').map((item) => item.textContent)).toEqual(['Share', 'Add to Home Screen']);
  expect(screen.all('li svg')).toHaveLength(2);
  await screen.speak('fr');
  expect(screen.all('li').map((item) => item.textContent)).toEqual(['Partager', 'Sur l’écran d’accueil']);
  const target = screen.focused();
  await act(async () => {
    target.dispatchEvent({ type: 'keydown', key: 'Escape', target, bubbles: true, defaultPrevented: false });
  });
  expect(screen.all('dialog')).toHaveLength(0);
  expect(screen.focused()).toBe(key);
});

it('removes both install keys after use or installation', async () => {
  const events = new EventTarget();
  screen = await mountScreen((lang) => {
    Object.assign(window, { addEventListener: events.addEventListener.bind(events) });
    return <><InstallKey lang={lang} /><CreditsKey lang={lang} /></>;
  });
  const keys = () => screen!.all('.install-game');
  expect(keys()).toHaveLength(0);
  const prompt = vi.fn(async () => {});
  const offer = () => act(async () => {
    events.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt }));
  });
  await offer();
  expect(screen.find('button', 'Install the game')).toBeTruthy();
  await screen.press(screen.find('button', 'Credits'));
  await screen.speak('fr');
  expect(keys()).toHaveLength(2);
  await screen.press(screen.all('dialog .install-game')[0]!);
  expect(prompt).toHaveBeenCalledOnce();
  expect(keys()).toHaveLength(0);
  await offer();
  expect(screen.find('button', 'Installer le jeu')).toBeTruthy();
  await act(async () => { events.dispatchEvent(new Event('appinstalled')); });
  expect(keys()).toHaveLength(0);
});

it('gives both routes to a home screen beside the bridge keys', () => {
  expect(codexEn.audio.fullScreen).toMatch(/Full screen.*Escape.*Install the game.*Share.*Add to Home Screen/);
  expect(codexFr.audio.fullScreen).toMatch(/Plein écran.*Échap.*Installer le jeu.*Partager.*Sur l’écran d’accueil/);
});
