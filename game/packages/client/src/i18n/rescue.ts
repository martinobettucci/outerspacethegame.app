/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
import { RESCUE, type Language } from '@atg/shared';
import { formatPeople } from './displayUnits';

const en = {
  loss: 'The last Humans and Vess have died.',
  call: 'Call a civilian ship',
  next: 'Next rescue',
  battle: 'The ship can land when the fighting ends.',
  closed: 'Reopen this colony to receive the ship.',
  landing: 'Civilian ship landing',
  show: 'Open the table',
  ship: 'Civilian ship',
  leaves: 'Departure',
  left: 'The ship has left. Check Population.',
  stock: 'Goods on this world',
  choose: 'Choose your goods and how much to offer.',
  none: 'No goods in stock. Bring a delivery first.',
  group: (min: string, max: string) => `${min} to ${max} people`,
  example: (good: string, amount: string) => `Minimum with ${good} · ${amount}`,
  low: 'Add more goods for the smallest group.',
  keep: (mass: string) => `${mass} stays here`,
  paid: 'You pay',
  supplies: (time: string) => `Rations for the group · ${time}`,
  short: 'Without more supplies, people will die.',
  safe: (time: string) => `Enough for the colony for at least ${time}.`,
  homes: 'No active housing. No births.',
  crowd: 'Above the population limit. People will fall ill.',
  wait: 'Reading the offer…',
  again: 'Get a new price',
  buy: 'Buy the group',
  limit: (hours: number) => `One purchase across all your worlds every ${hours} real hours.`,
};
const fr: typeof en = {
  loss: 'Les derniers humains et Vess sont morts.',
  call: 'Appeler un vaisseau civil',
  next: 'Prochain secours',
  battle: 'Le vaisseau pourra se poser à la fin des combats.',
  closed: 'Rouvrez cette colonie pour recevoir le vaisseau.',
  landing: 'Le vaisseau civil se pose',
  show: 'Ouvrir la table',
  ship: 'Vaisseau civil',
  leaves: 'Départ',
  left: 'Le vaisseau est reparti. Consultez Population.',
  stock: 'Marchandises de ce monde',
  choose: 'Choisissez les marchandises et les quantités à offrir.',
  none: 'Le stock est vide. Apportez des marchandises.',
  group: (min, max) => `De ${min} à ${max} habitants`,
  example: (good, amount) => `Minimum en ${good} · ${amount}`,
  low: 'Ajoutez des marchandises pour le plus petit groupe.',
  keep: mass => `${mass} reste ici`,
  paid: 'Vous payez',
  supplies: time => `Rations du groupe · ${time}`,
  short: 'Sans ravitaillement, des habitants mourront.',
  safe: time => `La colonie a de quoi tenir au moins ${time}.`,
  homes: 'Aucun logement en activité. Aucune naissance.',
  crowd: 'La population dépasse la limite. Des habitants tomberont malades.',
  wait: 'Calcul du prix…',
  again: 'Redemander le prix',
  buy: 'Acheter le groupe',
  limit: hours => `Un achat toutes les ${hours} heures réelles pour tous vos mondes.`,
};
export const rescueWords = { en, fr };

export function rescueGuide(lang: Language) {
  const { min, max, supplyDays, visitMinutes, cooldownHours } = RESCUE;
  const least = formatPeople(lang, min), most = formatPeople(lang, max);
  return lang === 'fr' ? [
    'Dans Population, si les derniers humains et Vess sont morts, appelez le vaisseau civil. Il se pose près de la colonie.',
    `Choisissez une marchandise puis une quantité. La table indique ce que vous payez et ce qui reste. Vous pouvez mélanger plusieurs biens. Le groupe compte de ${least} à ${most} habitants.`,
    `Le groupe apporte de l’eau, des repas et de l’oxygène pour ${supplyDays} jours de jeu. Regardez ce qui va manquer sur ce monde après l’achat. Les Forgés utilisent aussi de l’eau. Sans logement en activité, il n’y aura pas de naissances.`,
    `Le vaisseau attend ${visitMinutes} minutes réelles. Quittez la table sans payer ou cochez la case et achetez le groupe. Population donne la prochaine date. Après un achat, attendez ${cooldownHours} heures réelles pour en faire un autre, même sur un autre monde.`,
  ] : [
    'In Population, call the civilian ship when the last Humans and Vess have died. It lands beside the colony.',
    `Choose a good and an amount. The table shows what you pay and what stays. You can combine goods to buy a group of ${least} to ${most} people.`,
    `The group brings water, meals and oxygen for ${supplyDays} game days. Check what will run out on this world after payment. Forged use water too. There are no births without active housing.`,
    `The ship waits ${visitMinutes} real minutes. Leave the table without paying or tick the box and buy the group. Population gives the next date. After one purchase, wait ${cooldownHours} real hours to buy again, even on another world.`,
  ];
}
