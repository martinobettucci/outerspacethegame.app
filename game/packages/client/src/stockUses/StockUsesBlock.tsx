/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
/** The block of the stock inspection, and the board of icons it opens. */
import { useContext, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { LayoutGrid, TriangleAlert, X } from 'lucide-react';
import type { Assembly, ResourceId } from '@atg/shared';
import { api, call } from '../api';
import { useDialogFocus } from '../components/useDialogFocus';
import { useLanguage } from '../i18n/session';
import { resourceName } from '../i18n/terms';
import { tonnes } from '../unlock/unlockCopy';
import { StockUsesContext, type StockUsesSource } from './context';
import { groupUses, stockUses, type StockUse, type UsesReading } from './stockUses';
import { stockUseLabels } from '../i18n/stockUseLabels';
import '../styles/station-windows.css';
import './stockUses.css';

/** The two readings the colony does not hold. A refused one leaves its use absent. */
function useLateReadings() {
  const [late, set] = useState<Pick<UsesReading, 'pods' | 'assembly'> & { read: boolean }>(
    { pods: null, assembly: null, read: false });
  useEffect(() => {
    let current = true;
    void Promise.allSettled([api.podPrices(), call<Assembly>('GET', '/diplomacy/assembly')]).then(([pods, assembly]) => {
      if (current) set({
        pods: pods.status === 'fulfilled' ? pods.value : null,
        assembly: assembly.status === 'fulfilled' ? assembly.value : null,
        read: true,
      });
    });
    return () => { current = false; };
  }, []);
  return late;
}

function Board({ good, uses, dismiss, go }: {
  good: ResourceId; uses: StockUse[]; dismiss: () => void; go: (use: StockUse) => void;
}) {
  const lang = useLanguage(), words = stockUseLabels[lang];
  const heading = useId();
  const dialog = useDialogFocus(dismiss);
  return createPortal(
    // The arrows stay here: behind, they change the product.
    <div className="hw-window-layer uses-layer" onKeyDown={(e) => e.stopPropagation()}>
      <div role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1} ref={dialog}
        className="hw-window uses-window">
        <header className="hw-window__header">
          <img data-resource-picture={good} src={'/generated/models/resource-' + good + '.webp'} width={40} height={40} alt="" />
          <div className="hw-window__name">
            <h2 id={heading}>{words.block} · {resourceName(lang, good)}</h2>
          </div>
          <button type="button" className="hw-key" aria-label={words.close} title={words.close} onClick={dismiss}>
            <X size={18} aria-hidden />
          </button>
        </header>
        <div className="hw-window__glass">
          {groupUses(uses).map(({ group, uses: list }) => (
            <section key={group} className="uses-group" aria-labelledby={heading + group}>
              <h3 id={heading + group}>{words.groups[group]}</h3>
              <ul className="uses-board">
                {list.map((use) => (
                  <li key={use.id}>
                    <button type="button" className="uses-tile" data-use={use.id} data-short={use.short || undefined}
                      onClick={() => go(use)}>
                      <img src={use.picture} width={56} height={56} alt="" loading="lazy" decoding="async" />
                      <span className="uses-name">{use.name}</span>
                      {use.amount !== null && <span className="uses-amount">
                        {use.short && <TriangleAlert size={12} aria-hidden />}
                        {tonnes(use.amount, lang)}{use.per === 'day' ? words.perDay : use.per === 'shot' ? words.perShot : ''}
                        {use.short && <span className="uses-spoken">{words.short}</span>}
                      </span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Uses({ good, source, leave }: { good: ResourceId; source: StockUsesSource; leave: () => void }) {
  const lang = useLanguage(), words = stockUseLabels[lang];
  const { pods, assembly, read } = useLateReadings();
  const [shown, show] = useState(false);
  const uses = stockUses(good, { ...source.reading, pods, assembly }, lang);
  // Another product behind: its board is asked for again.
  useEffect(() => show(false), [good]);
  return (
    <div className="uses-block">
      {uses.length > 0 ? (
        <button type="button" className="sample-key uses-key" aria-haspopup="dialog" aria-expanded={shown}
          onClick={() => show(true)}>
          <LayoutGrid size={18} aria-hidden />
          <span>{words.block}</span>
          <b>{uses.length}</b>
        </button>
      ) : read ? <p className="uses-none">{words.none}</p> : null}
      {shown && uses.length > 0 && <Board good={good} uses={uses} dismiss={() => show(false)}
        go={(use) => { source.go(use.place); leave(); }} />}
    </div>
  );
}

/** Absent where no colony hands its readings over. */
export function StockUsesBlock({ good, leave }: { good: ResourceId; leave: () => void }) {
  const source = useContext(StockUsesContext);
  return source && <Uses good={good} source={source} leave={leave} />;
}
