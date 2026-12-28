/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
import { Check, Plus } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  AGE_KEYS, lineId, PEOPLES, portMass, titleTerm,
  type OwnGood, type TableGood, type TableLine, type TableReading, type TableStock,
} from '@atg/shared';
import { HullArt } from '../combat/Instruments';
import { formatPeople, peopleFieldName } from '../i18n/displayUnits';
import { tableWords } from '../i18n/exchangeTable';
import { localHull } from '../i18n/issuedNames';
import { peopleLabels } from '../i18n/peopleLabels';
import { useLanguage } from '../i18n/session';
import { cell, readCount, readMass, readPeople, writeMass, type Drafts, type MassUnit } from './tableAmounts';
import { ageName, GoodText, heads, plain, readGood, TablePicture } from './TableGoods';

export interface HoldKeys {
  put: (line: TableLine) => Promise<boolean>;
  takeOff: (id: string) => Promise<boolean>;
}
type Laid = ReadonlyMap<string, OwnGood>;

/** One whole thing needs no amount. */
const single = (good: OwnGood) => ['unit', 'hull', 'character'].includes(good.kind) || (good.kind === 'item' && good.count === 1);

function Editor({ good, laid, keys, close }: { good: OwnGood; laid?: OwnGood; keys: HoldKeys; close: () => void }) {
  const lang = useLanguage(), t = tableWords[lang], people = peopleLabels[lang];
  const name = useId(), hint = useId();
  const form = useRef<HTMLFormElement>(null);
  const [unit, setUnit] = useState<MassUnit>(good.kind === 'resource' && (laid?.kind === 'resource' ? laid : good).tons < 1 ? 'kg' : 'T');
  const [text, setText] = useState(() => laid?.kind === 'resource' ? writeMass(laid.tons, unit, lang)
    : laid?.kind === 'item' ? String(laid.count) : '');
  const [folk, setFolk] = useState<Drafts>(() => laid?.kind === 'people'
    ? Object.fromEntries(PEOPLES.flatMap(p => AGE_KEYS.map(a => [cell(p, a), String(laid.people[p][a] || '')]))) : {});
  const [wrong, setWrong] = useState(false);
  useEffect(() => { form.current?.querySelector<HTMLInputElement>('input[inputmode]')?.focus(); }, []);

  function read(): TableLine | null {
    const { line } = good;
    if (line.kind === 'resource' && good.kind === 'resource') {
      const tons = readMass(text, unit, good.tons);
      return tons === null ? null : { ...line, tons };
    }
    if (line.kind === 'item' && good.kind === 'item') {
      const count = readCount(text, good.count);
      return count === null ? null : { ...line, count };
    }
    if (line.kind === 'people' && good.kind === 'people') {
      const group = readPeople(folk, good.people);
      return group && { ...line, people: group };
    }
    return null;
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    const line = read();
    setWrong(!line);
    if (!line) form.current?.querySelector<HTMLInputElement>('input[inputmode]')?.focus();
    else if (await keys.put(line)) close();
  }
  function everything() {
    setWrong(false);
    if (good.kind === 'resource') setText(writeMass(good.tons, unit, lang));
    else if (good.kind === 'item') setText(String(good.count));
    else if (good.kind === 'people')
      setFolk(Object.fromEntries(PEOPLES.flatMap(p => AGE_KEYS.map(a => [cell(p, a), String(Math.floor(good.people[p][a]) || '')]))));
  }
  function weigh(next: MassUnit) {
    const tons = good.kind === 'resource' ? readMass(text, unit, good.tons) : null;
    if (tons !== null) setText(writeMass(tons, next, lang));
    setUnit(next);
  }
  const most = good.kind === 'people' ? t.heads(formatPeople(lang, heads(good.people)))
    : t.upTo(good.kind === 'resource' ? portMass(lang, good.tons) : good.kind === 'item' ? plain(lang, good.count) : '');
  const field = { inputMode: 'decimal' as const, autoComplete: 'off', 'aria-describedby': hint, 'aria-invalid': wrong || undefined };
  return <form ref={form} className="table-editor" data-owns-escape="" onSubmit={e => void send(e)}
    aria-label={readGood(good, lang).name}
    onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }}>
    {good.kind === 'people' ? PEOPLES.filter(p => AGE_KEYS.some(a => Math.floor(good.people[p][a]) > 0)).map(p =>
      <fieldset key={p}>
        <legend>{people.names[p]}</legend>
        {AGE_KEYS.filter(a => Math.floor(good.people[p][a]) > 0).map(a => <label key={a}>
          <span>{ageName(lang, p, a)} · {formatPeople(lang, good.people[p][a])}</span>
          <input {...field} aria-label={peopleFieldName(lang, `${people.names[p]} · ${ageName(lang, p, a)}`)} value={folk[cell(p, a)] ?? ''}
            onChange={e => { const { value } = e.target; setWrong(false); setFolk(was => ({ ...was, [cell(p, a)]: value })); }} />
        </label>)}
      </fieldset>) : <div className="table-amounts">
        <label><span>{good.kind === 'item' ? t.pieces : t.amount}</span>
          <input {...field} value={text} onChange={e => { setWrong(false); setText(e.target.value); }} /></label>
        {good.kind === 'resource' && <div role="radiogroup" aria-label={t.unit} className="table-unit">
          {(['kg', 'T'] as const).map(u => <label key={u} className="hw-key">
            <input type="radio" name={name} value={u} checked={unit === u} onChange={() => weigh(u)} />{u}</label>)}
        </div>}
      </div>}
    <p id={hint} role={wrong ? 'alert' : undefined} className={wrong ? 'meet-warning' : undefined}>{most}</p>
    <div className="table-keys">
      <button type="button" className="hw-key" onClick={everything}>{t.whole}</button>
      <button type="submit" className="hw-key meet-main">{laid ? t.change : t.put}</button>
      {laid && <button type="button" className="hw-key" onClick={() => void keys.takeOff(lineId(good.line)).then(ok => ok && close())}>{t.takeOff}</button>}
      <button type="button" className="hw-key" onClick={close}>{t.cancel}</button>
    </div>
  </form>;
}

/** The cell never leaves the hold, so neither does the focus. */
function HoldCell({ good, laid, keys }: { good: OwnGood; laid?: OwnGood; keys: HoldKeys }) {
  const lang = useLanguage(), t = tableWords[lang];
  const [open, setOpen] = useState(false);
  const key = useRef<HTMLButtonElement>(null);
  const whole = single(good), id = lineId(good.line);
  const press = () => {
    if (!whole) setOpen(!open);
    else if (laid) void keys.takeOff(id);
    else void keys.put(good.line);
  };
  return <li className="table-cell" data-laid={!!laid || undefined}>
    <button ref={key} type="button" className="table-good" onClick={press}
      {...(whole ? { 'aria-pressed': !!laid } : { 'aria-expanded': open })}>
      <TablePicture good={good} />
      <GoodText good={good} />
      {laid ? <Check size={20} aria-hidden /> : <Plus size={20} aria-hidden />}
      {laid && <span className="table-laid">{t.on}{!whole && <> · {readGood(laid, lang).amount}</>}</span>}
    </button>
    {open && !whole && <Editor good={good} laid={laid} keys={keys} close={() => { setOpen(false); key.current?.focus(); }} />}
  </li>;
}

function Kept({ kept }: { kept: { bar: TableStock['kept'][number]['bar']; good?: TableGood; keys?: string[]; count?: number }[] }) {
  const lang = useLanguage(), t = tableWords[lang];
  if (!kept.length) return null;
  return <div className="table-kept">
    <h5>{t.kept}</h5>
    <ul>{kept.map(({ bar, good, keys, count }, i) => {
      const what = good ? [readGood(good, lang).name, readGood(good, lang).amount].join(' · ')
        : keys ? keys.map(k => titleTerm(lang, k)).join(' · ')
          : count ? `${t.sealedLoad} · ${plain(lang, count)}` : '';
      return <li key={i}>{what && <strong>{what}</strong>} <span>{t.bars[bar]}</span></li>;
    })}</ul>
  </div>;
}

function ShipHold({ stock, laid, keys, first }: { stock: TableStock; laid: Laid; keys: HoldKeys; first: boolean }) {
  const lang = useLanguage(), t = tableWords[lang];
  const [open, setOpen] = useState(first);
  const { ship, goods, kept } = stock;
  const loaded = goods.length > 0, was = useRef(loaded);
  // An empty ship that has just received goods shows them.
  useEffect(() => {
    if (loaded && !was.current) setOpen(true);
    was.current = loaded;
  }, [loaded]);
  return <details className="hw-block table-ship" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>
      <HullArt ship={ship as Parameters<typeof HullArt>[0]['ship']} size={52} />
      <span className="table-text"><strong>{localHull(ship, lang).name}</strong>
        <span>{t.containers(plain(lang, stock.used), plain(lang, stock.containers))}</span>
        {stock.seats > 0 && <span>{t.seats(formatPeople(lang, stock.seats))}</span>}
      </span>
    </summary>
    {goods.length ? <ul className="table-goods">{goods.map(good => {
      const id = lineId(good.line);
      return <HoldCell key={id} good={good} laid={laid.get(id)} keys={keys} />;
    })}</ul> : <p>{t.emptyHold}</p>}
    <Kept kept={kept} />
  </details>;
}

/** Ships opened when the captain sits down. The others unfold on demand. */
const OPEN_SHIPS = 6;

export function TableHolds({ reading, keys }: { reading: Pick<TableReading, 'stock' | 'characters' | 'mine'>; keys: HoldKeys }) {
  const t = tableWords[useLanguage()];
  const laid: Laid = new Map(reading.mine.offer.map(good => [lineId(good.line), good]));
  const loaded = reading.stock.filter(s => s.goods.length).slice(0, OPEN_SHIPS).map(s => s.ship.id);
  const free = reading.characters.filter(c => !c.bar);
  return <section className="table-holds" aria-labelledby="table-holds">
    <h3 id="table-holds">{t.holds}</h3>
    <p>{t.rule}</p>
    <div className="table-ships">
      {reading.stock.map(s => <ShipHold key={s.ship.id} stock={s} laid={laid} keys={keys} first={loaded.includes(s.ship.id)} />)}
      {reading.characters.length > 0 && <section className="hw-block table-ship" aria-labelledby="table-people">
        <h4 id="table-people">{t.people}</h4>
        {free.length > 0 && <ul className="table-goods">{free.map(({ good }) => {
          const id = lineId(good.line);
          return <HoldCell key={id} good={good} laid={laid.get(id)} keys={keys} />;
        })}</ul>}
        <Kept kept={reading.characters.flatMap(({ good, bar }) => bar ? [{ bar, good }] : [])} />
      </section>}
    </div>
  </section>;
}
