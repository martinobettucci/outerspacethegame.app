/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DAT.md §14.90 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/**
 * What a screen says about the reserves of an actual crew: which ones matter
 * to the people aboard, and the first function that will be lost. Every ship
 * screen reads these functions, so that no two of them can disagree.
 */
import {
  activeCrew, crewNeeds, crewOutlook, crewSize, refusals, resourceName, scaleWatch, SUPPLY_KEYS, survivalDrainMult,
  type CrewOutlook, type Stores, type SupplyKey, type Watch,
} from '@atg/shared';
import type { ShipView } from '../api';

type Lang = 'en' | 'fr';
export type CrewShip = Pick<ShipView, 'crewPeople' | 'survival' | 'accessories'>;

/** Reserves of this crew. The emergency diet of the Vess shows once stocked. */
export function crewSupplyKeys(watch: Watch, stores: Stores): SupplyKey[] {
  const needs = crewNeeds(watch);
  return SUPPLY_KEYS.filter((key) => needs[key] > 0 ||
    (watch.vess > 0 && (key === 'food' || key === 'silicon') && Number(stores[key] ?? 0) > 0));
}

const plain: Record<Lang, Partial<Record<SupplyKey, string>>> = {
  en: { food: 'Food', water: 'Water', oxygen: 'Oxygen' },
  fr: { food: 'Vivres', water: 'Eau', oxygen: 'Oxygène' },
};
export function supplyName(lang: Lang, key: SupplyKey): string {
  return plain[lang][key] ??
    resourceName(lang, key === 'cultured' ? 'food_3' : key === 'cells' ? 'fuel_cells' : 'silicon');
}
export const supplyNoun = (lang: Lang, key: SupplyKey) => supplyName(lang, key).toLowerCase();

const lacking: Record<Lang, Record<SupplyKey, string>> = {
  en: { food: 'no food', cultured: 'no meals for the Vess', water: 'no water', oxygen: 'no oxygen',
    cells: 'no fuel cells', silicon: 'no silicon' },
  fr: { food: 'plus de vivres', cultured: 'plus de repas pour les Vess', water: 'plus d’eau',
    oxygen: 'plus d’oxygène', cells: 'plus de piles à combustible', silicon: 'plus de silicium' },
};
const words = {
  en: { now: 'Crew in danger', unready: 'Not ready to leave', asleep: 'Forged on standby', emergency: 'Vess on emergency rations: food and silicon',
    crew: 'First loss: the crew', standby: 'First loss: the Forged go on standby' },
  fr: { now: 'Équipage en danger', unready: 'Départ impossible', asleep: 'Forgés en veille', emergency: 'Vess à la ration de secours\u00a0: vivres et silicium',
    crew: 'Première perte\u00a0: l’équipage', standby: 'Première perte\u00a0: les Forgés passent en veille' },
} as const;

/** The outlook of the people aboard on their own reserves, fittings included. */
export function shipOutlook(ship: CrewShip): CrewOutlook {
  return crewOutlook(ship.survival, scaleWatch(ship.crewPeople, survivalDrainMult(ship.accessories)));
}
/** Members able to work a departure on the reserves aboard. */
export const readyCrew = (ship: Pick<ShipView, 'crewPeople' | 'survival'>) => activeCrew(ship.survival, ship.crewPeople);

export interface CrewLine { tone: 'danger' | 'warning' | 'plain'; text: string }
/** What is lost already, then the first function to be lost and its cause.
 * While a host feeds the crew, nobody suffers yet: an empty reserve only
 * keeps the ship from leaving. The caller writes the date in its own format. */
export function crewLines(lang: Lang, outlook: CrewOutlook, stores: Stores & { watch?: Watch | null }): CrewLine[] {
  const t = words[lang], none = lacking[lang];
  const fed = (drawing: (watch: Watch) => number) => stores.watch === null || (!!stores.watch && !drawing(stores.watch));
  const lines: CrewLine[] = [];
  if (outlook.lossDays === 0 && outlook.lossKey)
    lines.push({ tone: 'danger', text: `${fed((w) => w.human + w.vess) ? t.unready : t.now} · ${none[outlook.lossKey]}` });
  if (outlook.standby)
    lines.push({ tone: 'warning', text: `${fed((w) => w.forged) ? t.unready : t.asleep} · ${none[Number(stores.cells ?? 0) > 0 ? 'water' : 'cells']}` });
  if (outlook.emergency) lines.push({ tone: 'warning', text: t.emergency });
  if (outlook.next && outlook.next.days > 0)
    lines.push({ tone: 'plain', text: `${t[outlook.next.kind]} · ${none[outlook.next.key]}` });
  return lines;
}

/** Days before the first loss: 0 once a function is lost and nothing else can be. */
export function firstLossDays(outlook: CrewOutlook, watch: Watch): number | null {
  return crewSize(watch) > 0 ? outlook.next?.days ?? (outlook.standby ? 0 : null) : null;
}

const lacks = {
  food: refusals.notices.crewLacksFood, cultured: refusals.notices.crewLacksCultured,
  water: refusals.notices.crewLacksWater, oxygen: refusals.notices.crewLacksOxygen,
};
/** Why the service would refuse a departure on these reserves, in its own words. */
export function crewBlock(lang: Lang, ship: Pick<ShipView, 'crewPeople' | 'survival'>, required: number): string | null {
  const { lossDays, lossKey, standby } = crewOutlook(ship.survival, ship.crewPeople);
  if (lossDays === 0 && lossKey) return lacks[lossKey][lang];
  if (!standby || crewSize(ship.crewPeople) < required || readyCrew(ship) >= required) return null;
  return (ship.survival.cells > 0 ? refusals.notices.crewStandbyWater : refusals.notices.crewStandbyCells)[lang];
}
