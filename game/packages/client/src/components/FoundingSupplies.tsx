/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O5-27 | docs/DAT.md §14.88 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/12 | docs/DAT.md §14.88 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
import { TriangleAlert } from 'lucide-react';
import {
  canSettleWithHull, COLONY_MIN_SETTLERS, emptyResidents, foundingSupplies, GAME_DAY_SECONDS, hasLivingResidents, isExpedition,
  type HomeReserves, type HomeShortage, type Residents,
} from '@atg/shared';
import { useAppState } from '../state';
import { SupplyCauseKey, type CauseProps } from './SupplyCause';
import type { PlanetDetail, ShipView } from '../api';
import { durationPair, useTimeBasis } from '../hooks/durations';
import { berthLabels } from '../i18n/berthLabels';
import { localeFor } from '../i18n/catalogue';
import { formatPeople, tankLabel } from '../i18n/displayUnits';
import { needsLabels } from '../i18n/needsLabels';
import { statsLabels } from '../i18n/statsLabels';
import { useLanguage } from '../i18n/session';
import { resourceName } from '../i18n/terms';
import { foodsIn } from '../watch/crewReserves';
import './foundingSupplies.css';

export type Pantry = Readonly<Record<string, number>>;

/** A stock reading reduced to the amounts the supplies may use. */
export function pantryOf(stock: PlanetDetail['stock']): Pantry {
  return Object.fromEntries(Object.entries(stock).map(([key, line]) => [key, line.amount]));
}

/** The reserves of the departure world, read like its own screen. */
export function reservesOf(planet: PlanetDetail): HomeReserves {
  return { shift: planet.shift ?? null, supplyCalendar: planet.supplyCalendar, stock: planet.stock, table: planet.table };
}

/** Expeditions of this departure that still have to load their supplies. */
export function awaitingSupplies(ships: readonly ShipView[]) {
  return ships.filter((ship) => !ship.foundingSupplies && isExpedition({
    category: ship.hullCategory, size: ship.hullSize, items: ship.itemCargo, settlers: ship.settlers,
  }));
}

/** Why the launch has to wait. A failed reading is left to the server. */
export function supplyHold(
  homeId: string | undefined, reading: { id: string; stock: Pantry | null } | undefined, expeditions: number | readonly Residents[],
): 'reading' | 'short' | null {
  if (!homeId) return null;
  if (reading?.id !== homeId) return 'reading';
  return reading.stock && !foundingSupplies(reading.stock, expeditions).draw ? 'short' : null;
}

/** The peoples of each expedition. The supplies fit them. */
export const groupsOf = (ships: readonly Pick<ShipView, 'settlerPeoples'>[]) => ships.map((ship) => ship.settlerPeoples);

/** The debit and what is missing, before the order and never from memory.
 * Figures are rounded so that a shortage can never read as zero. */
export function SupplyTable({ stock, expeditions = 1 }: { stock: Pantry; expeditions?: number | readonly Residents[] }) {
  const lang = useLanguage(), words = berthLabels[lang];
  const { lines } = foundingSupplies(stock, expeditions);
  const coolant = typeof expeditions !== 'number' && !expeditions.some(hasLivingResidents)
    && lines.some(line => line.key === 'cells');
  if (!lines.length) return null;
  const tons = (value: number, round: (n: number) => number) =>
    (round(value * 10) / 10).toLocaleString(localeFor(lang), { maximumFractionDigits: 1 }) + '\u00a0T';
  return (<>
    <table className="founding-supplies">
      <thead>
        <tr>
          <td />
          <th scope="col">{words.need}</th>
          <th scope="col">{words.stock}</th>
          <th scope="col">{words.after}</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.key} data-short={(line.missing > 0 && !line.optional) || undefined}>
            <th scope="row">{coolant && line.key === 'water' ? needsLabels[lang].coolant : words.goods[line.key]}
              {line.foods && foodsIn(line.foods).map(([food, tonnes]) => <small key={food}>{resourceName(lang, food)} {tons(tonnes, Math.round)}</small>)}
            </th>
            {/* What leaves, as the fleet check writes it: never more than the stock.
              * @spec docs/BACKLOG.md#O6-72 | docs/DESIGN_SYSTEM_APP.md §14.104 */}
            <td>{line.missing > 0 ? tons(line.tons - line.missing, (n) => Math.floor(n + 1e-6)) : tons(line.tons, Math.round)}</td>
            <td>{tons(line.available, Math.floor)}</td>
            <td>
              {line.missing > 0
                ? <strong>{tons(line.missing, Math.ceil)} {line.optional ? words.shortfall : words.missing}</strong>
                : tons(line.available - line.tons, Math.floor)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    {coolant && lines.some(line => line.key === 'water' && line.missing > 0) && <p>{statsLabels[lang].forged.water}</p>}
    {lines.some((line) => line.optional && line.missing > 0) && <p>{words.optionalNote}</p>}
  </>);
}

/** Course review. The stock belongs to the world the expedition leaves. */
export function SupplyReview({ world, stock, unknown, expeditions }: {
  world: string | null; stock: Pantry | null; unknown: boolean; expeditions: number | readonly Residents[];
}) {
  const words = berthLabels[useLanguage()];
  return (
    <section className="founding-review" aria-label={words.supplies}>
      <strong>{words.supplies}</strong>
      {!world ? <p data-alert>{words.suppliesElsewhere}</p>
        : stock ? <><SupplyTable stock={stock} expeditions={expeditions} /><p>{words.suppliesFrom(world)}</p></>
        : <p>{unknown ? words.suppliesUnknown : words.suppliesReading}</p>}
    </section>
  );
}

/** Review of an abandonment. The last residents board even when a ton is
 * missing, so the consequence is said before an order that is final. */
export function LastSupplies({ stock, category, size, items, settlers, group = emptyResidents() }: {
  stock: Pantry; category: string; size: string | null; items: readonly string[]; settlers: number; group?: Residents;
}) {
  const lang = useLanguage(), words = berthLabels[lang];
  if (!canSettleWithHull({ category, size })) return null;
  const founding = isExpedition({ category, size, items, settlers });
  const loaded = founding && !!foundingSupplies(stock, [group]).draw;
  return (
    <section className="founding-review" aria-label={words.supplies}>
      <strong>{words.supplies}</strong>
      {founding && <SupplyTable stock={stock} expeditions={[group]} />}
      {loaded ? <p>{words.lastLoad}</p>
        : <p data-alert>{founding ? words.lastShort : words.lastUnready(formatPeople(lang, COLONY_MIN_SETTLERS))}</p>}
    </section>
  );
}

function DepartureCause({ planetId, ...props }: CauseProps & { planetId: string }) {
  const { setView } = useAppState();
  return <SupplyCauseKey {...props} inspect={stock => setView({ kind: 'planet', planetId, stock })} />;
}

/** Said beside the launch key when the departure leaves too little at home.
 * It informs: the order stays open.
 * @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
export function HomeWarning({ world, low, id, planetId, amountsShown }: {
  world: string; low: readonly HomeShortage[]; id?: string; planetId?: string; amountsShown?: boolean;
}) {
  const lang = useLanguage(), words = berthLabels[lang], basis = useTimeBasis();
  if (!low.length) return null;
  return (
    <div className="home-warning" role="note" id={id}>
      <TriangleAlert size={16} aria-hidden />
      <div>
        <strong>{words.homeLow(world)}</strong>
        <ul>
          {low.map(({ key, fuelType, left, days, forgedOnly, cause }, index) => {
            const good = forgedOnly && key === 'water' ? needsLabels[lang].coolant : key === 'fuel' ? words.homeFuel(tankLabel(lang, fuelType ?? '')) : words.goods[key];
            // Rounded down: the warning never promises more than there is.
            const shown = Math.floor(left * 10 + 1e-6) / 10;
            const amount = shown.toLocaleString(localeFor(lang), { maximumFractionDigits: 1 }) + (key === 'fuel' ? ' u' : ' T');
            const time = days && durationPair(days * GAME_DAY_SECONDS * 1000, basis, lang);
            return (
              <li key={key + (fuelType ?? '')}>
                {!time ? words.homeEmpty(good)
                  : (amountsShown && key !== 'fuel') || shown <= 0 ? good + ' · ' + statsLabels[lang].left(time)
                  : words.homeRunway(good, amount, time)}
                {cause && planetId && <DepartureCause resource={cause.resource} lang={lang} planetId={planetId}
                  interval={cause.days > 0 ? durationPair(cause.days * GAME_DAY_SECONDS * 1000, basis, lang) : null}
                  dated={(cause.days > 0 && cause.days === days) || low.some(l => l.key === cause.resource && l.days === cause.days)}
                  compact={low.slice(0, index).some(l => l.cause?.resource === cause.resource && l.cause.days === cause.days)} />}
                {forgedOnly && (key === 'water' || key === 'cells') && <> · {statsLabels[lang].forged[key]}</>}
              </li>
            );
          })}
        </ul>
        <span>{words.homeOpen}</span>
      </div>
    </div>
  );
}
