/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
import { useId } from 'react';
import { CircleAlert, Fuel, RotateCw } from 'lucide-react';
import type { ResourceId } from '@atg/shared';
import { ResourceIcon } from '../components/InventoryVisuals';
import { fuelLabels } from '../i18n/fuelLabels';
import { usePortText } from '../exchange/portText';
import type { ReviewRow } from '../exchange/desk';
import type { FuelTenderState } from './tender';
import './fuel.css';

/** Six digits are enough for the screen. The signature keeps the exact figure. */
const shown = (n: number) => Number(n.toPrecision(6));

/** Goods and fuels handed over, in the order given: "1 T Ore + 1.5 T Cold fuel". */
export function useParcelList() {
  const { tonnes, resourceName } = usePortText();
  return (parcels: ReadonlyArray<{ resource: ResourceId; tons: number }>) => parcels
    .map(({ resource, tons }) => `${tonnes(shown(tons))} ${resourceName(resource)}`).join(' + ');
}

/** Nothing while the hold covers the price. Otherwise the missing part, its
 * cost in each type of fuel, and what the chosen one takes and leaves. */
export function FuelTender({ tender }: { tender: FuelTenderState }) {
  const { tonnes, number, resourceName, lang } = usePortText();
  const words = fuelLabels[lang];
  const name = useId();
  if (!(tender.shortT > 0)) return null;
  const { quotes, picked } = tender;
  return (
    <fieldset className="fuel-tender">
      <legend><Fuel size={15} aria-hidden />{words.title}</legend>
      <p>{words.short(tonnes(shown(tender.shortT)), resourceName(tender.resource))}</p>
      {!quotes && (tender.failed
        ? <p role="alert" className="fuel-tender__failed">
          <span>{words.unread}</span>
          <button type="button" onClick={tender.reload}><RotateCw size={15} aria-hidden />{words.retry}</button>
        </p>
        : <p role="status">{words.reading}</p>)}
      {quotes && <div className="fuel-tender__types">
        {quotes.map(({ fuel, parts, buying }) => (
          <label key={fuel} data-short={parts.shortT > 0 || undefined}>
            <input type="radio" name={name} value={fuel} checked={picked?.fuel === fuel} disabled={buying}
              onChange={() => tender.pick(fuel)} />
            <span aria-hidden><ResourceIcon resource={fuel} size={26} /></span>
            <span>{resourceName(fuel)}</span>
            <strong>
              {!buying && parts.shortT > 0 && <CircleAlert size={14} role="img" aria-label={words.notEnough} />}
              {buying ? words.buying : tonnes(shown(parts.fuelT))}
            </strong>
          </label>
        ))}
      </div>}
      {picked && <dl aria-live="polite">
        <div><dt>{words.rate}</dt><dd>{tonnes(shown(picked.rate))}</dd></div>
        {tender.depot ? <>
          <div><dt>{tender.depot.title ? words.fromTitle : words.fromStock}</dt>
            <dd>{tonnes(shown(picked.parts.fuelT))}</dd></div>
          <div><dt>{words.mayGive}</dt><dd>{tonnes(shown(tender.depot.mayT))}</dd></div>
          {tender.signature
            && <div><dt>{words.most}</dt><dd>{tonnes(shown(tender.signature.maxT))}</dd></div>}
        </> : tender.fromStock ? <>
          <div><dt>{words.fromStock}</dt><dd>{tonnes(shown(picked.parts.fromHoldT))}</dd></div>
          <div><dt>{words.leftStock}</dt><dd>{tonnes(shown(tender.leftT))}</dd></div>
        </> : <>
          <div><dt>{words.fromHold}</dt><dd>{tonnes(shown(picked.parts.fromHoldT))}</dd></div>
          <div><dt>{words.fromTank}</dt><dd>{tonnes(shown(picked.parts.fromTankT))}</dd></div>
          <div><dt>{words.left}</dt><dd>{number(shown(tender.leftT))} {words.units}</dd></div>
          {tender.keptT !== undefined
            && <div><dt>{words.kept}</dt><dd>{number(shown(tender.keptT))} {words.units}</dd></div>}
        </>}
      </dl>}
    </fieldset>
  );
}

/** The same figures on the receipt that the captain signs. */
export function useFuelReceipt(tender: FuelTenderState): ReviewRow[] {
  const { tonnes, number, resourceName, lang } = usePortText();
  const words = fuelLabels[lang];
  const { picked, signature } = tender;
  if (!picked || !signature) return [];
  const most: ReviewRow = [words.most, `${tonnes(shown(signature.maxT))} ${resourceName(picked.fuel)}`];
  if (tender.fromStock) return [most, [words.leftStock, tonnes(shown(tender.leftT))]];
  return [
    most,
    [words.fromTank, tonnes(shown(picked.parts.fromTankT))],
    [words.left, `${number(shown(tender.leftT))} ${words.units}`],
  ];
}
