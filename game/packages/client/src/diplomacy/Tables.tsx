/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { tellCouncil } from './councilNotice.js';
import { askCouncil } from './councilDecision.js';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useState, type FormEvent } from 'react';
import { DoorOpen, Flag, Landmark, LogOut, MessageSquarePlus, Users, UserMinus, UserPlus } from 'lucide-react';
import { TABLE_NAME_MAX, type DiplomaticTable, type TableList } from '@atg/shared';
import { useAppState } from '../state.tsx';
import { useCouncil, useFeed } from './orders.js';
import { Delayed, Empty, Heading, Picker, Waiting } from './Pieces.js';
import { Conversation } from './Conversation.js';

function Participants({ room }: { room: DiplomaticTable }) {
  const legends = diplomacyLabels[usePanelLanguage()];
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
      tellCouncil('tableInvited', person.withName, room.name))) setPicked('');
  }
  return (
    <details className="dip-room">
      <summary><Users size={16} aria-hidden /> {present.length} {legends.atTheTable}
        {host && ` ${legends.inviteOrManage}`}</summary>
      <div className="dip-stack">
        {host && available.length > 0 && (
          <form className="dip-inline" onSubmit={(event) => void invite(event)}>
            <Picker label={legends.inviteContact} value={person?.withId ?? ''} onChange={setPicked}
              placeholder={legends.chooseASovereign} items={available.map((c) => ({ id: c.withId, name: c.withName }))} />
            <button type="submit" className="dip-button" data-tone="primary"
              disabled={busy || !person}><UserPlus size={16} aria-hidden /> {legends.invite}</button>
          </form>
        )}
        {host && !channels.length && <p className="dip-note">
          {legends.inviteAContactAfterA}
        </p>}
        <ul className="dip-list">
          {room.participants.map((p) => (
            <li className="dip-receipt" key={p.id}>
              <span><strong>{p.name}</strong> {p.mine ? legends.youTitle : p.invited ? legends.invited : ''}</span>
              {host && !p.mine && (
                <button type="button" className="dip-button" disabled={busy}
                  onClick={() => void issue({ kind: 'table', id: room.id, action: 'remove', guestId: p.id },
                    tellCouncil('tableRemoved', p.name, room.name), {
                      ask: askCouncil(p.invited ? 'uninvite' : 'removeGuest', p.name), danger: true,
                    })}>
                  <UserMinus size={15} aria-hidden /> {p.invited ? legends.withdraw : legends.remove}
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="dip-actions">
          {room.isFaction ? (
            <button type="button" className="dip-button" onClick={() => navigate('charters')}>
              <Flag size={15} aria-hidden /> {legends.viewCharter}
            </button>
          ) : (
            <button type="button" className="dip-button" data-tone="danger" disabled={busy}
              onClick={() => void issue({ kind: 'table', id: room.id, action: host ? 'close' : 'exit' },
                tellCouncil(host ? 'tableClosed' : 'tableLeft'), {
                  ask: askCouncil(host ? 'closeTable' : 'leaveTable'), type: host ? room.name : undefined, danger: true,
                })}>
              <LogOut size={15} aria-hidden /> {host ? legends.closeTable : legends.leaveTable}
            </button>
          )}
        </div>
      </div>
    </details>
  );
}

export function Tables() {
  const legends = diplomacyLabels[usePanelLanguage()];
  const { tableId, bodyId, issue, busy, navigate } = useCouncil();
  const { me, setView } = useAppState();
  const { data, error, retry } = useFeed<TableList>('/diplomacy/tables');
  const [picked, setPicked] = useState(tableId);
  const [seatId, setSeat] = useState(bodyId ?? '');
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  if (!data) return <Waiting error={error} retry={retry} label={legends.checkingInvitations} />;
  const room = data.rooms.find((r) => r.id === picked) ?? data.rooms[0];
  const seat = data.worlds.find((w) => w.id === seatId) ?? data.worlds[0];
  const colony = me?.planets.find((p) => p.id === bodyId) ?? me?.planets[0];
  async function open(e: FormEvent) {
    e.preventDefault();
    if (!seat || !name.trim()) return;
    const result = await issue({ kind: 'open', bodyId: seat.id, name }, tellCouncil('tableOpen'));
    if (result?.id) {
      setName('');
      setPicked(result.id);
      setCreating(false);
    }
  }

  return (
    <>
      <aside className="comms-rail dip-stack" aria-label={legends.mediationTables}>
        <Heading icon={Landmark} note={legends.tableHint}>{legends.tabTables}</Heading>
        <Delayed error={error} retry={retry} />
        {seat && <button className="dip-button" type="button" data-tone={creating ? undefined : 'primary'}
          aria-pressed={creating} onClick={() => setCreating(true)}>
          <MessageSquarePlus size={15} aria-hidden /> {legends.openATable}
        </button>}
        <div className="dip-list">
          {data.rooms.map((r) => (
            <button key={r.id} type="button" className="dip-row" aria-pressed={!creating && room?.id === r.id}
              onClick={() => { setPicked(r.id); setCreating(false); }}>
              {r.isFaction ? <Flag size={16} aria-hidden /> : <Users size={16} aria-hidden />}
              <span className="dip-contact">
                <strong>{r.name}</strong>
                <span>{r.isFaction ? legends.membersOnly : r.bodyName}</span>
                <span data-state={r.role}>{r.role === 'invited' ? legends.invitation :
                  r.role === 'host' ? legends.youHost : r.role === 'local' ? legends.dockside : r.hostName}</span>
              </span>
            </button>
          ))}
        </div>
        {!data.rooms.length && <p className="dip-note">
          {legends.invitationsAndTablesOpenTo}
        </p>}
        <button type="button" className="dip-button" onClick={() => navigate('signals')}>
          {legends.directChannels}
        </button>
      </aside>

      {seat && (creating || !room) ? (
        <section className="dip-sheet">
          <div className="dip-art">
            <h2>{legends.callACouncil}</h2>
            <p>{legends.bringSeveralSovereignsToThe}</p>
          </div>
          <form className="dip-form" onSubmit={(e) => void open(e)}>
            <Picker label={legends.hostWorld} items={data.worlds} value={seat.id} onChange={setSeat} />
            <label className="dip-field">
              <span>{legends.tableName}</span>
              <input required value={name} onChange={(e) => setName(e.target.value)}
                maxLength={TABLE_NAME_MAX} placeholder={legends.eGPassageNegotiations} autoComplete="off" />
            </label>
            <p>{legends.contactsNeedAnInvitationA}</p>
            <div className="dip-actions">
              <button type="submit" disabled={busy || !name.trim()} className="dip-button" data-tone="primary">
                <Users size={15} aria-hidden /> {legends.createTable}
              </button>
              {room && <button type="button" className="dip-button" onClick={() => setCreating(false)}>{legends.back}</button>}
            </div>
          </form>
        </section>
      ) : !room ? (
        <section className="dip-sheet">
          <div className="dip-art"><h2>{legends.neutralGround}</h2><p>{legends.meetBeyondYourPrivateChannels}</p></div>
          <Empty icon={Landmark} title={legends.whereToMeet} action={colony ? legends.visitLocal : legends.findLocalPort}
            onAction={() => setView(colony ? { kind: 'planet', planetId: colony.id } : { kind: 'galaxy' })}>
            {legends.aDiplomaticWorldCanHost}
          </Empty>
        </section>
      ) : room.role === 'guest' || room.role === 'host' ? (
        <Conversation type="table" key={room.id} id={room.id} title={room.name}
          subtitle={room.isFaction ? legends.factionChannel : legends.hosts(room.bodyName ?? '', room.hostName)}
          controls={<Participants room={room} />} />
      ) : (
        <section className="dip-sheet">
          <div className="dip-art">
            <span className="dip-eyebrow">{room.role === 'invited' ? legends.invitation : legends.docksideTable}</span>
            <h2>{room.name}</h2><p>{room.hostName} · {room.bodyName}</p>
          </div>
          <div className="dip-form">
            <p>{legends.joiningSharesYourNameWith}</p>
            <div className="dip-actions">
              <button className="dip-button" data-tone="primary" type="button" disabled={busy}
                onClick={() => void issue({ kind: 'table', id: room.id, action: 'enter' }, tellCouncil('tableJoined'))}>
                <DoorOpen size={16} aria-hidden /> {legends.joinTable}
              </button>
              {room.role === 'invited' &&
                <button type="button" className="dip-button" disabled={busy} onClick={() =>
                  void issue({ kind: 'table', id: room.id, action: 'decline' }, tellCouncil('invitationDeclined'))}>
                  {legends.decline}
                </button>}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
