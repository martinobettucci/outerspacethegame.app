/** @spec docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.209 */
/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/GEAR_CATALOG.md §§1–6 | docs/MANUAL_PLAN.md §10.121 */
/** Fitting and removing an accessory, on every screen that orders one. */
import { forecastOrder, stockOnly } from './worksForecast';
import { orderWords } from '../i18n/orderWorks';
import { Coins } from 'lucide-react';
import { disassemblyRefund, GEAR, UNINSTALL_HOURS, type ResourceId, type SchoolStore } from '@atg/shared';
import { term } from '../i18n/catalogue';
import { useLanguage } from '../i18n/session';
import { resourceName, type Language } from '../i18n/terms';
import { AboutSection } from '../components/About';
import { HappensBlock, SpendReview, TimeBlock } from './SpendReview';
import { tonnes } from './unlockCopy';

const copy = {
  en: {
    install: (item: string) => 'Fit ' + item,
    installKey: 'Fit',
    copy: (ship: string) => `One copy leaves the store and is fitted to ${ship}.`,
    remove: (item: string) => 'Remove ' + item,
    stays: (ship: string) => `${ship} cannot leave until the work ends.`,
    again: 'Fitting it again takes the materials of the installation once more.',
    full: (list: string) => `If the store is full when the work ends, the accessory is recycled instead of stored: ${list} come back.`,
    reading: 'Reading the store…',
  },
  fr: {
    install: (item: string) => 'Installer\u00a0: ' + item,
    installKey: 'Installer',
    copy: (ship: string) => `Un exemplaire quitte le stock et se monte sur ${ship}.`,
    remove: (item: string) => 'Retirer\u00a0: ' + item,
    stays: (ship: string) => `${ship} ne peut pas partir avant la fin des travaux.`,
    again: 'Le remonter coûtera de nouveau les matières de l’installation.',
    full: (list: string) => `Si le stock est plein à la fin des travaux, l’accessoire est recyclé au lieu d’être rangé\u00a0: ${list} reviennent.`,
    reading: 'Lecture du stock…',
  },
} as const;

const goods = (bundle: Record<string, number>, lang: Language) => Object.entries(bundle)
  .map(([id, t]) => tonnes(t, lang) + ' ' + resourceName(lang, id as ResourceId)).join(', ');

export interface FittingProps {
  itemKey: string;
  shipName: string;
  scale: number;
  pay: () => Promise<void>;
  close: () => void;
}

export function InstallReview({ itemKey, shipName, where, held, store, note, scale, pay, close }: FittingProps & {
  /** Store that pays the installation. */
  where?: string;
  store?: SchoolStore;
  /** Undefined until that store has been read. */
  held: ((resource: ResourceId) => number) | undefined;
  /** What the work consumes besides the copy. */
  note?: string | null;
}) {
  const lang = useLanguage();
  const words = copy[lang];
  const def = GEAR[itemKey];
  if (!def) return null;
  const supplies = store ?? stockOnly(Object.fromEntries(
    Object.keys(def.installCost).map(key => [key, held?.(key as ResourceId) ?? 0])), scale);
  return (
    <SpendReview where={where} title={words.install(term(lang, itemKey))} action={words.installKey}
      works={forecastOrder(supplies, def.installCost, def.installHours)}
      refusal={held || store ? null : words.reading} pay={pay} close={close}
      icon={<Coins size={22} aria-hidden />}
      before={<>
        <AboutSection kind="gear" itemKey={itemKey} said={{ fitted: true }} />
        <HappensBlock lines={[words.copy(shipName), orderWords[lang].fit, ...(note ? [note] : [])]} />
      </>}
    >
      <TimeBlock hours={def.installHours} scale={scale} />
    </SpendReview>
  );
}

export function RemovalReview({ itemKey, shipName, scale, pay, close }: FittingProps) {
  const lang = useLanguage();
  const words = copy[lang];
  const def = GEAR[itemKey];
  if (!def) return null;
  const name = term(lang, itemKey);
  return (
    <SpendReview title={words.remove(name)} action={words.remove(name)} pay={pay} close={close}
      before={<HappensBlock lines={[
        words.stays(shipName), orderWords[lang].noCost, words.again, words.full(goods(disassemblyRefund(def), lang)),
      ]} />}
    >
      <TimeBlock hours={UNINSTALL_HOURS} scale={scale} />
    </SpendReview>
  );
}
