/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { BUILDING_LEVELS, levelMark, titleTerm, type Language } from '@atg/shared';
import { civicGuide, civicStages, civicTools, type CivicPart } from '../i18n/civicTools';
import { civicKeys } from '../scenes/three/architecture/civicWork';

export function CivicSections({ lang }: { lang: Language }) {
  const words = civicTools[lang], guide = civicGuide[lang];
  function explain(id: CivicPart) {
    const [name, meaning] = words[id];
    return <p key={id}><strong>{name}</strong> {meaning}</p>;
  }
  return <section data-part="civic-machinery">
    <p>{guide.use}</p>
    <h4>{guide.staffed}</h4>
    {explain('civicDesk')}{explain('civicDeck')}
    {civicKeys.map(key => <div key={key}>
      <h4>{titleTerm(lang, key)}</h4>
      <p>{guide[key]}</p>
      {BUILDING_LEVELS.map((level, i) => <p key={level}>
        <strong>{levelMark(lang, level)}</strong> {civicStages[key][i]!.map(id => words[id][0]).join(' · ')}
      </p>)}
      {key === 'terraformer' && explain('airField')}
      {key === 'artificial_planet_yard' && <>
        {explain('hullFrame')}{explain('hullCores')}{explain('reactorPod')}
      </>}
    </div>)}
  </section>;
}
