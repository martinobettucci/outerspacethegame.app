/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 */
/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AgreementReceipt } from './AgreementReceipt';
import type { AgreementReceiptProps } from './AgreementReceipt';

const NBSP = '\u00a0';
const NNBSP = '\u202f';
const MINUS = '\u2212';

const defaults: AgreementReceiptProps = {
  lang: 'en',
  action: 'write',
  kind: 'call',
  place: 'Kepler Yard',
  base: 'Ice',
  quote: 'Iron',
  mT: 12_500,
  quoteMt: 8_000,
  premium: { resource: 'Helium', mT: 750 },
  expiresAt: '2026-12-24T10:05:00Z',
  dueAt: '2026-12-27T18:30:00Z',
  lock: { resource: 'Ice', principalMt: 12_500, bondMt: 1_250 },
  receive: { resource: 'Helium', grossMt: 750, feeMt: 15 },
  pending: false,
};

const render = (overrides: Partial<AgreementReceiptProps> = {}): string =>
  renderToStaticMarkup(<AgreementReceipt {...defaults} {...overrides} />);

/** Visible text. Only ordinary spaces are collapsed, so NBSP stays testable. */
const plain = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/ +/g, ' ')
    .trim();

/** Text of one description-list row, label included. */
const row = (html: string, label: string): string => {
  const start = html.indexOf(`>${label}</dt>`);
  expect(start, `row "${label}" is missing`).toBeGreaterThan(-1);
  return plain(html.slice(start + 1, html.indexOf('</dd>', start)));
};

const warning = (html: string): string => {
  const start = html.indexOf('<div class="agreement-receipt__warning">');
  expect(start, 'warning is missing').toBeGreaterThan(-1);
  return plain(html.slice(start, html.indexOf('</div>', start)));
};

const count = (text: string, part: string): number => text.split(part).length - 1;

const LANGS = ['en', 'fr'] as const;
const ACTIONS = ['write', 'buy', 'exercise', 'resell', 'cancel'] as const;
const KINDS = ['call', 'put'] as const;

const matrix = LANGS.flatMap((lang) =>
  ACTIONS.flatMap((action) =>
    KINDS.flatMap((kind) => [true, false].map((resale) => ({ lang, action, kind, resale }))),
  ),
);

describe('AgreementReceipt structure', () => {
  it.each(matrix)('$lang $action $kind resale=$resale is complete', (variant) => {
    for (const html of [
      render(variant),
      render({
        ...variant,
        expiresAt: null,
        dueAt: null,
        lock: null,
        receive: null,
        protection: null,
      }),
    ]) {
      const text = plain(html);
      expect(html).not.toMatch(/<(button|input|select|textarea|a|dialog|form)\b/);
      expect(html).not.toContain('role="dialog"');
      expect(count(html, 'class="agreement-receipt__warning"')).toBe(1);
      expect(text).not.toMatch(/\b(undefined|null|NaN)\b|\[object|\{[a-z]+\}/);
    }
  });

  it('names its region with the visible title', () => {
    const html = render();
    const id = /aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}">Write a supply agreement</h3>`);
  });

  it('keeps the embossed bars decorative and stable across steps', () => {
    const bars = (html: string) => html.match(/agreement-receipt__bar--\d/g);
    expect(render()).toContain('class="agreement-receipt__bars" aria-hidden="true"');
    expect(bars(render())).toHaveLength(32);
    expect(bars(render({ action: 'exercise' }))).toEqual(bars(render()));
    expect(bars(render({ mT: 12_501 }))).not.toEqual(bars(render()));
  });

  it('announces the sending state in a live region', () => {
    const idle = render();
    const pending = render({ pending: true });
    expect(idle).toContain('role="status">Waiting for my confirmation.');
    expect(idle).toContain('data-pending="false"');
    expect(pending).toContain('role="status">Sending. Nothing is confirmed yet.');
    expect(pending).toContain('data-pending="true"');
    for (const [lang, text] of [
      ['fr', 'Instruction enregistrée.'],
      ['en', 'Instruction recorded.'],
    ] as const) {
      const confirmed = render({ lang, recorded: true });
      expect(confirmed).toContain('role="status">' + text);
      expect(confirmed).not.toMatch(/Waiting for my confirmation|En attente de ma confirmation/);
    }
  });
});

describe('exchange direction', () => {
  const ice = `12.5${NBSP}T Ice`;
  const iron = `8${NBSP}T Iron`;
  const fee = 'before any fee';

  it('gives the call writer the base to hand over', () => {
    const html = render({ action: 'write', kind: 'call' });
    expect(row(html, 'If used, I hand over')).toBe(`If used, I hand over ${ice}`);
    expect(row(html, 'If used, I get')).toBe(`If used, I get ${iron} ${fee}`);
  });

  it('gives the put writer the quote to hand over', () => {
    const html = render({ action: 'write', kind: 'put' });
    expect(row(html, 'If used, I hand over')).toBe(`If used, I hand over ${iron}`);
    expect(row(html, 'If used, I get')).toBe(`If used, I get ${ice} ${fee}`);
  });

  it('puts the holder on the opposite side of the writer', () => {
    const call = render({ action: 'exercise', kind: 'call' });
    expect(row(call, 'I hand over')).toBe(`I hand over ${iron}`);
    expect(row(call, 'I get')).toBe(`I get ${ice} ${fee}`);

    const put = render({ action: 'exercise', kind: 'put' });
    expect(row(put, 'I hand over')).toBe(`I hand over ${ice}`);
    expect(row(put, 'I get')).toBe(`I get ${iron} ${fee}`);
  });
});

describe('quantities', () => {
  it('adds the bond to the goods set aside', () => {
    const html = render();
    expect(row(html, 'Goods')).toBe(`Goods 12.5${NBSP}T`);
    expect(row(html, 'Bond')).toBe(`Bond +${NBSP}1.25${NBSP}T`);
    expect(row(html, 'Total set aside')).toBe(`Total set aside 13.75${NBSP}T`);
  });

  it('subtracts the fee from the gain', () => {
    const html = render();
    expect(row(html, 'Before fee')).toBe(`Before fee 0.75${NBSP}T`);
    expect(row(html, 'Fee')).toBe(`Fee ${MINUS}${NBSP}0.015${NBSP}T`);
    expect(row(html, 'Net for me')).toBe(`Net for me 0.735${NBSP}T`);
    expect(plain(html)).toContain('Only if a player buys the agreement.');
  });

  it('prints zero, the smallest unit and grouped thousands', () => {
    const premium = (mT: number) => row(render({ premium: { resource: 'Helium', mT } }), 'Premium I ask');
    expect(premium(0)).toBe(`Premium I ask 0${NBSP}T Helium`);
    expect(premium(1)).toBe(`Premium I ask 0.001${NBSP}T Helium`);
    expect(premium(1_000)).toBe(`Premium I ask 1${NBSP}T Helium`);
    expect(premium(1_234_567_890)).toBe(`Premium I ask 1,234,567.89${NBSP}T Helium`);
  });

  it('stays exact beyond the safe integer range', () => {
    const max = Number.MAX_SAFE_INTEGER;
    const html = render({ lock: { resource: 'Ice', principalMt: max, bondMt: max } });
    expect(row(html, 'Goods')).toBe(`Goods 9,007,199,254,740.991${NBSP}T`);
    expect(row(html, 'Total set aside')).toBe(`Total set aside 18,014,398,509,481.982${NBSP}T`);
    expect(html).toContain('agreement-receipt__amount--long');
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 0.5, 1e21])('refuses to guess for %s', (value) => {
    const html = render({
      mT: value,
      lock: { resource: 'Ice', principalMt: value, bondMt: 10 },
    });
    expect(row(html, 'If used, I hand over')).toBe('If used, I hand over Unreadable quantity Ice');
    expect(row(html, 'Total set aside')).toBe('Total set aside Cannot be worked out');
  });

  it('does not print a net gain when the fee exceeds the amount', () => {
    const html = render({ receive: { resource: 'Helium', grossMt: 10, feeMt: 11 } });
    expect(row(html, 'Net for me')).toBe('Net for me Cannot be worked out');
  });
});

describe('deadlines', () => {
  it('prints expiry and transport separately, in UTC', () => {
    const html = render();
    expect(row(html, 'Agreement expires')).toBe(
      `Agreement expires 24 Dec 2026, 10:05${NBSP}UTC Last moment to use it.`,
    );
    expect(row(html, 'Transport deadline')).toBe(
      `Transport deadline 27 Dec 2026, 18:30${NBSP}UTC Latest arrival of the goods.`,
    );
    expect(html).toMatch(/datetime="2026-12-24T10:05:00\.000Z"/i);
  });

  it('converts an offset to UTC, across midnight', () => {
    const html = render({ expiresAt: '2026-12-24T23:30:00.123456-02:00' });
    expect(row(html, 'Agreement expires')).toContain(`25 Dec 2026, 01:30${NBSP}UTC`);
  });

  it.each(['', 'tomorrow', '2026-12-24T10:00:00', '2026-02-30T10:00:00Z', '2026-13-01T10:00:00Z'])(
    'does not interpret %j',
    (expiresAt) => {
      const html = render({ expiresAt });
      expect(row(html, 'Agreement expires')).toBe('Agreement expires Unreadable date');
    },
  );

  it('states when a deadline is missing', () => {
    const html = render({ expiresAt: null, dueAt: null });
    expect(row(html, 'Agreement expires')).toBe('Agreement expires No expiry listed');
    expect(row(html, 'Transport deadline')).toBe('Transport deadline Not set at this step');
    expect(html).not.toContain('<time');
  });
});

describe('loss warning', () => {
  it('names the bond when there is one', () => {
    for (const action of ['write', 'exercise'] as const) {
      expect(warning(render({ action }))).toContain(
        `I could lose all or part of the bond: 1.25${NBSP}T ( Ice )`,
      );
    }
  });

  it('still warns about a bond whose quantity is unreadable', () => {
    const lock = { resource: 'Ice', principalMt: 12_500, bondMt: Number.NaN };
    expect(warning(render({ lock }))).toContain('part of the bond: Unreadable quantity ( Ice )');
  });

  it('names the goods handed over when there is no bond', () => {
    const lock = { resource: 'Ice', principalMt: 12_500, bondMt: 0 };
    expect(warning(render({ lock }))).toContain(`I give up 12.5${NBSP}T ( Ice )`);
    expect(plain(render({ lock }))).not.toContain('The bond is extra material');
    expect(warning(render({ action: 'exercise', lock: null }))).toContain(
      `I no longer have 8${NBSP}T ( Iron )`,
    );
  });

  it('names the premium for a buyer', () => {
    for (const resale of [true, false]) {
      expect(warning(render({ action: 'buy', resale }))).toContain(
        `I lose what I paid: 0.75${NBSP}T ( Helium )`,
      );
    }
  });

  it('does not count the delivery bond of a premium paid in fuel as lost', () => {
    const paid = [{ resource: 'Helium', principalMt: 0, bondMt: 0 }, { resource: 'Hot fuel', principalMt: 750, bondMt: 75 }];
    const text = warning(render({ action: 'buy', paid }));
    expect(text).toContain(`I lose what I paid: 0.75${NBSP}T ( Hot fuel )`);
    expect(text).not.toContain('Helium');
  });

  it('names the right given up by a reseller', () => {
    expect(warning(render({ action: 'resell' }))).toContain(
      `I lose the right to get 12.5${NBSP}T ( Ice )`,
    );
  });

  it('separates a withdrawn offer from a withdrawn resale', () => {
    expect(warning(render({ action: 'cancel' }))).toContain(`could have earned: 0.75${NBSP}T ( Helium )`);
    expect(warning(render({ action: 'cancel', resale: true }))).toContain(
      `I lose the right to get 12.5${NBSP}T ( Ice )`,
    );
  });
});

describe('steps and places', () => {
  it('tells a resale apart from a first purchase', () => {
    expect(plain(render({ action: 'buy' }))).toContain('Buy a supply agreement');
    const resale = plain(render({ action: 'buy', resale: true }));
    expect(resale).toContain('Buy a resold agreement');
    expect(resale).toContain('The writer still owes the exchange.');
    expect(resale).toContain('Resale price I pay');
  });

  it('describes a withdrawal as a release', () => {
    const html = render({ action: 'cancel' });
    expect(plain(html)).toContain('What is released');
    expect(row(html, 'Total released')).toBe(`Total released 13.75${NBSP}T`);
    expect(plain(html)).not.toContain('What I set aside');
  });

  it('separates the goods on site from the virtual agreement', () => {
    const named = row(render({ depotName: 'Dock 7' }), 'On site');
    expect(named).toContain('Dock 7');
    expect(named).toContain('Kepler Yard');
    expect(row(render(), 'On site')).toContain('No depot is named here.');
    expect(row(render({ depotName: '  ' }), 'On site')).toContain('No depot is named here.');
    expect(row(render(), 'Virtual')).toContain('The agreement is a ledger entry.');
  });

  it('distinguishes omitted, null and stated protection', () => {
    expect(render()).not.toContain('>Protection</dt>');
    expect(row(render({ protection: null }), 'Protection')).toBe('Protection None listed on this ticket.');
    expect(row(render({ protection: 'War cover until arrival' }), 'Protection')).toBe(
      'Protection War cover until arrival',
    );
  });

  it('states when nothing is set aside or gained', () => {
    const text = plain(render({ action: 'buy', lock: null, receive: null }));
    expect(text).toContain('No goods or bond listed for this step.');
    expect(text).toContain('No gain listed for this step.');
  });
});

describe('French', () => {
  it('uses French words, numbers and dates', () => {
    const html = render({
      lang: 'fr',
      base: 'Glace',
      mT: 1_234_567,
      lock: { resource: 'Glace', principalMt: 1_234_567, bondMt: 0 },
      depotName: 'Quai 7',
    });
    const text = plain(html);
    expect(html).toContain('lang="fr"');
    expect(text).toContain('Émettre un accord de fourniture');
    expect(row(html, 'Marchandise')).toBe(`Marchandise 1${NNBSP}234,567${NBSP}T`);
    expect(row(html, 'Net pour moi')).toBe(`Net pour moi 0,735${NBSP}T`);
    expect(row(html, 'Expiration de l’accord')).toContain(`24 déc. 2026 à 10:05${NBSP}UTC`);
    expect(row(html, 'Limite de transport')).toContain(`27 déc. 2026 à 18:30${NBSP}UTC`);
    expect(row(html, 'Sur place')).toContain('Quai 7');
    expect(text).not.toMatch(/\b(agreement|deadline|premium|bond|fee)\b/i);
  });
});

describe('hostile strings', () => {
  it('prints markup, slots and replacement patterns as text', () => {
    const markup = '<img src=x onerror=alert(1)>';
    const script = '"><script>alert(1)</script>';
    const html = render({
      base: markup,
      quote: '{q} $& {place}',
      place: script,
      depotName: "O'Neil & <b>Co</b>",
      protection: script,
      premium: { resource: script, mT: 1 },
      lock: { resource: markup, principalMt: 1, bondMt: 1 },
      receive: { resource: script, grossMt: 1, feeMt: 0 },
    });
    const text = plain(html);
    expect(html).not.toMatch(/<(img|script|b)\b/);
    expect(text).toContain(markup);
    expect(text).toContain(script);
    expect(text).toContain("O'Neil & <b>Co</b>");
    expect(row(html, 'If used, I get')).toContain('{q} $& {place}');
  });

  it('removes direction overrides and control characters', () => {
    const html = render({ base: 'Ic\u202Ee\u2066\u0000 raw\n\tore\u200F' });
    expect(html).not.toMatch(/[\p{Cc}\p{Bidi_Control}]/u);
    expect(row(html, 'If used, I hand over')).toContain('Ice raw ore');
  });

  it('labels names that are empty once cleaned', () => {
    const html = render({ base: ' \u202E ', place: '\n' });
    expect(row(html, 'If used, I hand over')).toContain('Unnamed material');
    expect(row(html, 'On site')).toContain('an unnamed place');
  });

  it('keeps very long and right-to-left names whole', () => {
    const long = 'X'.repeat(5_000);
    expect(row(render({ base: long }), 'If used, I hand over')).toContain(long);
    expect(render({ base: 'جليد' })).toContain('<bdi class="agreement-receipt__name">جليد</bdi>');
  });
});
