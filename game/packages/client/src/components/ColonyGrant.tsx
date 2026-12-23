/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { PackageCheck } from 'lucide-react';
import type { PlanetDetail } from '../api';
import { ResourceCost } from './InventoryVisuals';

export function ColonyGrant({quote}:{quote?:PlanetDetail['colony']}) {
  if(!quote)return null;
  const {researched,port,issued,stored,cost}=quote;
  return <section className="colony-grant" aria-label="Portable colonizer">
    <strong><PackageCheck aria-hidden size={16}/> Colonizers in stock <b>{stored}</b></strong>
    <p>{issued?'This world has issued its free colonizer.':
      !researched&&!port?'Research the colony program and open a spaceport to receive the first colonizer.':
      !researched?'Research the colony program for the first free colonizer.':
      !port?'Open a spaceport to collect the first free colonizer.':'First delivery pending.'}</p>
    <p>Additional unit at this spaceport</p>
    <ResourceCost cost={cost} size={22}/>
  </section>;
}
