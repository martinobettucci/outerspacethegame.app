/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/MANUAL_PLAN.md §10.120 */
import type { WorksStage } from '@atg/shared';

const en = {
  works: 'Progress of the works',
  stage: { grounds: 'Groundworks', structure: 'Structure', semi: 'Semi-finished', finished: 'Finished' } as Record<WorksStage, string>,
  step: (n: number, of: number) => `Stage ${n} of ${of}`,
  stands: 'Still standing',
  /** The yard of the inspection before its machine arrives. */
  stores: 'Site stores',
  left: 'Time left',
  game: (time: string) => `${time} in game`,
  real: (time: string) => `${time} in real time`,
  next: (stage: string, time: string) => `${stage} in ${time}`,
  /** The clock of a development save can stop: no time to promise. */
  waits: (stage: string) => `${stage} waits: time is paused`,
  said: (building: string, n: number, of: number, stage: string) => `${building}: works at stage ${n} of ${of}, ${stage}.`,
  saidDown: (building: string, stage: string) => `${building}: demolition under way, still standing: ${stage}.`,
};
const fr: typeof en = {
  works: 'Avancement des travaux',
  stage: { grounds: 'Terrassement', structure: 'Structure', semi: 'Semi-fini', finished: 'Terminé' },
  step: (n, of) => `Étape ${n} sur ${of}`,
  stands: 'Encore debout',
  stores: 'Dépôt du chantier',
  left: 'Temps restant',
  game: (time) => `${time} en jeu`,
  real: (time) => `${time} en temps réel`,
  next: (stage, time) => `${stage} dans ${time}`,
  waits: (stage) => `${stage} en attente : le temps est arrêté`,
  said: (building, n, of, stage) => `${building} : travaux à l’étape ${n} sur ${of}, ${stage}.`,
  saidDown: (building, stage) => `${building} : démolition en cours, encore debout : ${stage}.`,
};
export const worksLabels = { en, fr };
