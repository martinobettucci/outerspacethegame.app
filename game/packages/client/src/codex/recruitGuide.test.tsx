/** @spec docs/BACKLOG.md#O1-113 | docs/MANUAL_PLAN.md §10.178 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/MANUAL_PLAN.md §10.178 | docs/DESIGN_GUIDE.md §11.4 */
/** @verifies docs/BACKLOG.md#O1-115 | docs/MANUAL_PLAN.md §10.182 */
/** The recruitment passage of the Codex: its order, its figures, its example of the moment. */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import * as shared from '@atg/shared';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { podList } from '../testkit/pods';
import { ExchangeCodexSection } from './exchange';
import { podExample, RecruitGuide } from './recruitGuide';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ');

describe('the example of the moment', () => {
  const prices = podList({ prices: { ore: 78, carbon: 12, silicon: 5, water: 40 } }).prices;

  it('takes the dearest and the cheapest of the basic materials', () => {
    const basics = shared.BASIC_RESOURCES.map((good) => prices[good]);
    const found = podExample(prices)!;
    expect(found.dear.price).toBe(Math.max(...basics));
    expect(found.cheap.price).toBe(Math.min(...basics));
  });

  it('never names a good outside the basic materials', () => {
    const secret = shared.ALL_RESOURCE_IDS.find((good) =>
      !(shared.BASIC_RESOURCES as readonly string[]).includes(good))!;
    const found = podExample({ ...prices, [secret]: 999 })!;
    expect(found.dear.good).not.toBe(secret);
    expect(found.cheap.good).not.toBe(secret);
  });
});

describe('the recruitment passage', () => {
  let screen: LiveScreen | undefined;
  afterEach(() => screen?.close());

  const passage = (lang: 'en' | 'fr') => {
    const words = (lang === 'fr' ? codexFr : codexEn).exchange.recruit;
    return { words, order: [words.what, words.tiles, words.why, words.counts, words.cap(shared.POD_DAILY_CAP),
      words.closed] };
  };

  it('follows the order of the manual, the formula last', () => {
    const html = renderToStaticMarkup(<ExchangeCodexSection.Body />);
    const part = html.split('data-passage="recruit"')[1]!.split('data-passage="specialities"')[0]!;
    const text = plain(part.replace(/&#x27;/g, '’'));
    const { words, order } = passage('en');
    const places = order.map((line) => text.indexOf(plain(line.replace(/'/g, '’'))));
    expect(places.every((at) => at >= 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(text.indexOf(codexEn.exchange.facts.podRule)).toBeGreaterThan(places.at(-1)!);
    expect(words.why).toBe('The more of a good the galaxy holds, the more of it a pod costs. Pay with what is rare.');
  });

  it('draws the five chances from the rules', () => {
    const html = plain(renderToStaticMarkup(<RecruitGuide />));
    const whole = shared.POD_RARITY_TABLE.reduce((sum, row) => sum + row.weight, 0);
    for (const { weight } of shared.POD_RARITY_TABLE) {
      expect(html).toContain(`${Math.round((1000 * weight) / whole) / 10}%`);
    }
  });

  it.each([
    ['en', 'No recruiting under seal'], ['fr', 'Aucun recrutement sous scellés'],
  ] as const)('says what to do when a world is under seal (%s)', async (lang, start) => {
    screen = await mountScreen(<RecruitGuide />, () => undefined, lang);
    await screen.wait(0);
    expect(screen.all('li').map((item) => plain(item.textContent))
      .filter((item) => item.startsWith(start))).toHaveLength(1);
  });

  it('reads the age, the binding and the minute of grace from the rules', () => {
    const html = plain(renderToStaticMarkup(<RecruitGuide />));
    expect(html).toContain(String(shared.POD_MIN_ACCOUNT_AGE_DAYS));
    expect(html).toContain(String(shared.POD_NPC_ACCOUNT_BIND_DAYS));
    expect(html).toContain(codexEn.exchange.recruit.grace(shared.POD_COUNT_GRACE_MS / 60_000));
  });

  it.each(['en', 'fr'] as const)('works its example from the prices served now (%s)', async (lang) => {
    const served = { prices: { ore: 78, silicon: 5 } };
    screen = await mountScreen(<RecruitGuide />, (request) =>
      request.path === '/pods/prices' ? { body: podList(served) } : undefined, lang);
    await screen.wait(0);
    const text = plain(screen.all('.ls-book-pod-example')[0]!.textContent);
    expect(text).toContain('78 T');
    expect(text).toContain('5 T');
    expect(text).toContain(lang === 'fr' ? 'En ce moment' : 'Right now');
  });

  it('says nothing of prices when none can be read', async () => {
    screen = await mountScreen(<RecruitGuide />, () => ({ status: 409, body: { error: 'not_available' } }));
    await screen.wait(0);
    expect(screen.all('.ls-book-pod-example')).toHaveLength(0);
  });
});
