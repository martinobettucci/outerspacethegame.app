/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 | docs/DESIGN_SYSTEM_APP.md §14.131 | docs/MANUAL_PLAN.md §10.113 */
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { thirdParty } from 'virtual:third-party';
import { afterEach, describe, expect, it } from 'vitest';
import { codexEn } from '../codex/strings';
import { codexFr } from '../codex/stringsFr';
import { creditsLabels } from '../i18n/creditsLabels';
import { mountScreen, type Found, type LiveScreen } from '../testkit/liveScreen';
import { CreditsKey } from './CreditsKey';
import { CreditsSheet } from './CreditsSheet';

describe('what the credits say', () => {
  it.each(['en', 'fr'] as const)('names the game, its owner, the AI and each package (%s)', (lang) => {
    const words = creditsLabels[lang];
    const html = renderToStaticMarkup(<CreditsSheet lang={lang} />);
    for (const text of [words.game, words.aiHeading, words.voices, words.fonts, words.libraries])
      expect(html).toContain(text);
    expect(html).toContain('P2Enjoy SAS');
    for (const p of thirdParty) expect(html).toContain(`<strong>${p.name}</strong>`);
    expect(html.match(/<details>/g)).toHaveLength(thirdParty.length);
    expect(html).not.toMatch(/mailto:|[\w.+-]+@[\w-]+\.[a-z]{2,}/);
  });

  it('has the sentence about the voices in the Audio chapter of the Codex', () => {
    expect(codexEn.audio.voices).toContain('artificial intelligence');
    expect(codexFr.audio.voices).toContain('intelligence artificielle');
  });
});

describe('the credits window', () => {
  let screen: LiveScreen | undefined;
  afterEach(async () => {
    await screen?.close();
    screen = undefined;
  });

  const escape = (target: Found) =>
    act(async () => {
      target.dispatchEvent({ type: 'keydown', key: 'Escape', target, bubbles: true, defaultPrevented: false });
    });

  it('opens from its key and gives the focus back on Escape and on Close', async () => {
    screen = await mountScreen((lang) => <CreditsKey lang={lang} />);
    const key = screen.find('button', 'Credits');
    expect(screen.all('dialog')).toHaveLength(0);

    await screen.press(key);
    expect(screen.all('dialog')).toHaveLength(1);
    expect(screen.focused()).toBe(screen.find('button', 'Close credits'));
    await escape(screen.focused());
    expect(screen.all('dialog')).toHaveLength(0);
    expect(screen.focused()).toBe(key);

    await screen.press(key);
    await screen.press(screen.find('button', 'Close credits'));
    expect(screen.all('dialog')).toHaveLength(0);
    expect(screen.focused()).toBe(key);
  });

  it('changes language while open', async () => {
    screen = await mountScreen((lang) => <CreditsKey lang={lang} />);
    await screen.press(screen.find('button', 'Credits'));
    await screen.speak('fr');
    expect(screen.find('button', 'Fermer les crédits')).toBeTruthy();
    expect(screen.all('dialog')[0]!.textContent).toContain(creditsLabels.fr.voices);
  });
});
