/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
import { GEAR, type UnitKey } from '@atg/shared';
import type { WorkReading } from '../api';
import { combatText } from '../combat/copy';
import { recipeName, titleTerm } from './catalogue';
import { orderWords } from './orderWorks';
import type { Language } from './terms';

/** Player-named hulls keep their call sign. Other names are catalogue keys. */
export function workTitle(work: WorkReading, lang: Language) {
  const { kind, subject } = work;
  if (!subject || kind === 'level' || kind === 'build' || kind === 'generic') return '';
  // On a world, equipment is made in one kind of building: name it. A ship has no such building.
  const maker = kind === 'item' && subject.store === 'world' ? GEAR[subject.name]?.fabricator : undefined;
  const label = subject.store === 'tank' ? orderWords[lang].winch : maker ? titleTerm(lang, maker) : orderWords[lang].name[kind];
  if (kind === 'course' || kind === 'habitat' || kind === 'gate') return label;
  const what = kind === 'unit' ? combatText(lang).format.variant(subject.name as UnitKey, subject.level ?? 1)
    : kind === 'ship' ? subject.name : kind === 'retool' ? recipeName(lang, subject.name) : titleTerm(lang, subject.name);
  return label + ' · ' + what;
}
