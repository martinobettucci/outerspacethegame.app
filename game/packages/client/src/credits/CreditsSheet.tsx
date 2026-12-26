/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 | docs/DESIGN_SYSTEM_APP.md §14.131 */
import { thirdParty } from 'virtual:third-party';
import { creditsLabels } from '../i18n/creditsLabels';
import type { Language } from '../i18n/terms';

const isFont = (name: string) => name.startsWith('@fontsource');

/** What the credits say, without their window. */
export function CreditsSheet({ lang }: { lang: Language }) {
  const words = creditsLabels[lang];
  const groups = [
    { heading: words.fonts, list: thirdParty.filter((p) => isFont(p.name)) },
    { heading: words.libraries, list: thirdParty.filter((p) => !isFont(p.name)) },
  ];
  return (
    <>
      <section className="hw-block">
        <h3>{words.game}</h3>
        <p>{words.owner}</p>
      </section>
      <section className="hw-block">
        <h3>{words.aiHeading}</h3>
        <p>{words.voices}</p>
        <p>{words.pictures}</p>
      </section>
      <section className="hw-block">
        <h3>{words.software}</h3>
        <p>{words.softwareLead}</p>
        {groups.map(({ heading, list }) => (
          <div key={heading} className="credits-group">
            <h4>{heading}</h4>
            <ul>
              {list.map((p) => (
                <li key={`${p.name}@${p.version}`}>
                  <details>
                    <summary>
                      <strong>{p.name}</strong> <span>{p.version}</span> <span>{p.licence}</span>
                    </summary>
                    <pre lang="en">{p.text}</pre>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </>
  );
}
