/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ALL_RESOURCE_IDS, ALL_UNIT_KEYS, emptyResidents, GEAR, HULLS, UNITS, unitStats,
  type OwnGood, type TableBar, type TableCancel, type TableGood, type TableLine, type TableReading, type TableShortage,
} from '@atg/shared';
import { tableWords } from '../i18n/exchangeTable';
import { LanguageScope } from '../i18n/session';
import { Agreements, obstacle, Room, TableNews } from './ExchangeTable';
import { readGood, TablePicture, TableReceipt } from './TableGoods';
import { TableHolds } from './TableHolds';

const LANGS = ['en', 'fr'] as const;
const show = (lang: 'en' | 'fr', node: ReactNode) =>
  renderToStaticMarkup(<LanguageScope lang={lang}>{node}</LanguageScope>).replaceAll(/[\u00a0\u202f]/g, ' ');
const crowd = emptyResidents();
crowd.human = { children: 6, actives: 30, seniors: 4 };
crowd.forged = { children: 0, actives: 5, seniors: 2 };
const folk: TableGood = { kind: 'people', people: crowd, trades: { active: { engineer: 3 } } };
const face: TableGood = { kind: 'character',
  card: { role: 'merchant', people: 'human', rarity: 'rare', rolls: { trade_bonus: 0.3 }, gender: 'she', face: 3 } };
const ore: OwnGood = { kind: 'resource', key: 'ore', tons: 1.4, line: { kind: 'resource', ship: 's', key: 'ore', tons: 1.4 } };
const half: OwnGood = { kind: 'resource', key: 'ore', tons: 0.5, line: { kind: 'resource', ship: 's', key: 'ore', tons: 0.5 } };
const plan: OwnGood = { kind: 'item', key: 'plan_farm_l2', count: 1, line: { kind: 'item', ship: 's', key: 'plan_farm_l2', count: 1 } };
const side = { agreed: false, value: 2, short: {} };
const reading: TableReading = {
  meeting: 'm', revision: 4, now: 0, until: 1000, partner: 'Meridian', here: true,
  mine: { ...side, offer: [half] }, theirs: { ...side, offer: [{ kind: 'resource', key: 'water', tons: 0.25 }] },
  stock: [{ ship: { id: 's', name: 'Packhorse', category: 'cargo', size: 'm' }, used: 6, containers: 6, seats: 0, goods: [ore, plan],
    kept: [{ bar: 'mounted', keys: ['harvest_rig'] }, { bar: 'sealed', count: 2 }] }],
  characters: [{ good: { ...face, line: { kind: 'character', id: 'n' } } as OwnGood, bar: null },
    { good: { ...face, line: { kind: 'character', id: 'g' } } as OwnGood, bar: 'governor' }],
  wayHome: { fuel: [], supplies: [] }, cancelled: null, last: null,
};
const keys = { put: async () => true, takeOff: async () => true };

/** Every kind of good that can change hands (EXCHANGE §13.2). */
const everything: TableGood[] = [
  ...ALL_RESOURCE_IDS.map((key): TableGood => ({ kind: 'resource', key, tons: 0.25 })),
  ...Object.keys(GEAR).map((key): TableGood => ({ kind: 'item', key, count: 2 })),
  ...ALL_UNIT_KEYS.flatMap(key => Array.from({ length: UNITS[key].levels }, (_, i): TableGood =>
    ({ kind: 'unit', key, level: i + 1, hp: unitStats(key, i + 1).hp / 2 }))),
  ...(Object.keys(HULLS) as (keyof typeof HULLS)[]).map((key): TableGood => ({ kind: 'hull', key, hp: 30, maxHp: 60, equipment: ['harvest_rig'] })),
  folk, face,
];

describe('the goods on the table', () => {
  it.each(LANGS)('names and pictures every good, never by its key · %s', lang => {
    for (const good of everything) {
      const { name, amount } = readGood(good, lang);
      expect(name, JSON.stringify(good)).toMatch(/^\p{Lu}/u);
      expect(name + amount).not.toMatch(/_|undefined|NaN/);
      expect(show(lang, <TablePicture good={good} />), name).toMatch(/<img|<svg|atg-portrait/);
    }
  });
  it('writes masses in kg or T and carries the level in the name', () => {
    expect(show('en', readGood(half, 'en').amount)).toBe('500 kg');
    expect(show('fr', readGood(ore, 'fr').amount)).toBe('1,4 T');
    expect(readGood(plan, 'en').name).toMatch(/L2$/);
    expect(readGood(plan, 'fr').name).toMatch(/N2$/);
    const tank: TableGood = { kind: 'unit', key: 'tank_ground', level: 1, hp: unitStats('tank_ground', 1).hp / 2 };
    expect(readGood(tank, 'fr').name).toMatch(/N1$/);
    expect(show('en', readGood(tank, 'en').amount)).toBe('Condition 50%');
  });
  it('counts people by kind and age, with worn Forged and trades', () => {
    const text = show('en', readGood(folk, 'en').notes.join(' | '));
    for (const part of ['Humans', 'Children 6k', 'Working age 30k', 'Seniors 4k', 'Forged', 'In service 5k', 'Worn out 2k', 'Engineers 3k'])
      expect(text).toContain(part);
    expect(text).not.toContain('Vess');
  });
});

describe('my holds', () => {
  it.each(LANGS)('shows what lies on the table without moving the cell, and why the rest stays · %s', lang => {
    const t = tableWords[lang], html = show(lang, <TableHolds reading={reading} keys={keys} />);
    expect(html).toContain('Packhorse');
    expect(html).toContain(t.on + ' · 500 kg');
    expect(html).toContain('aria-expanded="false"');
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
    for (const bar of ['mounted', 'sealed', 'governor'] as const) expect(html).toContain(t.bars[bar].replaceAll("'", '&#x27;'));
    expect(html).toContain(t.rule);
  });
  it('has a reason in words for each refusal', () => {
    const bars: Record<TableBar, true> = { mounted: true, sealed: true, founding: true, party: true, crew: true, post: true,
      governor: true, bound: true, custody: true, sale: true, colony: true };
    for (const lang of LANGS) expect(Object.keys(tableWords[lang].bars).sort()).toEqual(Object.keys(bars).sort());
  });
});

describe('room, agreement and news', () => {
  it.each(LANGS)('says « fits » or each thing that is missing · %s', lang => {
    const t = tableWords[lang];
    expect(show(lang, <Room short={{}} />)).toContain(t.fits);
    const short: Required<TableShortage> = { tons: 12, vehicles: 2, berths: 3, food: 5, water: 0.2, oxygen: 1, allowance: 4 };
    const html = show(lang, <Room short={short} />);
    expect(html).not.toContain(t.fits + '<');
    for (const part of ['12 T', '3k', '200 kg', '4 T']) expect(html).toContain(part);
    expect(html.match(/<li>/g)).toHaveLength(Object.keys(short).length);
  });
  it('blocks my key with its reason, and never the key that takes back', () => {
    expect(obstacle(reading)).toBeNull();
    expect(obstacle({ ...reading, here: false, theirs: null })).toBe('alone');
    expect(obstacle({ ...reading, mine: { ...reading.mine, offer: [] }, theirs: { ...side, offer: [] } })).toBe('empty');
    expect(obstacle({ ...reading, theirs: { ...reading.theirs!, short: { tons: 1 } } })).toBe('short');
    const foot = (r: TableReading) => show('en', <Agreements reading={r} partner="Meridian" agree={() => {}} />);
    const ready = foot(reading);
    expect(ready).toContain('meet-main');
    expect(ready).not.toContain('aria-disabled');
    expect(ready).toContain(tableWords.en.no);
    const alone = foot({ ...reading, here: false, theirs: null });
    expect(alone).toContain('aria-disabled="true"');
    expect(alone).toContain(tableWords.en.alone);
    expect(alone).toContain(tableWords.en.away);
    const given = foot({ ...reading, mine: { ...reading.mine, agreed: true } });
    expect(given).toContain('aria-pressed="true"');
    expect(given).toContain(tableWords.en.takeBack);
    expect(foot({ ...reading, theirs: { ...reading.theirs!, agreed: true } })).toContain('data-agreed="true"');
  });
  it.each(LANGS)('names the cause of a cancelled agreement and the ships short for the way home · %s', lang => {
    const t = tableWords[lang];
    const news = (part: Partial<TableReading>) => show(lang, <TableNews reading={{ ...reading, ...part }} finished={false} />).replaceAll('&#x27;', "'");
    for (const reason of ['offer', 'cargo', 'ship', 'away'] satisfies TableCancel[])
      for (const [mine, key] of [[true, 'mine'], [false, 'theirs'], [null, 'any']] as const)
        expect(news({ cancelled: { reason, mine } })).toContain(t.cancelled[reason][key] + ' ' + t.lostAgreement);
    const warned = news({ wayHome: { fuel: ['s'], supplies: ['s'] } });
    expect(warned).toContain(t.fuelHome);
    expect(warned).toContain(t.storesHome);
    expect(warned).toContain('Packhorse');
    expect(news({})).not.toContain('<p');
  });
  it.each(LANGS)('keeps given and received with both values in the conversation · %s', lang => {
    const t = tableWords[lang];
    const html = show(lang, <TableReceipt exchange={{ given: [half], received: [folk, face], givenValue: 0.4, receivedValue: 0 }} />);
    for (const part of [t.given, t.received, '500 kg', '400 kg', t.priceless, t.worthless]) expect(html).toContain(part);
    expect(html).not.toContain('<button');
  });
});

/** The line of a good is private. A type error here means it reached the other side. */
const secret: TableLine | undefined = (reading.theirs!.offer[0] as { line?: TableLine }).line;
it('gives no source to the other captain', () => expect(secret).toBeUndefined());
