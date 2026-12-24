/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useState, type FormEvent } from 'react';
import { BadgeCheck, Ban, Crown, Shield, UserPlus, Users } from 'lucide-react';
import { BANNER_GRACE_HOURS, type FactionAction, type FactionDossier } from '@atg/shared';
import { labelOf, useCouncil, type Decision } from './orders.js';
import { Picker } from './Pieces.js';

type Member = FactionDossier['roster'][number];

function MemberRow({ group, person }: { group: FactionDossier; person: Member }) {
  const legends = diplomacyLabels[usePanelLanguage()];
  const { busy, issue } = useCouncil();
  const owner = group.role === 'owner';
  const manages = owner || group.role === 'moderator';
  const canModerate = manages && !person.mine && person.role !== 'owner';
  const ban = canModerate && (person.role === 'member' || (owner && person.role === 'moderator'));
  const Icon = person.role === 'owner' ? Crown : person.role === 'moderator' ? Shield :
    person.role === 'banned' ? Ban : person.role === 'invited' ? UserPlus : BadgeCheck;

  function action(kind: FactionAction, caption: string, success: string, confirm?: Decision) {
    return (
      <button type="button" className="dip-button" disabled={busy}
        data-tone={confirm?.danger ? 'danger' : undefined}
        onClick={() => void issue({ kind: 'faction', id: group.id, target: person.id, action: kind },
          success, confirm)}>{caption}</button>
    );
  }
  return (
    <li className="dip-member" data-role={person.role}>
      <div className="dip-line">
        <Icon size={16} aria-hidden />
        <span className="dip-contact">
          <strong>{person.name}{person.mine && ` ${legends.youTitle}`}</strong>
          <span>{labelOf(person.role)}</span>
        </span>
      </div>
      {canModerate && (
        <div className="dip-actions">
          {person.role === 'founder' &&
            action('withdraw', 'Remove founder', 'Signature removed.', {
              title: 'Remove a founding signature?',
              detail: `${person.name} will no longer count toward the founding quorum.`,
              accept: 'Remove founder', danger: true,
            })}
          {person.role === 'invited' && action('withdraw', 'Withdraw', 'Invitation withdrawn.')}
          {person.role === 'banned' &&
            action('pardon', 'Lift ban', 'Ban lifted. They can accept a new invitation.')}
          {owner && person.role === 'member' && action('promote', 'Promote', 'Moderator appointed.', {
            title: `Make ${person.name} a moderator?`,
            detail: 'Moderators can invite contacts, withdraw invitations and manage member bans.',
            accept: 'Appoint moderator',
          })}
          {owner && person.role === 'moderator' && action('demote', 'Demote', 'Moderator returned to member.', {
            title: 'End moderator duties?',
            detail: `${person.name} remains a member and loses permission to manage the roster.`,
            accept: 'Demote',
          })}
          {ban && action('ban', 'Ban', 'Member excluded.', {
            title: 'Exclude this member?',
            detail: `${person.name} loses faction rights immediately. A retired banner remains visible for ${BANNER_GRACE_HOURS} hours. Allied garrisons can be impounded.`,
            accept: 'Ban member', type: person.name, danger: true,
          })}
        </div>
      )}
    </li>
  );
}

export function Roster({ group }: { group: FactionDossier }) {
  const legends = diplomacyLabels[usePanelLanguage()];
  const { channels, issue, busy, navigate } = useCouncil();
  const [picked, setPicked] = useState('');
  const available = channels.filter((c) => !group.roster.some((person) => person.id === c.withId));
  const recipient = available.find((c) => c.withId === picked);
  const managing = group.role === 'owner' || group.role === 'moderator';
  const active = group.roster.filter((p) => p.role !== 'banned' && p.role !== 'invited');
  const [query, setQuery] = useState('');
  const matching = group.roster.filter((p) =>
    [p.name, p.role].some((text) => text.toLowerCase().includes(query.toLowerCase().trim())));
  async function invite(e: FormEvent) {
    e.preventDefault();
    if (!recipient) return;
    if (await issue({ kind: 'faction', id: group.id, action: 'invite', target: recipient.withId },
      `Invitation sent to ${recipient.withName}.`)) setPicked('');
  }
  return (
    <section className="dip-stack">
      <h3 className="dip-eyebrow"><Users size={15} aria-hidden />
        {group.mintedAt ? legends.members : legends.founders} · {active.length}
      </h3>
      {managing && (available.length > 0 ? (
        <form className="dip-inline" onSubmit={(event) => void invite(event)}>
          <Picker label={group.mintedAt ? 'Invite a member' : 'Invite a founder'}
            items={available.map((c) => ({ id: c.withId, name: c.withName }))}
            value={recipient?.withId ?? ''} onChange={setPicked} placeholder={legends.chooseAContact} />
          <button type="submit" className="dip-button" data-tone="primary"
            disabled={busy || !recipient}><UserPlus size={15} aria-hidden /> {legends.invite}</button>
        </form>
      ) : (
        <div className="dip-receipt">
          <p>{legends.moreInvitationsNeedADirect}</p>
          <button type="button" className="dip-button" onClick={() => navigate('signals')}>{legends.signals}</button>
        </div>
      ))}
      {(group.roster.length > 8 || query) &&
        <input type="search" value={query} aria-label={legends.filterMembers}
          placeholder={legends.filterByNameOrRole} onChange={(e) => setQuery(e.target.value)} />}
      <ul className="dip-list">
        {matching.map((member) => <MemberRow key={member.id} group={group} person={member} />)}
      </ul>
      {!matching.length && <p className="dip-note">{legends.noMatchingMembers}</p>}
    </section>
  );
}
