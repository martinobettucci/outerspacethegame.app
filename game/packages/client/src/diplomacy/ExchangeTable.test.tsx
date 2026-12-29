/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ALL_RESOURCE_IDS, ALL_UNIT_KEYS, emptyResidents, GEAR, HULLS, UNITS, unitStats,
  type OwnGood, type TableCancel, type TableGood, type TableLine, type TableReading, type TableShortage,
} from '@atg/shared';
import { tableWords } from '../i18n/exchangeTable';
import { LanguageScope } from '../i18n/session';
import { Agreements, obstacle, Room, TableBoard, TableNews } from './ExchangeTable';
import { readGood, TablePicture, TableReceipt } from './TableGoods';
import { keptThings, TableHolds } from './TableHolds';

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
  it.each(LANGS)('groups what I can give by ship and marks what lies on the table without moving the cell · %s', lang => {
    const t = tableWords[lang], html = show(lang, <TableHolds reading={reading} keys={keys} />);
    expect(html).toContain('Packhorse');
    expect(html).toContain(t.containers('6', '6'));
    expect(html).toContain('<span class="table-sr">' + t.on + '</span>');
    // The amount on the table is written on its chip, not a second time here.
    expect(html).not.toContain('500 kg');
    expect(html).toContain('1' + (lang === 'fr' ? ',' : '.') + '4 T');
    expect(html).toContain('aria-expanded="false"');
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
  });
  it.each(LANGS)('lists no ship with nothing to give, and counts what stays without naming it · %s', lang => {
    const t = tableWords[lang];
    const idle = { ...reading.stock[0]!, ship: { id: 'i', name: 'Lantern', category: 'civil', size: 's' }, goods: [], kept: [] };
    const colony = { ...idle, ship: { ...idle.ship, id: 'c' }, kept: [{ bar: 'colony' as const }] };
    const r = { ...reading, stock: [...reading.stock, idle, colony] };
    const html = show(lang, <TableHolds reading={r} keys={keys} />);
    expect(html).not.toContain('Lantern');
    // One mounted part, two sealed containers and the governor. A note on stores is not a thing.
    expect(keptThings(r)).toBe(4);
    expect(html.replaceAll('&#x27;', "'")).toContain(t.keptCount('4').replace('\u00a0', ' '));
    expect(html.match(/<li/g)).toHaveLength(3);
    const bare = show(lang, <TableHolds reading={{ ...reading, stock: [idle], characters: [] }} keys={keys} />);
    expect(bare).toContain(t.emptyHold);
    expect(bare).not.toContain(t.kept);
  });
});

describe('room, agreement and news', () => {
  it.each(LANGS)('says « fits » or each thing that is missing · %s', lang => {
    const t = tableWords[lang];
    expect(show(lang, <Room short={{}} mine />)).toContain(t.fits);
    const short: Required<TableShortage> = { tons: 12, vehicles: 2, berths: 3, food: 5, water: 0.2, oxygen: 1, allowance: 4 };
    const html = show(lang, <Room short={short} mine />);
    expect(html).not.toContain(t.fits + '<');
    for (const part of ['12 T', '3k', '200 kg', '4 T']) expect(html).toContain(part);
    expect(html.match(/<li>/g)).toHaveLength(Object.keys(short).length);
  });
  it('blocks my key with its reason, and never the key that takes back', () => {
    expect(obstacle(reading)).toBeNull();
    expect(obstacle({ ...reading, here: false, theirs: null })).toBe('alone');
    expect(obstacle({ ...reading, mine: { ...reading.mine, offer: [] }, theirs: { ...side, offer: [] } })).toBe('empty');
    expect(obstacle({ ...reading, theirs: { ...reading.theirs!, short: { tons: 1 } } })).toBe('short');
    const foot = (r: TableReading) => show('en', <Agreements reading={r} agree={() => {}} />);
    const ready = foot(reading);
    expect(ready).toContain('meet-main');
    expect(ready).not.toContain('aria-disabled');
    expect(ready).toContain(tableWords.en.no);
    // Nothing to explain beside a key which works.
    expect(ready).not.toContain('table-note');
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
  it.each(LANGS)('confirms an exchange in one line which leaves with the next offer · %s', lang => {
    const t = tableWords[lang];
    const last = { id: 'x', at: '2026-12-28T00:00:00Z', given: [half], received: [face], givenValue: 1, receivedValue: 1 };
    const empty = { ...reading, last, mine: { ...reading.mine, offer: [] }, theirs: { ...side, offer: [] } };
    const done = whole(lang, empty, true);
    expect(done).toContain(t.done);
    expect(done).not.toContain('table-receipt');
    expect(whole(lang, { ...empty, mine: reading.mine }, true)).not.toContain(t.done);
  });
  it.each(LANGS)('keeps given and received with both values in the conversation · %s', lang => {
    const t = tableWords[lang];
    const html = show(lang, <TableReceipt exchange={{ given: [half], received: [folk, face], givenValue: 0.4, receivedValue: 0 }} />);
    for (const part of [t.given, t.received, '500 kg', '400 kg', t.priceless, t.worthless]) expect(html).toContain(part);
    expect(html).not.toContain('<button');
  });
});

/** Every text of the window with the section that names it. Goods are things, not facts. */
function written(html: string) {
  const open: { region?: string; goods: boolean }[] = [], out: { region: string; text: string }[] = [];
  for (const token of html.match(/<[^>]+>|[^<]+/g) ?? []) {
    if (token.startsWith('</')) open.pop();
    else if (token.startsWith('<')) {
      if (!token.endsWith('/>')) open.push({ region: /aria-labelledby="([^"]+)"/.exec(token)?.[1],
        goods: /class="[^"]*table-(goods|chips)/.test(token) });
    } else if (/\p{L}/u.test(token) && !open.some(e => e.goods))
      out.push({ region: [...open].reverse().find(e => e.region)?.region ?? '', text: token.trim() });
  }
  return out;
}
const twice = (list: string[]) => [...new Set(list.filter((v, i) => list.indexOf(v) !== i))];
const pilots = ['a', 'b', 'c'].map(id => ({ good: { ...face, line: { kind: 'character', id } } as OwnGood, bar: 'crew' as const }));
const crowded: TableReading = { ...reading, characters: [...reading.characters, ...pilots],
  mine: { ...reading.mine, offer: [half, { ...folk, line: { kind: 'people', ship: 's', people: crowd } } as OwnGood] },
  theirs: { ...reading.theirs!, offer: [folk] } };
const whole = (lang: 'en' | 'fr', r: TableReading, finished = false) => show(lang, <TableBoard reading={r} fault={undefined}
  refusal={undefined} closed={false} finished={finished} full={false} partner="Meridian" scale={600} keys={keys}
  agree={() => {}} close={() => {}} />);

describe('the two offers', () => {
  it.each(LANGS)('keeps them above my goods, each good a chip and mine with one key to take it off · %s', lang => {
    const t = tableWords[lang], html = whole(lang, reading);
    expect(html.indexOf('table-head')).toBeLessThan(html.indexOf('hw-window__glass'));
    expect(html.indexOf('table-agree')).toBeLessThan(html.indexOf('hw-window__glass'));
    expect(html.match(/<button[^>]*class="table-chip"/g)).toHaveLength(reading.mine.offer.length);
    expect(html.match(/class="table-chip"/g)).toHaveLength(reading.mine.offer.length + reading.theirs!.offer.length);
    expect(html).toContain('aria-label="' + t.take(readGood(half, lang).name) + '"');
    // The ship is named only when two lines would read the same.
    expect(html).not.toContain(t.from + ' Packhorse');
    const other: OwnGood = { ...half, line: { kind: 'resource', ship: 'o', key: 'ore', tons: 0.5 } };
    const two = whole(lang, { ...reading, mine: { ...reading.mine, offer: [half, other] },
      stock: [...reading.stock, { ...reading.stock[0]!, ship: { id: 'o', name: 'Lantern', category: 'cargo', size: 's' }, goods: [], kept: [] }] });
    expect(two).toContain('aria-label="' + t.take(`${readGood(half, lang).name}, ${t.from} Lantern`) + '"');
  });
  it.each(LANGS)('tells under each offer its value and whether those goods fit with their receiver · %s', lang => {
    const t = tableWords[lang];
    const sides = (r: TableReading) => whole(lang, r).split('<section class="hw-block table-side"').slice(1, 3)
      .map(part => part.split('</section>')[0]!);
    // Their holds lack room for my goods.
    const [mine, theirs] = sides({ ...reading, theirs: { ...reading.theirs!, short: { tons: 3 } } });
    expect(mine).toContain(t.missing.tons('3 T', false));
    expect(theirs).not.toContain(t.missing.tons('3 T', false));
    expect(theirs).not.toContain(t.missing.tons('3 T', true));
    expect(theirs).toContain(t.fits);
    for (const part of [mine, theirs]) {
      expect(part).toContain(t.worth);
      expect(part).toContain('2 T');
    }
    const [bare, away] = sides({ ...reading, here: false, theirs: null, mine: { ...reading.mine, offer: [] } });
    for (const part of [bare, away]) expect(part).not.toContain('table-sum');
    expect(away).toContain('table-chair');
  });
});

describe('one fact once in the window', () => {
  it.each(LANGS)('writes no labelled fact twice · %s', lang => {
    const texts = written(whole(lang, crowded));
    expect(twice(texts.map(t => t.region + ' · ' + t.text))).toEqual([]);
    expect(twice(texts.map(t => t.text).filter(t => t.endsWith('.')))).toEqual([]);
    expect(texts.filter(t => t.text.includes('Meridian'))).toHaveLength(1);
  });
});

/** The line of a good is private. A type error here means it reached the other side. */
const secret: TableLine | undefined = (reading.theirs!.offer[0] as { line?: TableLine }).line;
it('gives no source to the other captain', () => expect(secret).toBeUndefined());
