/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { createContext, useContext, useLayoutEffect, type ReactNode } from 'react';
import type { Language } from './terms';

const LanguageContext = createContext<Language>('en');
const LanguageControl = createContext<((language: Language) => void) | null>(null);
export function useLanguageControl() {
  return useContext(LanguageControl);
}

export function BridgeLanguage({
  lang,
  children,
  change,
}: {
  lang: Language;
  children: ReactNode;
  change: (language: Language) => void;
}) {
  useLayoutEffect(() => {
    // Portals (sheets, menu and help) can sit outside the shell in the DOM.
    const element = document.documentElement;
    const before = element.lang;
    element.lang = lang;
    return () => {
      element.lang = before;
    };
  }, [lang]);
  return (
    <LanguageContext.Provider value={lang}>
      <LanguageControl.Provider value={change}>{children}</LanguageControl.Provider>
    </LanguageContext.Provider>
  );
}

export function useLanguage(selected?: Language): Language {
  const current = useContext(LanguageContext);
  return selected ?? current;
}
