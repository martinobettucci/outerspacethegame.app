/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { useState } from 'react';
import { Antenna, ArrowRight, BellOff, KeyRound, MessagesSquare, Radio, Reply, Signal, Waypoints } from 'lucide-react';
import type { SignalDesk } from '@atg/shared';
import { api } from '../api.js';
import { t } from '../i18n/en.js';
import { useAppState } from '../state.tsx';
import { date, labelOf, useCouncil } from './orders.js';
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
  const { me, setView } = useAppState();
  const home = me?.planets[0];
  const { issue, run, busy, navigate, peerId } = useCouncil();
  const [picked, setPicked] = useState<string>();
  const channel = desk.channels.find((c) => c.id === picked)
    ?? desk.channels.find((c) => c.withId === peerId) ?? desk.channels[0];
  const pending = desk.incoming.length > 0;
  async function answer(id: string) {
    const result = await run(async () => ({
      ok: true, id: (await api.pingBack(id)).channelId,
    }), t.comms.channelOpened);
    if (result) setPicked(result.id);
  }

  return (
    <>
      <aside className="comms-rail dip-stack" aria-label="Signals">
        <Heading icon={Antenna} note={`${desk.channels.length} open · ${desk.incoming.length} waiting`}>
          Signals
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
                    <span>{labelOf(p.kind)} · {p.bodyName}</span>
                    <time dateTime={p.createdAt}>{date(p.createdAt)}</time>
                  </div>
                </div>
                {p.banner && <Banner compact banner={p.banner} />}
                <div className="dip-actions">
                  <button type="button" className="dip-button" data-tone="gold"
                    onClick={() => void answer(p.id)} disabled={busy}>
                    <Reply size={15} aria-hidden />{t.comms.pingBack}
                  </button>
                  <button type="button" className="dip-icon" aria-label={`Dismiss hail from ${p.fromName}`}
                    title="Dismiss without opening a channel" disabled={busy}
                    onClick={() => void issue({ kind: 'dismiss', id: p.id }, 'Hail dismissed.', {
                      title: 'Leave the hail unanswered?',
                      detail: `${p.fromName} can send another hail later. No channel opens today.`,
                      accept: 'Dismiss hail',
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
                      <time dateTime={c.openedAt}>Since {date(c.openedAt)}</time>}
                  </span>
                  <Signal size={15} aria-hidden />
                </button>
              ))}
            </div>
          </section>
        ) : !pending && <p className="dip-note">
          {desk.outgoing.length ? 'A returned hail will open a channel here.' : t.comms.empty}
        </p>}
        {desk.outgoing.length > 0 && (
          <section aria-label={t.comms.outgoing} className="dip-stack">
            <h3 className="dip-eyebrow"><Radio size={15} aria-hidden /> {t.comms.outgoing}</h3>
            <div className="dip-list">
              {desk.outgoing.map((p) => (
                <div className="dip-receipt" key={p.id}>
                  <span className="dip-contact">
                    <strong>{p.bodyName}</strong>
                    <time dateTime={p.createdAt}>{date(p.createdAt)}</time>
                  </span>
                  <span data-state={p.status}>{labelOf(p.status)}</span>
                </div>
              ))}
            </div>
          </section>
        )}
        {!channel && !pending && !desk.outgoing.length && home ? (
          <section className="dip-stack">
            <h3 className="dip-eyebrow"><Radio size={15} aria-hidden /> Finding neighbours</h3>
            <p className="dip-note">
              A telescope reveals nearby worlds. Build one on {home.name} if your chart is still empty.
            </p>
            <button type="button" className="dip-button"
              onClick={() => setView({ kind: 'planet', planetId: home.id })}>
              Visit {home.name} <ArrowRight size={15} aria-hidden />
            </button>
          </section>
        ) : <button type="button" className="dip-button" onClick={() => setView({ kind: 'galaxy' })}>
          Find a world <ArrowRight size={15} aria-hidden />
        </button>}
      </aside>

      {channel ? (
        <Conversation key={channel.id} id={channel.id} type="channel" title={channel.withName}
          subtitle="Direct channel" controls={
            <div className="dip-toolbar">
              {channel.banner && <Banner banner={channel.banner} />}
              <button type="button" className="dip-button" onClick={() =>
                navigate('charts', { peerId: channel.withId })}>
                <Waypoints size={15} aria-hidden /> Share a chart
              </button>
              <button type="button" className="dip-button" onClick={() =>
                navigate('access', { peerId: channel.withId })}>
                <KeyRound size={15} aria-hidden /> Set access
              </button>
            </div>
          } />
      ) : (
        <section className="dip-sheet dip-first-contact" aria-label="First contact">
          <div className="dip-stack">
            <Scope active={pending} />
            <span className="dip-eyebrow">{pending ? 'Incoming signal' : 'Listening'}</span>
            <h2>{pending ? 'Someone is calling.' : 'Break the Silence'}</h2>
            <p>{pending
              ? 'Ping back to open your first private channel. Only you and the caller can read it.'
              : 'Select an inhabited world or a ship you can see. Send a hail. Their reply opens a private channel.'}</p>
            {!pending && (
              <button className="dip-button" data-tone="primary" type="button"
                onClick={() => setView({ kind: 'galaxy' })}>
                Open the galaxy <ArrowRight size={16} aria-hidden />
              </button>
            )}
          </div>
        </section>
      )}
    </>
  );
}
