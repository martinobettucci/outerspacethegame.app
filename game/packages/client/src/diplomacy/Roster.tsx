/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { tellCouncil, type CouncilNotice } from './councilNotice.js';
import { askCouncil } from './councilDecision.js';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useState, type FormEvent } from 'react';
import { BadgeCheck, Ban, Crown, Shield, UserPlus, Users } from 'lucide-react';
import { BANNER_GRACE_HOURS, type FactionAction, type FactionDossier } from '@atg/shared';
import { useCouncil, type Decision } from './orders.js';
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

  function action(kind: FactionAction, caption: string, success: CouncilNotice, confirm?: Decision) {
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
          <span>{legends.roles[person.role]}</span>
        </span>
      </div>
      {canModerate && (
        <div className="dip-actions">
          {person.role === 'founder' &&
            action('withdraw', legends.removeFounder, tellCouncil('signatureRemoved'), {
              ask: askCouncil('removeFounder', person.name), danger: true,
            })}
          {person.role === 'invited' && action('withdraw', legends.withdraw, tellCouncil('invitationWithdrawn'))}
          {person.role === 'banned' &&
            action('pardon', legends.liftBan, tellCouncil('banLifted'))}
          {owner && person.role === 'member' && action('promote', legends.promote, tellCouncil('promoted'), {
            ask: askCouncil('promote', person.name),
          })}
          {owner && person.role === 'moderator' && action('demote', legends.demote, tellCouncil('demoted'), {
            ask: askCouncil('demote', person.name),
          })}
          {ban && action('ban', legends.ban, tellCouncil('excluded'), {
            ask: askCouncil('ban', person.name), type: person.name, danger: true,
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
      tellCouncil('invitationSent', recipient.withName))) setPicked('');
  }
  return (
    <section className="dip-stack">
      <h3 className="dip-eyebrow"><Users size={15} aria-hidden />
        {group.mintedAt ? legends.members : legends.founders} · {active.length}
      </h3>
      {managing && (available.length > 0 ? (
        <form className="dip-inline" onSubmit={(event) => void invite(event)}>
          <Picker label={group.mintedAt ? legends.inviteMember : legends.inviteFounder}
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
