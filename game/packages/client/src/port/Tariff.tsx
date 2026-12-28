/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
import { useId, useState } from 'react';
import { Anchor, ArrowDownToLine, ClipboardList, PackageOpen, Pencil, ShieldCheck, Warehouse, Wrench } from 'lucide-react';
import {
  ALL_RESOURCE_IDS, EXCHANGE_MAX_T, EXCHANGE_MIN_T, isPortSupply, KG_PER_TONNE, portPriceBasis, PORT_MATERIALS, PORT_READING_DAYS, PORT_SERVICES,
  portPriceFor, validExchangeQuantity, WORK_KEPT_DAYS, type AllyPrice, type PortBoard, type PortMaterial,
  type PortService, type PortSetting,
} from '@atg/shared';
import type { ShipView } from '../api';
import { ResourceIcon } from '../components/InventoryVisuals';
import { kgText, storedKg } from './kilograms';
import { available, chosenFood, linesFor, shipName, useCounter, type Choice } from './counter';

type Owned = PortBoard & { management: NonNullable<PortBoard['management']> };
type Editor = { board: Owned; save: (input: PortSetting) => void; busy: boolean };
const icons = { landing: ArrowDownToLine, berth: Anchor, parking: Warehouse, repair: Wrench };
function Badge({ service }: { service: PortService }) {
  if (isPortSupply(service)) return <span aria-hidden><ResourceIcon resource={service} size={29} /></span>;
  const Icon = icons[service];
  return <Icon size={22} aria-hidden />;
}

function ServiceEditor({ board, busy, save, service, close }: Editor & { service: PortService; close: () => void }) {
  const { t, lang, each, price, serviceName, resourceName, number } = useCounter();
  const help = useId();
  const first = board.management.settings[service];
  const [mode, change] = useState(first.mode);
  const [ally, grant] = useState(first.ally);
  const posted = board.prices[service], proposed = board.management.proposed[service];
  const [resource, ask] = useState(posted.resource);
  const [input, write] = useState(() => posted.unitT ? kgText(posted.unitT, lang, service) : '');
  const unchangedGood = first.mode === 'fixed' && resource === posted.resource;
  const unitT = storedKg(input, service, unchangedGood ? posted.unitT : undefined);
  const legacy = unitT === posted.unitT && Number.isNaN(storedKg(input, service));
  const valid = mode !== 'fixed' || validExchangeQuantity(unitT);
  const base = mode === 'default' ? proposed : { resource, unitT: mode === 'gift' ? 0 : unitT };
  const submit = () => {
    if (!valid || busy) return;
    save(mode === 'fixed' ? { service, mode, ally, resource, unitT } : { service, mode, ally });
  };
  return <section className="hw-block">
    <h3 className="hw-block__title"><Badge service={service} />{serviceName(service)} · {each(service)}</h3>
    <p>{t.proposal} · {price(service, proposed)}</p>
    <fieldset className="port-form" disabled={busy}>
      <label>{t.mode}
        <select className="port-mode" value={mode} onChange={e => change(e.target.value as typeof mode)}>
          {(['default', 'fixed', 'gift'] as const).map(rule => <option key={rule} value={rule}>{t[rule]}</option>)}
        </select>
      </label>
      <label>{t.allies}
        <select className="port-ally" value={ally} onChange={e => grant(e.target.value as AllyPrice)}>
          {(['same', 'half', 'free'] as const).map(rate => <option key={rate} value={rate}>{t[rate]}</option>)}
        </select>
      </label>
      {mode === 'fixed' && <>
        <label>{t.good}
          <select className="port-resource" value={resource} onChange={e => ask(e.target.value as typeof resource)}>
            {ALL_RESOURCE_IDS.filter(key => key !== service).map(key =>
              <option key={key} value={key}>{resourceName(key)}</option>)}
          </select>
        </label>
        <label>{t.charge} · {each(service)}
          <input className="port-charge" inputMode="decimal" autoComplete="off" value={input}
            aria-invalid={!valid} aria-describedby={help} onChange={e => write(e.target.value)} />
        </label>
      </>}
    </fieldset>
    {mode === 'fixed' && <p id={help} className={valid ? undefined : 'port-note'}>
      {unitT > EXCHANGE_MAX_T ? t.range(number(EXCHANGE_MIN_T * KG_PER_TONNE), number(EXCHANGE_MAX_T * portPriceBasis(service)))
        : !valid ? t.positive + ' ' + t.gram : legacy ? t.legacy : t.gram}
    </p>}
    {valid && <dl>
      <div><dt>{t.tariff}</dt><dd>{price(service, base)} · {each(service)}</dd></div>
      <div><dt>{t.allies}</dt><dd>{price(service, portPriceFor(base, ally, 'ally'))} · {each(service)}</dd></div>
    </dl>}
    <div className="port-actions">
      <button type="button" className="hw-key" disabled={busy} onClick={close}>{t.cancel}</button>
      <button type="button" className="hw-key port-save" disabled={busy || !valid} onClick={submit}>
        {busy ? t.saving : t.save}
      </button>
    </div>
  </section>;
}

function Floor({ board, save, busy }: Editor) {
  const { t, lang, number, mass, resourceName } = useCounter();
  const help = useId();
  const [reserve, pick] = useState<PortMaterial>('steel_l');
  const previous = (key: PortMaterial) => kgText(board.management.reserves[key] ?? 0, lang);
  const [value, write] = useState(() => previous(reserve));
  const tons = storedKg(value, undefined, board.management.reserves[reserve]);
  const valid = tons >= 0 && tons <= EXCHANGE_MAX_T;
  return <section className="hw-block">
    <h3 className="hw-block__title"><ShieldCheck size={18} aria-hidden />{t.keep}</h3>
    <p>{t.private(number(WORK_KEPT_DAYS))}</p>
    <fieldset className="port-form" disabled={busy}>
      <label>{t.good}
        <select className="port-material" value={reserve} onChange={e => {
          const key = e.target.value as PortMaterial;
          pick(key);
          write(previous(key));
        }}>
          {PORT_MATERIALS.map(key => <option key={key} value={key}>
            {resourceName(key)} · {mass(board.management.reserves[key] ?? 0)}
          </option>)}
        </select>
      </label>
      <label>{t.minimum}
        <input className="port-floor" inputMode="decimal" autoComplete="off" value={value}
          aria-invalid={!valid} aria-describedby={help} onChange={e => write(e.target.value)} />
      </label>
    </fieldset>
    <p id={help} className={valid ? undefined : 'port-note'}>
      {!valid && t.range(number(0), number(EXCHANGE_MAX_T * KG_PER_TONNE))} {t.gram}
    </p>
    <button type="button" className="hw-key port-save" disabled={busy || !valid}
      onClick={() => save({ reserve, tons })}>{busy ? t.saving : t.save}</button>
  </section>;
}

export function PortOwner(props: Editor) {
  const { board, busy } = props;
  const { t, serviceName, parcel, number } = useCounter();
  const [tab, show] = useState<'prices' | 'reserves' | 'reading'>('prices');
  const [editor, edit] = useState<PortService | null>(null);
  const { reading } = board.management;
  return <div className="port-owner">
    <p>{t.owner}</p>
    <div className="port-actions">
      {(['prices', 'reserves', 'reading'] as const).map(key =>
        <button type="button" className={'hw-key port-' + key + '-key'} key={key} disabled={busy}
          aria-pressed={tab === key} onClick={() => { edit(null); show(key); }}>
          {key === 'reading' ? t.reading(number(PORT_READING_DAYS)) : t[key]}
        </button>)}
    </div>
    {tab === 'reserves' && <Floor {...props} />}
    {tab === 'prices' && (editor ? <ServiceEditor {...props} service={editor} close={() => edit(null)} />
      : <Tariff board={board} order={edit} />)}
    {tab === 'reading' && <section className="port-lines">
      <h3 className="hw-block__title"><ClipboardList size={17} aria-hidden />{t.reading(number(PORT_READING_DAYS))}</h3>
      {!Object.keys(reading).length && <p>{t.quiet}</p>}
      {PORT_SERVICES.map(key => {
        const totals = reading[key];
        return totals && <div key={key} className="hw-block">
          <h4 className="hw-block__title"><Badge service={key} />{serviceName(key)}</h4>
          <dl>
            <div><dt>{t.earned}</dt><dd>{parcel(totals.earned)}</dd></div>
            <div><dt>{t.used}</dt><dd>{parcel(totals.used)}</dd></div>
          </dl>
        </div>;
      })}
    </section>}
  </div>;
}

export function Tariff({ board, ship, order }: {
  board: PortBoard; ship?: ShipView; order: (key: PortService) => void;
}) {
  const { t, serviceName, price, each } = useCounter();
  return <div className="port-tariff">
    {PORT_SERVICES.map(key => {
      const shown = board.prices[key];
      const rule = board.management?.settings[key];
      const canBuy = ship && available(ship, board, key);
      const verb = key === 'landing' ? t.land : key === 'parking' ? t.park : key === 'repair' ? t.fix : t.buy;
      return <div className="hw-block port-line" key={key} data-port-line={key}>
        <Badge service={key} />
        <div>
          <h4>{serviceName(key)} <small>· {each(key)}</small></h4>
          <strong>{price(key, shown)}</strong>
          {rule && <small>{t.allies} · {t[rule.ally]} · {t[rule.mode]}</small>}
        </div>
        {(rule || canBuy) && <button className="hw-key" type="button" onClick={() => order(key)}
          aria-label={rule ? t.edit + ' · ' + serviceName(key) : verb === t.buy ? t.buy + ' · ' + serviceName(key) : verb}>
          {rule ? <><Pencil size={14} aria-hidden />{t.edit}</> : verb}
        </button>}
      </div>;
    })}
  </div>;
}

export function PortVisitor({ board, ship, order }: { board: PortBoard; ship?: ShipView; order: (action: Choice) => void }) {
  const { t } = useCounter();
  return <>
    <p>{board.ally && <strong>{t.ally} </strong>}{t.public}</p>
    {board.excluded && <p className="port-note">{t.blocked}</p>}
    {!ship && <p>{t.noOrders}</p>}
    {ship && <h3 className="hw-block__title">{shipName(ship)}</h3>}
    {ship?.portCollection && <p>{t.collection}</p>}
    {ship?.status === 'warehoused' && board.prices.berth.unitT > 0 && <p>{t.launch}</p>}
    {ship?.status === 'warehoused' && !ship.crewCount && <p>{t.crewNote}</p>}
    {ship && linesFor(board, ship, 'crew', 1, chosenFood(ship)).length > 0 &&
      <button className="hw-key port-crew" type="button" onClick={() => order('crew')}>
        <PackageOpen size={17} aria-hidden />{t.crew}
      </button>}
    <Tariff board={board} ship={ship} order={key => { if (key !== 'berth') order(key); }} />
  </>;
}
