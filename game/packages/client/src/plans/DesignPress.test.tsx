/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  createOrder,
  describeNotice,
  DesignPress,
  fingerprintDesign,
  formatHours,
  formatTons,
  matchOrder,
  placeOrder,
  pressReducer,
  ReviewPanel,
} from './DesignPress';
import type { PressDesign, PressLocale, PressState } from './DesignPress';

const mine: PressDesign = {
  key: 'mine',
  label: 'Mine',
  image: '/art/mine.webp',
  materials: [
    { key: 'steel', label: 'Steel', tons: 3.25 },
    { key: 'glass', label: 'Glass', tons: 1 },
  ],
  hours: 12.5,
};

const farm: PressDesign = {
  key: 'farm',
  label: 'Farm',
  image: '/art/farm.webp',
  materials: [],
  hours: 1,
};

const designs: readonly PressDesign[] = [mine, farm];
const slowerMine: PressDesign = { ...mine, hours: 13 };
const order = createOrder(mine);

const idle: PressState = { phase: 'idle' };
const reviewing: PressState = { phase: 'review', order };
const sending: PressState = { phase: 'sending', order };
const accepted: PressState = { phase: 'accepted', order };
const rejected: PressState = { phase: 'rejected', order };

const noop = () => undefined;

/** Intl separators vary between ICU releases; compare with plain spaces. */
const plain = (text: string) => text.replace(/\s/g, ' ');

const renderPress = (
  offered: readonly PressDesign[],
  locale: PressLocale = 'en',
  onPrint: (key: string) => Promise<void> = () => Promise.resolve(),
) =>
  plain(
    renderToStaticMarkup(
      <DesignPress
        locale={locale}
        designs={offered}
        onPrint={onPrint}
        stage={<canvas data-stage="scanner" />}
      />,
    ),
  );

const renderReview = (offered: readonly PressDesign[], isSending = false) =>
  plain(
    renderToStaticMarkup(
      <ReviewPanel
        locale="en"
        order={order}
        designs={offered}
        sending={isSending}
        onConfirm={noop}
        onReviewAgain={noop}
        onCancel={noop}
      />,
    ),
  );

describe('formatting', () => {
  it('gives a duration to the tenth of an hour', () => {
    expect(plain(formatHours(12.5, 'en'))).toBe('12.5 game hours');
    expect(plain(formatHours(1234.125, 'fr'))).toBe('1 234,1 heures de jeu');
    // 6 hours of work with a crew that gives 86 %.
    expect(plain(formatHours(6 / 0.86, 'en'))).toBe('7 game hours');
    expect(plain(formatHours(1.04, 'en'))).toBe('1 game hour');
  });

  it('keeps exact amounts and localises them', () => {
    expect(plain(formatTons(0.005, 'en'))).toBe('0.005 T');
  });

  it('drops binary floating point noise', () => {
    expect(plain(formatTons(0.1 + 0.2, 'en'))).toBe('0.3 T');
  });

  it('follows the plural rules of each language', () => {
    expect(plain(formatHours(1, 'en'))).toBe('1 game hour');
    expect(plain(formatHours(1.5, 'en'))).toBe('1.5 game hours');
    expect(plain(formatHours(1.5, 'fr'))).toBe('1,5 heure de jeu');
    expect(plain(formatHours(2, 'fr'))).toBe('2 heures de jeu');
  });
});

describe('order fingerprint', () => {
  it('ignores labels, artwork and material order', () => {
    const refreshed: PressDesign = {
      ...mine,
      label: 'Mine (FR)',
      image: '/art/mine-v2.webp',
      materials: [...mine.materials].reverse(),
    };
    expect(fingerprintDesign(refreshed)).toBe(fingerprintDesign(mine));
    expect(matchOrder(order, [farm, refreshed])).toBe(refreshed);
  });

  it('changes with the time, a quantity, or the recipe contents', () => {
    const variants: readonly PressDesign[] = [
      slowerMine,
      { ...mine, materials: mine.materials.map((entry) => ({ ...entry, tons: entry.tons + 1 })) },
      { ...mine, materials: mine.materials.slice(1) },
    ];
    for (const variant of variants) {
      expect(matchOrder(order, [variant])).toBeUndefined();
    }
  });

  it('does not match when the plan is withdrawn', () => {
    expect(matchOrder(order, [farm])).toBeUndefined();
  });
});

describe('pressReducer', () => {
  it('requires a review before sending', () => {
    expect(pressReducer(idle, { type: 'send' })).toBe(idle);
    expect(pressReducer(accepted, { type: 'send' })).toBe(accepted);
    expect(pressReducer(idle, { type: 'review', order })).toEqual(reviewing);
    expect(pressReducer(reviewing, { type: 'send' })).toEqual(sending);
  });

  it('returns to idle on cancel', () => {
    expect(pressReducer(reviewing, { type: 'reset' })).toEqual(idle);
  });

  it('ignores every action but the outcome while an order is in flight', () => {
    expect(pressReducer(sending, { type: 'send' })).toBe(sending);
    expect(pressReducer(sending, { type: 'reset' })).toBe(sending);
    expect(pressReducer(sending, { type: 'review', order: createOrder(farm) })).toBe(sending);
    expect(pressReducer(sending, { type: 'settle', outcome: 'accepted' })).toEqual(accepted);
    expect(pressReducer(sending, { type: 'settle', outcome: 'rejected' })).toEqual(rejected);
  });

  it('ignores an outcome nobody is waiting for', () => {
    expect(pressReducer(idle, { type: 'settle', outcome: 'accepted' })).toBe(idle);
    expect(pressReducer(reviewing, { type: 'settle', outcome: 'rejected' })).toBe(reviewing);
  });
});

describe('placeOrder', () => {
  it('sends the key once and reports acceptance', async () => {
    const calls: string[] = [];
    const outcome = await placeOrder('mine', (key) => {
      calls.push(key);
      return Promise.resolve();
    });
    expect(outcome).toBe('accepted');
    expect(calls).toEqual(['mine']);
  });

  it('reduces rejections and synchronous throws to a bare outcome', async () => {
    const secret = new Error('SECRET backend detail');
    expect(await placeOrder('mine', () => Promise.reject(secret))).toBe('rejected');
    expect(
      await placeOrder('mine', () => {
        throw secret;
      }),
    ).toBe('rejected');
  });
});

describe('describeNotice', () => {
  it('stays silent when idle or when the review is current', () => {
    const silent = { status: '', alert: '' };
    expect(describeNotice(idle, designs, 'en')).toEqual(silent);
    expect(describeNotice(reviewing, designs, 'en')).toEqual(silent);
  });

  it('warns when the reviewed terms changed or disappeared', () => {
    for (const offered of [[slowerMine], [farm], []]) {
      const notice = describeNotice(reviewing, offered, 'en');
      expect(notice.alert).toContain('Nothing was ordered');
      expect(notice.status).toBe('');
    }
  });

  it('reports an accepted job as pending, not finished', () => {
    const english = describeNotice(accepted, designs, 'en');
    expect(english.status).toContain('Fabrication is pending');
    expect(english.alert).toBe('');
    expect(describeNotice(accepted, designs, 'fr').status).toContain('Fabrication en attente');
  });

  it('reports a refusal as an alert, separate from acceptance', () => {
    const notice = describeNotice(rejected, designs, 'en');
    expect(notice.alert).toContain('Order not accepted: Mine');
    expect(notice.status).toBe('');
  });

  it('uses the current label, or the reviewed one once the plan is gone', () => {
    const renamed: PressDesign = { ...mine, label: 'Extracteur' };
    expect(describeNotice(accepted, [renamed], 'fr').status).toContain('Extracteur');
    expect(describeNotice(accepted, [], 'fr').status).toContain('Mine');
  });
});

describe('DesignPress markup', () => {
  it('shows the first plan with its stage, image, time and recipe', () => {
    const html = renderPress(designs);
    expect(html).toMatch(/<option[^>]*value="mine"[^>]*selected/);
    expect(html).toContain('data-stage="scanner"');
    expect(html).toContain('src="/art/mine.webp"');
    expect(html).not.toContain('/art/farm.webp');
    expect(html).toContain('12.5 game hours');
    expect(html).toContain('3.25 T');
    expect(html).toContain('A single copy teaches the design where eligible.');
    expect(html).toContain('Placing the building costs extra.');
  });

  it('labels the native select and mounts both live regions', () => {
    const html = renderPress(designs);
    const labelTarget = /<label for="([^"]+)">Building plan<\/label>/.exec(html)?.[1];
    expect(labelTarget).toBeDefined();
    expect(html).toContain(`<select id="${labelTarget ?? ''}"`);
    expect(html).toContain('role="status"');
    expect(html).toContain('role="alert"');
  });

  it('offers only the review step at first and never prints on render', () => {
    const calls: string[] = [];
    const html = renderPress(designs, 'en', (key) => {
      calls.push(key);
      return Promise.resolve();
    });
    expect(html).toContain('Review print');
    expect(html).not.toContain('Print one plan');
    expect(calls).toEqual([]);
  });

  it('renders French copy and declares its language', () => {
    const html = renderPress(designs, 'fr');
    expect(html).toContain('lang="fr"');
    expect(html).toContain('Plan de bâtiment');
    expect(html).toContain('12,5 heures de jeu');
    expect(html).toContain('Vérifier l’impression');
  });

  it('handles a plan without materials', () => {
    expect(renderPress([farm])).toContain('No materials required.');
  });

  it('keeps the stage and disables review when no plan is offered', () => {
    const html = renderPress([]);
    expect(html).toContain('No plan can be printed here right now.');
    expect(html).toContain('data-stage="scanner"');
    expect(html).toMatch(/<select[^>]*disabled/);
    expect(html).toMatch(/<button[^>]*aria-disabled="true"[^>]*>Review print/);
    expect(html).not.toContain('<img');
  });
});

describe('ReviewPanel markup', () => {
  it('restates the order and offers print and cancel', () => {
    const html = renderReview(designs);
    expect(html).toContain('1 plan: Mine');
    expect(html).toContain('12.5 game hours');
    expect(html).toContain('Steel 3.25 T, Glass 1 T');
    expect(html).toMatch(/<button[^>]*aria-disabled="false"[^>]*>Print one plan/);
    expect(html).toMatch(/<button[^>]*aria-disabled="false"[^>]*>Cancel/);
  });

  it('replaces print with a new review when the terms changed', () => {
    const html = renderReview([slowerMine]);
    expect(html).not.toContain('Print one plan');
    expect(html).toMatch(/<button[^>]*aria-disabled="false"[^>]*>Review again/);
  });

  it('blocks a new review when the plan was withdrawn', () => {
    expect(renderReview([farm])).toMatch(/<button[^>]*aria-disabled="true"[^>]*>Review again/);
  });

  it('locks both actions and keeps the sent terms while sending', () => {
    const html = renderReview([slowerMine], true);
    expect(html).toContain('12.5 game hours');
    expect(html).toMatch(/<button[^>]*aria-disabled="true"[^>]*>Print one plan/);
    expect(html).toMatch(/<button[^>]*aria-disabled="true"[^>]*>Cancel/);
  });
});
