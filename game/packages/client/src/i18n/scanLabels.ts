/** @spec docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DESIGN_SYSTEM_APP.md §14.102 | docs/MANUAL_PLAN.md §10.85 */
const en = {
  title: 'Deep scan of',
  age: (age: string) => `Age: ${age}`,
  below: 'From here on: as it was then, not as it is today.',
  all: 'All of this is as it was then, not as it is today.',
  noPicture: 'This older scan kept no picture. A new pulse records one.',
};
export const scanLabels: Record<'en' | 'fr', typeof en> = {
  en,
  fr: {
    title: 'Scan profond du',
    age: (age) => `Ancienneté : ${age}`,
    below: 'À partir d’ici : l’état de ce jour-là, pas celui d’aujourd’hui.',
    all: 'Tout ce relevé montre l’état de ce jour-là, pas celui d’aujourd’hui.',
    noPicture: 'Ce scan ancien n’a gardé aucune image. Une nouvelle impulsion en enregistre une.',
  },
};
