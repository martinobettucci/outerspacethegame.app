/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
const en = {
  daily: 'Changes per game day', born: 'Births', toActives: 'Children becoming adults',
  toSeniors: 'Adults becoming seniors', seniorDeaths: 'Deaths from old age',
  built: 'Built', worn: 'Wearing out', overhauled: 'Overhauled',
  title: 'Population forecast', empty: 'No residents on this world.',
  summary: (now: string, later: string, days: number) =>
    `This world has ${now} inhabitants today and could have ${later} in ${days} game days.`,
  conditions: 'This estimate assumes today’s birth conditions, supplies, housing and staffing continue.',
  hint: 'Select a column to see the ages.', date: (day: number) => day ? `${day} d` : 'Today',
  adults: 'Adults', service: 'In service (including standby)', total: 'Total', day: 'Game day',
};
const fr: typeof en = {
  daily: 'Passages par jour de jeu', born: 'Naissances', toActives: 'Enfants qui deviennent adultes',
  toSeniors: 'Adultes qui deviennent seniors', seniorDeaths: 'Décès de vieillesse',
  built: 'Construits', worn: 'Qui s’usent', overhauled: 'Révisés',
  title: 'Prévision de population', empty: 'Aucun habitant sur ce monde.',
  summary: (now, later, days) =>
    `Ce monde compte ${now} habitants aujourd’hui et pourrait en compter ${later} dans ${days} jours de jeu.`,
  conditions: 'Cette estimation suppose que les conditions de naissance, le ravitaillement, les logements et les équipes restent les mêmes qu’aujourd’hui.',
  hint: 'Ouvrez une colonne pour voir les âges.', date: day => day ? `${day} j` : 'Auj.',
  adults: 'Adultes', service: 'En service (veille comprise)', total: 'Total', day: 'Jour de jeu',
};
export const ageLabels = { en, fr };

/** Population chapter. Fractions are daily shares, not a birthday schedule. */
export function ageGuide(lang: 'en' | 'fr', human: readonly number[], vess: readonly number[],
  wear: readonly number[], days: readonly number[]) {
  const dates = days.slice(1).join(', ');
  const [kept, bare] = wear.map(rate => Math.round(1 / rate));
  const [hc, ha, hs] = human, [vc, va, vs] = vess;
  return lang === 'fr' ? [
    `Les nouveau-nés rejoignent les enfants. Chaque jour de jeu, chez les Humains, un enfant sur ${hc} devient adulte, un adulte sur ${ha} devient senior et un senior sur ${hs} meurt de vieillesse. Chez les Vess, ces parts sont d’un enfant sur ${vc}, d’un adulte sur ${va} et d’un senior sur ${vs}. Sans naissances, les générations vieillissent sans se renouveler.`,
    `Chaque jour, un Forgé en service sur ${kept} s’use avec toutes ses pièces, un sur ${bare} sans pièces. En veille, il ne s’use pas. L’atelier remet les Forgés révisés en service.`,
    `Dans le Bilan planétaire, ouvrez Population. Les passages du jour comptent séparément les décès de vieillesse. Sous ces chiffres, chaque couleur suit un peuple, aujourd’hui puis dans ${dates} jours de jeu. Toutes les colonnes partent de zéro à la même échelle. Le total est au-dessus. Les nuances indiquent les âges ou l’état des Forgés. Touchez une colonne, cliquez dessus ou appuyez sur Entrée pour lire le détail. La prévision suppose les mêmes conditions de naissance, le même ravitaillement, les mêmes logements et les mêmes équipes qu’aujourd’hui.`,
  ] : [
    `Newborns join the children. Each game day, one Human child in ${hc} becomes an adult, one adult in ${ha} becomes a senior and one senior in ${hs} dies of old age. For the Vess these shares are one child in ${vc}, one adult in ${va} and one senior in ${vs}. Without births, the generations grow old without being replaced.`,
    `Each day one Forged in ${kept} wears out in service with all spare parts, one in ${bare} without parts. There is no wear on standby. The workshop returns overhauled Forged to service.`,
    `Open Population in Planet stats. The daily changes count deaths from old age separately. Below them, each colour follows one people today and in ${dates} game days. All columns start at zero on the same scale. The total is above each column. Shades show ages or the condition of the Forged. Click or tap a column, or press Enter to read the figures. The forecast assumes today’s birth conditions, supplies, housing and staffing continue.`,
  ];
}
