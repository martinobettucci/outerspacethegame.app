/** @spec docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM.md §§6.16/9 | docs/DESIGN_SYSTEM_APP.md §14.101 | docs/MANUAL_PLAN.md §10.84 */
/** Who follows a Crusader and who stays, shared by both departure reviews. */
import { useId } from 'react';
import { Anchor, ArrowUpRight } from 'lucide-react';
import { people, travelsWith, type CompanyHull } from '@atg/shared';
import { localFleet, routeValue } from '../i18n/issuedNames';
import { tankLabel } from '../i18n/displayUnits';
import { orbitLabels } from '../i18n/orbitLabels';
import { foundingLoad } from '../i18n/berthLabels';
import './orbitCompany.css';

export function OrbitCompany({ lang, carrier, hulls: issued, failed, kept, codes, busy = false, onKeep }: {
  lang: 'en' | 'fr';
  carrier?: string;
  /** Null while the server has not answered. */
  hulls: CompanyHull[] | null;
  failed?: boolean;
  kept: ReadonlySet<string>;
  codes?: ReadonlyMap<string, string>;
  busy?: boolean;
  onKeep: (id: string) => void;
}) {
  const t = orbitLabels[lang];
  const heading = useId();
  const hulls = issued && localFleet(issued, lang);
  const goes = (hull: CompanyHull) => travelsWith(hull, kept);
  const twins = (name: string) => (hulls ?? []).filter((h) => h.name === name).length > 1;
  return (
    <section className="orbit-company" aria-labelledby={heading}>
      <h3 id={heading}>{t.title(carrier ?? '')}</h3>
      {!hulls ? (
        <p role="status" data-alert={failed || undefined}>{failed ? t.unread : t.reading}</p>
      ) : !hulls.length ? (
        <p>{t.none}</p>
      ) : (
        <>
          <p className="orbit-company__count" role="status">
            {t.count(hulls.filter(goes).length, hulls.filter((h) => !goes(h)).length)}
          </p>
          <ul>
            {hulls.map((hull) => {
              const leaves = goes(hull);
              const name = twins(hull.name) && codes?.get(hull.id) ? `${hull.name} · ${codes.get(hull.id)}` : hull.name;
              return (
                <li key={hull.id} data-leaves={leaves}>
                  <div>
                    <strong>{name}</strong>
                    <span className="orbit-company__state">
                      {leaves ? <ArrowUpRight size={14} aria-hidden /> : <Anchor size={14} aria-hidden />}
                      {leaves ? t.follows : t.stays} · {t.place[hull.place]}
                    </span>
                    <span>
                      {hull.fuel.capacity > 0
                        ? `${t.fuel} ${routeValue(hull.fuel.units, lang, 1)} / ${routeValue(hull.fuel.capacity, lang, 1)} u ${tankLabel(lang, hull.fuel.grade)}`
                        : t.noTank}
                      {hull.settlers > 0 && ` · ${people(hull.settlers, lang)} ${t.settlers}`}
                    </span>
                    {leaves && hull.foundingSupplies && <span>{foundingLoad(lang, hull.foundingSupplies)}</span>}
                    {hull.reason && <span data-alert>{hull.reason[lang]}</span>}
                    {!leaves && hull.follows && <span>{t.kept}</span>}
                  </div>
                  {hull.follows && hull.place !== 'berth' && (
                    <button type="button" data-hull={hull.id} aria-pressed={kept.has(hull.id)} aria-disabled={busy}
                      aria-label={t.keepName(name)} onClick={() => { if (!busy) onKeep(hull.id); }}>
                      {t.keep}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <p>{t.note}</p>
        </>
      )}
    </section>
  );
}
