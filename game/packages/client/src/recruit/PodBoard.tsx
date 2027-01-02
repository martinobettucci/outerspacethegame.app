/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/MANUAL_PLAN.md §10.178 */
/**
 * The board of goods: one tile for each good, with its price for one pod and a
 * gauge of the store against that price. One radio group: arrows move and
 * choose. The order comes from the caller and does not change under the finger.
 */
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';
import { podStoreFigures, type PodBoard as Board, type PodStore, type ResourceId } from '@atg/shared';
import { ResourceIcon } from '../components/InventoryVisuals';
import { useText } from '../i18n/language';
import { resourceName } from '../i18n/terms';
import { tonnes } from './figures';
import type { PriceMoves } from './usePodList';

export function PodBoard({ lang, labelledBy, board, prices, store, chosen, moves, onChoose }: {
  lang: 'en' | 'fr';
  labelledBy: string;
  board: Board;
  prices: Record<ResourceId, number>;
  store: PodStore;
  chosen: ResourceId;
  moves: PriceMoves;
  onChoose: (good: ResourceId) => void;
}) {
  const t = useText();
  const group = useId();
  const [asked, setAsked] = useState(false);
  // The fold never hides the good chosen.
  const held = board.absent.includes(chosen);
  const open = asked || held || board.board.length === 0;

  const tile = (good: ResourceId) => {
    const price = prices[good];
    const inStore = store[good] ?? 0;
    const figures = podStoreFigures(price, inStore);
    const missing = figures.missingT > 0 ? t.market.recruitMissing(tonnes(lang, figures.missingT)) : null;
    const move = moves[good];
    const name = resourceName(lang, good);
    const top = Math.max(price, inStore);
    return (
      <label key={good} className="pod-tile" data-good={good} data-short={missing ? true : undefined}>
        <input type="radio" name={group} value={good} checked={chosen === good}
          onChange={() => onChoose(good)}
          aria-label={[t.market.recruitTile(name, tonnes(lang, price), tonnes(lang, figures.heldT)), missing,
            move && (move === 'up' ? t.market.recruitPriceUp : t.market.recruitPriceDown)].filter(Boolean).join(', ')} />
        <span className="pod-tile__face">
          <ResourceIcon resource={good} size={34} decorative />
          <span className="pod-tile__name">{name}</span>
          <span className="pod-tile__price">
            {tonnes(lang, price)}
            {move === 'up' && <ArrowUp size={14} aria-hidden className="pod-tile__up" />}
            {move === 'down' && <ArrowDown size={14} aria-hidden className="pod-tile__down" />}
          </span>
          <span className="pod-tile__gauge" aria-hidden="true">
            <i style={{ width: `${(inStore / top) * 100}%` }} />
            <b style={{ left: `${(price / top) * 100}%` }} />
          </span>
          <span className="pod-tile__store">{t.market.recruitInStore(tonnes(lang, figures.heldT))}</span>
          {missing && <span className="pod-tile__missing">{missing}</span>}
        </span>
      </label>
    );
  };

  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="pod-goods">
      {board.board.length > 0 && <div className="pod-board">{board.board.map(tile)}</div>}
      {board.absent.length > 0 && board.board.length > 0 && (
        <button type="button" className="pod-fold" aria-expanded={open} disabled={held}
          onClick={() => setAsked(!open)}>
          {open ? <ChevronDown size={17} aria-hidden /> : <ChevronRight size={17} aria-hidden />}
          {t.market.recruitAbsent(board.absent.length)}
        </button>
      )}
      {open && board.absent.length > 0 && <div className="pod-board">{board.absent.map(tile)}</div>}
    </div>
  );
}
