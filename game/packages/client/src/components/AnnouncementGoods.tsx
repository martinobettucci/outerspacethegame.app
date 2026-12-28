/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
import {
  announcementGood, announcementLine, type AnnouncementGood, type AnnouncementQuote,
} from '@atg/shared';
import { ItemIcon, ResourceIcon } from './InventoryVisuals';
import { useLanguage } from '../i18n/session';
import { formatWatch } from '../i18n/displayUnits';
import { announcementLabels } from '../i18n/announcementLabels';
import { diplomacyLabels } from '../i18n/diplomacyLabels';

/** The same catalogue picture on the public board, a hail and a private copy. */
export function GoodPicture({ good, size = 44 }: { good: AnnouncementGood; size?: number }) {
  return <span aria-hidden="true" className="announcement-picture">
    {good.family === 'resource' ? <ResourceIcon resource={good.key} size={size} decorative />
      : good.family === 'vehicle'
        ? <img src={`/generated/models/unit-${good.unit}-${good.level}.webp`} width={size} height={size}
            alt="" loading="lazy" decoding="async" />
        : <ItemIcon itemKey={good.key} size={size} />}
  </span>;
}

export function AnnouncementCopy({ quote }: { quote: AnnouncementQuote }) {
  const lang = useLanguage();
  const good = announcementGood(quote.good)!;
  return <span className="dip-announcement">
    <GoodPicture good={good} size={34} />
    <span><strong>{diplomacyLabels[lang].kinds.announcement}</strong>
      <span dir="auto">{announcementLine(lang, quote)}</span>
      <time dateTime={quote.expiresAt}>{announcementLabels[lang].expires} · {formatWatch(lang, Date.parse(quote.expiresAt), false, false)}</time>
    </span>
  </span>;
}
