/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/DESIGN_SYSTEM_APP.md §14.54 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §5 */
const en = {
  boost: 'Primer boost',
  left: 'Jump boost left',
  whole: 'covers the whole trip',
  ends: (time: string, pc: string) => `ends after ${time}, ${pc} pc out`,
  then: (speed: string) => `then ${speed} pc/day`,
};
const fr: typeof en = {
  boost: 'Accélération de l’amorce',
  left: 'Accélération restante',
  whole: 'couvre tout le trajet',
  ends: (time, pc) => `s’arrête après ${time}, à ${pc} pc du départ`,
  then: (speed) => `puis ${speed} pc/jour`,
};
export const primerLabels = { en, fr };
