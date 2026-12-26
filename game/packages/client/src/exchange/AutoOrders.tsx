/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useState } from 'react';
import { CirclePlus, Trash2 } from 'lucide-react';
import {
  ALL_RESOURCE_IDS,
  MAX_AUTO_TRADE_RULES,
  autoTradeDestination,
  validExchangeQuantity,
  type AutoTradeRefusals,
  type AutoTradeRule,
  type ExchangeShip,
  type ResourceId,
} from '@atg/shared';
import { createPortal } from 'react-dom';
import { Analog, Lever } from '../components/Hardware';
import { ExchangeDialog } from './ExchangeDialog';
import { api, type ShipView } from '../api';
import { Form, Quantity, Resource, ResourceSelect } from './controls';
import { usePortText } from './portText';
import { fuelLabels } from '../i18n/fuelLabels';
import { detailText } from '../i18n/problems';
import type { Language } from '../i18n/terms';
import { HelpMark } from '../codex/help';
import {type Decision,type ReviewRow} from './desk';


type OrderHull = Pick<ExchangeShip, 'id' | 'name' | 'autoTrade' | 'tankFuel' | 'autoTradeRefusals'>;
type Review = (d: Decision) => void;

function AmountControl({
  label,
  index,
  value,
  onChange,
}: {
  label: string;
  index: number;
  value: string;
  onChange: (s: string) => void;
}) {
  const {tonnes, exchangeText: t}=usePortText();
  // Scale the fader only while typing. Dragging across a power of ten
  // must never move its end-stop under the cursor.
  const scaleFor = (v: string) =>
    Math.pow(10, Math.max(1, Math.ceil(Math.log10(Math.max(1, Number(v) || 0)))));
  const [scale, range] = useState(() => scaleFor(value));
  const amount = Number(value) || 0;
  return (
    <div className="ex-fader">
      <Quantity
        label={label}
        value={value}
        onChange={(v) => {
          range(scaleFor(v));
          onChange(v);
        }}
      />
      <Analog
        kind="horizontal"
        min={0}
        max={scale}
        step={scale / 1000}
        value={amount}
        formatted={tonnes(amount)}
        name={t.rule + ' ' + index + ' · ' + label}
        onValue={(v) => onChange(String(v))}
      />
      <div aria-hidden="true">
        <small>0 T</small>
        <small>{tonnes(scale)}</small>
      </div>
    </div>
  );
}

export function ShipOrders({
  ship,
  reload,
  feedback,
}: {
  ship: ShipView;
  reload: () => Promise<unknown>;
  feedback: (message: ChartNotice) => void;
}) {
  const {exchangeText: t}=usePortText();
  const [focus, show] = useState<OrderHull | null>(null);
  const [decision, review] = useState<Decision>();
  const stop = () => {
    show(null);
    review(undefined);
  };
  const armed = ship.autoTrade.length;
  return (
    <div className="ls-help-row">
      <button
        className="chart-key ex-armed"
        type="button"
        aria-label={t.orders}
        aria-haspopup="dialog"
        onClick={() =>
          show({ id: ship.id, name: ship.name, tankFuel: ship.fuelType, autoTrade: ship.autoTrade,
            autoTradeRefusals: ship.autoTradeRefusals })
        }
      >
        <Lever on={!!armed} />
        <span>{t.orders}</span>
        <span>
          {armed} / {MAX_AUTO_TRADE_RULES}
        </span>
      </button>
      <HelpMark topic="orders" />
      {focus &&
        createPortal(
          <div className="ex-deck ex-ship-dialog ls-modal-layer">
            <ExchangeDialog
              overlay={{ title: t.orders, decision, body: <AutoOrders ship={focus} review={review} /> }}
              close={stop}
              back={() => review(undefined)}
              complete={(d) => {
                stop();
                feedback(tellChart('port', d.done));
                void reload();
              }}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

interface Draft {
  resource: ResourceId;
  below: string;
  buy: string;
}
const target = ({exchangeText: t}: ReturnType<typeof usePortText>, s: OrderHull, key: ResourceId) =>
  t.destinationNames[autoTradeDestination(key, s.tankFuel)];
const edit = (rule: AutoTradeRule) => ({
  resource: rule.resource,
  below: String(rule.belowT),
  buy: String(rule.buyT),
});

/** Why the order bought nothing at its last check. Nothing is shown when no sentence is known. */
function LastRefusal({ refusal, label, date, lang }: {
  refusal?: AutoTradeRefusals[string]; label: string; date: (at: string) => string; lang: Language;
}) {
  const reason = refusal && detailText(refusal.detail, lang);
  if (!refusal || !reason) return null;
  return <p className="ex-last-try">
    <small>{label} · <time dateTime={refusal.at}>{date(refusal.at)}</time></small>
    <span>{reason}</span>
  </p>;
}

/** These are instructions for a future hover check. Saving them never
 * requests an instant purchase, relocation or off-site inventory. */
export function AutoOrders({ ship, review }: { ship: OrderHull; review: Review }) {
  const messages=usePortText(); const {exchangeText: t, tonnes, date, lang}=messages;
  const words = fuelLabels[lang];
  const [drafts, setDrafts] = useState<Draft[]>(() => ship.autoTrade.map(edit));
  const add = () => {
    const order = ['water', 'food_1', 'fuel_' + ship.tankFuel, ...ALL_RESOURCE_IDS];
    const resource = order.find(
      (key): key is ResourceId =>
        ALL_RESOURCE_IDS.includes(key as ResourceId) && !drafts.some((d) => d.resource === key),
    );
    if (resource && drafts.length < MAX_AUTO_TRADE_RULES) {
      setDrafts([...drafts, { resource, below: '1', buy: '1' }]);
    }
  };
  const change = (index: number, patch: Partial<Draft>) => {
    setDrafts(drafts.map((d, i) => (index === i ? { ...d, ...patch } : d)));
  };
  const rules = drafts.map(({ resource, below, buy }) => ({
    resource,
    belowT: Number(below),
    buyT: Number(buy),
  }));
  const same =
    rules.length === ship.autoTrade.length &&
    rules.every((r, i) => {
      const prev = ship.autoTrade[i]!;
      return r.resource === prev.resource && r.belowT === prev.belowT && r.buyT === prev.buyT;
    });
  const reason = rules.some((r) => !validExchangeQuantity(r.belowT) || !validExchangeQuantity(r.buyT))
    ? t.positiveRules
    : new Set(rules.map((r) => r.resource)).size < rules.length
      ? t.duplicateRule
      : same
        ? drafts.length
          ? t.changeRules
          : t.noRules
        : '';
  const submit = () => {
    const rows: ReviewRow[] = [[t.vessel, ship.name]];
    if (!rules.length) rows.push([t.orders, t.none]);
    for (const [i, rule] of rules.entries()) {
      rows.push([
        `${t.rule} ${i + 1} · ${target(messages, ship, rule.resource)}`,
        <div className="ex-info">
          <small>
            {t.below} · {tonnes(rule.belowT)}
          </small>
          <Resource id={rule.resource} amount={rule.buyT} />
        </div>,
      ]);
    }
    review({
      title: t.orders,
      rows,
      confirm: rules.length ? t.saveOrders : t.disarmOrders,
      note: rules.length ? (
        <>
          {t.autoHelp} {t.autoProtection}
        </>
      ) : (
        t.disarmNote
      ),
      execute: () => api.setAutoTrade(ship.id, rules),
      done: rules.length ? 'armed' : 'disarmed',
    });
  };
  return (
    <Form onSubmit={submit} label={t.reviewOrders} reason={reason}>
      <div className="ex-between">
        <span className="ex-kicker">{ship.name}</span>
        <span className="ex-chip">
          {drafts.length} / {MAX_AUTO_TRADE_RULES}
        </span>
      </div>
      <p>{t.autoHelp}</p>
      <p>{words.orderFuel}</p>
      {drafts.map((d, index) => (
        <fieldset className="ex-limits" key={index}>
          <legend>
            {t.rule} {index + 1}
          </legend>
          <div className="ex-order">
            <ResourceSelect
              label={t.resource}
              value={d.resource}
              onChange={(resource) => change(index, { resource })}
            />
            <button
              type="button"
              className="ex-icon"
              aria-label={`${t.removeRule} ${index + 1}`}
              title={t.removeRule}
              onClick={() => setDrafts(drafts.filter((_, i) => i !== index))}
            >
              <Trash2 size={17} aria-hidden />
            </button>
          </div>
          <div className="ex-fields">
            <AmountControl
              index={index + 1}
              label={t.orderBelow}
              value={d.below}
              onChange={(below) => change(index, { below })}
            />
            <AmountControl
              index={index + 1}
              label={t.orderBuy}
              value={d.buy}
              onChange={(buy) => change(index, { buy })}
            />
          </div>
          <small>
            {t.delivery} · <strong>{target(messages, ship, d.resource)}</strong>
          </small>
          <LastRefusal refusal={ship.autoTradeRefusals?.[d.resource]} label={words.lastTry} date={date} lang={lang} />
        </fieldset>
      ))}
      {drafts.length < MAX_AUTO_TRADE_RULES && (
        <button type="button" className="ex-action" onClick={add}>
          <CirclePlus aria-hidden size={16} />
          {t.addOrder}
        </button>
      )}
    </Form>
  );
}
