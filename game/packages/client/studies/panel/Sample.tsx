/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** The real panel of one building in one state, with the blocks that the colony screen gives it. */
import { BuildingPanel } from '../../src/components/BuildingPanel';
import { BuildingPost } from '../../src/components/BuildingPost';
import { Atmosphere } from '../../src/engineering/Atmosphere';
import { YardDesk } from '../../src/engineering/OrbitalInstruments';
import { DurationProvider } from '../../src/hooks/durations';
import { useLanguage } from '../../src/i18n/session';
import SpaceportPress from '../../src/plans/SpaceportPress';
import { gates, orders, settled, specimen, type PanelState } from './states';
import type { BuildingKey } from '@atg/shared';

const no = () => {};

export function Sample({ of: key, state, press = true, close = no }: {
  of: BuildingKey; state: PanelState; press?: boolean; close?: () => void;
}) {
  const lang = useLanguage();
  const { site, building, world, extra, cap } = specimen(key, state);
  return (
    <DurationProvider value={1}>
      <BuildingPanel key={key + state} lang={lang} bodyId="w" refresh={settled} site={site} building={building} storage={world} world={world}
        climate={world.climate} post={<BuildingPost world={world} building={building} hand={[]} refresh={settled} />}
        civilTools={key === 'artificial_planet_yard' ? <YardDesk world={world} site={key} open={no} deliver={no} />
          : key === 'terraformer' ? <Atmosphere world={world} site={building} scale={1} refresh={settled} locate={no} /> : undefined}
        launchWorld={extra.launchWorld} probes={world.probes} colony={extra.colony}
        printDesk={key === 'spaceport' && press && <SpaceportPress planet={world} lang={lang} siteId={key} printing={false} order={settled} />}
        openDefense={no} openChart={no} docks={extra.docks} vehicles={world.vehicles} stargateContext={gates} triadNudge={null}
        workforceAssignable={world.workforceAssignable} workforceAssigned={world.workforceAssigned} maxLevelBySeed={cap}
        openSite={no} onClose={close} onApply={no} onSaveMarketSlot={no} onSeedAmm={no} onAmmLiquidity={no} shipBuilds={[]}
        gearInventory={extra.gear} onFabricate={no} onStudy={no} onDisassemble={settled} onBuildShip={no} onRetool={no} farmOrders={orders}
        onRetoolRecipe={no} scale={1} ore={world.stock.ore!.amount} repairBlocked={false} onLocate={no} onRepair={settled} onGenericMine={no}
        onLevelUp={no} onDemolish={no} onWork={settled} workBusy={false} onAbandon={no} />
    </DurationProvider>
  );
}
