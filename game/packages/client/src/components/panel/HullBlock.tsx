/** @spec docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** The hull that this yard lays next, and those on the slip. */
import { useEffect, useState } from 'react';
import { Anchor, Ship } from 'lucide-react';
import {
  beyondWorld, buildableSizes, governancePrivileges, HULLS, shipBuildCost, yardExitOf,
  type EngineType, type HullCategory, type HullSize, type HullTicket,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { hullHours } from '../../game/articleHours';
import { term } from '../../i18n/catalogue';
import { colonyLabels } from '../../i18n/colonyLabels';
import { textFor } from '../../i18n/language';
import type { Language } from '../../i18n/terms';
import { About } from '../About';
import { FirstMineNotice } from '../FirstMineNotice';
import { ResourceCost } from '../InventoryVisuals';
import { Installments, ProductionRow } from '../Machining';
import { YardReadout, type LaunchWorld } from '../YardReadout';
import { PanelBlock } from './PanelBlock';
import type { PanelProps } from './panelProps';

export function HullBlock({ building, world, launchWorld, yardEngine, maxLevelBySeed, shipBuilds, hullAsked, lang, onBuildShip }: {
  building: PlanetBuilding; world?: PlanetDetail; launchWorld?: LaunchWorld; yardEngine?: EngineType; maxLevelBySeed: number;
  shipBuilds?: HullTicket[]; hullAsked?: PanelProps['hullAsked']; lang: Language; onBuildShip: NonNullable<PanelProps['onBuildShip']>;
}) {
  const words = textFor(lang).planet, legends = colonyLabels[lang];
  const industrial = governancePrivileges(world?.tech.governingArchetypes ?? []).industrialDuration;
  const [yardCategory, setYardCategory] = useState<HullCategory>('cargo');
  const [yardSize, setYardSize] = useState<HullSize>('s');
  const [yardName, setYardName] = useState('');
  useEffect(() => {
    if (!hullAsked) return;
    setYardCategory(hullAsked.category);
    setYardSize(hullAsked.size);
  }, [hullAsked]);
  return (
    <PanelBlock id="hulls" icon={Ship} help="hull" target="hull" figure={shipBuilds?.length || null}>
      <Installments/>
      {shipBuilds && shipBuilds.length > 0 && (
        <div className="ls-queue">
          <span className="ls-panel-kicker">{words.yardPending}</span>
          {shipBuilds.map((build) => (
            <div
              key={build.id}
              className="ls-queue-item"
            >
              <span className="ls-queue-item__identity">
                <strong>{build.name}</strong>
                <span>
                  {term(lang, build.category)} {build.size.toUpperCase()}
                </span>
              </span>
              <ProductionRow ticket={build} label={legends.hullAssembly} details/>
            </div>
          ))}
        </div>
      )}

      <div className="ls-inline-fields">
        <label className="ls-field">
          <span>{words.yardCategory}</span>
          <select
            aria-label={words.yardCategory}
            className="ls-select"
            value={yardCategory}
            onChange={(event) =>
              setYardCategory(event.target.value as typeof yardCategory)
            }
          >
            {(['cargo', 'civil', 'combat'] as const).map((category) => (
              <option key={category} value={category}>
                {term(lang, category)}
              </option>
            ))}
          </select>
        </label>
        <label className="ls-field">
          <span>{words.yardSize}</span>
          <select
            aria-label={words.yardSize}
            className="ls-select"
            value={yardSize}
            onChange={(event) =>
              setYardSize(event.target.value as typeof yardSize)
            }
          >
            {(['s', 'm', 'l'] as const).map((size) => (
              <option
                key={size}
                value={size}
                disabled={
                  !buildableSizes(
                    building.level as 1 | 2 | 3,
                  ).includes(size)
                }
              >
                {size.toUpperCase()}
                {!buildableSizes(
                  building.level as 1 | 2 | 3,
                ).includes(size)
                  ? ` — ${words.yardSizeLocked}${maxLevelBySeed < 3 ? '. ' + beyondWorld[lang] : ''}`
                  : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
      <About kind="hull" itemKey={`${yardCategory}_${yardSize}`} />

      <YardReadout world={launchWorld} category={yardCategory} size={yardSize} engine={yardEngine}
        hours={hullHours(building, yardSize, industrial)}/>
      <ResourceCost
        cost={shipBuildCost(
          HULLS[
            `${yardCategory}_${yardSize}` as `${HullCategory}_${HullSize}`
          ],
          building.level as 1 | 2 | 3,
        )}
      />

      <label className="ls-field">
        <span>{words.yardName}</span>
        <input
          aria-label={words.yardName}
          className="ls-input"
          placeholder={words.yardName}
          value={yardName}
          onChange={(event) => setYardName(event.target.value)}
        />
      </label>
      <FirstMineNotice
        id="yard-first-mine"
        world={world}
        instalments
        oreT={shipBuildCost(
          HULLS[`${yardCategory}_${yardSize}` as `${HullCategory}_${HullSize}`],
          building.level as 1 | 2 | 3,
        ).ore ?? 0}
      />
      <button
        type="button"
        className="ls-button ls-button--block"
        data-use-key
        aria-describedby="yard-first-mine yard-exit"
        disabled={!!launchWorld?.yardExits && yardExitOf(yardCategory, yardSize, launchWorld.yardExits) === 'none'}
        onClick={() =>
          onBuildShip({
            yardId:building.id,
            category: yardCategory,
            size: yardSize,
            name: yardName,
            // W2 : la coque naît avec l'outillage de CE chantier
            // (undefined = natal, le serveur résout).
            engine: yardEngine,
          })
        }
      >
        <Anchor size={13} aria-hidden /> {words.yardBuild}
      </button>
    </PanelBlock>
  );
}
