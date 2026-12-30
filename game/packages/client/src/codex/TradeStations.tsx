/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { BUILDING_LEVELS, levelMark, titleTerm } from '@atg/shared';
import type { Language } from '../i18n/terms';
import { tradeStages, tradeTools } from '../i18n/tradeTools';
import { doseFittings, tradeMechanisms, type TradeSite } from '../tradeSites';

export function TradeStations({ lang }: { lang: Language }) {
  const words = tradeTools[lang];
  return <section data-part="trade-stations">
    {(Object.keys(tradeMechanisms) as TradeSite[]).map(key => (
      <div key={key}>
        <h4>{titleTerm(lang, key)}</h4>
        <p>{words.guide[key]}</p>
        {BUILDING_LEVELS.map((level, i) => (
          <p key={level}><strong>{levelMark(lang, level)}</strong> {tradeStages[key][i]!.map(part => words[part][0]).join(' · ')}</p>
        ))}
        {key === 'lab' && Object.entries(doseFittings).map(([recipe, fittings]) => (
          <p key={recipe}><strong>{titleTerm(lang, recipe)}</strong> {fittings.map(part => words[part][0]).join(' · ')}</p>
        ))}
      </div>
    ))}
    <p>{words.stationDesk[0]} · {words.stationDesk[1]} {words.tradeDeck[0]} · {words.tradeDeck[1]}</p>
  </section>;
}
