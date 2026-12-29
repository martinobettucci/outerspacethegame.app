/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/DESIGN_GUIDE.md §11.4 | docs/MANUAL_PLAN.md §10.178 */
/** What may come out of a pod, drawn: five rarities as one bar, six trades. */
import { Coins, FlaskConical, Handshake, Rocket, Swords, Wrench, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { characterTitle, POD_RARITY_TABLE, POD_ROLES, type NpcRole } from '@atg/shared';
import { localeFor } from '../i18n/catalogue';
import { useText } from '../i18n/language';
import { RARITY_COLOR } from './figures';

const TRADE: Record<NpcRole, LucideIcon> = {
  pilot: Rocket, engineer: Wrench, merchant: Coins,
  diplomat: Handshake, soldier: Swords, scientist: FlaskConical,
};

export function PodOdds({ lang }: { lang: 'en' | 'fr' }) {
  const t = useText();
  const title = useId();
  const total = POD_RARITY_TABLE.reduce((sum, row) => sum + row.weight, 0);
  const share = new Intl.NumberFormat(localeFor(lang), { style: 'percent', maximumFractionDigits: 1 });
  return (
    <section className="pod-odds" aria-labelledby={title}>
      <h3 id={title}>{t.market.recruitChances}</h3>
      <span className="pod-odds__bar" aria-hidden="true">
        {POD_RARITY_TABLE.map((row) => (
          <i key={row.rarity} style={{ flexGrow: row.weight, color: RARITY_COLOR[row.rarity] }} />
        ))}
      </span>
      <ul className="pod-odds__rarities">
        {POD_RARITY_TABLE.map((row) => (
          <li key={row.rarity} style={{ color: RARITY_COLOR[row.rarity] }}>
            <i aria-hidden="true" />{characterTitle(lang, 'he', row.rarity)} <b>{share.format(row.weight / total)}</b>
          </li>
        ))}
      </ul>
      <ul className="pod-odds__trades">
        {POD_ROLES.map((role) => {
          const Glyph = TRADE[role];
          return <li key={role}><Glyph size={20} aria-hidden />{characterTitle(lang, 'he', role)}</li>;
        })}
      </ul>
      <p>{t.market.recruitTrades(POD_ROLES.length)}</p>
    </section>
  );
}

/** The pods of the day, one mark each: lit while it is still to be opened. */
export function PodsLeft({ left, cap }: { left: number; cap: number }) {
  const t = useText();
  return (
    <p className="pod-left">
      <span aria-hidden="true">
        {Array.from({ length: cap }, (_, index) => <i key={index} data-left={index < left || undefined} />)}
      </span>
      {t.market.recruitPodsLeft(left, cap)}
    </p>
  );
}
