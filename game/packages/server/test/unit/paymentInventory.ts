/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/DAT.md §§14.143,14.163 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 */
/** @verifies docs/BACKLOG.md#O5-45 | docs/DAT.md §14.192 */
/**
 * Every order of the server that takes goods, by file and function.
 *
 * Each timed row is checked independently for an opening on the shared
 * clock and for the absence of a second, immediate payment in the order.
 */
export type Payment =
  | { when: 'paced'; takes: string; lasts: string }
  | { when: 'daily' | 'once' | 'means'; takes: string };

export const PAYMENTS: Record<string, Payment> = {
  'services/ships.ts#buildShip': { when: 'paced', takes: 'hull', lasts: 'yard hours' },
  'services/ships.ts#buildShipAboard': { when: 'paced', takes: 'hull', lasts: 'deck hours' },
  'services/orbitalWorlds.ts#deliverHabitat': { when: 'paced', takes: 'steel, cells, crystal and colonizers', lasts: 'assembly days' },
  'services/gear.ts#fabricateGear': { when: 'paced', takes: 'article or printed plan', lasts: 'fabrication hours' },
  'services/gear.ts#fabricateGearAboard': { when: 'paced', takes: 'article or plan', lasts: 'fabrication hours' },
  'services/gear.ts#installGear': { when: 'paced', takes: 'fitting materials', lasts: 'fitting hours' },
  'services/gear.ts#uninstallGear': { when: 'paced', takes: 'nothing', lasts: 'removal hours' },
  'services/combatIndustry.ts#orderUnit': { when: 'paced', takes: 'unit', lasts: 'district time' },
  'services/crusaderWorkshops.ts#orderUnitAboard': { when: 'paced', takes: 'unit', lasts: 'deck hours' },
  'services/portStock.ts#orderDockRepair': { when: 'paced', takes: 'light or heavy steel above the private floor', lasts: 'quoted workshop pace' },
  'services/structureRepair.ts#orderSiteRepair': { when: 'paced', takes: 'ore', lasts: 'emergency hours' },
  'services/stargates.ts#buildStargate': { when: 'paced', takes: 'whole gate', lasts: 'yard hours' },
  'services/stargates.ts#respondStargateProposal': { when: 'paced', takes: 'half per world', lasts: 'yard hours' },
  'services/conversions.ts#setConversion': { when: 'paced', takes: 'batch inputs from the hold', lasts: 'over a batch' },
  'services/orbitalDrive.ts#moveHabitat': { when: 'paced', takes: 'cells', lasts: 'over the course' },
  'services/planets.ts#retoolBuilding': { when: 'paced', takes: 'nothing', lasts: 'timed change' },
  'services/farmLines.ts#fitFarmLine': { when: 'paced', takes: 'nothing', lasts: 'timed change' },
  'services/burns.ts#orderBurn': { when: 'paced', takes: 'surplus goods and star fuel', lasts: 'as it burns' },

  // Nothing to change: day by day, or with the distance
  'sim/lineStops.ts#hover': { when: 'daily', takes: 'the distance already flown, closing this stretch of the flight' },
  'services/ships.ts#dispatchFlight': { when: 'daily', takes: 'the fuel of the trip as it flies (O2.52); the port only fills the tank' },
  'services/combatGround.ts#payGroundService': { when: 'daily', takes: 'the upkeep of the garrison' },
  'services/garrisonAmmo.ts#chargeShot': { when: 'once', takes: 'the ammunition of one shot of the garrison, as it fires' },
  'sim/handlers.ts#popDaily': { when: 'daily', takes: 'chassis serviced that day. Classes draw continuously through planet rates' },
  'sim/handlers.ts#crusaderDaily': { when: 'daily', takes: 'the needs of the people aboard' },
  'services/conversions.ts#settleConversion': { when: 'daily', takes: 'a continuous process, as it runs; the products of a batch' },
  'services/nox.ts#record': { when: 'daily', takes: 'the metal of a Nox repair, as it runs' },
  // Nothing lasts after the payment
  'services/planets.ts#settleResearch': { when: 'once', takes: 'a technology' },
  'services/civilEngineering.ts#fund': { when: 'once', takes: 'the technology of a civil programme' },
  'services/pods.ts#openPod': { when: 'once', takes: 'a recruitment pod' },
  'services/ships.ts#buildProbe': { when: 'once', takes: 'a probe, ready at once' },
  'services/ships.ts#buildProbeAboard': { when: 'once', takes: 'a probe, ready at once' },
  // Goods that change place
  'services/orbitalWorlds.ts#launchHabitat': { when: 'once', takes: 'the first supplies, now aboard the habitat' },
  'services/foundingSupplies.ts#loadFoundingSupplies': { when: 'once', takes: 'the first supplies of a colony' },
  'services/ships.ts#refuelOnClient': { when: 'once', takes: 'fuel moved to a tank' },
  'services/ships.ts#provisionShip': { when: 'once', takes: 'provisions moved aboard' },
  'services/ships.ts#cargoOnClient': { when: 'once', takes: 'goods moved to a hold' },
  'services/ships.ts#moveFlyingFreight': { when: 'once', takes: 'goods moved between two hulls' },
  'services/exchangeBase.ts#writeHold': { when: 'once', takes: 'goods sold or bought' },
  'services/lineTolls.ts#collectLineToll': { when: 'once', takes: 'the visiting hull’s stop toll, credited to the host' },
  'services/stargates.ts#gateOnClient': { when: 'once', takes: 'a toll' },
  'services/lifeSupport.ts#transferStores': { when: 'once', takes: 'reserves moved between two hulls' },
  'services/junk.ts#dumpCargo': { when: 'once', takes: 'goods thrown away' },
  'services/junk.ts#collectJunk': { when: 'once', takes: 'nothing: goods come in' },
  'services/fleetTactics.ts#resolveShips': { when: 'once', takes: 'goods lost in a battle' },
  'services/combatPlunder.ts#plunderStock': { when: 'once', takes: 'goods taken by a victor' },
  'sim/handlers.ts#itemUninstalled': { when: 'once', takes: 'nothing: goods come in' },
  'sim/handlers.ts#shipBuilt': { when: 'once', takes: 'the first supplies of a Crusader, now aboard' },
  // The payment itself, called by the orders above
  'services/planets.ts#payCost': { when: 'means', takes: 'a whole price' },
  'services/flightCargo.ts#programmeReserve': { when: 'means', takes: 'nothing, the remaining fuel of a signed circuit' },
  'services/lineOrders.ts#depart': { when: 'means', takes: 'checks the fuel, then dispatchFlight accounts for the next stretch' },
  'services/shipWorks.ts#settleShipWorks': { when: 'means', takes: 'the earned share of the work' },
  'services/orderActions.ts#abandonAboardLocked': { when: 'means', takes: 'nothing: a refund' },
};
