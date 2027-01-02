/** @spec docs/BACKLOG.md#O5-20 | docs/GAME_BOOK.md §19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DESIGN_GUIDE.md §16 | docs/DESIGN_SYSTEM.md §§1.5 bis, 6.14 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */

/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 | docs/MANUAL_PLAN.md §10.110 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/MANUAL_PLAN.md §10.102 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/MANUAL_PLAN.md §10.100 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @spec docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
/** @spec docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { useBook } from './language';
import { formatPeople } from '../i18n/displayUnits';
import { BookKey } from 'lucide-react';
import {
  custodyClock,
  makerShare,
  worldCharter as cp,
  GRADE_TICKETS as grades,
  CHARTER_QUOTE_MINUTES,
  POISON_CHANCE,
  CELLS_TOLERANCE_PERCENT,
  DEPOSIT_FLOOR_PERCENT,
  DEPOSIT_WINDOW_DAYS,
  COLONY_MIN_SETTLERS,
} from '@atg/shared';
import type { CodexSection } from './sections';
import { routeValue } from '../i18n/issuedNames';
function Guidelines() {
  const { extra, lang } = useBook();
  const amount = (n: number) =>
    lang === 'en'
      ? '€' + routeValue(n / 100, 'en', 2)
      : (n / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const percent = (n: number) => n + (lang === 'fr' ? '\u00a0%' : '%');
  return (
    <>
      <p>{extra.registry}</p>
      <p>
        {extra.single}
        {amount(cp.BASE_CENTS[1])}
        {extra.five}
        {amount(cp.BASE_CENTS[5])}
        {extra.distance} {cp.MEDIAN_RADIUS} {extra.range}
      </p>
      <p>
        {extra.grade}{' '}
        {(['E', 'D', 'C'] as const)
          .map((g) => g + ' +' + amount(cp.MINIMUM_GRADE_CENTS_PER_WORLD[g]))
          .join(' · ')}
        {extra.chance} {grades.A}
        {extra.chanceB} {grades.B}
        {lang === 'fr' ? ' %' : '%'}.
      </p>
      <p>{extra.draw}</p>
      <p>
        {extra.holds} {percent(CELLS_TOLERANCE_PERCENT)} {extra.holdsWindow} {DEPOSIT_WINDOW_DAYS}{' '}
        {extra.holdsShare} {percent(DEPOSIT_FLOOR_PERCENT)} {extra.holdsKept}
      </p>
      <p className="ls-codex-warn">
        {extra.climate}
        {routeValue(POISON_CHANCE * 100, lang)}
        {extra.poison}
      </p>
      <p>
        {extra.quote} {CHARTER_QUOTE_MINUTES} {extra.expiry}
      </p>
      <p>
        {extra.deed} {formatPeople(lang, COLONY_MIN_SETTLERS)} {extra.passengers}
      </p>
      <p>{extra.berths}</p>
      <p>{extra.arrival}</p>
      <p>{extra.firstWorkshop}</p>
      <h3>{extra.custody}</h3>
      <p>
        {extra.deposit} {custodyClock.MIN_ACCOUNT_AGE_DAYS} {extra.age}
      </p>
      <p>
        {extra.packing} {custodyClock.PACK_HOURS} {extra.risk}
      </p>
      <p>
        {extra.release} {custodyClock.FIRST_HOLDER_DAYS} {extra.beneficiary}
      </p>
      <p>{extra.again}</p>
      <p>
        {extra.maker} {makerShare.sharePercent(makerShare.MAKER_SHARE_BP, lang)} {extra.share}
      </p>
      <p>{extra.noMaker}</p>
      <h3>{extra.vehicles}</h3>
      <p>{extra.inspect}</p>
      <p>{extra.officers}</p>
      <p>{extra.handover}</p>
      <h3>{extra.pause}</h3>
      <p>{extra.prepare}</p>
      <p>
        {extra.work} {custodyClock.PACK_HOURS} {extra.damage}
      </p>
      <p>{extra.exposure}</p>
      <p>{extra.restart}</p>
    </>
  );
}
export const RegisteredPlanets: CodexSection = {
  id: 'registry',
  translated: true,
  title: 'Planetary registry',
  icon: <BookKey size={18} />,
  Body: Guidelines,
};
