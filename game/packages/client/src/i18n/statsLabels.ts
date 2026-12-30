/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** The words of Planet stats: what runs out, then births and health. */
const en = {
  shortages: 'Supplies that will run out',
  supply: { water: 'Water', food: 'Food', oxygen: 'Oxygen', cells: 'Fuel cells', parts: 'Silicon parts' },
  left: (span: string) => `${span} left`,
  empty: 'None left',
  inspect: 'Inspect stock',
  first: (name: string, span: string) => `${name} runs out first in ${span}`,
  missing: (name: string) => `${name} · short now`,
  needs: (name: string) => `Needs ${name}`,
  lost: (who: string, date: string) => `${who} · all lost by ${date}`,
  atOnce: (who: string) => `${who} · die at once`,
  forged: { water: 'Forged · go on standby', cells: 'Forged · go on standby', parts: 'Forged · wear out faster' },
  spared: 'Nobody is lost',
  nobody: 'No residents on this world.',
  health: 'Births and health',
  housing: 'Housing',
  housed: (births: string) => `up to ${births} births a day for 100 adults`,
  noHousing: 'no births without it',
  illness: 'Illness',
  clinic: 'Clinic',
  cared: 'Illness after care',
};
const fr: typeof en = {
  shortages: 'Réserves qui vont manquer',
  supply: { water: 'Eau', food: 'Nourriture', oxygen: 'Oxygène', cells: 'Piles à combustible', parts: 'Pièces en silicium' },
  left: (span) => `Reste ${span}`,
  empty: 'Réserve vide',
  inspect: 'Examiner le stock',
  first: (name, span) => `${name} · premier manque dans ${span}`,
  missing: (name) => `${name} · manque déjà`,
  needs: (name) => `${name} · à fournir`,
  lost: (who, date) => `${who} · tous perdus avant le ${date}`,
  atOnce: (who) => `${who} · mort immédiate`,
  forged: { water: 'Forgés · passent en veille', cells: 'Forgés · passent en veille', parts: 'Forgés · s’usent plus vite' },
  spared: 'Personne n’en meurt',
  nobody: 'Aucun habitant sur ce monde.',
  health: 'Naissances et santé',
  housing: 'Logements',
  housed: (births) => `jusqu’à ${births} naissances par jour pour 100 adultes`,
  noHousing: 'aucune naissance sans eux',
  illness: 'Maladie',
  clinic: 'Clinique',
  cared: 'Maladie après les soins',
};
export const statsLabels = { en, fr };
