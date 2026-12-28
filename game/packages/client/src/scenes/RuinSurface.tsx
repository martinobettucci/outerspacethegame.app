/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.111 */
/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/MANUAL_PLAN.md §10.81 | docs/DAT.md §14.82 */
import { ARTIFICIAL_LAND } from '@atg/shared';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { PlanetIntel } from '@atg/shared';
import { api, type PlanetBuilding } from '../api';
import { useAppState } from '../state';
import { term } from '../i18n/catalogue';
import { settlementLabels } from '../i18n/settlementLabels';
import { ColonyBoard } from './ColonyBoard';
import { SkyReading } from './SkyReading';
import { SignalState } from '../components/SignalState';
import { hasRuins, type SurfaceWorld } from './settlement';

/** The survey names each building and its level, never its parcel or its
 * state: they are laid out in reading order and nothing runs. */
export function ruinedWorld(survey: PlanetIntel): SurfaceWorld {
  const tiles = survey.tiles ?? 0;
  // Its plots come after the natural ones, and it lies on none of them.
  const all = survey.buildings ?? [], land = all.find((b) => b.key === ARTIFICIAL_LAND);
  const plots = tiles + (land?.level ?? 0);
  const rows = [...all.filter((b) => b !== land), ...(land ? [land] : [])];
  return {
    id: survey.id,
    name: survey.name,
    tiles,
    climate: (survey.climate ?? 'temperate') as SurfaceWorld['climate'],
    ruins: true,
    population: 0,
    popCap: 0,
    colonizedAt: null,
    planetEfficiency: 0,
    workforceAssigned: 0,
    workforceAssignable: 0,
    buildings: rows.map(
      ({ key, level }, i): PlanetBuilding => ({
        id: survey.id + '-ruin-' + i,
        key: key as PlanetBuilding['key'],
        level,
        tileIndex: key !== ARTIFICIAL_LAND && i < plots ? i : null,
        status: 'active',
        completesAt: null,
        recipe: null,
        workforce: 0,
        runPct: 0,
        effBatchesPerDay: null,
        workforceOptimal: 0,
        workforceU: null,
        limiting: null,
        landing: null,
        dwellHours: null,
        reservedForSelf: null,
        visibility: null,
        marketSlots: null,
      }),
    ),
  };
}

/** A read-only look at a free world that still carries ruins. */
export function RuinSurface({ bodyId, lang }: { bodyId: string; lang: 'en' | 'fr' }) {
  const { me, setView } = useAppState();
  const [world, setWorld] = useState<SurfaceWorld | null>();
  const [selected, inspect] = useState<string | null>(null);
  const words = settlementLabels[lang];
  useEffect(() => {
    let left = false;
    api.bodyIntel(bodyId).then(
      ({ intel }) => !left && setWorld(hasRuins(intel) ? ruinedWorld(intel) : null),
      () => !left && setWorld(null),
    );
    return () => {
      left = true;
    };
  }, [bodyId]);
  const back = (
    <button type="button" className="ls-button" onClick={() => setView({ kind: 'galaxy', bodyId })}>
      <ArrowLeft size={16} aria-hidden /> {words.chart}
    </button>
  );
  if (!world)
    return (
      <SignalState kind={world === null ? 'empty' : 'wait'} area actions={back}>
        {world === null ? words.lost : words.reading}
      </SignalState>
    );
  return (
    <div className="planet-scene ruin-surface" data-climate={world.climate}>
      <div className="planet-stage">
        <ColonyBoard
          planet={world}
          craft={null}
          command={() => {}}
          closeUp={null}
          scale={me?.timeScale ?? 1}
          card={null}
          selected={selected}
          inspect={inspect}
          place={() => {}}
          cancel={() => inspect(null)}
        />
        <header className="planet-plaque">
          {back}
          <h2 title={world.name}>{world.name}</h2>
          <span>
            {words.surface} · {term(lang, world.climate)}
          </span>
          <SkyReading planet={world} scale={me?.timeScale ?? 1} lang={lang} />
        </header>
        <p className="ruin-note">{words.layout}</p>
      </div>
    </div>
  );
}
