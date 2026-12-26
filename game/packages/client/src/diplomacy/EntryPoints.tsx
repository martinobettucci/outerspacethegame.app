/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O3-5 | docs/DESIGN_SYSTEM_APP.md §14.108 */
/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { berthLabels } from '../i18n/berthLabels';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useEffect, useRef, useState } from 'react';
import { sound } from '../audio/effects';
import { Antenna, BadgeCheck, Flag, Globe2, KeyRound, Radio, ScrollText, Waypoints } from 'lucide-react';
import type { HailKind, HailSummary, PortBrief } from '@atg/shared';
import { useAppState } from '../state.tsx';
import { Banner } from './Pieces.js';
import { explain, post, requestUpdate, useFeed } from './orders.js';
import './entries.css';

/** Ribbon remains quiet while empty. The count opens the appropriate
 * inbox. Its accessible name differs from the primary navigation targets. */
export function HailIndicator() {
  const legends = diplomacyLabels[usePanelLanguage()];
  const { setView } = useAppState();
  const { data, error } = useFeed<HailSummary>('/diplomacy/indicator', 8_000);
  const hails = data?.hails ?? 0;
  const invitations = data?.invitations ?? 0;
  const previous = useRef<number|null>(null);
  useEffect(()=>{
    if(!data || error) return;
    const count=hails+invitations;
    if(previous.current!==null && count>previous.current) sound('hail');
    previous.current=count;
  },[hails,invitations,data,error]);
  const text = error ? legends.checkSignals : !data ? legends.fetchingSignals : legends.signalCount(hails,invitations);
  return (
    <button className="dip-indicator" data-live={!!(hails + invitations) || undefined}
      aria-label={data?.banner ? `${text} · ${data.banner.tag}${data.banner.retiredUntil ? ` ${legends.retired}` : ''}` : text}
      title={text} type="button" onClick={() =>
        setView({ kind: 'comms', tab: hails || !(invitations || data?.banner) ? 'signals' : 'charters' })}>
      {data?.banner && <Banner compact banner={data.banner} />}
      <Antenna aria-hidden size={16} />
      <span aria-live="polite" aria-atomic="true">
        {error ? '!' : hails + invitations > 0 ? hails + invitations : null}
      </span>
    </button>
  );
}

function Hail({ kind, id }: { kind: HailKind; id: string }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const [feedback, setFeedback] = useState<{ ok: true } | { ok: false; error: unknown } | null>(null);
  const [busy, setBusy] = useState(false);
  async function send() {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await post({ kind: 'hail', target: kind, id });
      setFeedback({ ok: true });
      requestUpdate();
    } catch (error) {
      setFeedback({ ok: false, error });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="dip-hail">
      <button type="button" disabled={busy || feedback?.ok} onClick={() => void send()}>
        <Radio size={16} aria-hidden />
        {busy ? legends.calling : feedback?.ok ? legends.hailSent : kind === 'faction' ? legends.hailFaction : legends.hailShip}
      </button>
      {feedback && <span aria-live="polite" data-error={!feedback.ok || undefined}>{feedback.ok ? legends.sentSignal : explain(feedback.error, lang, true)}</span>}
    </div>
  );
}

export function ShipHail({ shipId }: { shipId: string }) {
  return <Hail key={shipId} id={shipId} kind="ship" />;
}

export function DiplomacyCard({ bodyId }: { bodyId: string }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang], words = berthLabels[lang];
  const { data, error, retry } = useFeed<PortBrief>('/diplomacy/brief/' + bodyId, 12_000);
  const { setView } = useAppState();
  if (error) return (
    <div className="dip-card">
      <p>{error}</p>
      <button type="button" onClick={retry}>{legends.refreshPort}</button>
    </div>
  );
  if (!data) return <div className="dip-card" aria-busy>{legends.checkingLandingRights}</div>;
  const free = data.free;
  const parked = data.guestPlaces;
  const places = parked && (['s', 'm', 'l'] as const).filter((size) => parked[size]).join(' · ').toUpperCase();
  const sizes = free && (['s', 'm', 'l'] as const).filter((size) => free[size]);
  return (
    <section className="dip-card" aria-label={legends.localDiplomacy}>
      <div className="dip-card__line">
        {data.banner ? <Banner banner={data.banner} /> : <span>{legends.independentWorld}</span>}
        {data.ally && <span className="dip-clear"><BadgeCheck aria-hidden size={15} /> {legends.ally}</span>}
      </div>
      {data.excluded && <p className="dip-barred">{legends.visitorAccessSuspended}</p>}
      {data.sanctuary && <p>{legends.sanctuaryCombatLandingsRequireExplicit}</p>}
      {data.neutralGround && !data.excluded && <p>{legends.neutralGroundCargoAndCivil}</p>}
      {(free || data.combatGrant || data.guestPlaces || data.mayInstall) && (
        <dl>
          {free && <>
          <div>
            <dt>Admission</dt>
            <dd>{data.policies.map((mode) => legends.landingModes[mode]).join(' · ') || legends.noActivePort}</dd>
          </div>
          <div>
            <dt>{legends.freeBerthSizes}</dt>
            <dd>{sizes?.length ? sizes.join(' · ').toUpperCase() : legends.none}</dd>
          </div>
          </>}
          {/* The visitor's own rights: shown at every level of observation. */}
          {data.guestPlaces && <div><dt>{legends.guestParking}</dt><dd>{places
            ? words.alliedSizes(places) : words.noPlace}</dd></div>}
          {data.mayInstall && <div><dt>{legends.alliedGarrison}</dt><dd>{legends.permitted}</dd></div>}
          {data.combatGrant && <div><dt>{legends.combatClearance}</dt><dd>{legends.granted}</dd></div>}
        </dl>
      )}
      {!free && <p>{legends.betterObservationRevealsPortRules}</p>}
      {data.banner && (
        <details>
          <summary><ScrollText size={14} aria-hidden /> {legends.publicCharter}</summary>
          <p className="dip-charter-copy">{data.charter || legends.theCharterHasNoWritten}</p>
          {!data.banner.retiredUntil &&
            <Hail key={data.banner.id} id={bodyId} kind="faction" />}
        </details>
      )}
      <button type="button" onClick={() => setView({ kind: 'comms', tab: 'signals' })}>
        <Antenna size={15} aria-hidden /> {legends.openSignals}
      </button>
    </section>
  );
}

export function ColonyTreaties({ bodyId }: { bodyId: string }) {
  const legends = diplomacyLabels[usePanelLanguage()];
  const { setView } = useAppState();
  return (
    <section className="dip-card dip-treaties" aria-label={legends.colonyDiplomacy}>
      <span className="dip-card__line"><Globe2 size={16} aria-hidden /> {legends.colonyDiplomacy}</span>
      <div className="dip-card__tools">
        <button type="button" onClick={() => setView({ kind: 'comms', bodyId, tab: 'access' })}>
          <KeyRound size={15} aria-hidden /> {legends.access}
        </button>
        <button type="button" onClick={() => setView({ kind: 'comms', bodyId, tab: 'charts' })}>
          <Waypoints size={15} aria-hidden /> {legends.share}
        </button>
        <button type="button" onClick={() => setView({ kind: 'comms', bodyId, tab: 'charters' })}>
          <Flag size={15} aria-hidden /> {legends.charters}
        </button>
      </div>
    </section>
  );
}
