/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import { BUILDING_LEVELS, ENGINE_TYPES, levelMark, titleTerm } from '@atg/shared';
import type { Language } from '../i18n/terms';
import { engineTool, yardGuide, yardStages, yardTools } from '../i18n/yardTools';
import { yardKeys } from '../scenes/three/architecture/yardOrders';
import { bookFor } from './language';

export function AssemblyFloors({ lang }: { lang: Language }) {
  const words = yardTools[lang], guide = yardGuide(lang, bookFor(lang).pct);
  return <section data-part="assembly-floors">
    <p>{words.use}</p>
    <p><strong>{words.yardWork[0]}</strong> · {words.yardWork[1]} <strong>{words.benchWork[0]}</strong> · {words.benchWork[1]}</p>
    {yardKeys.map(key => <div key={key}>
      <h4>{titleTerm(lang, key)}</h4>
      <p>{guide[key]}</p>
      {BUILDING_LEVELS.map((level, i) => <p key={level}>
        <strong>{levelMark(lang, level)}</strong> {yardStages[key][i]!.map(id => words[id][0]).join(' · ')}
      </p>)}
      {key === 'shipyard' && ENGINE_TYPES.map(type => {
        const [name, meaning] = words[engineTool[type]];
        return <p key={type}><strong>{name}</strong> {meaning}</p>;
      })}
    </div>)}
    <p>{words.yardDesk[0]} · {words.yardDesk[1]} {words.yardDeck[0]} · {words.yardDeck[1]}</p>
  </section>;
}
