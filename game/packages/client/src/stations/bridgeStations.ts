/** @spec docs/BACKLOG.md#O1-72 | docs/DAT.md §14.82 | docs/DESIGN_SYSTEM_APP.md §14.99 */
/** @spec docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O6-31 | docs/DAT.md §2/§14 | docs/DESIGN_SYSTEM_APP.md §5/§8 | CLAUDE.md §21/22 */
import { createStation } from './station';

/** Stations of the bridge, each in its own chunk. Imported by the bridge only:
 * reaching them from the entry would scatter the shared stylesheets. */
export const bridgeStations = {
  chart: createStation('chart', () => import('../scenes/GalaxyMap').then((m) => m.GalaxyMap)),
  colony: createStation('colony', () => import('../scenes/PlanetView').then((m) => m.PlanetView)),
  ruins: createStation('ruins', () => import('../scenes/RuinSurface').then((m) => m.RuinSurface)),
  fleet: createStation('fleet', () => import('../screens/FleetScreen').then((m) => m.FleetScreen)),
  market: createStation('market', () =>
    import('../screens/MarketScreen').then((m) => m.MarketScreen),
  ),
  bourse: createStation('bourse', () => import('../bourse/Channel').then((m) => m.BourseStation)),
  combat: createStation('combat', () =>
    import('../combat/CombatScreen').then((m) => m.CombatScreen),
  ),
  comms: createStation('comms', () => import('../screens/CommsScreen').then((m) => m.CommsScreen)),
  codex: createStation('codex', () => import('../codex/Codex').then((m) => m.Codex)),
  registry: createStation('registry', () =>
    import('../registry/RegistryRoom').then((m) => m.default),
  ),
  custody: createStation('custody', () => import('../custody/CustodyRoom').then((m) => m.default)),
  directory: createStation('directory', () =>
    import('../directory/WorldIndex').then((m) => m.default),
  ),
  settings: createStation('settings', () => import('../access/OpticalDesk').then((m) => m.default)),
};
