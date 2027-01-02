/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { BookOpen, Crosshair, Users, Rocket } from 'lucide-react';
import {
  COLONY_MIN_SETTLERS,
  residentsOf,
  stableSplit,
  breathesFromStock,
  settlerManifestTotal,
} from '@atg/shared';
import { useAppState } from '../state';
import type { PlanetDetail, ShipView } from '../api';
import { LandfallChecklist } from './LandfallChecklist';
import type { Bank } from '../i18n/banks';
import { partyNeeds } from './partyNeeds';
import { WorldLens } from './WorldLens';
import { routeValue } from '../i18n/issuedNames';
export function SurveyTarget({
  lang,
  planet: p,
  fleet,
  index,
  count,
  openHelp,
}: {
  lang: 'en' | 'fr';
  planet: PlanetDetail;
  fleet: ShipView[];
  index: number;
  count: number;
  openHelp: () => void;
}) {
  const { setView } = useAppState(),
    fr = lang === 'fr';
  const civic = fleet.filter(
    (s) =>
      s.hullCategory === 'civil' && s.status === 'docked' && s.dockedBodyId === p.id && !s.followShipId,
  );
  const tender = civic.find((s) => s.settlers > 0);
  const ship =
    tender ??
    fleet.find((s) => s.hullCategory === 'civil' && s.status === 'hovering' && s.hoverBodyId === p.id) ??
    fleet.find((s) => s.hullCategory === 'civil');
  const cargo =
    fleet.find((s) => s.hullCategory === 'cargo' && s.dockedBodyId === p.id) ??
    fleet.find((s) => s.hullCategory === 'cargo');
  const approach = (s: ShipView | undefined, bank: Bank) =>
    s ? setView({ kind: 'galaxy', shipId: s.id, bank }) : setView({ kind: 'galaxy', fleet: true });
  const cohorts = civic.reduce(
    (n, s) => ({
      children: n.children + s.settlerManifest.children,
      actives: n.actives + s.settlerManifest.actives,
      seniors: n.seniors + s.settlerManifest.seniors,
    }),
    { children: 0, actives: 0, seniors: 0 },
  );
  const people = settlerManifestTotal(cohorts);
  const aboard = partyNeeds(civic.map((s) => s.settlerPeoples));
  const day = people >= COLONY_MIN_SETTLERS || aboard.forgedOnly
    ? aboard : partyNeeds([residentsOf(stableSplit(COLONY_MIN_SETTLERS), null)]);
  const supply = p.foundingStock;
  const climate = fr
    ? { temperate: 'tempéré', poison: 'toxique', cold: 'froid', hot: 'chaud' }[p.climate]
    : p.climate;
  const unoccupied = p.awaitingFounders;
  const transport = p.climate === 'poison' ? cargo : ship;
  const berth = transport?.status === 'docked' ? transport : undefined;
  const range = berth ? Math.hypot(p.x - berth.x, p.y - berth.y) : 0;
  return (
    <section className="rg-target" aria-label={(fr ? 'Relevé de ' : 'Survey of ') + p.name}>
      <WorldLens
        key={p.id}
        w={{ id: p.id, name: p.name, climate: p.climate, grade: p.quality }}
        index={index}
        count={count}
        cohorts={cohorts}
        lang={lang}
        settled={!unoccupied}
      />
      <div className="rg-body">
        <strong>{p.name}</strong>
        <b>
          {p.quality} · {climate} · {p.tiles} {fr ? 'sites' : 'tiles'}
        </b>
        <small>
          {routeValue(p.x, lang, 2)} / {routeValue(p.y, lang, 2)} pc
        </small>
      </div>
      <div className="rg-actions">
        <button type="button" className="rg-key" onClick={() => setView({ kind: 'galaxy', bodyId: p.id })}>
          <Crosshair />
          {fr ? 'Situer sur la carte' : 'Locate on chart'}
        </button>
        {!unoccupied ? (
          <button
            type="button"
            className="rg-key"
            onClick={() => setView({ kind: 'planet', planetId: p.id })}
          >
            <Rocket />
            {fr ? 'Ouvrir la planète' : 'Open planet'}
          </button>
        ) : (
          <button
            type="button"
            className="rg-key"
            onClick={() => (p.climate === 'poison' ? approach(cargo, 'Hold') : approach(ship, 'Cabin'))}
          >
            <Users />
            {p.climate === 'poison'
              ? fr
                ? 'Cargo orbital'
                : 'Orbital cargo'
              : tender
                ? fr
                  ? 'Débarquement'
                  : 'Disembark settlers'
                : fr
                  ? 'Transport civil'
                  : 'Civil transport'}
          </button>
        )}
        <button
          type="button"
          className="rg-key"
          aria-label={fr ? 'Manuel' : 'Read manual'}
          onClick={openHelp}
        >
          <BookOpen />
        </button>
      </div>
      {unoccupied && berth && range > 0 && (
        <small>
          {berth.name} → {p.name} · {routeValue(range, lang, 2)} pc{' '}
          {fr ? 'depuis le quai actuel' : 'from current berth'}
        </small>
      )}
      {unoccupied && (
        <>
          <LandfallChecklist
            lang={lang}
            world={p.name}
            climate={p.climate}
            minimum={COLONY_MIN_SETTLERS}
            present={p.population}
            aboard={people}
            waterKg={(supply?.water ?? 0) * 1000}
            oxygenKg={(supply?.oxygen ?? 0) * 1000}
            foodKg={day.mealsIn(supply?.foods ?? {}) * 1000}
            forgedOnly={day.forgedOnly}
            cells={supply?.cells != null ? { stock: supply.cells, day: day.cellsT } : undefined}
            parts={supply?.parts != null ? { stock: supply.parts, day: day.partsT } : undefined}
            dayWaterKg={day.waterT * 1000}
            dayOxygenKg={
              breathesFromStock(p.climate)
                ? day.oxygenT * 1000 + (supply?.orbitOxygen ?? 0) * 1000
                : 0
            }
            dayFoodKg={day.foodT * 1000}
            hasCivilian={!!civic.length}
            onFleet={() => approach(ship, 'Cabin')}
            onFreight={() => approach(cargo, 'Hold')}
            onHelp={openHelp}
          />
          {people < COLONY_MIN_SETTLERS && p.climate !== 'poison' && (
            <small>
              {fr
                ? 'Estimation pour une pyramide des âges de référence. Le contrôle final utilise les passagers réels.'
                : 'Forecast for a typical age mix. The final check uses actual passengers.'}
            </small>
          )}
        </>
      )}
    </section>
  );
}
