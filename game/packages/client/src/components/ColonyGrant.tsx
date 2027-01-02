/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import { PackageCheck } from 'lucide-react';
import type { PlanetDetail } from '../api';
import { ResourceCost } from './InventoryVisuals';

export function ColonyGrant({quote}:{quote?:PlanetDetail['colony']}) {
  const legends = colonyLabels[usePanelLanguage()];
  if(!quote)return null;
  const {researched,port,issued,stored,cost}=quote;
  return <section className="colony-grant" aria-label={legends.portableColonizer}>
    <strong><PackageCheck aria-hidden size={16}/> {legends.colonizersInStock} <b>{stored}</b></strong>
    <p>{issued?legends.thisWorldHasIssuedIts:
      !researched&&!port?legends.researchTheColonyProgramAnd:
      !researched?legends.researchTheColonyProgramFor:
      !port?legends.openASpaceportToCollect:legends.firstDeliveryPending}</p>
    <p>{legends.additionalUnitAtThisSpaceport}</p>
    <ResourceCost cost={cost} size={22}/>
  </section>;
}
