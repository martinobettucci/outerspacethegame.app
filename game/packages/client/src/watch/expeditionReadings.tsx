/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.101 | docs/MANUAL_PLAN.md §10.84 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import { formatDeadline } from '../i18n/devClock';
import { humanTime } from '../hooks/devClock';
import { lineWords } from '../i18n/lineStops';
import { StopList, StopSupplies } from '../components/LineStops';
import { levelMark } from '../i18n/catalogue';
import { formatWatch } from '../i18n/displayUnits';
import { foundingLoad } from '../i18n/berthLabels';
import { OrbitCompany } from '../components/OrbitCompany';
import { HomeWarning } from '../components/FoundingSupplies';
import { boostSummary } from '../components/PrimerBoost';
import { primerLabels } from '../i18n/primerLabels';
import { entryWindow, FLEET_REVIEW_MS, flightDelay, pacesAfter } from '@atg/shared';
import type { CommandFleet, FleetDesk, SortieSignal, DeparturePlan, CombatWatch } from '@atg/shared';
import { GAME_DAY_SECONDS } from '@atg/shared';
import { ChevronRight, Crosshair, Headphones, Hourglass, ShieldAlert } from 'lucide-react';
import type { ShipView } from '../api';
import { asReal, durationPair, remainingPair, useTimeBasis } from '../hooks/durations';

export type Edition = 'en' | 'fr';
export const count = (value: number, lang: Edition, places = 2) =>
  value.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: places });
export const stamp = (v: number, lang: Edition) =>
  formatWatch(lang, v, true, false);
export const named = (f: CommandFleet) => ({ id: f.id, revision: f.revision });
export const independent = (s: ShipView) =>
  !s.followShipId && !s.custody && !['warehoused', 'derelict'].includes(s.status);
export function trimRoster(members: ShipView[], selected?: string) {
  const index = members.findIndex((m) => m.id === selected);
  return index >= 5 ? [...members.slice(0, 4), members[index]!] : members.slice(0, 5);
}
export function aircraft(s: Pick<ShipView, 'hullCategory' | 'hullSize'> & Partial<Pick<ShipView, 'probeLevel'>>, lang: Edition) {
  const fr = lang === 'fr';
  const label =
    s.hullCategory === 'probe'
      ? fr
        ? 'Sonde'
        : 'Probe'
      : s.hullCategory === 'personal'
        ? fr
          ? 'Vaisseau personnel'
          : 'Personal craft'
        : s.hullCategory === 'cargo'
          ? 'Cargo'
          : s.hullCategory === 'civil'
            ? fr
              ? 'Transport civil'
              : 'Liner'
            : fr
              ? 'Combat'
              : 'Warship';
  return (
    label + ' ' + (s.hullSize?.toUpperCase() ?? (s.hullCategory === 'probe' && s.probeLevel !== undefined ? levelMark(lang, s.probeLevel) : ''))
  );
}
export function battleName(b: CombatWatch, ships: ShipView[], lang: Edition) {
  return (
    (b.world?.name ??
      ships.find((s) => b.ships.includes(s.id))?.name ??
      (lang === 'fr' ? 'Flotte' : 'Fleet')) +
    ' · ' +
    (lang === 'fr' ? 'Tour ' : 'Turn ') +
    (b.round + 1)
  );
}
export function outcome(key: SortieSignal, lang: Edition) {
  const labels: Record<SortieSignal, [string, string]> = {
    flying: ['Under way', 'En route'],
    arrived: ['Arrived', 'Arrivée'],
    joined: ['Reinforcements admitted', 'Renforts engagés'],
    late: ['Battle over or out of range', 'Combat terminé ou hors de portée'],
    interrupted: ['Flight interrupted', 'Trajet interrompu'],
    lost: ['Radar contact lost', 'Contact radar perdu'],
    engaged: ['Target engaged', 'Cible engagée'],
    reserve: ['Reserve reached', 'Réserve atteinte'],
    stopped: ['Pursuit stopped', 'Chasse interrompue'],
    refused: ['Engagement refused', 'Engagement refusé'],
  };
  return labels[key][lang === 'fr' ? 1 : 0];
}

export function OperationsLog({
  lang,
  data,
  now,
  halt,
  track,
  watch,
  busy,
}: {
  lang: Edition;
  data: FleetDesk;
  now: number;
  busy: boolean;
  halt: (id: string) => void;
  track: (id: string) => void;
  watch: (id: string) => void;
}) {
  const fr = lang === 'fr',
    basis = useTimeBasis();
  const t = (a: string, b: string) => (fr ? b : a);
  return (
    <div className="wing-journal">
      <h3>
        <Headphones size={14} />
        {t('Mission signals', 'Signaux de mission')}
      </h3>
      {!data.missions.length && <p>{t('No fleet departure yet.', 'Aucun départ de flotte à ce jour.')}</p>}
      {data.missions.map((m) => (
        <article key={m.id} data-result={m.result}>
          <header>
            <strong>{m.name}</strong>
            <time>{stamp(m.startedAt, lang)}</time>
          </header>
          <div>
            {m.kind === 'vengeance'
              ? t('Vengeance', 'Vengeance')
              : m.kind === 'relief'
                ? t('Relief', 'Renfort')
                : t('Transit', 'Trajet')}{' '}
            · {outcome(m.result, lang)}
          </div>
          {m.result === 'flying' && (
            <small>
              {t('Leg', 'Étape')} {m.leg} · {m.dueAt == null ? lineWords[lang].hold : remainingPair(Math.max(0, m.dueAt - now), basis, lang)}
            </small>
          )}
          {m.kind === 'vengeance' && m.result === 'flying' && (
            <button type="button" disabled={busy} onClick={() => halt(m.id)}>
              {t('Stop after this leg', 'Arrêter après cette étape')}
            </button>
          )}
          {['lost', 'stopped', 'refused'].includes(m.result) && m.dueAt != null && m.dueAt > now && (
            <small>
              {t('Chase over. Paid leg due in ', 'Chasse terminée. Fin de l’étape payée dans ')}
              {remainingPair(m.dueAt - now, basis, lang)}
            </small>
          )}
          {(m.result === 'joined' || m.result === 'engaged') &&
            data.battles.some((b) => b.id === m.battleId) && (
              <button type="button" onClick={() => watch(m.battleId!)}>
                {t('Follow battle', 'Suivre le combat')}
                <ChevronRight size={14} />
              </button>
            )}
          {m.result === 'late' && (
            <small>
              {t(
                'No automatic attack. Check the hostile register below.',
                'Aucune attaque automatique. Consultez le registre ci-dessous.',
              )}
            </small>
          )}
        </article>
      ))}
      <h3>
        <ShieldAlert size={15} />
        {t('Hostile register', 'Registre des hostilités')}
      </h3>
      <p>
        {t(
          'Records give the name at the time of the attack. Only a current radar contact permits pursuit.',
          'Le registre garde le nom au moment de l’attaque. Une poursuite exige un contact radar actuel.',
        )}
      </p>
      {!data.records.length && <p>{t('No attack observed.', 'Aucune attaque observée.')}</p>}
      {data.records.map((r) => {
        const active = data.contacts.find((c) => c.id === r.contactId && c.hostile?.sightingId === r.id);
        return (
          <article key={r.id}>
            <header>
              <strong>{r.name}</strong>
              <time>{stamp(r.observedAt, lang)}</time>
            </header>
            <span>
              {r.attacker} · {t('Target', 'Cible')} {r.victim}
            </span>
            {active ? (
              <button type="button" onClick={() => track(r.id)} disabled={active.protected}>
                <Crosshair size={15} />
                {active.protected ? t('Protected', 'Sous protection') : 'Vengeance'} · {active.name}
              </button>
            ) : (
              <small>{t('Archive only', 'Archive seule')}</small>
            )}
          </article>
        );
      })}
    </div>
  );
}

export function CheckFlight({
  plan,
  lang,
  now,
  pursuit,
  company,
}: {
  plan: DeparturePlan;
  lang: Edition;
  now: number;
  pursuit: boolean;
  /** The hulls around the departing Crusaders, when the plan has any to list. */
  company?: { carrier: string; kept: ReadonlySet<string>; codes: ReadonlyMap<string, string>; busy: boolean; onKeep: (id: string) => void };
}) {
  const fr = lang === 'fr',
    basis = useTimeBasis(),
    t = (a: string, b: string) => (fr ? b : a);
  const slot = entryWindow(plan, now);
  // The primer runs out while the captain reads.
  const delay = flightDelay(plan, now);
  const waited = basis ? Math.max(0, now - (plan.reviewedAt ?? plan.expiresAt - FLEET_REVIEW_MS)) * basis / (GAME_DAY_SECONDS * 1000) : 0;
  const boost = plan.paces && boostSummary(pacesAfter(plan.paces, waited), plan.distance, lang);
  const fmt = (n: number, p = 2) => count(n, lang, p);
  return (
    <div className="wing-check">
      <h3>{t('Departure review', 'Contrôle du départ')}</h3>
      <strong>{plan.label}</strong>
      <span>
        {fmt(plan.to.x, 4)} · {fmt(plan.to.y, 4)} pc
      </span>
      {company && plan.company && <OrbitCompany lang={lang} hulls={plan.company} {...company} />}
      {plan.instant ? (
        <p>
          {t(
            'On station. Engage here without a new flight.',
            'Déjà à portée. Engagement sur place sans nouveau trajet.',
          )}
        </p>
      ) : (
        <>
          <div>
            {fmt(plan.distance, 4)} pc · {fmt(plan.speed)} {t('pc per game day', 'pc par jour de jeu')}
          </div>
          {plan.stops && <StopList lang={lang} stops={plan.stops} warning scale={basis}/>}
          {boost && <span>{primerLabels[lang].boost} · {boost}</span>}
          <strong>{remainingPair(delay, basis, lang)}</strong>
          <span>
            {t('Arrival if sent now', 'Arrivée si départ immédiat')} · {formatDeadline(lang, now + delay, true, false)}
          </span>
        </>
      )}
      {slot && (
        <p>
          {t(
            'Earliest entry if fighting continues. Ships already in line go first.',
            'Entrée possible si le combat se poursuit. Les tireurs déjà en attente passent en premier.',
          )}{' '}
          · {t('Turn', 'Tour')} {slot.round} · {formatDeadline(lang, slot.at, true, false)}
        </p>
      )}
      {plan.charges.map((r) => (
        <article key={r.id}>
          <strong>
            {r.name} {r.speed === plan.speed && plan.charges.length > 1 && t(' · pace', ' · allure')}
          </strong>
          <span>
            {t('Fuel', 'Carburant')} · {fmt(r.consumed, 4)} u · {t('left', 'reste')} {fmt(r.remaining, 4)}{' '}
            u
          </span>
          {r.lineReserve && <StopSupplies lang={lang} reserve={r.lineReserve} scale={basis} crew={r.crew > 0}/>}
          {r.loaded > 0 && (
            <span>
              {t('From port', 'Depuis le port')} · {fmt(r.loaded, 4)} u
            </span>
          )}
          {r.foundingSupplies && (
            <small>
              {foundingLoad(lang, r.foundingSupplies)}
            </small>
          )}
          {r.days !== null && (
            <small>
              {t('Stores', 'Vivres')} · {durationPair(r.days * GAME_DAY_SECONDS * 1000, basis, lang)}
            </small>
          )}
        </article>
      ))}
      {plan.home && <HomeWarning planetId={plan.home.id} world={plan.home.name} low={plan.home.low} />}
      {pursuit && (
        <p className="wing-danger">
          {t(
            'Fire if still in sight and in range. Losing contact ends the chase. The current leg remains paid.',
            'Feu si la cible reste visible et à portée. La perte du contact arrête la chasse. Le trajet en cours reste payé.',
          )}
        </p>
      )}
      <small>
        <Hourglass size={13} /> {t('Review expires', 'Visa valable encore')} ·{' '}
        {asReal(Math.min(FLEET_REVIEW_MS, Math.max(0, plan.expiresAt - humanTime(now))), lang)}
      </small>
    </div>
  );
}
