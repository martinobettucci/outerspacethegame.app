/** @spec docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §§14.139, 14.142 | docs/MANUAL_PLAN.md §10.121 */
/** One figure of a building, written the same way in every window. */
import type { LevelValue } from '@atg/shared';
import { formatPeople } from '../i18n/displayUnits';
import { resourceName, type Language } from '../i18n/terms';
import { spendCopy } from './spendCopy';
import { tonnes } from './unlockCopy';

export function levelFigure(value: LevelValue, row: string, lang: Language): string {
  const units = spendCopy[lang].units;
  const number = (n: number) => n.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 2 });
  switch (value.kind) {
    case 'count':
      return row === 'crew' ? formatPeople(lang, value.n) : number(value.n);
    case 'percent':
      return number(value.p) + '\u00a0%';
    case 'tonnes':
      return number(value.t) + '\u00a0' + units.t;
    case 'pc':
      return number(value.n) + '\u00a0' + units.pc;
    case 'hours':
      return number(value.h) + '\u00a0' + units.h;
    case 'docks':
      return `${value.s} / ${value.m} / ${value.l}`;
    case 'rooms':
      return `${value.s} / ${value.m} / ${value.l} · ${value.items}`;
    case 'flows':
      return Object.entries(value.flows)
        .map(([id, t]) => tonnes(t!, lang, 'stock') + ' ' + resourceName(lang, id as never))
        .join(', ');
  }
}
