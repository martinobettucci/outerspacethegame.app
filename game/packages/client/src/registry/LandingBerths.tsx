/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { people, peoplePlural, type FoodStock } from '@atg/shared';
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent } from 'react';
import {
  COHORTS,
  EMPTY_DESK,
  closeReview,
  headcount,
  idTail,
  openReview,
  reconcile,
  release,
  setAboard,
} from './pierPlan';
import type { Desk, Fault, LandingPlan, Manifest, Notice, Pyramid, Tender } from './pierPlan';
import { peopleLabels } from '../i18n/peopleLabels';
import { ForgedSplit, livingAges } from '../components/ForgedReading';
import { SustainPanel } from './SustainPanel';
import './pier.css';

export type { Manifest, Pyramid, Tender } from './pierPlan';

type Lang = 'en' | 'fr';

export interface LandingBerthsProps {
  lang: Lang;
  main: string;
  world: string;
  ships: readonly Tender[];
  minimum: number;
  oxygenKg: number | null;
  stock?: { water: number; foods: FoodStock; oxygen: number; orbitOxygen: number };
  weighted: (p: Pyramid, aboard: readonly Tender[]) => number;
  /** Tonnes the landing party takes each day, according to its peoples. */
  daily: (aboard: readonly Tender[]) => { waterT: number; foodT: number; oxygenT: number; mealsIn: (foods: FoodStock) => number };
  dailyOxygenPerHeadKg: number;
  busy: boolean;
  submit: (loaded: Manifest[]) => void;
}

interface Words {
  title: string;
  intro: (world: string) => string;
  lead: string;
  companions: string;
  noCompanions: string;
  cohorts: Record<keyof Pyramid, string>;
  total: string;
  people: string;
  minimum: string;
  oxygen: string;
  surface: string;
  need: string;
  missing: string;
  breathable: string;
  notRequired: string;
  ready: string;
  shortPeople: (count: string, one: boolean) => string;
  shortAir: string;
  busy: string;
  review: string;
  reviewTitle: (world: string) => string;
  reviewNote: string;
  headcount: (count: string, one: boolean) => string;
  cancel: string;
  confirm: string;
  notices: Record<Notice, string>;
  faults: Record<Fault, string>;
}

const WORDS: Record<Lang, Words> = {
  en: {
    title: 'Landing berths',
    intro: (world) => `Everyone aboard the chosen transports settles on ${world}.`,
    lead: 'Main transport, always included',
    companions: 'Companion transports',
    noCompanions: 'No other transport with settlers is docked here.',
    cohorts: { children: 'Children', actives: 'Actives', seniors: 'Seniors' },
    total: 'Landing total',
    people: 'People',
    minimum: 'Minimum',
    oxygen: 'Oxygen',
    surface: 'At surface',
    need: 'One-day need',
    missing: 'Missing',
    breathable: 'Breathable atmosphere',
    notRequired: 'None required',
    ready: 'Ready to land.',
    shortPeople: (count, one) => `Shortage: ${count} more ${one ? 'person' : 'people'} needed.`,
    shortAir: 'Shortage: surface oxygen does not cover one day.',
    busy: 'An order is in progress.',
    review: 'Review landing',
    reviewTitle: (world) => `Land on ${world}?`,
    reviewNote: 'Everyone listed leaves their transport.',
    headcount: (count, one) => `${count} ${one ? 'person' : 'people'}`,
    cancel: 'Cancel',
    confirm: 'Confirm landing',
    notices: {
      changed: 'The landing changed after your review. Nothing was sent. Review it again.',
      departed: 'A selected transport no longer has settlers here. It was removed from the landing.',
      cancelled: 'Review closed. Nothing was sent.',
      sent: 'Order handed over. Awaiting the outcome.',
      failed: 'The order could not be handed over. Review the landing to try again.',
    },
    faults: {
      'world-missing': 'The destination world is unknown. Landing is locked.',
      'roster-unreadable': 'A transport manifest is unreadable. Landing is locked.',
      'duplicate-ship': 'The same transport is listed twice. Landing is locked.',
      'main-missing': 'The main transport is not docked here. Landing is locked.',
      'main-empty': 'The main transport carries no settlers. Landing is locked.',
      'companion-missing': 'A selected transport is not docked here. Landing is locked.',
      'minimum-unreadable': 'The minimum number of settlers is unreadable. Landing is locked.',
      'oxygen-unreadable': 'The oxygen readings are unreadable. Landing is locked.',
    },
  },
  fr: {
    title: 'Quais de débarquement',
    intro: (world) => `Tous les passagers des transports choisis s’installent sur ${world}.`,
    lead: 'Transport principal, toujours inclus',
    companions: 'Transports d’accompagnement',
    noCompanions: 'Aucun autre transport avec des colons n’est à quai ici.',
    cohorts: { children: 'Enfants', actives: 'Actifs', seniors: 'Aînés' },
    total: 'Total débarqué',
    people: 'Personnes',
    minimum: 'Minimum',
    oxygen: 'Oxygène',
    surface: 'En surface',
    need: 'Besoin d’un jour',
    missing: 'Manque',
    breathable: 'Atmosphère respirable',
    notRequired: 'Aucun besoin',
    ready: 'Prêt à débarquer.',
    shortPeople: (count, one) => `Pénurie : il manque ${count} ${one ? 'personne' : 'personnes'}.`,
    shortAir: 'Pénurie : l’oxygène en surface ne couvre pas un jour.',
    busy: 'Un ordre est en cours.',
    review: 'Vérifier le débarquement',
    reviewTitle: (world) => `Débarquer sur ${world} ?`,
    reviewNote: 'Toutes les personnes listées quittent leur transport.',
    headcount: (count, one) => `${count} ${one ? 'personne' : 'personnes'}`,
    cancel: 'Annuler',
    confirm: 'Confirmer le débarquement',
    notices: {
      changed:
        'Le débarquement a changé après votre vérification. Rien n’a été envoyé. Vérifiez-le à nouveau.',
      departed: 'Un transport choisi n’a plus de colons ici. Il a été retiré du débarquement.',
      cancelled: 'Vérification fermée. Rien n’a été envoyé.',
      sent: 'Ordre transmis. En attente du résultat.',
      failed: 'L’ordre n’a pas pu être transmis. Vérifiez le débarquement pour réessayer.',
    },
    faults: {
      'world-missing': 'Le monde de destination est inconnu. Débarquement verrouillé.',
      'roster-unreadable': 'Un manifeste de transport est illisible. Débarquement verrouillé.',
      'duplicate-ship': 'Le même transport figure deux fois. Débarquement verrouillé.',
      'main-missing': 'Le transport principal n’est pas à quai ici. Débarquement verrouillé.',
      'main-empty': 'Le transport principal ne porte aucun colon. Débarquement verrouillé.',
      'companion-missing': 'Un transport choisi n’est pas à quai ici. Débarquement verrouillé.',
      'minimum-unreadable': 'Le nombre minimum de colons est illisible. Débarquement verrouillé.',
      'oxygen-unreadable': 'Les relevés d’oxygène sont illisibles. Débarquement verrouillé.',
    },
  },
};

const NUMBERS: Record<Lang, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en', { maximumFractionDigits: 3 }),
  fr: new Intl.NumberFormat('fr', { maximumFractionDigits: 3 }),
};

// Every count on this desk is a head count; amounts of oxygen go through showKg.
const showCount = (lang: Lang, value: number): string => people(value, lang, 3);

function showKg(lang: Lang, value: number): string {
  const format = NUMBERS[lang];
  return value > 0 && value < 0.001 ? `< ${format.format(0.001)} kg` : `${format.format(value)} kg`;
}

function showPeople(lang: Lang, count: number): string {
  return WORDS[lang].headcount(showCount(lang, count), !peoplePlural(count, lang, 3));
}

function Cohorts({ id, lang, people, aboard }: { id?: string; lang: Lang; people: Pyramid; aboard: readonly Tender[] }) {
  const forged = aboard.reduce((sum, ship) => ({
    actives: sum.actives + (ship.settlerPeoples?.forged.actives ?? 0),
    seniors: sum.seniors + (ship.settlerPeoples?.forged.seniors ?? 0),
  }), { actives: 0, seniors: 0 });
  const ages = livingAges(people, forged);
  const hasForged = forged.actives + forged.seniors > 0;
  const words = peopleLabels[lang];
  const bands = (
    <dl className="pier-cohorts" id={hasForged ? undefined : id}>
      {COHORTS.map((cohort) => (
        <div className="pier-cell" key={cohort}>
          <dt>{WORDS[lang].cohorts[cohort]}</dt>
          <dd>{showCount(lang, ages[cohort])}</dd>
        </div>
      ))}
    </dl>
  );
  return hasForged ? <div id={id}>
    <span>{words.chassis.ages}</span>
    {bands}
    <span>{words.names.forged}</span>
    <ForgedSplit lang={lang} counts={forged} />
  </div> : bands;
}

function HullName({ ship }: { ship: Tender }) {
  return (
    <>
      <span className="pier-name">{ship.name}</span> <span className="pier-tail">{idTail(ship.id)}</span>
    </>
  );
}

function CompanionBerth({
  lang,
  ship,
  aboard,
  onChange,
}: {
  lang: Lang;
  ship: Tender;
  aboard: boolean;
  onChange: (aboard: boolean) => void;
}) {
  const id = useId();
  return (
    <li className="pier-berth" data-aboard={aboard}>
      <div className="pier-berth-head">
        <input
          className="pier-toggle"
          id={id}
          type="checkbox"
          checked={aboard}
          aria-describedby={`${id}-people`}
          onChange={(event) => onChange(event.currentTarget.checked)}
        />
        <label className="pier-hull" htmlFor={id}>
          <HullName ship={ship} />
        </label>
      </div>
      <Cohorts id={`${id}-people`} lang={lang} people={ship.settlerManifest} aboard={[ship]} />
    </li>
  );
}

function Tally({ lang, plan }: { lang: Lang; plan: LandingPlan }) {
  const words = WORDS[lang];
  const { air } = plan;
  const fill = plan.minimum === 0 ? 1 : Math.min(1, plan.people / plan.minimum);
  const airShort = air.kind === 'stocked' && air.missingKg > 0;
  return (
    <div className="pier-tally">
      <h4 className="pier-subtitle">{words.total}</h4>
      <Cohorts lang={lang} people={plan.totals} aboard={plan.aboard} />
      <dl className="pier-readings" data-short={plan.missingPeople > 0}>
        <div className="pier-reading">
          <dt>{words.people}</dt>
          <dd>{showCount(lang, plan.people)}</dd>
        </div>
        <div className="pier-reading">
          <dt>{words.minimum}</dt>
          <dd>{showCount(lang, plan.minimum)}</dd>
        </div>
      </dl>
      <div
        className="pier-gauge"
        data-short={plan.missingPeople > 0}
        style={{ '--pier-fill': fill } as CSSProperties}
        aria-hidden="true"
      />
      <h4 className="pier-subtitle">{words.oxygen}</h4>
      <dl className="pier-readings" data-short={airShort}>
        <div className="pier-reading">
          <dt>{words.surface}</dt>
          <dd>
            {air.kind === 'breathable' ? (
              words.breathable
            ) : (
              <data value={String(air.surfaceKg)}>{showKg(lang, air.surfaceKg)}</data>
            )}
          </dd>
        </div>
        <div className="pier-reading">
          <dt>{words.need}</dt>
          <dd>
            {air.kind === 'breathable' ? (
              words.notRequired
            ) : (
              <data value={String(air.needKg)}>{showKg(lang, air.needKg)}</data>
            )}
          </dd>
        </div>
        {airShort && (
          <div className="pier-reading">
            <dt>{words.missing}</dt>
            <dd>
              <data value={String(air.missingKg)}>{showKg(lang, air.missingKg)}</data>
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/** Amounts of oxygen stay out of this live text, or every tick would be announced. */
function verdictOf(lang: Lang, plan: LandingPlan): string {
  const words = WORDS[lang];
  if (plan.ready) return words.ready;
  const lines: string[] = [];
  if (plan.missingPeople > 0) {
    lines.push(words.shortPeople(showCount(lang, plan.missingPeople), !peoplePlural(plan.missingPeople, lang, 3)));
  }
  if (plan.air.kind === 'stocked' && plan.air.surfaceKg < plan.air.needKg) lines.push(words.shortAir);
  return lines.join(' ');
}

function BerthConsole({ lang, busy, submit, stock, daily, ...survey }: LandingBerthsProps) {
  const words = WORDS[lang];
  const uid = useId();
  const [stored, setStored] = useState<Desk>(EMPTY_DESK);
  const { desk, roster, plan } = reconcile(stored, survey);
  // Persisting the correction during render makes a broken review final.
  if (desk !== stored) setStored(desk);

  const reviewing = desk.authorized !== null;
  const ready = plan.ok && plan.value.ready;
  const { notice } = desk;

  const panelRef = useRef<HTMLDivElement>(null);
  const reviewRef = useRef<HTMLButtonElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const wasReviewing = useRef(false);
  const dispatched = useRef(false);

  useEffect(() => {
    if (reviewing === wasReviewing.current) return;
    wasReviewing.current = reviewing;
    if (reviewing) {
      panelRef.current?.focus();
      return;
    }
    // Only rescue focus that vanished with the panel, never steal it.
    const focused = document.activeElement;
    if (focused !== null && focused !== document.body) return;
    const target = notice === 'cancelled' ? reviewRef.current : noticeRef.current;
    target?.focus({ preventScroll: true });
  }, [reviewing, notice]);

  const startReview = () => {
    if (busy) return;
    dispatched.current = false;
    setStored((current) => openReview(current, survey));
  };

  const cancel = () => setStored((current) => closeReview(current, 'cancelled'));

  const confirm = (event: MouseEvent<HTMLButtonElement>) => {
    // detail > 1 is the tail of a double click that began on another control.
    if (busy || event.detail > 1 || dispatched.current) return;
    const order = release(desk, survey);
    if (order.manifests === null) {
      setStored(order.desk);
      return;
    }
    dispatched.current = true;
    try {
      submit(order.manifests);
      setStored(order.desk);
    } catch (error) {
      console.error('LandingBerths: submit threw', error);
      setStored(closeReview(desk, 'failed'));
    }
  };

  const onPanelKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    cancel();
  };

  return (
    <section className="pier" lang={lang} aria-labelledby={`${uid}-title`} aria-busy={busy}>
      <header className="pier-header">
        <h3 className="pier-title" id={`${uid}-title`}>
          {words.title}
        </h3>
        <p className="pier-intro">{words.intro(survey.world)}</p>
      </header>

      {roster.ok && (
        <>
          <div className="pier-berth pier-lead" data-aboard="true">
            <p className="pier-tag">{words.lead}</p>
            <p className="pier-hull">
              <HullName ship={roster.value.lead} />
            </p>
            <Cohorts lang={lang} people={roster.value.lead.settlerManifest} aboard={[roster.value.lead]} />
          </div>

          <fieldset className="pier-companions">
            <legend className="pier-subtitle">{words.companions}</legend>
            {roster.value.companions.length === 0 ? (
              <p className="pier-intro">{words.noCompanions}</p>
            ) : (
              <ul className="pier-list">
                {roster.value.companions.map((ship) => (
                  <CompanionBerth
                    key={ship.id}
                    lang={lang}
                    ship={ship}
                    aboard={desk.selected.includes(ship.id)}
                    onChange={(aboard) => setStored((current) => setAboard(current, ship.id, aboard))}
                  />
                ))}
              </ul>
            )}
          </fieldset>
        </>
      )}

      {plan.ok ? (
        <>
          <Tally lang={lang} plan={plan.value} />
          {stock && (
            <SustainPanel
              lang={lang}
              residents={plan.value.people}
              hostile={survey.oxygenKg !== null}
              waterT={stock.water}
              foodT={daily(plan.value.aboard).mealsIn(stock.foods)}
              oxygenT={stock.oxygen}
              overheadT={stock.orbitOxygen}
              day={daily(plan.value.aboard)}
            />
          )}
          <p
            className="pier-verdict"
            id={`${uid}-verdict`}
            role="status"
            data-state={busy ? 'busy' : ready ? 'ready' : 'short'}
          >
            {busy ? words.busy : verdictOf(lang, plan.value)}
          </p>
        </>
      ) : (
        <p className="pier-verdict" id={`${uid}-verdict`} role="alert" data-state="fault">
          {words.faults[plan.fault]}
        </p>
      )}

      <p
        className="pier-notice"
        ref={noticeRef}
        role="status"
        tabIndex={-1}
        data-notice={notice ?? undefined}
      >
        {notice === null ? null : words.notices[notice]}
      </p>

      {reviewing && plan.ok ? (
        <div
          className="pier-review"
          ref={panelRef}
          role="group"
          tabIndex={-1}
          aria-labelledby={`${uid}-review`}
          aria-describedby={`${uid}-review-note`}
          onKeyDown={onPanelKey}
        >
          <h4 className="pier-review-title" id={`${uid}-review`}>
            {words.reviewTitle(survey.world)}
          </h4>
          <ol className="pier-list">
            {plan.value.aboard.map((ship) => (
              <li className="pier-line" key={ship.id}>
                <span className="pier-hull">
                  <HullName ship={ship} />
                </span>{' '}
                <span className="pier-line-count">
                  {showPeople(lang, headcount(ship.settlerManifest))}
                </span>
              </li>
            ))}
          </ol>
          <p className="pier-intro" id={`${uid}-review-note`}>
            <strong>{showPeople(lang, plan.value.people)}.</strong> {words.reviewNote}
          </p>
          <div className="pier-actions">
            <button className="pier-button" type="button" onClick={cancel}>
              {words.cancel}
            </button>
            <button
              className="pier-button pier-button-go"
              type="button"
              aria-disabled={busy}
              aria-describedby={`${uid}-review-note ${uid}-verdict`}
              onClick={confirm}
            >
              {words.confirm}
            </button>
          </div>
        </div>
      ) : (
        roster.ok && (
          <button
            className="pier-button pier-button-go"
            ref={reviewRef}
            type="button"
            aria-disabled={busy || !ready}
            aria-describedby={`${uid}-verdict`}
            onClick={startReview}
          >
            {words.review}
          </button>
        )
      )}
    </section>
  );
}

/** A different main hull or world is a different expedition: it starts from a blank desk. */
export function LandingBerths(props: LandingBerthsProps) {
  return <BerthConsole key={JSON.stringify([props.world, props.main])} {...props} />;
}
