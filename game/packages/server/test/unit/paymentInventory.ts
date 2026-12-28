/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/DAT.md §§14.143,14.163 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 */
/**
 * Every order of the server that takes goods, by file and function.
 *
 * `advance`: it lasts and takes its goods before. The unit named must bring it
 * under the rule of the paced works, then move the line. `steps`: twenty
 * instalments of the old workshop, also to be replaced by the rule.
 * `daily`: already taken day by day. `once`: nothing lasts after the payment,
 * or the goods only change place.
 */
export type Payment =
  | { when: 'advance' | 'steps'; takes: string; lasts: string; unit: 'O5.29' }
  | { when: 'daily' | 'once' | 'means'; takes: string };

export const PAYMENTS: Record<string, Payment> = {
  // Ships and hulls
  'services/ships.ts#buildShip': { when: 'advance', takes: 'the whole hull', lasts: 'SHIP_BUILD_HOURS', unit: 'O5.29' },
  'services/ships.ts#buildShipAboard': { when: 'steps', takes: 'the hull, from the stores of a Crusader', lasts: 'SHIP_BUILD_HOURS', unit: 'O5.29' },
  'services/orbitalWorlds.ts#deliverHabitat': { when: 'advance', takes: 'steel, cells and crystals of the habitat hull', lasts: 'HABITAT.buildingDays', unit: 'O5.29' },
  // Items, accessories, printed plans
  'services/gear.ts#fabricateGear': { when: 'advance', takes: 'the whole item or plan (steps with a level 3 factory)', lasts: 'fabricationHours', unit: 'O5.29' },
  'services/gear.ts#fabricateGearAboard': { when: 'steps', takes: 'the item, from the stores of a Crusader', lasts: 'fabricationHours', unit: 'O5.29' },
  'services/gear.ts#installGear': { when: 'advance', takes: 'the cost of the refit', lasts: 'installHours', unit: 'O5.29' },
  // Ground units
  'services/combatIndustry.ts#orderUnit': { when: 'advance', takes: 'the whole unit, waiting in line included', lasts: 'the clock of the district', unit: 'O5.29' },
  'services/crusaderWorkshops.ts#orderUnitAboard': { when: 'steps', takes: 'the unit, from the stores of a Crusader', lasts: 'the clock of the deck', unit: 'O5.29' },
  // Repairs, gates, processes
  'services/structureRepair.ts#orderSiteRepair': { when: 'advance', takes: 'the ore of the repair', lasts: 'EMERGENCY_HOURS', unit: 'O5.29' },
  'services/stargates.ts#buildStargate': { when: 'advance', takes: 'the whole gate', lasts: 'STARGATE_BUILD_HOURS', unit: 'O5.29' },
  'services/stargates.ts#respondStargateProposal': { when: 'advance', takes: 'half of the gate from each world', lasts: 'STARGATE_BUILD_HOURS', unit: 'O5.29' },
  'services/conversions.ts#setConversion': { when: 'advance', takes: 'the inputs of a batch, in the hold', lasts: 'processHours', unit: 'O5.29' },
  // Course of an artificial world
  'services/orbitalDrive.ts#moveHabitat': { when: 'advance', takes: 'the cells of the whole course of an artificial world', lasts: 'the course', unit: 'O5.29' },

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
  'services/gear.ts#payStock': { when: 'means', takes: 'a whole price' },
  'services/workOrders.ts#payStep': { when: 'means', takes: 'one instalment' },
  'services/workOrders.ts#payStepAboard': { when: 'means', takes: 'one instalment' },
  'sim/handlers.ts#workStep': { when: 'means', takes: 'one instalment' },
  'services/flightCargo.ts#programmeReserve': { when: 'means', takes: 'nothing, the remaining fuel of a signed circuit' },
  'services/lineOrders.ts#depart': { when: 'means', takes: 'checks the fuel, then dispatchFlight accounts for the next stretch' },
  'services/crusaderLedger.ts#readCrusaderLedger': { when: 'means', takes: 'nothing: a forecast' },
};
