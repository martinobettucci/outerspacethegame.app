/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** The head of a building panel. It never folds and it alone says what the
 * building is, its level, its state and why it stands still. */
import { hasLivingResidents } from '@atg/shared';
import { censusOf } from '../colonyCensus';
import { serviceLevel, siteLimit, type crewShares } from '../serviceLevel';
import { CrewSupplies, Standby, supplyName } from '../Standby';
import type { ReactNode, RefObject } from 'react';
import { UsersRound, X } from 'lucide-react';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { RoomKey } from '../../interior/RoomKey';
import type { PanelInterior } from '../../interior/useInterior';
import { levelMark, term } from '../../i18n/catalogue';
import { siteName } from '../../i18n/genericMine';
import { textFor } from '../../i18n/language';
import { noTeam, teamRemedy } from '../../i18n/noTeam';
import type { Language } from '../../i18n/terms';
import { sitePicture } from '../../scenes/three/siteActivity';
import type { SiteReading } from '../../scenes/three/worksite/site';
import { ResourceInline } from '../InventoryVisuals';
import { DarkPlot } from '../LandDesk';
import { ToneIcon } from '../SurfaceNotes';
import { InspectFacility } from '../WorkshopMonitor';

/** The words of a limit, wherever the panel names one. */
export const limitWords = (lang: Language, limit: string) => {
  const words = textFor(lang).planet;
  return limit.startsWith('input:') ? words.inputStarved + ' ' + term(lang, limit.slice(6)) : words.limiting[limit] ?? limit;
};

/** The state of the building already says that it is being refitted. */
export const stopOf = (building: PlanetBuilding) => {
  const limit = siteLimit(building);
  return limit && limit !== 'ok' && limit !== building.status ? limit : null;
};

function Stop({ limit, building, lang, crewLimit, showCrew }: {
  limit: string; building: PlanetBuilding; lang: Language; crewLimit: number; showCrew: () => void;
}) {
  const tone = limit === 'storage_full' || limit === 'deposit_dry' ? 'danger' : 'warning';
  const away = limit === 'no_team' && (building.workforce > 0 || crewLimit === 0);
  return (
    <div className="panel-stop" data-testid="panel-stop">
      <p className="ls-limiting-line" data-tone={tone}>
        <ToneIcon tone={tone} size={13} />
        {limit.startsWith('input:')
          ? <span className="cmd-limiting-resource">
            <span>{textFor(lang).planet.inputStarved}</span>
            <ResourceInline resource={limit.slice(6)} size={20} />
          </span>
          : <span>{limitWords(lang, limit)}{away && '. ' + teamRemedy(lang, building.workforce, crewLimit)}</span>}
      </p>
      {limit === 'no_team' && (
        <button type="button" className="ls-button" data-action="assign-crew" onClick={showCrew}>
          <UsersRound size={14} aria-hidden /> {noTeam[lang].edit}
        </button>
      )}
    </div>
  );
}

export function PanelHead({ team, building, site, world, lang, crewLimit, closeKey, onClose, showCrew, openSite, interior }: {
  team?: ReturnType<typeof crewShares>;
  building: PlanetBuilding; site: SiteReading; world?: PlanetDetail; lang: Language;
  /** The most people that this building could take. */
  crewLimit: number;
  closeKey: RefObject<HTMLButtonElement>;
  onClose: () => void; showCrew: () => void; openSite?: (id: string) => void; interior?: PanelInterior;
}): ReactNode {
  const limit = stopOf(building);
  const sleeping = (team?.standby ?? 0) * building.workforce;
  const held = sleeping > 0 && team && world && team.lacks.length > 0 && !limit?.startsWith('input:')
    && serviceLevel(building, world, team).hold === `input:${team.lacks[0]}`;
  const living = !held || hasLivingResidents(censusOf(world));
  const reason = held ? team.lacks.map(good => supplyName(lang, good, living)).join(' · ')
    : limit ? limitWords(lang, limit) : '';
  const lamp = building.status === 'active' ? 'success' : building.status === 'demolishing' ? 'danger' : 'warning';
  const land = world?.land?.buildingId;
  return (
    <>
      <header className="ls-inspector-header">
        <InspectFacility lang={lang} site={site} reason={reason}
          source={sitePicture(building)} />
        <div className="ls-inspector-heading">
          <h3 className="ls-panel-title cmd-building-title">{siteName(lang, building)}</h3>
          <span className="panel-state">
            <b>{levelMark(lang, building.level)}{building.upgradeTo ? ' → ' + levelMark(lang, building.upgradeTo) : ''}</b>
            {/* A limit says the state by itself: never « active » above « no output ». */}
            {!(building.status === 'active' && (limit || held)) && <span className="ls-status-pill" data-tone={lamp}>{term(lang, building.status)}</span>}
          </span>
        </div>
        <button type="button" className="ls-icon-button" ref={closeKey} onClick={onClose} aria-label={textFor(lang).planet.close}>
          <X size={16} aria-hidden />
        </button>
      </header>
      {building.status === 'unpowered'
        ? <DarkPlot world={world} lang={lang} locate={land && openSite ? () => openSite(land) : undefined} />
        : held ? <div className="panel-stop" data-testid="panel-stop">
          <p className="ls-limiting-line" data-tone="warning">
            <Standby count={sleeping} lang={lang} />
            <CrewSupplies lacks={team.lacks} living={living} lang={lang} />
          </p>
        </div> : limit && <Stop limit={limit} building={building} lang={lang} crewLimit={crewLimit} showCrew={showCrew} />}
      {sleeping > 0 && !held && <Standby count={sleeping} lang={lang} />}
      <RoomKey interior={interior} />
    </>
  );
}
