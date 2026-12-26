/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { AccessCabinet } from './AccessCabinet';
import { BridgeAccess } from './BridgeAccess';
import { BridgeCommands } from './BridgeCommands';
import { OpticalBench } from './OpticalBench';
import { instrument } from './instrument';
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 | docs/DESIGN_SYSTEM_APP.md §14.131 */
import { CreditsKey } from '../credits/CreditsKey';
import type { Lang } from './bridgeCopy';
import type { BridgeRoute, Route } from './bridgeKeys';
import type { useAccess } from './useAccess';

interface Props {
  lang: Lang;
  language: (value: Lang) => void;
  device: ReturnType<typeof useAccess>;
  close: () => void;
  items: readonly BridgeRoute[];
  active: Route | null;
  go: (route: Route) => void;
}

export default function OpticalDesk({ lang, language, device, items, active, go, close }: Props) {
  const { profile, change, stored } = device;
  return (
    <AccessCabinet
      title={instrument(lang, 'access')}
      lang={lang}
      onClose={close}
      panels={[
        {
          id: 'display',
          label: instrument(lang, 'display'),
          content: (
            <div className="ots-grid">
              <div className="ots-channel">
                <OpticalBench lang={lang} manual={profile.motion === 'reduce'} />
                <fieldset className="ots-language">
                  <legend>{instrument(lang, 'language')}</legend>
                  {(['en', 'fr'] as const).map((value) => (
                    <label key={value} lang={value}>
                      <input
                        type="radio"
                        name="bridge-locale"
                        checked={lang === value}
                        onChange={() => language(value)}
                      />
                      <span>{value === 'en' ? 'English' : 'Français'}</span>
                    </label>
                  ))}
                </fieldset>
                <p>{instrument(lang, 'languageHelp')}</p>
                <p role="status">{instrument(lang, stored ? 'switches' : 'memory')}</p>
                <CreditsKey lang={lang} className="ots-credits" />
              </div>
              <BridgeAccess lang={lang} value={profile} onChange={change} onClose={close} />
            </div>
          ),
        },
        {
          id: 'commands',
          label: instrument(lang, 'commands'),
          content: (
            <div className="ots-commands">
              <BridgeCommands
                lang={lang}
                items={items}
                activeId={active}
                onPick={(id) => {
                  const item = items.find((x) => x.id === id);
                  if (item) go(item.id);
                }}
              />
              <aside>
                <h3>{instrument(lang, 'liveKeys')}</h3>
                <p>{instrument(lang, profile.hotkeys ? 'search' : 'off')}</p>
                <div className="ots-shortcuts" role="group" aria-label={instrument(lang, 'liveKeys')}>
                  {items.map((i) => (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => go(i.id)}
                      title={i.hint}
                      aria-current={active === i.id ? 'page' : undefined}
                    >
                      <span>{i.title}</span>
                      {i.key && <kbd aria-hidden="true">{i.key}</kbd>}
                    </button>
                  ))}
                </div>
              </aside>
            </div>
          ),
        },
      ]}
    />
  );
}
