/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/MOVEMENTS.md §02 */
/** @spec docs/BACKLOG.md#O1-44 | docs/OVERHAUL.md §O1.44 | docs/ASSET_PIPELINE.md §10.11 | docs/DESIGN_SYSTEM_APP.md §14.66 | docs/DAT.md §14.45 | docs/MANUAL_PLAN.md §10.45 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { Aperture, ChevronLeft } from 'lucide-react';
import { term, resourceName } from '@atg/shared';
import { mechanismFor, mechanismLabels } from '../../src/scenes/three/worksite/site';
import { WorkshopMonitor } from '../../src/components/WorkshopMonitor';
import { startMotion } from '../../src/access/motionChoice';
import { siteName } from '../../src/i18n/genericMine';
import { yardModels, type Ground } from './specimen';
import { sectionScene, study, type Choice } from './sectionScenes';
import { serviceScene } from './serviceTargets';
import './yard.css';

const query = new URLSearchParams(location.search);
const fr = query.get('lang') === 'fr',
  lang = fr ? 'fr' : 'en';
const word = (en: string, label: string) => (fr ? label : en);
function Yard() {
  const scene = serviceScene(query.get('scene')), section = sectionScene(query.get('scene'));
  const [biome, climate] = useState<Ground>('temperate');
  const [level, grade] = useState(scene?.level ?? section?.level ?? 2);
  const [choice, choose] = useState<Choice | undefined>(() =>
    section?.choice ?? (scene && yardModels(level, biome).find(m => m.key === scene.key)));
  const [load, duty] = useState(1);
  const list = yardModels(level, biome);
  const plate = (design: string) => '/generated/models/' + design + '-' + level + '.webp';
  const names = (item: (typeof list)[number]) =>
    siteName(lang, item) +
    (item.design.startsWith('well-') ? ' · ' + resourceName(lang, item.design.slice(5)) : '');
  return (
    <main className="yard-room">
      <header>
        <Aperture size={33} />
        <div>
          <h1>{word('Site camera training', 'École de prise de vue')}</h1>
          <p>
            {word(
              'Development · Demonstration models, separate from your colony.',
              'Développement · Maquettes de démonstration indépendantes de votre colonie.',
            )}
          </p>
        </div>
        <button type="button" onClick={() => window.close()}>
          <ChevronLeft size={16} />
          {word('Close', 'Fermer')}
        </button>
      </header>
      <section>
        <label>
          {word('Terrain', 'Terrain')}
          <select value={biome} onChange={(e) => climate(e.target.value as Ground)}>
            {(['temperate', 'cold', 'hot', 'poison', 'orbital'] as const).map((k) => (
              <option key={k} value={k}>
                {k === 'orbital' ? word('Orbital deck', 'Plateforme orbitale') : term(lang, k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {word('Level', 'Niveau')}
          <select value={level} onChange={(e) => grade(+e.target.value)}>
            {[1, 2, 3].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label>
          {word('Activity', 'Activité')}
          <select value={load} onChange={(e) => duty(+e.target.value)}>
            {[0, 0.25, 0.5, 0.75, 1].map((n) => (
              <option value={n} key={n}>
                {Math.round(n * 100)} %
              </option>
            ))}
          </select>
        </label>
      </section>
      <div>
        {list.map((item) => (
          <button type="button" key={item.design} onClick={() => choose(item)}>
            <img src={plate(item.design)} alt="" loading="lazy" />
            <span>
              <strong>{names(item)}</strong>
              <small>{mechanismLabels[mechanismFor(item)][fr ? 1 : 0]}</small>
            </span>
          </button>
        ))}
      </div>
      {choice && (
        <WorkshopMonitor
          lang={lang}
          site={study(choice, biome, level, load)}
          sampleControl={
            <button type="button" className="work-sample" onClick={() => duty(load > 0 ? 0 : 1)}>
              {load > 0
                ? word('Stop sample', 'Arrêter la maquette')
                : word('Start sample', 'Démarrer la maquette')}
            </button>
          }
          close={() => choose(undefined)}
          source={plate(choice.design)}
        />
      )}
    </main>
  );
}
if (import.meta.env.DEV) {
  document.documentElement.lang = lang;
  document.title = word('ATG · Site camera training', 'ATG · École de prise de vue');
  startMotion(document.documentElement, window);
  createRoot(document.querySelector('#yard')!).render(<Yard />);
}
