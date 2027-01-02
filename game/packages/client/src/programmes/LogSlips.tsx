/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { formatWatch } from '../i18n/displayUnits';
import type { FlightRecord, ServiceSlip } from '@atg/shared';
import { ScrollText } from 'lucide-react';
import { goodsFor, type Language } from './logbook';

const glossary = [
  ['Flight paid', 'Vol débité'],
  ['Landed', 'Atterrissage'],
  ['Already on station', 'Position déjà atteinte'],
  ['On station', 'Position atteinte'],
  ['Loaded ', 'Chargé '],
  ['Delivered ', 'Livré '],
  ['At rendezvous', 'Au rendez-vous'],
  ['Rendezvous confirmed', 'Rendez-vous confirmé'],
  ['Escort on watch', 'Escorte en poste'],
  ['return fire', 'riposte'],
  ['hold response', 'retenue'],
  ['Supplied ', 'Transféré '],
  ['Returned ', 'Restitué '],
  ['of unspent cells', 'de piles restantes'],
  ['Fuel above refill threshold', 'Niveau supérieur au seuil'],
  ['Refuelled ', 'Plein de '],
  ['Sold ', 'Vendu '],
  ['Spent ', 'Dépensé '],
  ['received ', 'reçu '],
  ['Crossed gate', 'Porte franchie'],
  ['free', 'gratuit'],
  ['pc to approach', 'pc en approche'],
] as const;

export function slipText(raw: string, lang: Language) {
  const phrase = lang === 'fr' ? glossary.reduce((s, [from, to]) => s.replace(from, to), raw) : raw;
  return phrase.replace(/\b[a-z][a-z0-9_]*\b/g, (word) => goodsFor(lang).find((g) => g.id === word)?.name ?? word);
}

export function LogSlips({
  record: r,
  lang,
  steps,
}: {
  record: FlightRecord;
  lang: Language;
  steps: readonly { name: string }[];
}) {
  const fr = lang === 'fr';
  const list = (items: ServiceSlip[] | undefined, n: number, live: boolean) =>
    items?.length ? (
      <details className="fd-roll" key={n}>
        <summary>
          <ScrollText size={17} aria-hidden="true" />
          {live ? (fr ? 'Reçus en cours' : 'Current receipts') : fr ? 'Dernière rotation' : 'Last circuit'}
          <span>
            № {n} · {items.length}/{steps.length}
          </span>
        </summary>
        {items[0]!.index > 0 && (
          <p>{fr ? 'Premiers reçus indisponibles.' : 'Earlier receipts unavailable.'}</p>
        )}
        <ol>
          {items.map((s) => (
            <li key={s.index}>
              <time dateTime={new Date(s.at).toISOString()}>{formatWatch(lang, s.at, true, false)}</time>
              <span>
                {String(s.index + 1).padStart(2, '0')} · {steps[s.index]?.name}
              </span>
              <b>{slipText(s.action, lang)}</b>
            </li>
          ))}
        </ol>
      </details>
    ) : null;
  return (
    <>
      {list(r.progress.current, r.completed + 1, true)}
      {list(r.progress.previous, r.completed, false)}
    </>
  );
}
