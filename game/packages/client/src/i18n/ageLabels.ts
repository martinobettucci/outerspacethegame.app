/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
const en = {
  title: 'Forecast',
  conditions: 'If supplies, housing and crews stay as they are. Select a column to read it.',
  date: (day: number) => day ? `${day} d` : 'Today',
  total: 'Total', day: 'Game day',
};
const fr: typeof en = {
  title: 'Prévision',
  conditions: 'Si le ravitaillement, les logements et les équipes ne changent pas. Choisissez une colonne pour la lire.',
  date: day => day ? `${day} j` : 'Auj.',
  total: 'Total', day: 'Jour de jeu',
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
    'Dans Habitants, chaque peuple a sa ligne. Les cases comptent ses âges du jour. Les flèches comptent ceux qui passent de l’une à l’autre en un jour de jeu, des naissances à gauche aux décès de vieillesse à droite. Les Forgés n’ont pas d’âge : leur ligne compte ceux en service, veille comprise, puis les usés, et une flèche en retour les révisés. Seule la construction ajoute des Forgés sur place. Les naissances du quartier résidentiel se partagent entre les Humains et les Vess.',
    `Chaque jour, un Forgé éveillé sur ${kept} s’use avec toutes ses pièces, un sur ${bare} sans pièces. En veille, il ne s’use pas. L’atelier remet les Forgés révisés en service.`,
    'La prévision recalcule l’usure chaque jour sur les Forgés encore éveillés. Moins il y en a, moins il s’en use à ravitaillement égal.',
    `Dès que ${warning} des Forgés sont usés et que rien ne compense l’usure, un monde sans atelier affiche « Pas d’atelier » sur leur ligne. Le bouton ouvre le plan de l’atelier si le terrain et vos recherches le permettent.`,
    `Sous ces lignes, la prévision suit chaque peuple dans ${dates} jours de jeu. Toutes les colonnes partent de zéro à la même échelle. Le total est au-dessus. Les nuances indiquent les âges ou l’état des Forgés. Touchez une colonne, cliquez dessus ou appuyez sur Entrée pour lire le détail. La prévision suppose les mêmes conditions de naissance, le même ravitaillement, les mêmes logements et les mêmes équipes qu’aujourd’hui.`,
  ] : [
    `Newborns join the children. Each game day, one Human child in ${hc} becomes an adult, one adult in ${ha} becomes a senior and one senior in ${hs} dies of old age. For the Vess these shares are one child in ${vc}, one adult in ${va} and one senior in ${vs}. Without births, the generations grow old without being replaced.`,
    'In Residents, each people has its line. The boxes count its ages today. The arrows count those who pass from one to the next in a game day, from births on the left to deaths of old age on the right. The Forged have no age: their line counts those in service, standby included, then the worn out, and an arrow back the overhauled. Only construction adds Forged here. Births in the residential district are split between Humans and Vess.',
    `Each day one awake Forged in ${kept} wears out in service with all spare parts, one in ${bare} without parts. There is no wear on standby. The workshop returns overhauled Forged to service.`,
    'The forecast recalculates wear each day on the Forged still awake. With the same supplies, fewer working Forged means fewer wear out.',
    `Once ${warning} of the Forged are worn out and nothing makes up for the wear, a world without a workshop shows No workshop on their line. The key opens the workshop plan if land and research allow.`,
    `Below these lines, the forecast follows each people in ${dates} game days. All columns start at zero on the same scale. The total is above each column. Shades show ages or the condition of the Forged. Click or tap a column, or press Enter to read the figures. The forecast assumes today’s birth conditions, supplies, housing and staffing continue.`,
  ];
}
