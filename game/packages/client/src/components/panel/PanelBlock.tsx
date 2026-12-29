/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** The one block of a building panel. Closed, it is one line with one figure.
 * Open, the same line with its help and the content. */
import { createContext, useContext, useRef, useState, type FocusEvent, type ReactNode, type SyntheticEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { BlockHasHelp, HelpMark, type HelpTopic } from '../../codex/help';
import { panelWords, type PanelBlockId } from '../../i18n/panelBlocks';
import { useLanguage } from '../../i18n/session';
import './panelBlock.css';

/** What the player opened and closed since the panel is open. It dies with the panel. */
export const BlockChoices = createContext<Map<PanelBlockId, boolean> | null>(null);

export function PanelBlock({ id, icon: Icon, figure, warn = false, open: unfolded = false, help, target, children }: {
  id: PanelBlockId;
  icon: LucideIcon;
  /** The one figure of the closed line. It leaves when the block opens. */
  figure?: ReactNode;
  /** The block needs the captain. */
  warn?: boolean;
  /** Only the works and what the building makes open by themselves. */
  open?: boolean;
  help?: HelpTopic;
  /** The place that « Can be spent » leads to. */
  target?: string;
  children: ReactNode;
}) {
  const choices = useContext(BlockChoices);
  const name = panelWords[useLanguage()].block[id];
  const [chosen, choose] = useState(choices?.get(id));
  const open = chosen ?? unfolded;
  const line = useRef<HTMLElement>(null);
  const held = useRef(false);

  function follow(event: SyntheticEvent<HTMLDetailsElement>) {
    // A list inside the block folds by itself.
    if (event.target !== event.currentTarget) return;
    const box = event.currentTarget;
    if (box.open !== open) {
      choose(box.open);
      choices?.set(id, box.open);
    }
    if (box.open) return;
    // A browser drops the focus of a hidden control on the page itself.
    const at = document.activeElement;
    if (held.current && (at === document.body || (at !== line.current && box.contains(at)))) line.current?.focus({ preventScroll: true });
    held.current = false;
  }
  const hold = (event: FocusEvent<HTMLElement>) => { held.current = event.target !== line.current; };

  return (
    <details className="panel-block" data-block={id} data-warn={warn || undefined} data-use-target={target}
      open={open} onToggle={follow} onFocus={hold}>
      <summary ref={line}>
        <Icon size={15} aria-hidden />
        <span className="panel-block__name">{name}</span>
        {(!!figure || figure === 0) && <b className="panel-block__figure">{figure}</b>}
      </summary>
      <div className="panel-block__body">
        {help && <HelpMark topic={help} />}
        <BlockHasHelp.Provider value={!!help}>{children}</BlockHasHelp.Provider>
      </div>
    </details>
  );
}
