/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/DESIGN_SYSTEM.md §§1.5, 6–9 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §§13, 15, 22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
import { useId, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Send, TriangleAlert } from 'lucide-react';
import { GEAR, JUNK_CELL_PC, junkHitHp, junkWearHpPerDay } from '@atg/shared';
import type { JunkFieldView, ShipView } from '../api';
import { debrisFamily } from '../scenes/debrisField';
import { hullPortrait } from '../scenes/three/VesselStage';
import { useLanguage } from '../i18n/session';
import { debrisLabels } from '../i18n/debrisLabels';
import { identity } from './Rendezvous';
import { debrisCraft } from './recovery';
import { routeValue } from '../i18n/issuedNames';

/** Mass, cost for a hull without plating and equipment of one debris field, and one order. */
export function DebrisWatch({
  field,
  fleet,
  codes,
  select,
}: {
  field: JunkFieldView;
  fleet: ShipView[];
  codes: ReadonlyMap<string, string>;
  select: (ship: ShipView, approach: boolean) => void;
}) {
  const lang = useLanguage();
  const words = debrisLabels[lang];
  const [open, setOpen] = useState(false);
  const list = useId();
  const craft = debrisCraft(field, fleet);
  const equipped = craft.some((c) => c.collector);
  return (
    <>
      <div className="watch-ident">
        <b>{words.families[debrisFamily(field.id)]}</b>
        <span>
          {words.cell} · {codes.get(field.id)}
        </span>
      </div>
      <dl>
        <dt>Position</dt>
        <dd>
          {routeValue(field.x, lang, 2)} · {routeValue(field.y, lang, 2)} pc
        </dd>
        <dt>{words.mass}</dt>
        <dd>{words.tonnes(field.amountT)}</dd>
        <dt>{words.pass}</dt>
        <dd className="watch-danger">{words.hit(junkHitHp(field.amountT))}</dd>
        <dt>{words.stay}</dt>
        <dd className="watch-danger">{words.wear(junkWearHpPerDay(field.amountT))}</dd>
        <dt>{words.equipment}</dt>
        <dd>{words.collector}</dd>
      </dl>
      {equipped ? (
        <p>{words.howTo(JUNK_CELL_PC)}</p>
      ) : (
        <p className="watch-lacking">
          <TriangleAlert size={16} aria-hidden />
          <span>
            <b>{words.noCollector}</b> {words.where(GEAR.junk_collector!.fabricatorMinLevel!)}
          </span>
        </p>
      )}
      {craft.length === 0 ? (
        <p>{words.noShip}</p>
      ) : (
        <button
          type="button"
          className="chart-key chart-key--hot watch-send"
          aria-expanded={open}
          aria-controls={list}
          onClick={() => setOpen(!open)}
        >
          <Send size={16} aria-hidden />
          {words.send}
          <ChevronDown size={15} aria-hidden />
        </button>
      )}
      <div id={list} hidden={!open} className="craft-roster watch-fleet" role="group" aria-label={words.send}>
        <ul>
          {open &&
            craft.map(({ ship, collector, distance, here, reason }) => {
              const state = reason ? words.reasons[reason] : here ? words.here : null;
              return (
                <li key={ship.id}>
                  <button
                    type="button"
                    data-collector={collector || undefined}
                    data-held={!!reason || undefined}
                    onClick={() => select(ship, !reason && !here)}
                  >
                    <img src={hullPortrait(ship)} width={44} height={30} alt="" draggable={false} />
                    <span>
                      <strong>{identity(ship, codes, lang)}</strong>
                      <small data-fit={collector || undefined}>
                        {collector && <Check size={12} aria-hidden />}
                        {collector ? words.fitted : words.unfitted} · {words.distance(distance)}
                      </small>
                      {state && <small className="watch-state">{state}</small>}
                    </span>
                    <ChevronRight size={15} aria-hidden />
                  </button>
                </li>
              );
            })}
        </ul>
      </div>
    </>
  );
}
