/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @verifies docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.95, 14.145, 14.151 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 | docs/MANUAL_PLAN.md §10.125 */
import { act, useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { observedSky, weatherBulletin, worldSky } from '@atg/shared';
import { Codex } from '../codex/Codex';
import { HelpContext, type CodexTarget } from '../codex/help';
import { skyLabels } from '../i18n/skyLabels';
import { ACCOUNT_WATCH_MS, AppStateProvider, useAppState } from '../state';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { ChartWeather } from './WeatherBulletin';
import { SkyReading } from './SkyReading';
import { latestSky, skyPollMs } from './three/sky/skyClock';
import { useSkyFeed } from './useSkyFeed';

const planet = { id: 'public', name: 'Velix', climate: 'temperate' } as const;
const source = { ...planet, seed: 'private-114', artificial: false };
const clock = 4;
const forecast = '/planets/public/weather', current = '/galaxy/sky?bodyId=public';
type Lang = 'en' | 'fr';

function Station({ lang, viewer, ruins }: { lang: Lang; viewer: string; ruins: boolean }) {
  const [book, open] = useState<CodexTarget | null>(null);
  useSkyFeed(ruins ? { kind: 'ruins', bodyId: planet.id } : { kind: 'planet', planetId: planet.id }, viewer, clock);
  return (
    <HelpContext.Provider value={{ open, station: { current: null } }}>
      <SkyReading planet={{ ...planet, ruins }} scale={clock} lang={lang} />
      {book && <Codex initialSection={book.section} topic={book.topic} lang={lang} onClose={() => open(null)} />}
    </HelpContext.Provider>
  );
}
function Bridge({ lang, ruins }: { lang: Lang; ruins: boolean }) {
  const { me } = useAppState();
  return me && <Station key={me.player.id} viewer={me.player.id} lang={lang} ruins={ruins} />;
}

let screen: LiveScreen;
afterEach(async () => { await screen?.close(); });

async function cabin(ruins = false) {
  const account = { viewer: 'crew', owner: !ruins, available: true };
  screen = await mountScreen((lang) => <AppStateProvider><Bridge lang={lang} ruins={ruins} /></AppStateProvider>, ({ path }) => {
    const atMs = Date.now();
    if (path === '/me') return { body: {
      player: { id: account.viewer }, timeScale: clock, planets: account.owner ? [planet] : [],
    } };
    if (path === current) return { body: {
      atMs, skies: { public: observedSky(worldSky(source, atMs, clock)) },
    } };
    if (path === forecast && account.owner && account.available) return { body: weatherBulletin(source, atMs, clock) };
    return undefined;
  });
  return account;
}

async function key(key: string, shiftKey = false) {
  await act(async () => {
    const target = screen.focused();
    target.dispatchEvent({ type: 'keydown', key, shiftKey, target, bubbles: true, defaultPrevented: false });
  });
}
const requests = (path: string) => screen.requests.filter((r) => r.path === path).length;

it('opens the actual manual from the window and restores focus on each close', async () => {
  await cabin();
  const header = screen.find('button', /^Local hour /);
  expect(requests(current)).toBe(1);
  expect(requests(forecast)).toBe(0);
  await screen.press(header);
  expect(requests(forecast)).toBe(1);
  expect(screen.find('.sky-sun').textContent).toMatch(/2\s+h\s+24\s+min/);
  const help = screen.find('button', /^Codex/);
  expect(screen.focused()).toBe(help);
  await key('Tab', true);
  expect(screen.focused()).toBe(screen.find('.hw-window__glass'));
  await key('Tab');
  expect(screen.focused()).toBe(help);
  await screen.press(help);
  expect(screen.all('[role="dialog"]')).toHaveLength(2);
  expect(screen.focused()).toBe(screen.find('[data-passage="sky"]'));
  await key('Escape');
  expect(screen.focused()).toBe(help);
  expect(screen.all('[role="dialog"]')).toHaveLength(1);
  await screen.speak('fr');
  expect(screen.find('.sky-sun').textContent).toContain(skyLabels.fr.sunHours);
  await screen.press(screen.find('button', skyLabels.fr.close));
  expect(screen.focused()).toBe(header);
  await screen.wait(skyPollMs(clock) * 2);
  expect(requests(forecast)).toBe(1);
  await screen.press(header);
  expect(requests(forecast)).toBe(2);
  await key('Escape');
  expect(screen.focused()).toBe(header);
  expect(header.getAttribute('aria-expanded')).toBe('false');
  expect(screen.orders()).toEqual([]);
});

it('withdraws a private reading as soon as the account reports a lost title', async () => {
  const account = await cabin();
  await screen.press(screen.find('button', /^Local hour /));
  expect(screen.all('.sky-spells')).toHaveLength(1);
  account.owner = false;
  await screen.wait(ACCOUNT_WATCH_MS);
  expect(screen.all('.sky-spells').length).toBe(0);
  expect(screen.find('status').textContent).toBe(skyLabels.en.unavailable);
  account.viewer = 'successor';
  await screen.wait(ACCOUNT_WATCH_MS);
  expect(screen.all('[role="dialog"]')).toHaveLength(0);
});

it('stops both readings in a hidden tab and rechecks access before showing a forecast again', async () => {
  const account = await cabin();
  await screen.press(screen.find('button', /^Local hour /));
  const page = document as unknown as { hidden: boolean; dispatchEvent(e: object): void };
  const hide = async (hidden: boolean) => {
    await act(async () => {
      page.hidden = hidden;
      page.dispatchEvent({ type: 'visibilitychange', target: page, bubbles: false, defaultPrevented: false });
    });
    await screen.wait(0);
  };
  await hide(true);
  await screen.wait(skyPollMs(clock) * 3);
  expect(screen.all('.sky-spells').length).toBe(0);
  expect(requests(current)).toBe(1);
  expect(requests(forecast)).toBe(1);
  account.available = false;
  await hide(false);
  expect(requests(current)).toBe(2);
  expect(requests(forecast)).toBe(2);
  expect(screen.all('.sky-spells').length).toBe(0);
  expect(screen.find('status').textContent).toBe(skyLabels.en.unavailable);
});

it('shows no previous forecast during an error and asks again on the retry key', async () => {
  const account = await cabin();
  await screen.press(screen.find('button', /^Local hour /));
  account.available = false;
  await screen.wait(skyPollMs(clock));
  expect(screen.all('.sky-sun')).toHaveLength(0);
  expect(screen.find('status').textContent).toBe(skyLabels.en.unavailable);
  account.available = true;
  await screen.press(screen.find('button', skyLabels.en.retry));
  expect(screen.all('.sky-sun')).toHaveLength(1);
  expect(requests(forecast)).toBe(3);
});

it('gives an abandoned world only the current weather and the key to its passage', async () => {
  await cabin(true);
  await screen.press(screen.find('button', /^Local hour /));
  expect(screen.find('.sky-now').textContent).toContain(skyLabels.en.localHour);
  expect(screen.find('.sky-bulletin').textContent).toContain(skyLabels.en.presentOnly);
  expect(screen.all('[data-help="sky"]')).toHaveLength(1);
  expect(screen.all('.sky-sun')).toHaveLength(0);
  expect(latestSky(planet.id)).toBeDefined();
  await screen.wait(skyPollMs(clock) * 2);
  expect(requests(current)).toBe(3);
  expect(requests(forecast)).toBe(0);
});

it('opens only by chart permission and closes on a refused poll in the current language', async () => {
  let allowed = true;
  const world = { ...planet, weatherAccess: 'open' as const };
  screen = await mountScreen((lang) => (
    <AppStateProvider><ChartWeather world={world} lang={lang} /></AppStateProvider>
  ), ({ path }) => {
    if (path === '/me') return { body: { player: { id: 'guest' }, timeScale: clock, planets: [] } };
    if (path === forecast && allowed) return { body: weatherBulletin(source, Date.now(), clock) };
    return undefined;
  });
  expect(requests(forecast)).toBe(0);
  const button = screen.find('button', skyLabels.en.title);
  await screen.press(button);
  expect(screen.all('.sky-spells')).toHaveLength(1);
  await key('Escape');
  expect(screen.focused()).toBe(button);
  await screen.press(button);
  await screen.speak('fr');
  allowed = false;
  await screen.wait(skyPollMs(clock));
  expect(screen.all('.sky-bulletin')).toHaveLength(0);
  expect(screen.all('button')).toHaveLength(0);
  expect(screen.find('status').textContent).toContain('bulletin');
});

it('explains level one, stays silent for plain sight and drops an open forecast on chart refresh', async () => {
  let weatherAccess: 'open' | 'upgrade' | undefined;
  screen = await mountScreen((lang) => (
    <AppStateProvider><ChartWeather world={{ ...planet, weatherAccess }} lang={lang} /></AppStateProvider>
  ), ({ path }) => {
    if (path === '/me') return { body: { player: { id: 'guest' }, timeScale: clock, planets: [] } };
    if (path === forecast) return { body: weatherBulletin(source, Date.now(), clock) };
    return undefined;
  });
  expect(screen.all('button')).toHaveLength(0);
  expect(screen.all('.gx-note')).toHaveLength(0);
  weatherAccess = 'upgrade';
  await screen.speak('fr');
  expect(screen.find('.gx-note').textContent).toContain('niveau 2');
  expect(screen.all('button')).toHaveLength(0);
  expect(requests(forecast)).toBe(0);
  weatherAccess = 'open';
  await screen.speak('en');
  await screen.press(screen.find('button', skyLabels.en.title));
  expect(screen.all('.sky-spells')).toHaveLength(1);
  weatherAccess = undefined;
  await screen.speak('fr');
  expect(screen.find('status').textContent).toBe(skyLabels.fr.lost);
  expect(screen.all('.sky-bulletin')).toHaveLength(0);
  await screen.wait(skyPollMs(clock));
  expect(requests(forecast)).toBe(1);
});
