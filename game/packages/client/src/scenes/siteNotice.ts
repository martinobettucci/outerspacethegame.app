/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
import type { Gender } from '@atg/shared';
import { term } from '../i18n/catalogue';
import { governorNamed } from '../i18n/characterWords';
import { textFor } from '../i18n/language';
import { problemText } from '../i18n/problems';

type PlanetText = ReturnType<typeof textFor>['planet'];
type Field = { [K in keyof PlanetText]: PlanetText[K] extends string ? K : never }[keyof PlanetText];
export type SiteNotice =
  | Field
  | 'course'
  | 'assembly'
  | 'delivery'
  | 'research'
  | 'needOre'
  | { governor: Gender | undefined }
  | { disassembled: string }
  | { paidOre: number }
  | { error: unknown; lead?: Field | 'dismantle' };

export function describeNotice(lang: 'en' | 'fr', entry: SiteNotice): string {
  const fr = lang === 'fr';
  const t = textFor(lang).planet;
  if (typeof entry === 'object') {
    if ('error' in entry) {
      const intro =
        entry.lead === 'dismantle'
          ? fr
            ? 'Démontage refusé'
            : 'Disassembly refused'
          : entry.lead
            ? t[entry.lead]
            : '';
      const reason = problemText(entry.error, lang, true);
      return intro ? intro + ' — ' + reason : reason;
    }
    if ('governor' in entry) return governorNamed(lang, entry.governor);
    if ('paidOre' in entry) {
      const ore = entry.paidOre.toLocaleString(fr ? 'fr-FR' : 'en-US', { maximumFractionDigits: 6 });
      return fr
        ? 'Équipe de réparation en route · ' + ore + ' T de minerai'
        : 'Repair crew dispatched · ' + ore + ' T ore';
    }
    const name = term(lang, entry.disassembled);
    return fr
      ? `Démontage terminé (${name}). Matériaux récupérés et remis en stock.`
      : `Disassembled ${name} — recovered matter returned to stock.`;
  }
  switch (entry) {
    case 'needOre':
      return fr
        ? 'Minerai insuffisant. Vérifiez le stock disponible.'
        : 'Insufficient ore. Check available stock.';
    case 'course':
      return fr
        ? 'Cap confirmé. Les vaisseaux à quai accompagnent cet habitat.'
        : 'Course accepted. Docked ships travel with this habitat.';
    case 'assembly':
      return fr
        ? 'Paiement intégral reçu. Assemblage en cours.'
        : 'Full payment received. Assembly in progress.';
    case 'delivery':
      return fr ? 'Matériaux livrés au chantier orbital.' : 'Materials delivered to the orbital yard.';
    case 'research':
      return fr
        ? 'Livraison enregistrée. La recherche attend des fournitures.'
        : 'Delivery recorded. Research is awaiting supplies.';
    default:
      return t[entry];
  }
}
