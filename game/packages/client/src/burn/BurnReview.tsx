/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.194 | docs/MANUAL_PLAN.md §10.172 */
/** The one key of the stock window, and the review before the order: what is
 * lost, the fuel, the time and what the smelter stops making. */
import { useContext, useId, useMemo, useState } from 'react';
import { Factory, Flame, Fuel, Hourglass, TriangleAlert } from 'lucide-react';
import {
  burnable, burnFuel, burnFuels, burnPerDay, GAME_DAY_SECONDS, type ResourceId, type StarFuel,
} from '@atg/shared';
import { api, type PlanetDetail } from '../api';
import { ResourceIcon } from '../components/InventoryVisuals';
import { useTimeBasis } from '../hooks/durations';
import { burnLabels } from '../i18n/burnLabels';
import { levelMark } from '../i18n/catalogue';
import { ledgerLabels } from '../i18n/ledgerLabels';
import { useLanguage } from '../i18n/session';
import { resourceName } from '../i18n/terms';
import { StockUsesContext } from '../stockUses/context';
import { ReviewBlock, SpendReview, TimeBlock } from '../unlock/SpendReview';
import { tonnes } from '../unlock/unlockCopy';
import { burnChoices, burnForecast } from './burnWorld';
import './burn.css';

type Store = Partial<Record<ResourceId, number>>;

export function BurnReview({ planet, good, store, refresh, close }: {
  planet: PlanetDetail; good: ResourceId; store: Store; refresh?: () => unknown; close: () => void;
}) {
  const lang = useLanguage(), words = burnLabels[lang], scale = useTimeBasis() ?? 0, id = useId();
  const kept = planet.worksStore.kept;
  const { free } = burnChoices(planet);
  const [picked, pick] = useState(free[0]?.id);
  const smelter = free.find((s) => s.id === picked) ?? free[0];
  const forecast = useMemo(() => planet.shift && smelter ? burnForecast(planet.shift, smelter.id) : null,
    [planet.shift, smelter?.id]);
  const most = burnable(good, store, kept);
  // One day of burning is offered: enough to see it work, little to regret.
  const oneDay = smelter ? Math.floor(burnPerDay(smelter.level, forecast?.pace || 1)) : 1;
  const [draft, type] = useState<string | null>(null);
  const [offered] = useState(() => String(Math.min(most, Math.max(1, oneDay))));
  const text = draft ?? offered;
  const tons = Number(text);
  const valid = Number.isSafeInteger(tons) && tons >= 1 && tons <= most;
  const [fuel, choose] = useState<StarFuel>(() => burnFuels(good, store, kept)[0]!);
  const spare = (r: StarFuel) => Math.max(0, (store[r] ?? 0) - (kept[r] ?? 0));
  const perDay = smelter && forecast ? burnPerDay(smelter.level, forecast.pace) : 0;
  const lines: [ResourceId, number][] = valid ? [[good, tons], [fuel, burnFuel(tons)]] : [[good, 0], [fuel, 0]];
  return (
    <SpendReview title={words.title(resourceName(lang, good))} where={planet.name}
      action={valid ? `${words.key} · ${tonnes(tons, lang)}` : words.key}
      icon={<Flame size={22} aria-hidden />} close={close}
      refusal={!smelter ? words.noSmelter : valid ? null : words.upTo(tonnes(most, lang))}
      pay={async () => {
        await api.orderBurn(planet.id, { buildingId: smelter!.id, resource: good, fuel, tonnes: tons });
        await refresh?.();
      }}>
      {free.length > 1 && (
        <ReviewBlock title={words.smelter} icon={<Factory size={15} aria-hidden />} wide>
          <div className="burn-choices" role="group" aria-label={words.smelter}>
            {free.map((s) => (
              <button type="button" className="ls-button" key={s.id} aria-pressed={s.id === smelter?.id} data-smelter={s.id} onClick={() => pick(s.id)}>
                {levelMark(lang, s.level)}{s.tileIndex !== null && ` · ${ledgerLabels[lang].plot(s.tileIndex + 1)}`}
              </button>
            ))}
          </div>
        </ReviewBlock>
      )}
      <ReviewBlock title={words.lost} icon={<Flame size={15} aria-hidden />} wide part="burn">
        <div className="burn-amount">
          <label htmlFor={id}>{words.amount}</label>
          <input type="range" min={1} max={Math.max(1, most)} step={1} value={valid ? tons : 1}
            aria-label={words.amount} onChange={(e) => type(e.target.value)} />
          <input id={id} type="number" inputMode="numeric" min={1} max={most} step={1} value={text}
            aria-invalid={!valid} onChange={(e) => type(e.target.value)} />
          <button type="button" className="ls-button" aria-pressed={tons === most} onClick={() => type(String(most))}>{words.all}</button>
        </div>
        <ul className="unlock-bill">
          {lines.map(([r, t]) => (
            <li key={r} data-good={r}>
              <ResourceIcon resource={r} size={26} decorative />
              <span>{resourceName(lang, r)}</span>
              <strong>{tonnes(t, lang)}</strong>
              <small>{words.inStore(tonnes(store[r] ?? 0, lang, 'stock'))}</small>
            </li>
          ))}
        </ul>
      </ReviewBlock>
      <ReviewBlock title={words.fuel} icon={<Fuel size={15} aria-hidden />} wide>
        <div className="burn-choices" role="group" aria-label={words.fuel}>
          {burnFuels(good, {}, {}).map((r) => (
            <button type="button" className="ls-button" key={r} aria-pressed={r === fuel} data-fuel={r} onClick={() => choose(r)}>
              <ResourceIcon resource={r} size={26} decorative />
              <span>{resourceName(lang, r)}</span>
              <small>{tonnes(spare(r), lang, 'stock')}</small>
            </button>
          ))}
        </div>
        {valid && spare(fuel) + 1e-9 < burnFuel(tons) &&
          <p className="burn-warning"><TriangleAlert size={15} aria-hidden /> {words.shortFuel(resourceName(lang, fuel))}</p>}
      </ReviewBlock>
      {forecast?.pace === 0 && (
        <ReviewBlock title={words.time} icon={<Hourglass size={15} aria-hidden />} wide>
          <p className="burn-warning"><TriangleAlert size={15} aria-hidden /> {words.noCrew}</p>
        </ReviewBlock>
      )}
      {valid && perDay > 0 && <TimeBlock hours={(tons / perDay) * GAME_DAY_SECONDS / 3600} scale={scale} />}
      {!!forecast?.notMade.length && (
        <ReviewBlock title={words.notMade} icon={<Factory size={15} aria-hidden />}>
          <ul className="unlock-bill">
            {forecast.notMade.map((f) => (
              <li key={f.resource}>
                <ResourceIcon resource={f.resource} size={26} decorative />
                <span>{resourceName(lang, f.resource)}</span>
                <strong>{words.aDay(tonnes(Math.round(f.tPerDay * 100) / 100, lang))}</strong>
              </li>
            ))}
          </ul>
        </ReviewBlock>
      )}
      <p className="unlock-final">{words.final}</p>
    </SpendReview>
  );
}

/** Under « Can be spent ». Absent from a world with no smelter, and for a good
 * of which nothing can burn. */
export function BurnKey({ good, stock }: {
  good: ResourceId; stock: Partial<Record<ResourceId, { amount: number }>>;
}) {
  const source = useContext(StockUsesContext), lang = useLanguage(), words = burnLabels[lang];
  const [shown, show] = useState(false);
  if (!source) return null;
  const { planet } = source.reading;
  const { any, free } = burnChoices(planet);
  const store: Store = Object.fromEntries(Object.entries(stock).map(([r, q]) => [r, q.amount]));
  if (!shown && (!any || burnable(good, store, planet.worksStore.kept) < 1)) return null;
  return (
    // The review stands above the inspection: its arrows do not change the product behind.
    <div className="burn-block" onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" className="sample-key burn-key" aria-haspopup="dialog" aria-expanded={shown}
        disabled={!free.length} onClick={() => show(true)}>
        <Flame size={16} aria-hidden />
        <span>{words.key}</span>
        {!free.length && <small>{words.noSmelter}</small>}
      </button>
      {shown && <BurnReview planet={planet} good={good} store={store} refresh={source.refresh} close={() => show(false)} />}
    </div>
  );
}
