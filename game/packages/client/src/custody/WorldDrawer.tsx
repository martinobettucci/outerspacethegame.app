/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DESIGN_SYSTEM.md | docs/DESIGN_SYSTEM_APP.md §14.121 | docs/MANUAL_PLAN.md §10.102 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { DueTime } from '../components/DueTime';
import { formatPeople } from '../i18n/displayUnits';
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { custodyClock } from '@atg/shared';
import { ArrowRight, AlertTriangle, LockKeyhole, Radio } from 'lucide-react';
import { ColdGlobe } from './ColdGlobe';
import { SafetyCover } from './SafetyCover';
import { SleepWork } from './SleepWork';
import { readWork, workReading } from './workReading';
import { formerReceipt, makerTerms } from './makerLabels';
import { formatHeldDuration } from './heldDuration';
import { worldVersion, serial, type Magazine, type PlanetStop } from './useCustody';
import type { Lang, Ticket } from './CustodyCounter';
import './worldDrawer.css';

const advice: Record<NonNullable<PlanetStop['blocked']>, [string, string]> = {
  age: ['Account age requirement not met.', 'Compte encore trop récent.'],
  home: [
    'Your home world must stay active. Choose a second colony.',
    'Le monde natal doit rester actif. Sélectionnez une autre colonie.',
  ],
  dead: ['This world is no longer inhabited.', 'Cette planète n’est plus habitée.'],
  pending: ['Disembark the founding residents first.', 'Débarquez les premiers colons.'],
  titleLost: ['Return to a world you control.', 'Revenez sur une planète que vous contrôlez.'],
  underAttack: ['Wait for the engagement to end.', 'Attendez la fin du combat.'],
  inTransfer: ['Withdraw this world from sale.', 'Retirez cette planète de la vente.'],
  inCustody: [
    'Recover all local deposits before closing this world.',
    'Récupérez les réserves de cette planète avant la fermeture.',
  ],
  pledges: [
    'Withdraw the liquidity supplied to this market.',
    'Retirez la liquidité fournie à ce marché.',
  ],
  openMarket: [
    'Settle or withdraw open offers and listings.',
    'Réglez ou retirez les offres et les annonces en cours.',
  ],
  outstandingContract: [
    'Settle pending deliveries and chart sales.',
    'Réglez les livraisons et les ventes de cartes en attente.',
  ],
  alreadyHeld: [
    'A planetary order is already open. Refresh the register.',
    'Une opération est déjà engagée. Actualisez le registre.',
  ],
};
type Props = {
  stock: Magazine;
  now: number;
  scale: number;
  lang: Lang;
  disabled: boolean;
  pending: boolean;
  owner: string;
  order: (t: Ticket) => Promise<void>;
  visit: () => void;
};
export function WorldDrawer({ stock, now, scale, lang, disabled, pending, owner, order, visit }: Props) {
  const { planet: p, id, name } = stock,
    r = p.receipt;
  const fr = lang === 'fr',
    t = (en: string, frText: string) => (fr ? frText : en);
  const active = r?.phase === 'packing',
    sealed = r?.phase === 'sealed';
  const version = worldVersion(stock);
  const phase = sealed
    ? t('Hibernating', 'En veille')
    : active
      ? t('Preparing', 'Préparation')
      : t('In service', 'En activité');
  const title = t('Planetary hibernation', 'Veille planétaire');
  const clock = active
    ? { sealedAtMs: null, serverNowMs: now, startedAtMs: r.orderedMs, endsAtMs: r.dueMs }
    : null;
  const elapsed =
    sealed && r.sealedMs != null ? formatHeldDuration(Math.max(0, now - r.sealedMs), scale, lang) : null;
  const count = formatPeople(lang, p.population);
  const onConfirm = () => {
    void order({
      action: sealed ? 'release' : 'pack',
      id,
      version,
      ...(sealed ? { recipientId: owner } : {}),
    });
  };
  const quiet =
    typeof window !== 'undefined' && motionSignal().matches;
  return (
    <section className="winter-desk" data-mode={r?.phase ?? 'open'} aria-label={title}>
      <div className="winter-projection">
        <div className="winter-band">
          <span>
            <Radio size={16} /> {title}
          </span>
          <b>{serial(id)}</b>
        </div>
        <ColdGlobe stock={stock} lang={lang} />
        <div className="winter-identity">
          <h2>{name}</h2>
          <strong>
            {p.appearance.artificial ? t('Orbital', 'Orbitale') : p.appearance.size.toUpperCase()} ·{' '}
            {p.appearance.quality}
          </strong>
        </div>
        <div className="winter-folio">
          <span>
            {count} {t('residents', 'habitants')}
          </span>
          <button type="button" className="ls-button" disabled={pending} onClick={visit}>
            {t('Visit surface', 'Voir la surface')}
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
      <div className="winter-ops">
        <div className="winter-band">
          <span role="status">
            <i />
            {phase}
          </span>
          {r && (
            <b>
              {t('Receipt', 'Reçu')} {serial(r.id)} / R{r.revision}
            </b>
          )}
        </div>
        <div className="winter-main">
          {clock ? (
            <div className="winter-progress">
              <b>{readWork(clock, lang, scale)}</b>
              <progress value={workReading(clock).percent} max={100} aria-label={phase} />
              <p>
                {t(
                  'Production continues. A damaging hit breaks the seal order.',
                  'La production continue. Un tir qui inflige des dégâts annule la préparation.',
                )}
              </p>
            </div>
          ) : elapsed ? (
            <div className="winter-progress">
              <b>
                {t('Time in hibernation', 'Temps en veille')} ·{' '}
                <span aria-label={elapsed.spoken}>{elapsed.compact}</span>
              </b>
              <p>
                {t(
                  'Population and production are paused. Work resumes with the time shown below.',
                  'Population et production en pause. Les travaux reprendront pour les durées ci-dessous.',
                )}
              </p>
            </div>
          ) : (
            <p>
              {t(
                `Preparation takes ${custodyClock.PACK_HOURS} game hours. A damaging hit interrupts it. Once sealed, population and production stop.`,
                `La préparation dure ${custodyClock.PACK_HOURS} heures de jeu. Un impact dommageable l’interrompt. Sous scellés, la population et la production sont suspendues.`,
              )}
            </p>
          )}
          <p className="winter-risk">
            <AlertTriangle size={17} />
            {t(
              'Attacks, ship movements and stellar hazards continue.',
              'Les attaques, les vols et les risques stellaires continuent.',
            )}
          </p>
          {!r && (
            <ul className="winter-maker">
              {[...makerTerms(p.maker, lang), formerReceipt[lang]].map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
          {sealed && (
            <SleepWork groups={p.calendar.groups} language={lang} scale={scale} reduced={quiet} />
          )}
          <div className="winter-console">
            {active ? (
              <div className="winter-seal">
                <LockKeyhole size={36} />
                <DueTime lang={lang} at={r.dueMs} seconds />
              </div>
            ) : (
              <SafetyCover
                name={name}
                identity={owner + version}
                onConfirm={onConfirm}
                disabled={disabled || !!p.blocked}
                pending={pending}
                reduced={quiet}
                armLabel={t('Lift cover', 'Lever le capot')}
                confirmLabel={sealed ? t('Restart', 'Réactiver') : t('Hibernate', 'Mettre en veille')}
                cancelLabel={t('Cancel', 'Annuler')}
              />
            )}
            <aside>
              {p.blocked ? (
                <b>{advice[p.blocked][fr ? 1 : 0]}</b>
              ) : (
                <b>
                  {sealed
                    ? t('Restart production here', 'Relancer la production sur place')
                    : active
                      ? t('Awaiting seal', 'En attente du scellé')
                      : t('Hibernate this colony', 'Mettre la colonie en veille')}
                </b>
              )}
              <p>
                {t(
                  'Only the controller can restart this world. A change of hands closes the receipt.',
                  'Seul le gouverneur peut réactiver ce monde. Une conquête clôt le reçu.',
                )}
              </p>
            </aside>
          </div>
          <dl className="winter-lines" aria-label={t('Colony clock', 'Horloge de la colonie')}>
            <div>
              <dt>{t('Workshops', 'Ateliers')}</dt>
              <dd>{sealed ? t('Paused', 'Suspendus') : t('Local time', 'Heure locale')}</dd>
            </div>
            <div>
              <dt>{t('Population', 'Population')}</dt>
              <dd>{sealed ? t('Paused', 'Suspendue') : t('Local time', 'Heure locale')}</dd>
            </div>
            <div>
              <dt>{t('Orbit', 'Orbite')}</dt>
              <dd>{t('Live', 'En direct')}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
