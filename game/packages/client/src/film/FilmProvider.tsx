/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Play } from 'lucide-react';
import type { Archetype } from '@atg/shared';
import { motionSignal } from '../access/motionSignal';
import { filmLabels } from '../i18n/filmLabels';
import { textFor } from '../i18n/language';
import type { Language } from '../i18n/terms';
import { useAppState } from '../state';
import { FilmPlayer } from './FilmPlayer';
import { filmLanguage, films, type FilmId } from './films';
import './film.css';

interface Showing {
  id: FilmId;
  lang: Language;
  opener?: HTMLButtonElement;
  awaken?: () => void;
  wait?: boolean;
}

interface Programme {
  showing: boolean;
  politics?: Archetype;
  show: (film: Showing) => void;
  registered: (politics: Archetype, world: string) => void;
}

const ProgrammeContext = createContext<Programme>({ showing: false, show() {}, registered() {} });
export const useFilms = () => useContext(ProgrammeContext);

function title(id: FilmId, lang: Language) {
  return id === 'silence' ? filmLabels[lang].silence : textFor(lang).archetypes[id]!;
}

/** Above both stations. A session read can change the programme, never start a show. */
export function FilmProvider({ children }: { children: ReactNode }) {
  const { me, setView } = useAppState();
  const [current, show] = useState<Showing>();
  const sheet = current && films.get(current.id);
  function registered(id: Archetype, planetId: string) {
    if (!films.has(id)) return;
    setView({ kind: 'planet', planetId });
    show({ id, lang: filmLanguage(), wait: motionSignal().matches });
  }
  return <ProgrammeContext.Provider value={{ showing: !!sheet, politics: me?.player.politics, show, registered }}>
    {children}
    {current && sheet && <FilmPlayer key={current.id} {...current} title={title(current.id, current.lang)}
      sheet={sheet} close={() => show(undefined)} />}
  </ProgrammeContext.Provider>;
}

export function FilmKey({ id, lang, awaken }: { id: FilmId; lang?: Language; awaken?: () => void }) {
  const { show } = useFilms();
  if (!films.has(id)) return null;
  const language = filmLanguage(lang);
  return <button type="button" className="film-key" aria-haspopup="dialog" lang={language}
    onClick={event => show({ id, lang: language, opener: event.currentTarget, awaken })}>
    <Play size={18} aria-hidden />{title(id, language)}
  </button>;
}

export function CreditFilms({ lang }: { lang: Language }) {
  const { politics } = useFilms();
  return <>
    <FilmKey id="silence" lang={politics ? lang : undefined} />
    {politics && <FilmKey id={politics} lang={lang} />}
  </>;
}

export function FilmHelp({ lang }: { lang: Language }) {
  const { politics } = useFilms();
  if (!films.has('silence') && !(politics && films.has(politics))) return null;
  return <p>{filmLabels[lang].manual}</p>;
}
