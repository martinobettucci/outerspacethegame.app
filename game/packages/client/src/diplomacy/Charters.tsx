/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { useState, type FormEvent } from 'react';
import { BadgeCheck, BookOpen, Check, Flag, Landmark, MessageCircle, PenLine, ScrollText, Users } from 'lucide-react';
import {
  BANNER_GRACE_HOURS, CHARTER_CELLS, CHARTER_FOUNDERS, CHARTER_NAME_MAX, CHARTER_NAME_MIN,
  CHARTER_TAG_MAX, CHARTER_TAG_MIN, FACTION_CRESTS, MESSAGE_MAX_CHARS,
  type Assembly, type FactionCrest, type FactionDossier,
} from '@atg/shared';
import { useAppState } from '../state.tsx';
import { ResourceIcon } from '../components/InventoryVisuals.js';
import { count, date, labelOf, useCouncil, useFeed } from './orders.js';
import { Banner, Delayed, Empty, Heading, Picker, Seal, Waiting } from './Pieces.js';
import { Roster } from './Roster.js';

type Seat = Assembly['seats'][number];

function CharterText({ value, update }: { value: string; update: (value: string) => void }) {
  return (
    <label className="dip-field">
      <span>Public charter</span>
      <textarea value={value} onChange={(e) => update(e.target.value)}
        rows={4} maxLength={MESSAGE_MAX_CHARS} placeholder="What do those who fly your banner promise?" />
      <small>Anyone who sees a member world can read this. Terms are promises between players. · {value.length}/{MESSAGE_MAX_CHARS}</small>
    </label>
  );
}

function NewCharter({ seats, onCreate }: { seats: Seat[]; onCreate: (id: string) => void }) {
  const { issue, bodyId, busy } = useCouncil();
  const [picked, setPicked] = useState(bodyId);
  const seat = seats.find((s) => s.id === picked) ?? seats[0];
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [crest, setCrest] = useState<FactionCrest>(FACTION_CRESTS[0]);
  const [charter, setCharter] = useState('');
  const valid = name.trim().length >= CHARTER_NAME_MIN && tag.length >= CHARTER_TAG_MIN && /^[A-Z0-9]+$/.test(tag);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!seat || !valid) return;
    const result = await issue({ kind: 'found', seatId: seat.id, charter: { name, tag, crest, charter } },
      'Charter drafted. Invite your founding members.');
    if (result?.id) onCreate(result.id);
  }
  return (
    <section className="dip-sheet">
      <header className="dip-art dip-art--banner">
        <Seal crest={crest} size={66} />
        <div>
          <span className="dip-eyebrow">{tag || 'Founding charter'}</span>
          <h2>{name.trim() || 'Raise a banner'}</h2>
          <p>Draft now. Ratify after {CHARTER_FOUNDERS} signatures.</p>
        </div>
      </header>
      <form className="dip-form" onSubmit={(event) => void submit(event)}>
        <Picker label="Headquarters" value={seat?.id ?? ''} items={seats.map((s) =>
          ({ id: s.id, name: `${s.name} · ${count(s.cells)} T fuel cells available` }))}
          onChange={setPicked} />
        <div className="dip-fields dip-fields--name">
          <label className="dip-field">
            <span>Faction name</span>
            <input autoComplete="off" placeholder="Faction name" value={name}
              onChange={(e) => setName(e.target.value)} minLength={CHARTER_NAME_MIN}
              maxLength={CHARTER_NAME_MAX} required />
            <small>{CHARTER_NAME_MIN}–{CHARTER_NAME_MAX} characters</small>
          </label>
          <label className="dip-field">
            <span>Insignia</span>
            <input autoComplete="off" placeholder="TAG" value={tag} required
              onChange={(e) => setTag(e.target.value.toUpperCase())}
              minLength={CHARTER_TAG_MIN} maxLength={CHARTER_TAG_MAX} pattern="[A-Z0-9]+" />
            <small>{CHARTER_TAG_MIN}–{CHARTER_TAG_MAX} letters A–Z or digits</small>
          </label>
        </div>
        <fieldset className="dip-seals">
          <legend>Choose a crest</legend>
          <div>
            {FACTION_CRESTS.map((choice) => (
              <label key={choice} data-active={choice === crest || undefined}>
                <input type="radio" name="crest" checked={choice === crest} value={choice}
                  onChange={() => setCrest(choice)} />
                <Seal crest={choice} size={33} />
                <span>{labelOf(choice)}</span>
                {choice === crest && <Check size={14} aria-hidden />}
              </label>
            ))}
          </div>
        </fieldset>
        <CharterText value={charter} update={setCharter} />
        <p>A draft costs nothing. Ratification spends <strong>{CHARTER_CELLS} T of fuel cells</strong> at this
          headquarters. Choose carefully. The name, insignia and crest cannot be changed after founding.</p>
        <div className="dip-actions">
          <button type="submit" className="dip-button" data-tone="primary"
            disabled={!valid || !seat || busy}>
            <PenLine size={16} aria-hidden /> Create draft
          </button>
        </div>
      </form>
    </section>
  );
}

function Founding({ group, seat }: { group: FactionDossier; seat?: Seat }) {
  const { issue, busy } = useCouncil();
  const signed = group.roster.filter((p) => p.role === 'owner' || p.role === 'founder').length;
  const owner = group.role === 'owner';
  const need = Math.max(0, CHARTER_FOUNDERS - signed);
  const reason = !seat ? 'Restore an active headquarters at the founding seat or cancel this draft.' :
    seat.cells < CHARTER_CELLS ? `Deliver ${count(CHARTER_CELLS - seat.cells)} T more fuel cells at ${seat.name}.` :
    need > 0 ? `Waiting for ${need} more signature${need > 1 ? 's' : ''}.` : null;
  return (
    <section className="dip-founding dip-stack">
      <div className="dip-receipt">
        <span className="dip-line"><Users aria-hidden size={16} /> {signed}/{CHARTER_FOUNDERS} signatures</span>
        {owner && <span className="dip-line"><ResourceIcon resource="fuel_cells" size={23} />
          {seat ? count(seat.cells) : '—'}/{CHARTER_CELLS} T</span>}
      </div>
      <div className="dip-progress" aria-hidden>
        {Array.from({ length: CHARTER_FOUNDERS }, (_item, i) =>
          <span key={i} data-done={i < signed || undefined} />)}
      </div>
      {owner ? <>
        <p>{reason ?? 'Ready to ratify. The payment and all founding signatures will be verified together.'}</p>
        <div className="dip-actions">
          <button type="button" className="dip-button" data-tone="gold" disabled={busy || !!reason}
            onClick={() => void issue({ kind: 'faction', id: group.id, action: 'ratify' },
              `${group.name} is founded. Your faction channel is open.`, {
                title: 'Ratify this charter?',
                detail: `Spend ${CHARTER_CELLS} T of fuel cells at ${group.seatName} and unite ${signed} founders. Your banner becomes permanent. You remain its owner and cannot resign.`,
                type: group.name, accept: 'Ratify charter',
              })}>
            <BadgeCheck size={16} aria-hidden /> Ratify charter
          </button>
          <button type="button" className="dip-button" data-tone="danger" disabled={busy}
            onClick={() => void issue({ kind: 'faction', id: group.id, action: 'cancel' },
              'Draft cancelled. The founding seats are free.', {
                title: 'Cancel the founding draft?', detail: 'All signatures and invitations for this draft will be erased.',
                accept: 'Cancel draft', type: group.name, danger: true,
              })}>Cancel draft</button>
        </div>
      </> : <p>Your signature counts toward the quorum. The proposer pays and ratifies at headquarters.</p>}
    </section>
  );
}

function Invitation({ group, blocked }: { group: FactionDossier; blocked: boolean }) {
  const { issue, busy } = useCouncil();
  return (
    <section className="dip-stack">
      <p>{blocked ? 'You already hold a charter or a draft. Only free Sovereigns can accept.' :
        group.mintedAt ? 'Joining makes you a member and opens the faction channel.' :
          'Signing gives your consent to become a founder when the owner ratifies. You can withdraw before ratification.'}</p>
      <div className="dip-actions">
        <button type="button" className="dip-button" data-tone="gold" disabled={busy || blocked}
          onClick={() => void issue({ kind: 'faction', id: group.id, action: 'accept', phase: group.mintedAt ? 'active':'draft' },
            group.mintedAt ? 'You joined the faction.' : 'Founding signature recorded.', {
              title: group.mintedAt ? 'Join this faction?' : 'Sign the charter?',
              detail: `Your worlds will display the ${group.tag} insignia once you are a member. Faction peers count as allies unless blocked or at war.`,
              accept: group.mintedAt ? 'Join faction' : 'Sign charter',
            })}>
          <BadgeCheck size={16} aria-hidden /> {group.mintedAt ? 'Join faction' : 'Sign charter'}
        </button>
        <button type="button" className="dip-button" disabled={busy}
          onClick={() => void issue({ kind: 'faction', id: group.id, action: 'decline' },
            'Invitation declined.')}>Decline</button>
      </div>
    </section>
  );
}

function Dossier({ group, data }: { group: FactionDossier; data: Assembly }) {
  const { issue, navigate, busy } = useCouncil();
  const [editing, setEditing] = useState(false);
  const [copy, setCopy] = useState(group.charter);
  const invitation = group.role === 'invited';
  const owner = group.role === 'owner';
  const blocked = data.factions.some((f) => f.role === 'owner' || f.role === 'member' || f.role === 'moderator');
  async function apply(e: FormEvent) {
    e.preventDefault();
    if (await issue({ kind: 'charter', id: group.id, text: copy }, 'Public charter updated.')) setEditing(false);
  }

  return (
    <section className="dip-sheet">
      <header className="dip-art dip-art--banner">
        <Seal crest={group.crest} size={66} />
        <div>
          <span className="dip-eyebrow">{group.tag} · {invitation ? 'Invitation' : labelOf(group.role)}</span>
          <h2>{group.name}</h2>
          <p>{group.mintedAt ? `Founded ${date(group.mintedAt)}` : 'Proposed'} by {group.ownerName}
            {group.seatName ? ` · ${group.seatName}` : ''}</p>
        </div>
      </header>
      <div className="dip-form">
        {editing ? (
          <form className="dip-stack" onSubmit={(e) => void apply(e)}>
            <CharterText value={copy} update={setCopy} />
            <div className="dip-actions">
              <button type="submit" className="dip-button" data-tone="primary"
                disabled={busy || copy === group.charter}>Publish changes</button>
              <button type="button" className="dip-button" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </form>
        ) : (
          <section className="dip-stack">
            <h3 className="dip-eyebrow"><ScrollText size={15} aria-hidden /> Public charter</h3>
            <p className="dip-charter-copy" dir="auto">{group.charter || 'No written terms.'}</p>
            <div className="dip-actions">
              {group.roomId && <button className="dip-button" data-tone="primary" type="button"
                onClick={() => navigate('tables', { tableId: group.roomId! })}>
                <MessageCircle size={16} aria-hidden /> Faction channel
              </button>}
              {owner && group.mintedAt && <button className="dip-button" type="button"
                onClick={() => { setCopy(group.charter); setEditing(true); }}>
                <PenLine size={15} aria-hidden /> Edit charter
              </button>}
            </div>
          </section>
        )}
        {invitation ? <Invitation group={group} blocked={blocked} /> : <>
          {!group.mintedAt && <Founding group={group} seat={data.seats.find((s) => s.id === group.seatId)} />}
          <Roster group={group} />
          {!owner && (
            <div className="dip-actions">
              <button type="button" className="dip-button" data-tone="danger" disabled={busy}
                onClick={() => void issue({ kind: 'faction', id: group.id, action: 'leave', phase: group.mintedAt ? 'active':'draft' },
                  group.mintedAt ? 'You left the faction.' : 'Signature withdrawn.', {
                    title: group.mintedAt ? 'Leave the faction?' : 'Withdraw your signature?',
                    detail: group.mintedAt
                      ? `You will lose access to the channel and faction privileges immediately. The retired banner remains for ${BANNER_GRACE_HOURS} hours. Allied garrisons can be impounded.`
                      : 'Your consent will no longer count toward the quorum. Rejoining needs a new invitation.',
                    type: group.name, danger: true,
                    accept: group.mintedAt ? 'Leave faction' : 'Withdraw signature',
                  })}>{group.mintedAt ? 'Leave faction' : 'Withdraw signature'}</button>
            </div>
          )}
        </>}
      </div>
    </section>
  );
}

export function Charters() {
  const { bodyId, navigate, channels } = useCouncil();
  const { me, setView } = useAppState();
  const { data, error, retry } = useFeed<Assembly>('/diplomacy/assembly');
  const [picked, setPicked] = useState<string>();
  if (!data) return <Waiting error={error} retry={retry} label="Gathering the assembly" />;
  const own = data.factions.find((f) => f.role === 'owner' || f.role === 'moderator' || f.role === 'member');
  const group = !own && picked === 'create' ? undefined :
    data.factions.find((f) => f.id === picked) ?? own ?? data.factions[0];
  const site = me?.planets.find((p) => p.id === bodyId) ?? me?.planets[0];
  return (
    <>
      <aside className="comms-rail dip-stack" aria-label="Your charters">
        <Heading icon={Flag} note="Membership and invitations">Factions</Heading>
        <Delayed error={error} retry={retry} />
        {data.banner?.retiredUntil && <Banner banner={data.banner} />}
        {!own && (data.seats.length > 0 || data.factions.length > 0) && (
          <button className="dip-button" aria-pressed={!group} type="button" data-tone="primary"
            onClick={() => setPicked('create')}>
            <BookOpen size={16} aria-hidden /> {data.seats.length ? 'Draft a charter' : 'Founding requirements'}
          </button>
        )}
        {!own && !data.seats.length && !data.factions.length && (
          <section className="dip-stack">
            <h3 className="dip-eyebrow"><BookOpen size={16} aria-hidden /> Founding requirements</h3>
            <div className="dip-list">
              <div className="dip-receipt"><span>Active headquarters</span><strong>0</strong></div>
              <div className="dip-receipt"><span>Direct contacts</span>
                <strong>{channels.length} / {CHARTER_FOUNDERS - 1}</strong></div>
              <div className="dip-receipt"><span>Fuel cells required</span><strong>{CHARTER_CELLS} T</strong></div>
            </div>
          </section>
        )}
        <div className="dip-list">
          {data.factions.map((f) => (
            <button type="button" key={f.id} className="dip-row" aria-pressed={group?.id === f.id}
              onClick={() => setPicked(f.id)}>
              <Seal crest={f.crest} size={31} />
              <span className="dip-contact">
                <strong>{f.name}</strong>
                <span data-state={f.role}>{f.tag} · {labelOf(f.role)}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="dip-note">
          {own ? 'Factions share a private channel. Members count as allies wherever the host permits.' :
            `At least ${CHARTER_FOUNDERS} founders sign, including the owner. Inviting them requires direct channels.`}
        </p>
        <button className="dip-button" type="button" onClick={() => navigate('signals')}>
          <Users size={15} aria-hidden /> View contacts
        </button>
      </aside>

      {group ? <Dossier group={group} data={data} key={group.id} /> : data.seats.length ?
        <NewCharter seats={data.seats} onCreate={setPicked} /> :
        <section className="dip-sheet">
          <header className="dip-art dip-art--large">
            <span className="dip-eyebrow">The assembly</span>
            <h2>A flag of your own</h2>
            <p>Gather founders, write your charter and raise a banner over your worlds.</p>
          </header>
          <Empty icon={Landmark} title="Establish a headquarters" action={site ? 'Visit your colony' : 'Find a world'}
            onAction={() => setView(site ? { kind: 'planet', planetId: site.id } : { kind: 'galaxy' })}>
            Find a world whose tech tree includes a faction HQ. With Diplomatic governance,
            unlock the market, diplomatic district and faction HQ. Build the headquarters,
            then bring {CHARTER_CELLS} T of fuel cells there for ratification.
          </Empty>
        </section>}
    </>
  );
}
