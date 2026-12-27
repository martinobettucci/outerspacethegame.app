/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
export const aboutCopy = {
  en: {
    changes: 'What it changes',
    standard: (effect: string) => `Standard grade: ${effect}`,
    level: (mark: string, effect: string) => `${mark}: ${effect}`,
    fits: (hulls: string) => `Fits: ${hulls}.`,
    everyHull: 'every hull',
    fitted: (cost: string) =>
      `Fitted for ${cost}, on a ship stored in a warehouse of one of your worlds or docked on your large combat hull.`,
    freight: 'Carried in a hold as freight. It is never fitted on a hull.',
  },
  fr: {
    changes: 'Ce que ça change',
    standard: (effect: string) => `Grade standard : ${effect}`,
    level: (mark: string, effect: string) => `${mark} : ${effect}`,
    fits: (hulls: string) => `Se monte sur : ${hulls}.`,
    everyHull: 'toutes les coques',
    fitted: (cost: string) =>
      `La pose coûte ${cost}. Le vaisseau doit être rangé dans un entrepôt d’un de vos mondes ou amarré à votre grand vaisseau de combat.`,
    freight: 'Voyage en soute comme fret. Ne se monte jamais sur une coque.',
  },
} as const;
