/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
/** The block of the stock inspection, and the board of icons it opens. */
import { useContext, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { LayoutGrid, LockKeyhole, MapPin, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import type { Assembly, ResourceId } from '@atg/shared';
import { api, call } from '../api';
import { useDialogFocus } from '../components/useDialogFocus';
import { useLanguage } from '../i18n/session';
import { resourceName, type Language } from '../i18n/terms';
import { weight } from '../i18n/displayUnits';
import { tonnes } from '../unlock/unlockCopy';
import { StockUsesContext, type StockUsesSource } from './context';
import { groupTiles, groupUses, stockUses, type StockTile, type UsesReading } from './stockUses';
import { goodSources, SOURCE_GROUPS } from './goodSources';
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

type Choice = 'sources' | 'uses';

/** A use states its exact price. A source reads like the rest of the stock
 * window, and its day is what the building makes at most. */
function figure(kind: Choice, tile: StockTile, lang: Language) {
  const words = stockUseLabels[lang];
  const per = tile.per === 'day' ? words.perDay : tile.per === 'shot' ? words.perShot : '';
  if (kind === 'uses') return tonnes(tile.amount!, lang) + per;
  const reading = weight(lang, tile.amount!) + per;
  return tile.per === 'day' ? words.upTo(reading) : reading;
}

function StockKey({ kind, icon: Icon, label, count, empty, open, onOpen }: {
  kind: Choice; icon: LucideIcon; label: string; count: number; empty?: string; open: boolean; onOpen: () => void;
}) {
  if (!count) return empty ? <p className="uses-none">{empty}</p> : null;
  return (
    <button type="button" className="sample-key uses-key" data-stock={kind} aria-haspopup="dialog"
      aria-expanded={open} onClick={onOpen}>
      <Icon size={18} aria-hidden />
      <span>{label}</span>
      <b>{count}</b>
    </button>
  );
}

function Board({ kind, good, title, groups, dismiss, go }: {
  kind: Choice; good: ResourceId; title: string; groups: { label: string; group: string; uses: StockTile[] }[];
  dismiss: () => void; go: (use: StockTile) => void;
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
            <h2 id={heading}>{title} · {resourceName(lang, good)}</h2>
          </div>
          <button type="button" className="hw-key" aria-label={words.close} title={words.close} onClick={dismiss}>
            <X size={18} aria-hidden />
          </button>
        </header>
        <div className="hw-window__glass">
          {groups.map(({ group, label, uses: list }) => (
            <section key={group} className="uses-group" aria-labelledby={heading + group}>
              <h3 id={heading + group}>{label}</h3>
              <ul className="uses-board">
                {list.map((use) => (
                  <li key={use.id}>
                    <button type="button" className="uses-tile" data-use={use.id} data-short={use.short || undefined}
                      data-locked={use.lock ? true : undefined} onClick={() => go(use)}>
                      <img src={use.picture} width={56} height={56} alt="" loading="lazy" decoding="async" />
                      <span className="uses-name">{use.name}</span>
                      {use.lock && <span className="uses-lock">
                        <LockKeyhole size={14} aria-hidden />
                        <span className="uses-spoken">{words.locked}. </span>
                        {use.lock}
                      </span>}
                      {use.amount !== null && <span className="uses-amount">
                        {use.short && <TriangleAlert size={12} aria-hidden />}
                        {figure(kind, use, lang)}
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
  const [shown, show] = useState<Choice | null>(null);
  const uses = stockUses(good, { ...source.reading, pods, assembly }, lang);
  const sources = goodSources(good, source.reading, lang);
  const groups = shown === 'sources'
    ? groupTiles(SOURCE_GROUPS, sources).map((g) => ({ ...g, label: words.sourceGroups[g.group] }))
    : shown === 'uses' ? groupUses(uses).map((g) => ({ ...g, label: words.groups[g.group] })) : [];
  // Another product behind: its board is asked for again.
  useEffect(() => show(null), [good]);
  useEffect(() => { if (!groups.length) show(null); }, [groups.length]);
  return (
    <div className="uses-block">
      <StockKey kind="sources" icon={MapPin} label={words.sources} count={sources.length} empty={words.noSource}
        open={shown === 'sources'} onOpen={() => show('sources')} />
      <StockKey kind="uses" icon={LayoutGrid} label={words.block} count={uses.length} empty={read ? words.none : undefined}
        open={shown === 'uses'} onOpen={() => show('uses')} />
      {shown && groups.length > 0 && <Board kind={shown} good={good} title={shown === 'sources' ? words.sources : words.block}
        groups={groups} dismiss={() => show(null)}
        go={(use) => { source.go(use.place); leave(); }} />}
    </div>
  );
}

/** Absent where no colony hands its readings over. */
export function StockUsesBlock({ good, leave }: { good: ResourceId; leave: () => void }) {
  const source = useContext(StockUsesContext);
  return source && <Uses good={good} source={source} leave={leave} />;
}
