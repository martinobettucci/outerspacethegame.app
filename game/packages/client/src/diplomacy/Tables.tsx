/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { useState, type FormEvent } from 'react';
import { DoorOpen, Flag, Landmark, LogOut, MessageSquarePlus, Users, UserMinus, UserPlus } from 'lucide-react';
import { TABLE_NAME_MAX, type DiplomaticTable, type TableList } from '@atg/shared';
import { useAppState } from '../state.tsx';
import { useCouncil, useFeed } from './orders.js';
import { Delayed, Empty, Heading, Picker, Waiting } from './Pieces.js';
import { Conversation } from './Conversation.js';

function Participants({ room }: { room: DiplomaticTable }) {
  const { issue, busy, channels, navigate } = useCouncil();
  const [picked, setPicked] = useState('');
  const available = channels.filter((c) => !room.participants.some((p) => p.id === c.withId));
  const person = available.find((c) => c.withId === picked);
  const host = room.role === 'host';
  const present = room.participants.filter((p) => !p.invited);
  async function invite(e: FormEvent) {
    e.preventDefault();
    if (!person) return;
    if (await issue({ kind: 'table', id: room.id, action: 'invite', guestId: person.withId },
      `Invited ${person.withName} to ${room.name}.`)) setPicked('');
  }
  return (
    <details className="dip-room">
      <summary><Users size={16} aria-hidden /> {present.length} at the table
        {host && ' · Invite or manage'}</summary>
      <div className="dip-stack">
        {host && available.length > 0 && (
          <form className="dip-inline" onSubmit={(event) => void invite(event)}>
            <Picker label="Invite a contact" value={person?.withId ?? ''} onChange={setPicked}
              placeholder="Choose a Sovereign" items={available.map((c) => ({ id: c.withId, name: c.withName }))} />
            <button type="submit" className="dip-button" data-tone="primary"
              disabled={busy || !person}><UserPlus size={16} aria-hidden /> Invite</button>
          </form>
        )}
        {host && !channels.length && <p className="dip-note">
          Invite a contact after a ping back. Cargo and civil crews at this port can join locally.
        </p>}
        <ul className="dip-list">
          {room.participants.map((p) => (
            <li className="dip-receipt" key={p.id}>
              <span><strong>{p.name}</strong> {p.mine ? '· You' : p.invited ? '· Invited' : ''}</span>
              {host && !p.mine && (
                <button type="button" className="dip-button" disabled={busy}
                  onClick={() => void issue({ kind: 'table', id: room.id, action: 'remove', guestId: p.id },
                    `Removed ${p.name} from ${room.name}.`, {
                      title: p.invited ? 'Withdraw invitation?' : 'Remove this guest?',
                      detail: `${p.name} will need a fresh invitation to enter this table.`,
                      accept: p.invited ? 'Withdraw' : 'Remove guest', danger: true,
                    })}>
                  <UserMinus size={15} aria-hidden /> {p.invited ? 'Withdraw' : 'Remove'}
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="dip-actions">
          {room.isFaction ? (
            <button type="button" className="dip-button" onClick={() => navigate('charters')}>
              <Flag size={15} aria-hidden /> View charter
            </button>
          ) : (
            <button type="button" className="dip-button" data-tone="danger" disabled={busy}
              onClick={() => void issue({ kind: 'table', id: room.id, action: host ? 'close' : 'exit' },
                host ? 'Table closed for every participant.' : 'You left the table.', {
                  title: host ? 'Close this table?' : 'Leave this table?',
                  detail: host ? 'All participants will lose access to the transcript. Closing is permanent.' :
                    'You will lose access to the conversation. Return with an invitation or dock at the host world.',
                  accept: host ? 'Close table' : 'Leave table', type: host ? room.name : undefined, danger: true,
                })}>
              <LogOut size={15} aria-hidden /> {host ? 'Close table' : 'Leave table'}
            </button>
          )}
        </div>
      </div>
    </details>
  );
}

export function Tables() {
  const { tableId, bodyId, issue, busy, navigate } = useCouncil();
  const { me, setView } = useAppState();
  const { data, error, retry } = useFeed<TableList>('/diplomacy/tables');
  const [picked, setPicked] = useState(tableId);
  const [seatId, setSeat] = useState(bodyId ?? '');
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  if (!data) return <Waiting error={error} retry={retry} label="Checking invitations" />;
  const room = data.rooms.find((r) => r.id === picked) ?? data.rooms[0];
  const seat = data.worlds.find((w) => w.id === seatId) ?? data.worlds[0];
  const colony = me?.planets.find((p) => p.id === bodyId) ?? me?.planets[0];
  async function open(e: FormEvent) {
    e.preventDefault();
    if (!seat || !name.trim()) return;
    const result = await issue({ kind: 'open', bodyId: seat.id, name }, 'Table open. Invite your contacts.');
    if (result?.id) {
      setName('');
      setPicked(result.id);
      setCreating(false);
    }
  }

  return (
    <>
      <aside className="comms-rail dip-stack" aria-label="Mediation tables">
        <Heading icon={Landmark} note="Neutral worlds and faction channels">Tables</Heading>
        <Delayed error={error} retry={retry} />
        {seat && <button className="dip-button" type="button" data-tone={creating ? undefined : 'primary'}
          aria-pressed={creating} onClick={() => setCreating(true)}>
          <MessageSquarePlus size={15} aria-hidden /> Open a table
        </button>}
        <div className="dip-list">
          {data.rooms.map((r) => (
            <button key={r.id} type="button" className="dip-row" aria-pressed={!creating && room?.id === r.id}
              onClick={() => { setPicked(r.id); setCreating(false); }}>
              {r.isFaction ? <Flag size={16} aria-hidden /> : <Users size={16} aria-hidden />}
              <span className="dip-contact">
                <strong>{r.name}</strong>
                <span>{r.isFaction ? 'Members only' : r.bodyName}</span>
                <span data-state={r.role}>{r.role === 'invited' ? 'Invitation' :
                  r.role === 'host' ? 'You host' : r.role === 'local' ? 'Dockside' : r.hostName}</span>
              </span>
            </button>
          ))}
        </div>
        {!data.rooms.length && <p className="dip-note">
          Invitations and tables open to docked visitors appear here. Joining a faction adds its channel.
        </p>}
        <button type="button" className="dip-button" onClick={() => navigate('signals')}>
          Direct channels
        </button>
      </aside>

      {seat && (creating || !room) ? (
        <section className="dip-sheet">
          <div className="dip-art">
            <h2>Call a council</h2>
            <p>Bring several Sovereigns to the same table without opening private channels.</p>
          </div>
          <form className="dip-form" onSubmit={(e) => void open(e)}>
            <Picker label="Host world" items={data.worlds} value={seat.id} onChange={setSeat} />
            <label className="dip-field">
              <span>Table name</span>
              <input required value={name} onChange={(e) => setName(e.target.value)}
                maxLength={TABLE_NAME_MAX} placeholder="e.g. Passage negotiations" autoComplete="off" />
            </label>
            <p>Contacts need an invitation. A visiting Sovereign with a cargo or civil ship docked here can
              also join. Access pauses if this world loses Diplomatic governance.</p>
            <div className="dip-actions">
              <button type="submit" disabled={busy || !name.trim()} className="dip-button" data-tone="primary">
                <Users size={15} aria-hidden /> Create table
              </button>
              {room && <button type="button" className="dip-button" onClick={() => setCreating(false)}>Back</button>}
            </div>
          </form>
        </section>
      ) : !room ? (
        <section className="dip-sheet">
          <div className="dip-art"><h2>Neutral ground</h2><p>Meet beyond your private channels.</p></div>
          <Empty icon={Landmark} title="Where to meet" action={colony ? 'Visit your colony' : 'Find a port'}
            onAction={() => setView(colony ? { kind: 'planet', planetId: colony.id } : { kind: 'galaxy' })}>
            A Diplomatic world can host a table. Dock a cargo or civil ship at a neutral port to see local
            discussions, or wait for an invitation.
          </Empty>
        </section>
      ) : room.role === 'guest' || room.role === 'host' ? (
        <Conversation type="table" key={room.id} id={room.id} title={room.name}
          subtitle={room.isFaction ? 'Faction channel' : `${room.bodyName} · ${room.hostName} hosts`}
          controls={<Participants room={room} />} />
      ) : (
        <section className="dip-sheet">
          <div className="dip-art">
            <span className="dip-eyebrow">{room.role === 'invited' ? 'Invitation' : 'Dockside table'}</span>
            <h2>{room.name}</h2><p>{room.hostName} · {room.bodyName}</p>
          </div>
          <div className="dip-form">
            <p>Joining shares your name with this table. Only participants see its messages.
              Your private channels stay separate.</p>
            <div className="dip-actions">
              <button className="dip-button" data-tone="primary" type="button" disabled={busy}
                onClick={() => void issue({ kind: 'table', id: room.id, action: 'enter' }, 'You joined the table.')}>
                <DoorOpen size={16} aria-hidden /> Join table
              </button>
              {room.role === 'invited' &&
                <button type="button" className="dip-button" disabled={busy} onClick={() =>
                  void issue({ kind: 'table', id: room.id, action: 'decline' }, 'Invitation declined.')}>
                  Decline
                </button>}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
