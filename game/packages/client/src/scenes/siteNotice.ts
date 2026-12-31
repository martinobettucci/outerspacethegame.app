/** @spec docs/BACKLOG.md#O1-123 | docs/DESIGN_SYSTEM_APP.md §14.238 | docs/MANUAL_PLAN.md §10.214 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
import { industryLabels } from '../i18n/industryLabels';
import { orderWords } from '../i18n/orderWorks';
import { crewWords } from '../i18n/construction';
import { formatPeople } from '../i18n/displayUnits';
import type { BuildingKey, Gender, ResourceId, WorkState } from '@atg/shared';
import { mineWords, siteName } from '../i18n/genericMine';
import { interiorLabels } from '../i18n/interiorLabels';
import { accountLabels, workMass } from '../i18n/accountLabels';
import { term } from '../i18n/catalogue';
import { governorNamed } from '../i18n/characterWords';
import { textFor } from '../i18n/language';
import { problemText } from '../i18n/problems';
import { resourceName, type Language } from '../i18n/terms';
import { tonnes } from '../unlock/unlockCopy';

type PlanetText = ReturnType<typeof textFor>['planet'];
type Field = { [K in keyof PlanetText]: PlanetText[K] extends string ? K : never }[keyof PlanetText];
export type SiteNotice =
  | Field
  | 'course'
  | 'assembly'
  | 'delivery'
  | 'research'
  | 'mineOrdered'
  | 'needOre'
  | { governor: Gender | undefined }
  /** Goods received, as the server credited them. */
  | { disassembled: string; back?: Partial<Record<ResourceId, number>> }
  | { demolished: Partial<Record<ResourceId, number>> }
  /** @spec docs/BACKLOG.md#O5-28 */
  | { abandoned: Partial<Record<ResourceId, number>> }
  | { work: WorkState; workers: number }
  /** The works that a visitor watched are over, and this building has no inside. */
  | { built: { key: BuildingKey; recipe: string | null } }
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
    if ('work' in entry) {
      const copy = crewWords[lang];
      if (entry.work === 'suspended') return copy.suspended;
      const state = entry.work === 'waiting' ? copy.waitNotice : accountLabels[lang].running;
      return entry.workers ? state + ' · ' + copy.posted(formatPeople(lang, entry.workers)) : state;
    }
    if ('built' in entry) return interiorLabels[lang].siteDone(siteName(lang, entry.built));
    if ('governor' in entry) return governorNamed(lang, entry.governor);
    if ('paidOre' in entry) {
      if (!entry.paidOre) return orderWords[lang].starting;
      const ore = workMass(entry.paidOre, lang);
      return fr
        ? 'Équipe de réparation en route · ' + ore + ' de minerai'
        : 'Repair crew dispatched · ' + ore + ' ore';
    }
    const goods = (back: Partial<Record<ResourceId, number>>, format: (value: number, lang: Language) => string = workMass) => Object.entries(back)
      .map(([id, tons]) => format(tons!, lang) + ' ' + resourceName(lang, id as ResourceId)).join(', ');
    if ('demolished' in entry) {
      const list = goods(entry.demolished);
      if (fr) return 'Démolition lancée. ' + (list ? 'Rendu au stock\u00a0: ' + list + '.' : 'Rien n’a été rendu.');
      return 'Demolition started. ' + (list ? 'Back in store: ' + list + '.' : 'Nothing came back.');
    }
    if ('abandoned' in entry) {
      const list = goods(entry.abandoned), done = accountLabels[lang].giveUp.done;
      if (fr) return done + ' ' + (list ? 'Rendu au stock\u00a0: ' + list + '.' : 'Rien n’a été rendu.');
      return done + ' ' + (list ? 'Back in store: ' + list + '.' : 'Nothing came back.');
    }
    const name = term(lang, entry.disassembled);
    const list = goods(entry.back ?? {}, tonnes);
    return fr
      ? `Démontage terminé (${name}). ${list ? 'Rendu au stock\u00a0: ' + list + '.' : 'Rien n’a été rendu.'}`
      : `Disassembled ${name}. ${list ? 'Back in store: ' + list + '.' : 'Nothing came back.'}`;
  }
  switch (entry) {
    case 'mineOrdered': return mineWords[lang].ordered;
    case 'needOre':
      return fr
        ? 'Minerai insuffisant. Vérifiez le stock disponible.'
        : 'Insufficient ore. Check available stock.';
    case 'course':
      return fr
        ? 'Cap confirmé. Les vaisseaux à quai accompagnent cet habitat.'
        : 'Course accepted. Docked ships travel with this habitat.';
    case 'assembly': return industryLabels[lang].assemblyOrdered;
    case 'delivery': return industryLabels[lang].assemblySaved;
    case 'research':
      return fr
        ? 'Livraison enregistrée. La recherche attend des fournitures.'
        : 'Delivery recorded. Research is awaiting supplies.';
    default:
      return t[entry];
  }
}
