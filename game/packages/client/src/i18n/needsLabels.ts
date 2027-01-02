/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** The words of the table of needs. */
const en = {
  chassis: 'Forged supplies',
  coolant: 'Coolant water',
  standby: 'Without coolant water or fuel cells, the Forged go on standby.',
  parts: 'Without silicon parts, the Forged wear out faster.',
  title: 'Meals and needs',
  note: 'Received / needed in a game day.',
  people: 'People',
  goods: { meals: 'Real meals', water: 'Water', oxygen: 'Oxygen', cells: 'Fuel cells', parts: 'Silicon parts' },
  short: 'short',
};
const fr: typeof en = {
  chassis: 'Besoins des Forgés',
  coolant: 'Eau de refroidissement',
  standby: 'Sans eau de refroidissement ou sans piles, les Forgés passent en veille.',
  parts: 'Sans pièces en silicium, les Forgés s’usent plus vite.',
  title: 'Repas et besoins',
  note: 'Reçu / nécessaire par jour de jeu.',
  people: 'Peuple',
  goods: { meals: 'Vrais repas', water: 'Eau', oxygen: 'Oxygène', cells: 'Piles', parts: 'Pièces en silicium' },
  short: 'manque',
};
export const needsLabels = { en, fr };
