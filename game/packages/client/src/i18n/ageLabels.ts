/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
const en = {
  daily: 'Changes per game day', born: 'Births', toActives: 'Children becoming adults',
  toSeniors: 'Adults becoming seniors', seniorDeaths: 'Deaths from old age',
  built: 'Built', worn: 'Wearing out', overhauled: 'Overhauled', recycled: 'Recycled',
  title: 'Population forecast', empty: 'No residents on this world.',
  summary: (now: string, later: string, days: number) =>
    `This world has ${now} inhabitants today and could have ${later} in ${days} game days.`,
  conditions: 'This estimate assumes the same supplies, housing and crews. Birth conditions stay the same for those who have children.',
  forged: (total: string, service: string, worn: string, days: number) =>
    `Forged today → in ${days} game days · Total ${total} · In service ${service} · Worn out ${worn}. The graph recalculates wear each day on the Forged still awake.`,
  hint: 'Select a column for the breakdown.', date: (day: number) => day ? `${day} d` : 'Today',
  adults: 'Adults', service: 'In service (including standby)', total: 'Total', day: 'Game day',
};
const fr: typeof en = {
  daily: 'Passages par jour de jeu', born: 'Naissances', toActives: 'Enfants qui deviennent adultes',
  toSeniors: 'Adultes qui deviennent seniors', seniorDeaths: 'Décès de vieillesse',
  built: 'Construits', worn: 'Qui s’usent', overhauled: 'Révisés', recycled: 'Recyclés',
  title: 'Prévision de population', empty: 'Aucun habitant sur ce monde.',
  summary: (now, later, days) =>
    `Ce monde compte ${now} habitants aujourd’hui et pourrait en compter ${later} dans ${days} jours de jeu.`,
  conditions: 'Cette estimation suppose le même ravitaillement, les mêmes logements et les mêmes équipes. Les conditions de naissance restent les mêmes pour les peuples qui ont des enfants.',
  forged: (total, service, worn, days) =>
    `Forgés aujourd’hui → dans ${days} jours de jeu · Total ${total} · En service ${service} · Usés ${worn}. Le graphique recalcule chaque jour l’usure des Forgés encore éveillés.`,
  hint: 'Ouvrez une colonne pour voir le détail.', date: day => day ? `${day} j` : 'Auj.',
  adults: 'Adultes', service: 'En service (veille comprise)', total: 'Total', day: 'Jour de jeu',
};
export const ageLabels = { en, fr };

/** Population chapter. Fractions are daily shares, not a birthday schedule. */
export function ageGuide(lang: 'en' | 'fr', human: readonly number[], vess: readonly number[],
  wear: readonly number[], days: readonly number[], warning: string) {
  const dates = days.slice(1).join(', ');
  const [kept, bare] = wear.map(rate => Math.round(1 / rate));
  const [hc, ha, hs] = human, [vc, va, vs] = vess;
  return lang === 'fr' ? [
    `Les nouveau-nés rejoignent les enfants. Chaque jour de jeu, chez les Humains, un enfant sur ${hc} devient adulte, un adulte sur ${ha} devient senior et un senior sur ${hs} meurt de vieillesse. Chez les Vess, ces parts sont d’un enfant sur ${vc}, d’un adulte sur ${va} et d’un senior sur ${vs}. Sans naissances, les générations vieillissent sans se renouveler.`,
    'Lisez d’abord le total des Forgés. La première partie de la barre compte les Forgés en service, veille comprise. La partie hachurée compte les usés. Quand un Forgé s’use, il passe d’une partie à l’autre et le total reste le même. Seule la construction ajoute des Forgés sur place, et le recyclage en retire. Les naissances du quartier résidentiel se partagent entre les Humains et les Vess.',
    `Chaque jour, un Forgé éveillé sur ${kept} s’use avec toutes ses pièces, un sur ${bare} sans pièces. En veille, il ne s’use pas. L’atelier remet les Forgés révisés en service.`,
    `Si le même nombre de Forgés quittait le service chaque jour après les révisions et les constructions, le délai indiqué vous dit quand il n’en resterait plus en service. Le graphique recalcule l’usure chaque jour sur les Forgés encore éveillés. Moins il y en a, moins il s’en use à ravitaillement égal.`,
    `Dès que ${warning} des Forgés sont usés, un voyant indique les révisions en attente. Ouvrez l’atelier ou, si le terrain et vos recherches le permettent, le plan de l’atelier. Vérifiez l’équipe et les matériaux disponibles. Le voyant s’éteint dès que les révisions compensent l’usure.`,
    `Dans le Bilan planétaire, ouvrez Population. Les passages du jour comptent séparément les décès de vieillesse. Sous ces chiffres, chaque couleur suit un peuple, aujourd’hui puis dans ${dates} jours de jeu. Toutes les colonnes partent de zéro à la même échelle. Le total est au-dessus. Les nuances indiquent les âges ou l’état des Forgés. Touchez une colonne, cliquez dessus ou appuyez sur Entrée pour lire le détail. La prévision suppose les mêmes conditions de naissance, le même ravitaillement, les mêmes logements et les mêmes équipes qu’aujourd’hui.`,
  ] : [
    `Newborns join the children. Each game day, one Human child in ${hc} becomes an adult, one adult in ${ha} becomes a senior and one senior in ${hs} dies of old age. For the Vess these shares are one child in ${vc}, one adult in ${va} and one senior in ${vs}. Without births, the generations grow old without being replaced.`,
    'Read the Forged total first. The first part of the bar counts those in service, including standby. The hatched part counts worn Forged. Wear moves a Forged from one part to the other. The total stays the same. Only construction adds Forged here, and recycling takes them away. Births in the residential district are split between Humans and Vess.',
    `Each day one awake Forged in ${kept} wears out in service with all spare parts, one in ${bare} without parts. There is no wear on standby. The workshop returns overhauled Forged to service.`,
    'The time shown tells you when service would end if the same number left service every day after overhauls and builds. The graph recalculates wear each day on the Forged still awake. With the same supplies, fewer working Forged means fewer wear out.',
    `Once ${warning} are worn out, a lamp marks the need for overhauls. Open the workshop or, if land and research allow, the workshop plan. Check the crew and materials on hand. The lamp clears when overhauls cover wear.`,
    `Open Population in Planet stats. The daily changes count deaths from old age separately. Below them, each colour follows one people today and in ${dates} game days. All columns start at zero on the same scale. The total is above each column. Shades show ages or the condition of the Forged. Click or tap a column, or press Enter to read the figures. The forecast assumes today’s birth conditions, supplies, housing and staffing continue.`,
  ];
}
