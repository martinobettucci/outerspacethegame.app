/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** The words of the table of needs. */
const en = {
  title: 'Meals and needs',
  note: 'Received / needed in a game day.',
  people: 'People',
  goods: { meals: 'Real meals', water: 'Water', oxygen: 'Oxygen', cells: 'Fuel cells', parts: 'Silicon parts' },
  short: 'short',
};
const fr: typeof en = {
  title: 'Repas et besoins',
  note: 'Reçu / nécessaire par jour de jeu.',
  people: 'Peuple',
  goods: { meals: 'Vrais repas', water: 'Eau', oxygen: 'Oxygène', cells: 'Piles', parts: 'Pièces en silicium' },
  short: 'manque',
};
export const needsLabels = { en, fr };
