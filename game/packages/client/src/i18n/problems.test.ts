/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { languageHeader, replyLanguage, problemText, readProblem } from './problems';
import { call } from '../api';
import { bourseApi, Refusal } from '../bourse/api';
import { describeError } from '../bourse/refusals';
import { refusalDetail, refusals } from '@atg/shared';

vi.mock('../audio/orders', () => ({ acknowledge: vi.fn() }));
vi.mock('../audio/effects', () => ({ orderCue: () => undefined, sound: vi.fn() }));
afterEach(() => vi.unstubAllGlobals());

const setBridge = (lang: string) => vi.stubGlobal('document', { documentElement: { lang } });
describe('Order delivery on a bilingual bridge', () => {
  it('the explicit bridge setting overrides the browser and does not become process state', () => {
    vi.stubGlobal('navigator', { language: 'fr-FR' });
    expect(replyLanguage()).toBe('en');
    expect(languageHeader()).toEqual({});
    setBridge('fr');
    expect(languageHeader()).toEqual({ 'X-ATG-Language': 'fr' });
    setBridge('en');
    expect(languageHeader()).toEqual({});
  });
  it.each([0, 408, 500, 502, 503, 504])(
    'uncertain response %i carries no invented outcome or internal details',
    (status) => {
      for (const language of ['en', 'fr'] as const) {
        const result = readProblem(
          status,
          { error: 'internal_error', message: 'untrusted stack' },
          language,
          language,
          true,
        );
        expect(result.message).toMatch(language === 'fr' ? /Ordre non confirmé/ : /Order unconfirmed/);
        expect(result.message).not.toContain('untrusted');
        expect(problemText(result, language, false)).toMatch(
          language === 'fr' ? /Connexion/ : /connection/,
        );
      }
    },
  );
  it.each([
    [401, 'Session'],
    [403, 'Accès refusé'],
    [404, 'Aucun relevé'],
    [400, 'Vérifiez'],
    [429, 'Trop de demandes'],
    [409, 'Ordre refusé'],
  ] as const)('supplies a safe fallback at %i', (status, label) => {
    expect(readProblem(status, null, null, 'fr', false).message).toContain(label);
  });
  it('uses the specific public refusal with amounts and preserves the machine code', async () => {
    setBridge('fr');
    const message = 'Stock insuffisant · Eau (7,05/9 T).';
    const send = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ message, error: 'insufficient_resources' }), {
          status: 409,
          headers: { 'Content-Language': 'fr' },
        }),
      );
    vi.stubGlobal('fetch', send);
    await expect(call('POST', '/example', { amount: 9 }, 'pilot')).rejects.toEqual({
      error: 'insufficient_resources',
      message,
      status: 409,
      language: 'fr',
    });
    expect(send).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith(
      '/api/example',
      expect.objectContaining({
        body: '{"amount":9}',
        credentials: 'include',
        headers: { 'x-atg-viewer': 'pilot', 'content-type': 'application/json', 'X-ATG-Language': 'fr' },
      }),
    );
  });
  it('makes a single request if the confirmation is lost', async () => {
    setBridge('fr');
    const send = vi.fn().mockRejectedValue(new Error('private network detail'));
    vi.stubGlobal('fetch', send);
    await expect(call('POST', '/example', { amount: 1 })).rejects.toMatchObject({
      status: 0,
      error: 'unavailable',
      message: expect.stringMatching(/Ordre non confirmé/),
    });
    expect(send).toHaveBeenCalledOnce();
  });
  it('does not retry or report success for a truncated acknowledgement', async () => {
    const send = vi.fn().mockResolvedValue(new Response('{', { status: 200 }));
    vi.stubGlobal('fetch', send);
    await expect(call('PATCH', '/example', {})).rejects.toMatchObject({
      message: expect.stringMatching(/Order unconfirmed/),
    });
    expect(send).toHaveBeenCalledOnce();
  });
  it('drops stale text when the owner has switched language before delivery', async () => {
    setBridge('fr');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        setBridge('en');
        return new Response(
          JSON.stringify({ message: 'Pas de ressources.', error: 'insufficient_resources' }),
          { status: 409, headers: { 'Content-Language': 'fr' } },
        );
      }),
    );
    await expect(call('POST', '/example')).rejects.toMatchObject({
      message: expect.stringMatching(/Insufficient resources/),
      language: 'en',
    });
    const prior = readProblem(
      409,
      { error: 'insufficient_resources', message: 'Old server response' },
      null,
      'fr',
      true,
    );
    expect(prior.message).toMatch(/Ressources insuffisantes/);
  });
  it('delivers marked French explanations but keeps a missing exchange indistinguishable from a hidden one', async () => {
    setBridge('fr');
    const message = 'Retirez d’abord cette offre.';
    const send = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: 'not_available', message }), {
          status: 409,
          headers: { 'Content-Language': 'fr' },
        }),
    );
    vi.stubGlobal('fetch', send);
    const bridge = bourseApi('viewer');
    const received = await bridge.desk(new AbortController().signal).catch((err) => err);
    expect(received).toBeInstanceOf(Refusal);
    expect(describeError(received, 'fr')).toBe(message);
    expect(describeError(received, 'en')).not.toContain(message);
    send.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'not_found', message: 'hidden name' }), {
        status: 404,
        headers: { 'Content-Language': 'fr' },
      }),
    );
    const absent = await bridge.desk(new AbortController().signal).catch((err) => err);
    expect(describeError(absent, 'fr')).not.toMatch(/hidden name/);
    expect(absent.message).toBe('');
  });
});

describe('A refusal written from its key and arguments', () => {
  const short = refusals.notices.missingStock('water', 7.05, 9);
  const body = { error: 'insufficient_resources', message: short.en, detail: { ...refusalDetail(short), en: short.en } };
  it('keeps the names and quantities in the other language, whichever language the reply came in', () => {
    for (const received of ['en', 'fr'] as const) {
      const kept = readProblem(409, { ...body, message: short[received] }, received, received, true);
      expect(kept.message).toBe(short[received]);
      expect(problemText(kept, 'fr')).toBe(short.fr);
      expect(problemText(kept, 'en')).toBe(short.en);
    }
    expect(short.fr).toContain('7,05/9');
  });
  it('falls back to the sentence of the server, then to the general reason, for an unknown key', () => {
    const later = { ...body, detail: { key: 'notices.notWrittenYet', args: [3], en: 'Three more.' }, message: 'Three more.' };
    const kept = readProblem(409, later, 'en', 'en', true);
    expect(problemText(kept, 'en')).toBe('Three more.');
    expect(problemText(kept, 'fr')).toBe('Ressources insuffisantes. Vérifiez le stock disponible.');
  });
  it.each([
    ['missing argument', { key: 'notices.missingStock', args: ['water'] }],
    ['extra argument', { key: 'validation.combat', args: [1] }],
    ['inherited name', { key: 'notices.constructor' }],
    ['no key', { args: [] }],
    ['a list', []],
  ])('never writes a wrong sentence: %s', (_case, detail) => {
    const kept = readProblem(409, { error: 'not_available', message: 'As sent.', detail }, 'en', 'en', true);
    expect(problemText(kept, 'en')).toBe('As sent.');
    expect(problemText(kept, 'fr')).toBe('Cet ordre est indisponible. Vérifiez les conditions actuelles.');
  });
  it.each([500, 0])('an uncertain outcome (%i) stays uncertain, even with a detail', (status) => {
    expect(readProblem(status, body, 'en', 'en', true).message).toMatch(/Order unconfirmed/);
  });
});
