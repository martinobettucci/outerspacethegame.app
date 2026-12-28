/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, PackageOpen } from 'lucide-react';
import {
  ANNOUNCEMENT_DAYS, ANNOUNCEMENT_GOODS, ANNOUNCEMENT_FAMILIES, ANNOUNCEMENT_KINDS,
  EXCHANGE_MAX_T, EXCHANGE_MIN_T, KG_PER_TONNE, announcementGood, announcementName, portMass,
  validAnnouncementAmount, type AnnouncementDraft, type AnnouncementFamily, type AnnouncementFilters,
  type AnnouncementKind,
} from '@atg/shared';
import { GoodPicture } from '../components/AnnouncementGoods';
import { announcementLabels } from '../i18n/announcementLabels';
import { Form } from './controls';
import { usePortText } from './portText';

/** A choice of types, never a peek at the reader's inventory. The closed
 * key wraps the full name, including the grade of a packed vehicle. */
function GoodPicker({ family, value, choose, filtering }: {
  family?: AnnouncementFamily; value?: string; filtering: boolean; choose: (key?: string) => void;
}) {
  const { lang } = usePortText();
  const t = announcementLabels[lang];
  const id = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const selected = value ? announcementGood(value) : undefined;
  useLayoutEffect(() => {
    if (expanded) list.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
  }, [expanded]);
  function close() {
    setExpanded(false);
    opener.current?.focus();
  }
  const choices = ANNOUNCEMENT_GOODS.filter(g => !family || g.family === family);
  return <div className="ex-field ex-goods">
    <span id={id}>{t.good}</span>
    <button className="ex-action ex-good-pick" type="button" ref={opener} aria-expanded={expanded}
      aria-haspopup="listbox" aria-controls={expanded ? id + '-list' : undefined}
      aria-labelledby={id + ' ' + id + '-value'} onClick={() => setExpanded(!expanded)}>
      {selected ? <GoodPicture good={selected} size={32} /> : <PackageOpen size={19} aria-hidden />}
      <span id={id + '-value'}>{selected ? announcementName(lang, selected) : t.any}</span>
      <ChevronDown size={16} aria-hidden />
    </button>
    {expanded && <div role="listbox" id={id + '-list'} aria-labelledby={id} ref={list} className="ex-good-list"
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          close();
          return;
        }
        const items = Array.from(event.currentTarget.querySelectorAll('button'));
        const i = items.indexOf(event.target as HTMLButtonElement);
        const cols = items.filter(item => item.offsetTop === items[0]!.offsetTop).length;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
          : event.key === 'ArrowLeft' ? i - 1 : event.key === 'ArrowRight' ? i + 1
          : event.key === 'ArrowUp' ? i - cols : event.key === 'ArrowDown' ? i + cols : null;
        if (next === null || i < 0) return;
        event.preventDefault();
        event.stopPropagation();
        items[Math.min(items.length - 1, Math.max(0, next))]?.focus();
      }}>
      {filtering &&
        <button type="button" role="option" aria-selected={!selected} tabIndex={selected ? -1 : 0}
          onClick={() => { choose(); close(); }}><PackageOpen size={28} aria-hidden />{t.any}</button>}
      {choices.map(g => <button key={g.key} type="button" role="option" aria-selected={value === g.key}
        tabIndex={value === g.key ? 0 : -1} onClick={() => { choose(g.key); close(); }}>
        <GoodPicture good={g} size={40} />{announcementName(lang, g)}
      </button>)}
    </div>}
  </div>;
}

type Selection = Pick<AnnouncementFilters, 'family' | 'good' | 'kind'>;
export function Terms({ value, change, filtering = false }: {
  value: Selection; change: (next: Selection) => void; filtering?: boolean;
}) {
  const { lang } = usePortText();
  const t = announcementLabels[lang];
  return <div className="ex-announcement-terms">
    <label className="ex-field">
      <span>{t.kind}</span>
      <select name="kind" value={value.kind ?? ''} onChange={event => change({
        ...value, kind: (event.target.value || undefined) as AnnouncementKind | undefined,
      })}>
        {filtering && <option value="">{t.both}</option>}
        {ANNOUNCEMENT_KINDS.map(k => <option value={k} key={k}>{t[k]}</option>)}
      </select>
    </label>
    <label className="ex-field">
      <span>{t.family}</span>
      <select name="family" value={value.family ?? ''} onChange={event => {
        const family = (event.target.value || undefined) as AnnouncementFamily | undefined;
        change({ ...value, family, good: filtering ? undefined : ANNOUNCEMENT_GOODS.find(g => g.family === family)!.key });
      }}>
        {filtering && <option value="">{t.all}</option>}
        {ANNOUNCEMENT_FAMILIES.map(k => <option value={k} key={k}>{t.families[k]}</option>)}
      </select>
    </label>
    <GoodPicker filtering={filtering} key={value.family} family={value.family} value={value.good}
      choose={good => change({ ...value, good })} />
  </div>;
}

export function AnnouncementForm({ review }: { review: (draft: AnnouncementDraft) => void }) {
  const { lang, exchangeText, number } = usePortText();
  const t = announcementLabels[lang];
  const [choice, setChoice] = useState<Selection>({
    family: 'resource', good: ANNOUNCEMENT_GOODS[0]!.key, kind: ANNOUNCEMENT_KINDS[0],
  });
  const [unit, setUnit] = useState('T');
  const [input, setInput] = useState('');
  const [days, setDays] = useState<AnnouncementDraft['days']>(ANNOUNCEMENT_DAYS[0]);
  const resource = choice.family === 'resource';
  const raw = input.trim().replace(',', '.');
  const amount = /^\d*\.?\d+$/.test(raw) ? Number(raw) / (resource && unit === 'kg' ? KG_PER_TONNE : 1) : NaN;
  const valid = validAnnouncementAmount(choice.good!, amount);
  const reason = resource ? t.mass(portMass(lang, EXCHANGE_MIN_T), portMass(lang, EXCHANGE_MAX_T))
    : t.whole(number(EXCHANGE_MAX_T));
  return <Form onSubmit={() => review({ kind: choice.kind!, good: choice.good!, amount, days })}
    label={t.review} reason={valid ? undefined : reason} footnote={t.public}>
    <Terms value={choice} change={next => {
      if (choice.family !== next.family) setInput('');
      setChoice(next);
    }} />
    <div className="ex-fields">
      <div className="ex-announcement-amount">
        <label className="ex-field"><span>{resource ? exchangeText.quantity : t.pieces}</span>
          <input type="text" name="amount" required inputMode={resource ? 'decimal' : 'numeric'}
            autoComplete="off" value={input} onChange={event => setInput(event.target.value)} />
        </label>
        {resource && <label className="ex-field"><span>{t.unit}</span>
          <select name="unit" value={unit} onChange={event => setUnit(event.target.value)}>
            <option>T</option><option>kg</option>
          </select>
        </label>}
      </div>
      <label className="ex-field"><span>{t.lifetime}</span>
        <select name="days" value={days}
          onChange={event => setDays(Number(event.target.value) as AnnouncementDraft['days'])}>
          {ANNOUNCEMENT_DAYS.map(n => <option key={n} value={n}>{t.days(n)}</option>)}
        </select>
      </label>
    </div>
  </Form>;
}
