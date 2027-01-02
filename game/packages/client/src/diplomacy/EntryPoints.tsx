/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O3-5 | docs/DESIGN_SYSTEM_APP.md §14.108 */
/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.207 | docs/MANUAL_PLAN.md §10.192 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { berthLabels } from '../i18n/berthLabels';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { useText } from '../i18n/language';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sound } from '../audio/effects';
import { Antenna, BadgeCheck, Flag, Globe2, KeyRound, Radar, Radio, ScrollText, Waypoints } from 'lucide-react';
import type { HailKind, HailSummary, PortBrief, ShipContact } from '@atg/shared';
import { api } from '../api.js';
import { useAppState } from '../state.tsx';
import { Banner } from './Pieces.js';
import { HailPlace, useHail, type Hailing } from './HailPlace.js';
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

/** The key that opens a hail to a ship or a faction, or the sentence in its
 * place while one awaits. Another refusal keeps the key and says why. */
function Hail({ kind, id, state, after }: { kind: HailKind; id: string; state: Hailing; after?: () => void }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const [busy, setBusy] = useState(false);
  async function send() {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await post({ kind: 'hail', target: kind, id });
      state.sent();
    } catch (error) {
      if (!state.refused(error)) { setFailure({ error }); setBusy(false); return; }
    }
    setBusy(false);
    requestUpdate();
    after?.();
  }
  return (
    <div className="dip-hail">
      <HailPlace state={state}>{key =>
        <button ref={key} type="button" disabled={busy} onClick={() => void send()}>
          <Radio size={16} aria-hidden />
          {busy ? legends.calling : kind === 'faction' ? legends.hailFaction : legends.hailShip}
        </button>}
      </HailPlace>
      {failure && !state.awaits && <span aria-live="polite" data-error>{explain(failure.error, lang, true)}</span>}
    </div>
  );
}

function ContactHail({ ship, reload }: { ship: ShipContact; reload?: () => void }) {
  const state = useHail(!!ship.hailAwaits, ship);
  return <Hail id={ship.id} kind="ship" state={state} after={reload} />;
}

export function ShipHail({ ship, reload }: { ship: ShipContact; reload?: () => void }) {
  return <ContactHail key={ship.id} ship={ship} reload={reload} />;
}

/** The charter names no captain: a refusal it cannot explain keeps the line
 * until the card is opened again. The fold opens by itself over a hail that waits. */
function CharterHail({ bodyId, brief }: { bodyId: string; brief: PortBrief }) {
  const state = useHail(brief.hail.faction, brief, false);
  const fold = useRef<HTMLDetailsElement>(null);
  const legends = diplomacyLabels[usePanelLanguage()];
  useLayoutEffect(() => {
    if (brief.hail.faction && fold.current) fold.current.open = true;
  }, [brief.hail.faction]);
  return (
    <details ref={fold}>
      <summary><ScrollText size={14} aria-hidden /> {legends.publicCharter}</summary>
      <p className="dip-charter-copy">{brief.charter || legends.theCharterHasNoWritten}</p>
      {!brief.banner!.retiredUntil && <Hail id={bodyId} kind="faction" state={state} />}
    </details>
  );
}

/** The hail of a foreign world, under its card. */
function PlanetHail({ bodyId, brief, failed }: {
  bodyId: string; brief: PortBrief | undefined; failed: (error: unknown) => void;
}) {
  const t = useText();
  const state = useHail(brief?.hail.world === 'waiting', brief);
  // The faction's own founder: the sentence of the charter covers this world.
  if (brief?.hail.world === 'said') return null;
  async function send() {
    try {
      await api.ping(bodyId);
      state.sent();
    } catch (error) {
      if (!state.refused(error)) return failed(error);
    }
    requestUpdate();
  }
  return (
    <HailPlace state={state}>{key =>
      <button ref={key} type="button" className="chart-key chart-key--hot" onClick={() => void send()}>
        <Radar size={14} aria-hidden /> {t.galaxy.ping}
      </button>}
    </HailPlace>
  );
}

export function DiplomacyCard({ bodyId, failed }: { bodyId: string; failed: (error: unknown) => void }) {
  const { data, error, retry } = useFeed<PortBrief>('/diplomacy/brief/' + bodyId, 12_000);
  return <>
    <PortCard bodyId={bodyId} data={data} error={error} retry={retry} />
    {(data || error) && <PlanetHail bodyId={bodyId} brief={data} failed={failed} />}
  </>;
}

function PortCard({ bodyId, data, error, retry }: {
  bodyId: string; data: PortBrief | undefined; error: string | undefined | null | false; retry: () => void;
}) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang], words = berthLabels[lang];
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
      {data.banner && <CharterHail key={data.banner.id} bodyId={bodyId} brief={data} />}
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
