/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** Every building panel side by side, in its five states, without a server.
 * `?lang=fr`, `&key=mine` for one building, `&state=retool` for one state, `&unfold` for every block open. */
import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '../../src/theme.css';
import '../../src/styles/bridgeCascade';
import '../../src/styles/french-case.css';
import { useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import type { BuildingKey } from '@atg/shared';
import { startMotion } from '../../src/access/motionChoice';
import { AudioProvider } from '../../src/audio/useAudio';
import { LanguageScope } from '../../src/i18n/session';
import { Sample } from './Sample';
import { KEYS, STATES, type PanelState } from './states';
import './panel.css';

const query = new URLSearchParams(location.search);
const lang = query.get('lang') === 'fr' ? 'fr' : 'en';
const keys = KEYS.filter((key) => !query.get('key') || key === query.get('key'));
const states = STATES.filter((state) => !query.get('state') || state === query.get('state'));

function Cell({ of: key, state }: { of: BuildingKey; state: PanelState }) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (query.has('unfold')) for (const fold of box.current!.querySelectorAll<HTMLDetailsElement>('.panel-block')) fold.open = true;
  }, []);
  return (
    <section ref={box} className="planet-scene panel-study__cell" data-climate="temperate" data-sample={key + ' ' + state}>
      <h2>{key} · {state}</h2>
      <Sample of={key} state={state} />
    </section>
  );
}

document.documentElement.lang = lang;
startMotion(document.documentElement, window);
createRoot(document.getElementById('panels')!).render(
  <LanguageScope lang={lang}>
    <AudioProvider>
      <main className="panel-study">
        {keys.map((key) => states.map((state) => <Cell key={key + state} of={key} state={state} />))}
      </main>
    </AudioProvider>
  </LanguageScope>,
);
