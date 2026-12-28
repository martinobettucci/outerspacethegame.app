/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { AnnouncementCopy } from '../components/AnnouncementGoods';
import { tellCouncil } from './councilNotice.js';
import { askCouncil } from './councilDecision.js';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useEffect, useState } from 'react';
import { Antenna, ArrowRight, BellOff, KeyRound, MessagesSquare, Radio, Reply, Signal, Waypoints } from 'lucide-react';
import type { SignalDesk } from '@atg/shared';
import { api } from '../api.js';
import { useText } from '../i18n/language';
import { useAppState } from '../state.tsx';
import { date, useCouncil } from './orders.js';
import { Banner, Heading } from './Pieces.js';
import { Conversation } from './Conversation.js';

function Scope({ active }: { active: boolean }) {
  return (
    <div className="signal-scope" data-active={active || undefined} aria-hidden>
      <span className="signal-scope__orbit signal-scope__orbit--one" />
      <span className="signal-scope__orbit signal-scope__orbit--two" />
      <span className="signal-scope__sweep" />
      {active && <span className="signal-scope__contact" />}
      <Radio size={24} />
    </div>
  );
}

export function Signals({ desk }: { desk: SignalDesk }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const t = useText();
  const { me, view, setView } = useAppState();
  const requested = view.kind === 'comms' ? view.meetingChannel : undefined;
  const home = me?.planets[0];
  const { issue, run, busy, navigate, peerId } = useCouncil();
  const [picked, setPicked] = useState<string | undefined>(requested);
  useEffect(() => {
    if (!requested || !desk.channels.some(c => c.id === requested)) return;
    setPicked(requested);
    // Consume this navigation once. Returning to the same channel later
    // must not open the window unless Time asks for it again.
    setView({ kind: 'comms', tab: 'signals' });
  }, [requested, desk.channels, setView]);
  const channel = desk.channels.find((c) => c.id === (requested ?? picked))
    ?? desk.channels.find((c) => c.withId === peerId) ?? desk.channels[0];
  const pending = desk.incoming.length > 0;
  async function answer(id: string) {
    const result = await run(async () => ({
      ok: true, id: (await api.pingBack(id)).channelId,
    }), tellCouncil('channelOpen'));
    if (result) setPicked(result.id);
  }

  return (
    <>
      <aside className="comms-rail dip-stack" aria-label={legends.signals}>
        <Heading icon={Antenna} note={`${desk.channels.length} ${legends.openCount} · ${desk.incoming.length} ${legends.waitingCount}`}>
          {legends.signals}
        </Heading>
        {pending && (
          <section aria-label={t.comms.incoming} className="dip-stack">
            <h3 className="dip-eyebrow"><Signal size={15} aria-hidden /> {t.comms.incoming}</h3>
            {desk.incoming.map((p) => (
              <article key={p.id} className="dip-hail-row">
                <div className="dip-line">
                  <span className="hail-card__beacon" aria-hidden>
                    <span /><Antenna size={16} />
                  </span>
                  <div className="dip-contact">
                    <strong>{p.fromName}</strong>
                    {p.announcement ? <AnnouncementCopy quote={p.announcement} /> :
                      <span>{legends.kinds[p.kind]} · {p.bodyName}</span>}
                    <time dateTime={p.createdAt}>{date(p.createdAt, lang)}</time>
                  </div>
                </div>
                {p.banner && <Banner compact banner={p.banner} />}
                <div className="dip-actions">
                  <button type="button" className="dip-button" data-tone="gold"
                    onClick={() => void answer(p.id)} disabled={busy}>
                    <Reply size={15} aria-hidden />{t.comms.pingBack}
                  </button>
                  <button type="button" className="dip-icon" aria-label={`${legends.dismissHailFrom} ${p.fromName}`}
                    title={legends.dismissWithoutOpeningAChannel} disabled={busy}
                    onClick={() => void issue({ kind: 'dismiss', id: p.id }, tellCouncil('hailDismissed'), {
                      ask: askCouncil('dismissHail', p.fromName),
                    })}>
                    <BellOff size={16} aria-hidden />
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
        {desk.channels.length > 0 ? (
          <section className="dip-stack" aria-label={t.comms.channels}>
            <h3 className="dip-eyebrow"><MessagesSquare size={15} aria-hidden /> {t.comms.channels}</h3>
            <div className="dip-list">
              {desk.channels.map((c) => (
                <button type="button" className="dip-row" aria-pressed={channel?.id === c.id} key={c.id}
                  aria-label={c.withName} onClick={() => setPicked(c.id)}>
                  <span className="dip-contact">
                    <strong>{c.withName}</strong>
                    {c.banner ? <Banner compact banner={c.banner} /> :
                      <time dateTime={c.openedAt}>{legends.since} {date(c.openedAt, lang)}</time>}
                  </span>
                  <Signal size={15} aria-hidden />
                </button>
              ))}
            </div>
          </section>
        ) : !pending && <p className="dip-note">
          {desk.outgoing.length ? legends.aReturnedHailWillOpen : t.comms.empty}
        </p>}
        {desk.outgoing.length > 0 && (
          <section aria-label={t.comms.outgoing} className="dip-stack">
            <h3 className="dip-eyebrow"><Radio size={15} aria-hidden /> {t.comms.outgoing}</h3>
            <div className="dip-list">
              {desk.outgoing.map((p) => (
                <div className="dip-receipt" key={p.id}>
                  <span className="dip-contact">
                    {p.announcement ? <AnnouncementCopy quote={p.announcement} /> : <strong>{p.bodyName}</strong>}
                    <time dateTime={p.createdAt}>{date(p.createdAt, lang)}</time>
                  </span>
                  <span data-state={p.status}>{legends.hailStates[p.status]}</span>
                </div>
              ))}
            </div>
          </section>
        )}
        {!channel && !pending && !desk.outgoing.length && home ? (
          <section className="dip-stack">
            <h3 className="dip-eyebrow"><Radio size={15} aria-hidden /> {legends.findingNeighbours}</h3>
            <p className="dip-note">
              {legends.aTelescopeRevealsNearbyWorlds} {home.name} {legends.ifYourChartIsStill}
            </p>
            <button type="button" className="dip-button"
              onClick={() => setView({ kind: 'planet', planetId: home.id })}>
              {legends.visit} {home.name} <ArrowRight size={15} aria-hidden />
            </button>
          </section>
        ) : <button type="button" className="dip-button" onClick={() => setView({ kind: 'galaxy' })}>
          {legends.findAWorld} <ArrowRight size={15} aria-hidden />
        </button>}
      </aside>

      {channel ? (
        <Conversation key={channel.id} id={channel.id} type="channel" title={channel.withName}
          meetingRequested={channel.id === requested} subtitle={legends.directChannel} controls={
            <div className="dip-toolbar">
              {channel.banner && <Banner banner={channel.banner} />}
              <button type="button" className="dip-button" onClick={() =>
                navigate('charts', { peerId: channel.withId })}>
                <Waypoints size={15} aria-hidden /> {legends.shareAChart}
              </button>
              <button type="button" className="dip-button" onClick={() =>
                navigate('access', { peerId: channel.withId })}>
                <KeyRound size={15} aria-hidden /> {legends.setAccess}
              </button>
            </div>
          } />
      ) : (
        <section className="dip-sheet dip-first-contact" aria-label={legends.firstContact}>
          <div className="dip-stack">
            <Scope active={pending} />
            <span className="dip-eyebrow">{pending ? legends.incomingSignal : legends.listening}</span>
            <h2>{pending ? legends.someoneIsCalling : legends.breakTheSilence}</h2>
            <p>{pending
              ? legends.pingBackToOpenYour
              : legends.selectAnInhabitedWorldOr}</p>
            {!pending && (
              <button className="dip-button" data-tone="primary" type="button"
                onClick={() => setView({ kind: 'galaxy' })}>
                {legends.openTheGalaxy} <ArrowRight size={16} aria-hidden />
              </button>
            )}
          </div>
        </section>
      )}
    </>
  );
}
