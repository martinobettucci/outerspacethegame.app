/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
import { ArrowLeftRight } from 'lucide-react';
import { useState } from 'react';
import {
  AGE_KEYS, characterTerm, characterTitle, headcount, HULLS, levelMark, localeFor, PEOPLES, percentSign, portMass, resourceName,
  SPECIALISTS, titleTerm, unitStats,
  type Language, type People, type Residents, type TableExchange, type TableGood, type TableRecords, type Trades,
} from '@atg/shared';
import { HullArt, UnitArt } from '../combat/Instruments';
import { CrewPortrait } from '../components/CrewPortrait';
import { ItemIcon, ResourceIcon } from '../components/InventoryVisuals';
import { PEOPLE_ICONS } from '../components/peopleIcons';
import { genderOf } from '../i18n/characterWords';
import { formatPeople } from '../i18n/displayUnits';
import { tableWords } from '../i18n/exchangeTable';
import { peopleLabels } from '../i18n/peopleLabels';
import { useLanguage } from '../i18n/session';
import { specialityLines } from '../i18n/specialityLabels';
import { tradeLabels } from '../i18n/tradeLabels';
import { date, useFeed } from './orders';
import './exchangeTable.css';

export const heads = (r: Residents) => PEOPLES.reduce((n, p) => n + headcount(r[p]), 0);
export const ageName = (lang: Language, people: People, age: typeof AGE_KEYS[number]) => {
  const t = peopleLabels[lang];
  return people === 'forged' && age !== 'children' ? t.chassis[age === 'actives' ? 'service' : 'worn'] : t.ages[age];
};
export const plain = (lang: Language, n: number) => new Intl.NumberFormat(localeFor(lang)).format(n);

/** The same picture as in the hold, the warehouse and the crew roster. */
export function TablePicture({ good, size = 48 }: { good: TableGood; size?: number }) {
  if (good.kind === 'character') return <CrewPortrait {...good.card} size={size} />;
  const picture = () => {
    switch (good.kind) {
      case 'resource': return <ResourceIcon resource={good.key} size={size} decorative />;
      case 'item': return <ItemIcon itemKey={good.key} size={size} />;
      case 'unit': return <UnitArt kind={good.key} level={good.level} size={size} />;
      case 'hull': return <HullArt ship={HULLS[good.key]} size={size} />;
      case 'people': return PEOPLES.filter(p => headcount(good.people[p]) > 0).map(p => {
        const Icon = PEOPLE_ICONS[p];
        return <Icon key={p} size={size / 2} />;
      });
    }
  };
  return <span className="table-picture" aria-hidden="true">{picture()}</span>;
}

function tradesOf(lang: Language, { active, senior }: Trades) {
  return SPECIALISTS.flatMap(k => {
    const n = (active?.[k] ?? 0) + (senior?.[k] ?? 0);
    return n ? [`${tradeLabels[lang].names[k]} ${formatPeople(lang, n)}`] : [];
  }).join(' · ');
}

/** What a good is, in words. The name first, then its amount or its state. */
export function readGood(good: TableGood, lang: Language): { name: string; amount: string; notes: string[] } {
  const t = tableWords[lang];
  const state = (share: number) => `${t.condition} ${Math.floor(100 * share + 1e-9)}${percentSign(lang)}`;
  switch (good.kind) {
    case 'resource': return { name: resourceName(lang, good.key), amount: portMass(lang, good.tons), notes: [] };
    case 'item': return { name: titleTerm(lang, good.key), amount: '× ' + plain(lang, good.count), notes: [] };
    case 'unit': return { name: `${titleTerm(lang, good.key)} ${levelMark(lang, good.level)}`,
      amount: state(good.hp / unitStats(good.key, good.level).hp), notes: [] };
    case 'hull': return { name: titleTerm(lang, good.key), amount: state(good.hp / good.maxHp),
      notes: good.equipment.length ? [`${t.carries} · ${good.equipment.map(k => titleTerm(lang, k)).join(' · ')}`] : [] };
    case 'people': {
      const rows = PEOPLES.filter(p => headcount(good.people[p]) > 0).map(p =>
        `${peopleLabels[lang].names[p]} · ` + AGE_KEYS.filter(a => good.people[p][a] > 0)
          .map(a => `${ageName(lang, p, a)} ${formatPeople(lang, good.people[p][a])}`).join(' · '));
      const trades = tradesOf(lang, good.trades);
      return { name: tableWords[lang].passengers, amount: formatPeople(lang, heads(good.people)), notes: trades ? [...rows, trades] : rows };
    }
    case 'character': {
      const { card } = good, gender = genderOf(card.gender);
      return { name: characterTitle(lang, gender, card.role), amount: characterTerm(lang, gender, card.rarity),
        notes: [peopleLabels[lang].names[card.people], ...specialityLines(lang, { ...card, statRolls: card.rolls }).map(l => l.effect)] };
    }
  }
}

export function GoodText({ good, mass }: { good: TableGood; mass?: string }) {
  const { name, amount, notes } = readGood(good, useLanguage());
  return <span className="table-text">
    <strong>{name}</strong>
    <span className="table-amount">{mass ?? amount}</span>
    {notes.map(note => <span key={note}>{note}</span>)}
  </span>;
}

export function TableValue({ value, goods }: { value: number; goods: readonly TableGood[] }) {
  const lang = useLanguage(), t = tableWords[lang];
  return <p className="table-value">
    <span>{t.value}</span>
    <strong>{value > 0 ? `${portMass(lang, value)} · ${resourceName(lang, 'fuel_cells')}` : t.worthless}</strong>
    {goods.some(g => g.kind === 'people') && <span>{t.priceless}</span>}
  </p>;
}

/** What one captain gave and received, in the place of a message. */
export function TableReceipt({ exchange }: { exchange: TableExchange }) {
  const t = tableWords[useLanguage()];
  const sides = [[t.given, exchange.given, exchange.givenValue], [t.received, exchange.received, exchange.receivedValue]] as const;
  return <div className="table-receipt">
    <strong><ArrowLeftRight size={16} aria-hidden /> {t.record}</strong>
    <div className="table-sides">
      {sides.map(([title, goods, value]) => <section key={title} aria-label={title}>
        <h4>{title}</h4>
        {goods.length ? <ul className="table-goods">
          {goods.map((good, i) => <li key={i} className="table-good"><TablePicture good={good} size={34} /><GoodText good={good} /></li>)}
        </ul> : <p>{t.none}</p>}
        <TableValue value={value} goods={goods} />
      </section>)}
    </div>
  </div>;
}

export function TableHistory({ channel, viewer }: { channel: string; viewer: string }) {
  const lang = useLanguage(), t = tableWords[lang];
  const [open, setOpen] = useState(false);
  const [before, setBefore] = useState<string>();
  const path = `/channels/${channel}/table/records`;
  const { data, error, retry } = useFeed<TableRecords>(open ? path + (before ? '?before=' + before : '') : null, 0, viewer);
  return <details className="table-history" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>{t.history}</summary>
    {error && <p role="alert">{error} <button type="button" className="hw-key" onClick={retry}>{t.retry}</button></p>}
    {data && !data.records.length && <p>{t.none}</p>}
    <div className="meet-actions">
      {data?.before && <button type="button" className="hw-key" onClick={() => setBefore(data.before!)}>{t.older}</button>}
      {before && <button type="button" className="hw-key" onClick={() => setBefore(undefined)}>{t.newest}</button>}
    </div>
    <ol className="meet-stack">{data?.records.map(r => <li key={r.id} className="hw-block">
      <time dateTime={r.at}>{date(r.at, lang)}</time><TableReceipt exchange={r} />
    </li>)}</ol>
  </details>;
}
