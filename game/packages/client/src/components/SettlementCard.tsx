/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/MANUAL_PLAN.md §10.81 */
import { useEffect, useRef } from 'react';
import { BarChart3, Landmark, Package, Users, X } from 'lucide-react';
import type { SettlementLook } from '../scenes/settlement';
import { formatPeople } from '../i18n/displayUnits';
import { settlementLabels } from '../i18n/settlementLabels';

/** The windows a captain already has for the people of a world. */
export type Desk = keyof (typeof settlementLabels)['en']['desks'];
const icons = { population: Users, supplies: Package, government: Landmark, statistics: BarChart3 };
const desks = Object.keys(icons) as Desk[];

/** What the settlement dome opens. A derelict one says what it is, no more. */
export function SettlementCard({
  world,
  look,
  population,
  popCap,
  asleep,
  lang,
  open,
  close,
}: {
  world: string;
  look: NonNullable<SettlementLook>;
  population: number;
  popCap: number;
  asleep: boolean;
  lang: 'en' | 'fr';
  open?: (desk: Desk) => void;
  close: () => void;
}) {
  const words = settlementLabels[lang];
  const card = useRef<HTMLElement>(null);
  useEffect(() => card.current?.focus({ preventScroll: true }), []);
  const living = look === 'living';
  const title = (living ? words.dome : words.ruin) + ' · ' + world;
  return (
    <aside
      ref={card}
      tabIndex={-1}
      className="station-card settlement-card"
      data-look={look}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button type="button" className="station-card__close" aria-label={words.close} onClick={close}>
          <X size={16} aria-hidden />
        </button>
      </header>
      {living ? (
        <>
          <p className="station-card__gauge">
            {words.residents}{' '}
            <b>
              {formatPeople(lang, population)} / {formatPeople(lang, popCap)}
            </b>
          </p>
          {asleep && <p>{words.asleep}</p>}
          {open && (
            <div role="group" aria-label={words.affairs} className="settlement-desks">
              {desks.map((desk) => {
                const Icon = icons[desk];
                return (
                  <button type="button" key={desk} onClick={() => open(desk)}>
                    <Icon size={16} aria-hidden /> {words.desks[desk]}
                  </button>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <p>{words.ruinNote}</p>
      )}
    </aside>
  );
}
