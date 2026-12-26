/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 */
/** What the statistic of a character does, in the words of the player. The
 * figure and the post both come from the table that the server applies. */
import { isGovernorGrade, specialityEffects, type NpcRole, type Rarity, type SpecialityEffect } from '@atg/shared';
import type { Language } from './terms';

const LOCALE = { en: 'en-US', fr: 'fr-FR' } as const;

const en = {
  effect: {
    settlerRisk: (v: string) => `Settler losses in flight −${v}`,
    buildTime: (v: string) => `Construction time −${v}`,
    studyCost: (v: string) => `Unlock cost −${v}`,
    hails: (v: string, one: boolean) => `+${v} ${one ? 'hail' : 'hails'} per window`,
    houseFeePaid: (v: string) => `House fee you pay in pools −${v}`,
    houseFeeEarned: (v: string) => `House fee this world earns from pools +${v}`,
    batteryFire: (v: string) => `Battery fire +${v}`,
    groundFire: (v: string) => `Fire of your ground weapons +${v}`,
  },
  points: (v: string, one: boolean) => `${v} ${one ? 'point' : 'points'}`,
  aboard: 'On their ship',
  dock: 'At the port where their ship is docked',
  seat: 'On the world they govern',
  world: 'On your world where their ship is docked',
  worldOrSeat: 'On your world where their ship is docked, or that they govern',
  account: 'While their ship is docked on one of your worlds',
  accountOrSeat: 'While their ship is docked on one of your worlds, or they govern one',
  accountSeat: 'While they govern',
  idle: 'No effect in office',
  best: 'Two people of one speciality do not add up on a world or a ship. The best one counts. Only pilots add up.',
};

const fr: typeof en = {
  effect: {
    settlerRisk: (v) => `Pertes de colons en vol −${v}`,
    buildTime: (v) => `Durée de construction −${v}`,
    studyCost: (v) => `Coût de déblocage −${v}`,
    hails: (v, one) => `+${v} ${one ? 'appel' : 'appels'} par période`,
    houseFeePaid: (v) => `Frais de marché payés dans les fonds −${v}`,
    houseFeeEarned: (v) => `Frais de marché perçus par ce monde +${v}`,
    batteryFire: (v) => `Tir des batteries +${v}`,
    groundFire: (v) => `Tir de vos armes au sol +${v}`,
  },
  points: (v, one) => `${v} ${one ? 'point' : 'points'}`,
  aboard: 'À bord de son vaisseau',
  dock: 'Au port où son vaisseau est à quai',
  seat: 'Sur le monde sous son gouvernement',
  world: 'Sur votre monde où son vaisseau est à quai',
  worldOrSeat: 'Sur votre monde où son vaisseau est à quai ou qui est sous son gouvernement',
  account: 'Tant que son vaisseau est à quai sur un de vos mondes',
  accountOrSeat: 'Tant que son vaisseau est à quai sur un de vos mondes ou qu’un monde est sous son gouvernement',
  accountSeat: 'Tant que dure son mandat',
  idle: 'Aucun effet au gouvernement',
  best: 'Deux personnes de même spécialité ne se cumulent ni sur un monde ni à bord. La meilleure compte seule. Seuls les pilotes se cumulent.',
};

export const specialityLabels = { en, fr } as const;

export interface SpecialityHolder {
  role: string;
  rarity: string;
  statRolls: Record<string, number>;
  boundHostType?: string | null;
}

export interface SpecialityLine {
  kind: SpecialityEffect['kind'];
  effect: string;
  where: string;
}

const one = (lang: Language, value: number) =>
  new Intl.PluralRules(LOCALE[lang]).select(value) === 'one';

function amount(lang: Language, { kind, value }: SpecialityEffect): string {
  const text = specialityLabels[lang];
  if (kind === 'hails') return String(value);
  if (kind === 'settlerRisk') {
    // A share taken off another share: points, never a percentage of it.
    const points = +(100 * value).toFixed(2);
    return text.points(points.toLocaleString(LOCALE[lang]), one(lang, points));
  }
  return value.toLocaleString(LOCALE[lang], { style: 'percent', maximumFractionDigits: 2 });
}

/** The sentences of one card, or none when the statistic has no effect there. */
export function specialityLines(lang: Language, person: SpecialityHolder): SpecialityLine[] {
  const text = specialityLabels[lang];
  const seated = person.boundHostType === 'planet';
  const electable = !person.boundHostType && isGovernorGrade(person.rarity as Rarity);
  const effects = specialityEffects({
    ...person, role: person.role as NpcRole, rarity: person.rarity as Rarity,
  });
  return effects.map((e) => {
    let where: string;
    if (e.kind === 'hails') {
      where = seated ? text.accountSeat : electable ? text.accountOrSeat : text.account;
    } else if (e.post === 'world') {
      where = seated ? text.seat : electable ? text.worldOrSeat : text.world;
    } else where = text[e.post];
    return {
      kind: e.kind,
      effect: text.effect[e.kind](amount(lang, e), one(lang, e.value)),
      where,
    };
  });
}
