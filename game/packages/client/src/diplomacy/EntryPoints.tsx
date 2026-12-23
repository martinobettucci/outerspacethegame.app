/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { useEffect, useRef, useState } from 'react';
import { sound } from '../audio/effects';
import { Antenna, BadgeCheck, Flag, Globe2, KeyRound, Radio, ScrollText, Waypoints } from 'lucide-react';
import type { HailKind, HailSummary, PortBrief } from '@atg/shared';
import { useAppState } from '../state.tsx';
import { Banner } from './Pieces.js';
import { explain, labelOf, post, requestUpdate, useFeed } from './orders.js';
import './entries.css';

/** Ribbon remains quiet while empty. The count opens the appropriate
 * inbox. Its accessible name differs from the primary navigation targets. */
export function HailIndicator() {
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
  const text = error ? 'Check signal connection' : !data ? 'Checking signals' :
    `${hails} incoming hail${hails === 1 ? '' : 's'} · ${invitations} charter invitation${invitations === 1 ? '' : 's'}`;
  return (
    <button className="dip-indicator" data-live={!!(hails + invitations) || undefined}
      aria-label={data?.banner ? `${text} · ${data.banner.tag}${data.banner.retiredUntil ? ' retired' : ''}` : text}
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
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  async function send() {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await post({ kind: 'hail', target: kind, id });
      setFeedback({ ok: true, text: 'Hail sent. Watch Signals for a reply.' });
      requestUpdate();
    } catch (error) {
      setFeedback({ ok: false, text: explain(error) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="dip-hail">
      <button type="button" disabled={busy || feedback?.ok} onClick={() => void send()}>
        <Radio size={16} aria-hidden />
        {busy ? 'Calling…' : feedback?.ok ? 'Hail sent' : kind === 'faction' ? 'Hail faction' : 'Hail ship'}
      </button>
      {feedback && <span aria-live="polite" data-error={!feedback.ok || undefined}>{feedback.text}</span>}
    </div>
  );
}

export function ShipHail({ shipId }: { shipId: string }) {
  return <Hail key={shipId} id={shipId} kind="ship" />;
}

export function DiplomacyCard({ bodyId }: { bodyId: string }) {
  const { data, error, retry } = useFeed<PortBrief>('/diplomacy/brief/' + bodyId, 12_000);
  const { setView } = useAppState();
  if (error) return (
    <div className="dip-card">
      <p>{error}</p>
      <button type="button" onClick={retry}>Refresh port</button>
    </div>
  );
  if (!data) return <div className="dip-card" aria-busy>Checking landing rights…</div>;
  const free = data.free;
  const sizes = free && (['s', 'm', 'l'] as const).filter((size) => free[size]);
  return (
    <section className="dip-card" aria-label="Local diplomacy">
      <div className="dip-card__line">
        {data.banner ? <Banner banner={data.banner} /> : <span>Independent world</span>}
        {data.ally && <span className="dip-clear"><BadgeCheck aria-hidden size={15} /> Ally</span>}
      </div>
      {data.excluded && <p className="dip-barred">Visitor access suspended</p>}
      {data.sanctuary && <p>Sanctuary · combat landings require explicit clearance</p>}
      {data.neutralGround && !data.excluded && <p>Neutral ground · cargo and civil ships welcome</p>}
      {free && (
        <dl>
          <div>
            <dt>Admission</dt>
            <dd>{data.policies.map(labelOf).join(' · ') || 'No active port'}</dd>
          </div>
          <div>
            <dt>Free berth sizes</dt>
            <dd>{sizes?.length ? sizes.join(' · ').toUpperCase() : 'None'}</dd>
          </div>
          {data.guestParking && <div><dt>Guest parking</dt><dd>Offered</dd></div>}
          {data.mayInstall && <div><dt>Allied garrison</dt><dd>Permitted</dd></div>}
          {data.combatGrant && <div><dt>Combat clearance</dt><dd>Granted</dd></div>}
        </dl>
      )}
      {!free && <p>Better observation reveals port rules and available berths.</p>}
      {data.banner && (
        <details>
          <summary><ScrollText size={14} aria-hidden /> Public charter</summary>
          <p className="dip-charter-copy">{data.charter || 'The charter has no written terms.'}</p>
          {!data.banner.retiredUntil &&
            <Hail key={data.banner.id} id={bodyId} kind="faction" />}
        </details>
      )}
      <button type="button" onClick={() => setView({ kind: 'comms', tab: 'signals' })}>
        <Antenna size={15} aria-hidden /> Open Signals
      </button>
    </section>
  );
}

export function ColonyTreaties({ bodyId }: { bodyId: string }) {
  const { setView } = useAppState();
  return (
    <section className="dip-card dip-treaties" aria-label="Colony diplomacy">
      <span className="dip-card__line"><Globe2 size={16} aria-hidden /> Colony diplomacy</span>
      <div className="dip-card__tools">
        <button type="button" onClick={() => setView({ kind: 'comms', bodyId, tab: 'access' })}>
          <KeyRound size={15} aria-hidden /> Access
        </button>
        <button type="button" onClick={() => setView({ kind: 'comms', bodyId, tab: 'charts' })}>
          <Waypoints size={15} aria-hidden /> Share
        </button>
        <button type="button" onClick={() => setView({ kind: 'comms', bodyId, tab: 'charters' })}>
          <Flag size={15} aria-hidden /> Charters
        </button>
      </div>
    </section>
  );
}
