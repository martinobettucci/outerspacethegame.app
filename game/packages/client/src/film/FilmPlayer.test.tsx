/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
/** @verifies docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
import { act, StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AudioProvider } from '../audio/useAudio';
import { setMotion } from '../access/motionSignal';
import { AppStateProvider, useAppState } from '../state';
import { LoginScreen } from '../screens/LoginScreen';
import { mountScreen, type Found, type LiveScreen } from '../testkit/liveScreen';
import { films } from './films';
import { FilmHelp, FilmProvider, useFilms } from './FilmProvider';
import { filmLabels } from '../i18n/filmLabels';
import { CreditsKey } from '../credits/CreditsKey';

// The test document has no graphics context. Use the painted sign-in background.
vi.mock('../scenes/three/renderer', () => ({ createRenderer() { throw new Error('No canvas'); } }));
const sheet = { seconds: 4, cues: [{ from: 1, to: 4, en: 'Light', fr: 'Lumière' }] };
const original = new Map(films);
const play = vi.fn(async () => {});
const pause = vi.fn();
let screen: LiveScreen;
let signedIn = false;

function Stations() {
  const { me, view } = useAppState();
  return me ? <><span>{view.kind}</span><CreditsKey lang="fr" /></> : <LoginScreen />;
}

/** The reply of a registration can arrive while another film is on screen. */
function Reply() {
  const { registered } = useFilms();
  return <button onClick={() => registered('industrialist', 'home')}>Reply</button>;
}

async function start(strict = false) {
  const content = <AppStateProvider><AudioProvider><FilmProvider>
    <Stations /><Reply />
    <FilmHelp lang="en" /><FilmHelp lang="fr" />
  </FilmProvider></AudioProvider></AppStateProvider>;
  screen = await mountScreen(strict ? <StrictMode>{content}</StrictMode> : content, ({ path }) => {
    if (path === '/auth/register' || path === '/auth/login') {
      signedIn = true;
      return { body: { playerId: 'pilot', starterPlanetId: 'home' } };
    }
    if (path === '/me' && signedIn) return { body: { player: { id: 'pilot', politics: 'industrialist' } } };
    return { status: 401, body: {} };
  });
  const create = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    const el = create(tag);
    if (tag === 'video') Object.assign(el, { play, pause, currentTime: 0 });
    return el;
  });
}
beforeEach(() => {
  films.clear();
  for (const id of ['silence', 'industrialist', 'civic'] as const) films.set(id, sheet);
  signedIn = false;
  vi.stubGlobal('navigator', { language: 'en-US' });
});
afterEach(async () => {
  await screen?.close();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  play.mockReset().mockResolvedValue(undefined);
  pause.mockClear();
  films.clear();
  for (const [id, value] of original) films.set(id, value);
  setMotion('system');
});
const button = (name: string) => screen.find('button', name);
const press = (name: string) => screen.press(button(name));
const event = async (target: Found, type: string, fields = {}) => {
  await act(async () => { target.dispatchEvent({ type, target, bubbles: true, defaultPrevented: false, ...fields }); });
};
const key = (key: string, shiftKey = false) => event(screen.focused(), 'keydown', { key, shiftKey });
const video = () => screen.find('video');
const register = async () => {
  await press('No account? Awaken a new Sovereign');
  await screen.submit(screen.find('form'));
};

it('keeps focus, subtitles and sound in one film, hides keys, pauses and gives focus back', async () => {
  await start();
  expect(screen.all('video')).toHaveLength(0);
  const opener = button('The Silence');
  await screen.press(opener);
  expect(screen.all('video')).toHaveLength(1);
  expect(video().getAttribute('src')).toBe('/film/silence-en.mp4');
  expect(play).toHaveBeenCalledOnce();
  expect(screen.focused()).toBe(button('Subtitles'));
  await key('Tab', true);
  expect(screen.focused()).toBe(button('Skip'));
  await key('Tab');
  expect(screen.focused()).toBe(button('Subtitles'));
  Object.assign(video(), { currentTime: 2 });
  await event(video(), 'timeupdate');
  expect(screen.find('.film-caption').textContent).toBe('Light');
  await press('Subtitles');
  expect(screen.all('.film-caption')).toHaveLength(0);
  await press('Sound');
  expect(video()).toHaveProperty('muted', true);
  await screen.wait(4000);
  expect(screen.find('.film-keys').getAttribute('data-hidden')).toBe('true');
  await event(video(), 'pointermove');
  expect(screen.find('.film-keys').getAttribute('data-hidden')).toBe('false');
  await key(' ');
  expect(pause).toHaveBeenCalled();
  await key(' ');
  expect(play).toHaveBeenCalledTimes(2);
  await key('Escape');
  expect(screen.all('dialog')).toHaveLength(0);
  expect(screen.focused()).toBe(opener);
});

it('offers a manual start after refusal and retains the form through the last picture', async () => {
  await start();
  const address = screen.find('input[type=email]');
  await screen.type(address, 'pilot@example.test');
  play.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
  await press('The Silence');
  await press('Play');
  expect(play).toHaveBeenCalledTimes(2);
  await event(video(), 'ended');
  await press('Awaken a Sovereign');
  expect(screen.all('fieldset')).toHaveLength(1);
  expect(address.value).toBe('pilot@example.test');
});

it('releases the viewer after a file fails, including inside Credits', async () => {
  await start();
  await press('Credits');
  const opener = screen.find('.credits-glass .film-key');
  await screen.press(opener);
  await event(video(), 'error');
  expect(screen.find('alert').textContent).toBe('Film unavailable.');
  await press('Skip');
  expect(screen.all('dialog')).toHaveLength(1);
  expect(screen.focused()).toBe(opener);
});

it.each([true, false])('opens just once on a successful registration, reduced motion %s', async reduced => {
  setMotion(reduced ? 'reduce' : 'full');
  await start();
  await register();
  expect(screen.find('span', 'planet')).toBeTruthy();
  expect(play).toHaveBeenCalledTimes(reduced ? 0 : 1);
  if (reduced) await press('Play');
  expect(video().getAttribute('src')).toBe('/film/industrialist-en.mp4');
  await press('Skip');
  await screen.wait(6000);
  expect(screen.all('dialog')).toHaveLength(0);
  await press('Crédits');
  expect(screen.all('.credits-glass .film-key')).toHaveLength(2);
  await screen.press(screen.all('.credits-glass .film-key')[1]!);
  expect(video().getAttribute('src')).toBe('/film/industrialist-fr.mp4');
  await event(video(), 'ended');
  expect(screen.all('dialog')).toHaveLength(1);
});

it.each(['login', 'reload', 'unlisted'])('never starts a film on %s', async reason => {
  signedIn = reason === 'reload';
  if (reason === 'unlisted') films.clear();
  await start();
  if (reason === 'login') await screen.submit(screen.find('form'));
  if (reason === 'unlisted') {
    expect(screen.all('.film-key')).toHaveLength(0);
    await register();
  }
  expect(screen.find('span', 'galaxy')).toBeTruthy();
  expect(screen.all('dialog')).toHaveLength(0);
  expect(play).not.toHaveBeenCalled();
});

it('leaves a refused registration on the form, without a film', async () => {
  await start();
  vi.spyOn((await import('../api')).api, 'register').mockRejectedValueOnce({ error: 'email_taken' });
  await register();
  expect(screen.all('dialog')).toHaveLength(0);
  expect(screen.all('form')).toHaveLength(1);
  expect(screen.all('[role=alert]')).toHaveLength(1);
});

it('takes the browser language only for the film and gives Credits back after a complete replay', async () => {
  vi.stubGlobal('navigator', { language: 'fr-CA' });
  await start();
  expect(button('Le Silence')).toBeTruthy();
  await press('Credits');
  const opener = screen.find('.credits-glass .film-key');
  await screen.press(opener);
  expect(video().getAttribute('src')).toBe('/film/silence-fr.mp4');
  await event(video(), 'ended');
  expect(screen.all('dialog')).toHaveLength(1);
  expect(screen.focused()).toBe(opener);
});

it('plays only once on a development remount and shows the help in both languages', async () => {
  await start(true);
  for (const lang of ['en', 'fr'] as const) expect(screen.find('p', filmLabels[lang].manual)).toBeTruthy();
  await press('The Silence');
  expect(play).toHaveBeenCalledOnce();
  await key('Escape');
  expect(screen.focused()).toBe(button('The Silence'));
});

it('does not advertise a film belonging to someone else in Credits or the manual', async () => {
  signedIn = true;
  films.delete('silence');
  films.delete('industrialist');
  await start();
  await press('Crédits');
  expect(screen.all('.film-key')).toHaveLength(0);
  expect(screen.all('p').some(p => p.textContent === filmLabels.fr.manual)).toBe(false);
});

it('starts the politics film afresh when the reply arrives during a failed film', async () => {
  await start();
  await press('The Silence');
  await event(video(), 'error');
  expect(screen.find('alert').textContent).toBe('Film unavailable.');
  await press('Reply');
  expect(screen.all('alert')).toHaveLength(0);
  expect(video().getAttribute('src')).toBe('/film/industrialist-en.mp4');
  expect(play).toHaveBeenCalledTimes(2);
});
