/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useState, type FormEvent } from 'react';
import { Anchor, Ban, Flag, KeyRound, Orbit, ShieldCheck, Swords, UsersRound } from 'lucide-react';
import type { AccessDossier, Hostility } from '@atg/shared';
import { useAppState } from '../state.tsx';
import { useCouncil, useFeed } from './orders.js';
import { Banner, Delayed, Empty, Heading, Picker, Switch, Waiting } from './Pieces.js';
import { Facilities, Gates } from './Facilities.js';

type Candidate = AccessDossier['candidates'][number];

function standing(guest: Candidate) {
  if (guest.banned) return 'Blacklisted';
  if (guest.hostile) return 'At war';
  if (guest.affiliated) return 'Faction ally';
  if (guest.ally) return 'Local ally';
  return 'Visitor';
}

function PermitEditor({ guest, world }: { guest: Candidate; world: AccessDossier }) {
  const legends = diplomacyLabels[usePanelLanguage()];
  const { busy, issue } = useCouncil();
  const [ally, setAlly] = useState(guest.ally);
  const [combat, setCombat] = useState(guest.combat);
  const [banned, setBanned] = useState(guest.banned);
  const changed = banned !== guest.banned || ally !== guest.ally || combat !== guest.combat;
  const revoking = (guest.affiliated || guest.ally) && !guest.banned && (banned || (!ally && !guest.affiliated));
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!changed) return;
    void issue({
      kind: 'access', bodyId: world.id,
      order: { kind: 'permit', guestId: guest.id, settings: { ally, combat, banned } },
    }, `Access for ${guest.name} updated on ${world.name}.`,
    banned ? {
      title: `Blacklist ${guest.name}?`,
      detail: `This clears individual permits on ${world.name}. New landings, trade, shared sight and guest services stop here. Field units will be impounded.`,
      accept: 'Blacklist visitor', danger: true,
    } : revoking ? {
      title: `Revoke allied rights for ${guest.name}?`,
      detail: `Any allied field units on ${world.name} will be impounded. Guest warehouse access ends. Existing chart grants are separate.`,
      accept: 'Revoke rights', danger: true,
    } : undefined);
  }
  return (
    <form className="dip-stack dip-block" onSubmit={submit}>
      <div className="dip-receipt">
        <h3>{guest.name}</h3>
        <span className="dip-line">
          {guest.banner && <Banner compact banner={guest.banner} />}
          <span className="dip-tag" data-state={guest.hostile || guest.banned ? 'blocked' : undefined}>
            {standing(guest)}
          </span>
        </span>
      </div>
      {guest.hostile && <p className="dip-warning">
        {legends.warSuspendsAllGrantsAny}
      </p>}
      <Switch label="Local ally" checked={ally} onChange={setAlly} disabled={banned}
        detail={guest.affiliated
          ? 'Your faction already grants allied status. An individual permit keeps it if they leave.'
          : 'Admit this contact under Friends and let them use the allied services you enable here.'} />
      <Switch label="Combat landing clearance" checked={combat} onChange={setCombat} disabled={banned}
        detail={world.sanctuary
          ? 'Sanctuary is active. Combat ships need this clearance in addition to the landing policy.'
          : 'Takes effect when Sanctuary is active. Port rules and available docks still apply.'} />
      <Switch label="Blacklist visitor" checked={banned} onChange={(checked) => {
        setBanned(checked);
        if (checked) {
          setAlly(false);
          setCombat(false);
        }
      }} detail="Override faction ties and all public policies here. This clears both individual permits." />
      <div className="dip-actions">
        <button type="submit" className="dip-button" data-tone={banned ? 'danger' : 'primary'}
          disabled={!changed || busy}>{legends.saveAccess}</button>
        {changed && <button type="button" className="dip-button" disabled={busy} onClick={() => {
          setAlly(guest.ally);
          setCombat(guest.combat);
          setBanned(guest.banned);
        }}>{legends.reset}</button>}
      </div>
    </form>
  );
}

function Visitors({ world }: { world: AccessDossier }) {
  const legends = diplomacyLabels[usePanelLanguage()];
  const { navigate, peerId } = useCouncil();
  const [choice, setChoice] = useState(peerId);
  const [filter, setFilter] = useState('');
  const people = world.candidates;
  const guest = people.find((p) => p.id === choice) ?? people[0];
  const visible = people.filter((p) => p.name.toLowerCase().includes(filter.trim().toLowerCase()));
  if (!guest) return (
    <Empty icon={UsersRound} title={legends.noKnownVisitors} action="Find contacts" onAction={() => navigate('signals')}>
      {legends.hailASovereignOrReceive}
    </Empty>
  );
  return (
    <>
      <p>{legends.thesePermitsApplyOnlyTo} {world.name}{legends.aFactionTieAlsoCounts}</p>
      <Picker label="Visitor" items={people} value={guest.id} onChange={setChoice} />
      <PermitEditor key={JSON.stringify(guest)} guest={guest} world={world} />
      <section className="dip-stack" aria-label={legends.allVisitors}>
        <div className="dip-receipt">
          <h3 className="dip-eyebrow"><ShieldCheck size={16} aria-hidden /> {legends.visitorRegistry}</h3>
          <span>{people.length} {legends.known}</span>
        </div>
        {people.length > 8 && (
          <input type="search" aria-label={legends.filterVisitors} placeholder={legends.filterVisitors} value={filter}
            onChange={(e) => setFilter(e.target.value)} />
        )}
        <div className="dip-list">
          {visible.map((candidate) => (
            <button type="button" key={candidate.id} className="dip-row"
              aria-pressed={candidate.id === guest.id} onClick={(event) => {
                setChoice(candidate.id);
                const sheet = event.currentTarget.closest('.dip-sheet');
                sheet?.querySelector('select')?.focus();
              }}>
              <span className="dip-line">
                {candidate.banned ? <Ban size={15} aria-hidden /> :
                  candidate.hostile && <Swords size={15} aria-hidden />}
                <strong>{candidate.name}</strong>
                {candidate.banner && <Banner compact banner={candidate.banner} />}
              </span>
              <span>{standing(candidate)}</span>
            </button>
          ))}
          {!visible.length && <p className="dip-note">{legends.noVisitorsMatchThisName}</p>}
        </div>
      </section>
    </>
  );
}

function PeaceTerms({ war }: { war: Hostility }) {
  const legends = diplomacyLabels[usePanelLanguage()];
  const { issue, busy } = useCouncil();
  const terms = { kind: 'hostility', peerId: war.id } as const;
  return (
    <article className="dip-block dip-stack">
      <div className="dip-receipt">
        <strong>{war.name}</strong>
        <span className="dip-tag" data-state="blocked">{legends.atWar}</span>
      </div>
      {war.proposal && <p>{war.proposal === 'mine' ? legends.yourPeaceOfferIsPending :
        `${war.name} ${legends.proposesPeacePreviousPermissionsCan}`}</p>}
      <div className="dip-actions">
        {!war.proposal ? (
          <button type="button" className="dip-button" disabled={busy} onClick={() =>
            void issue({ ...terms, action: 'propose' }, `Peace offered to ${war.name}.`, {
              title: `Offer peace to ${war.name}?`,
              detail: 'The other Sovereign can accept or refuse. New attacks cancel the proposal.',
              accept: 'Offer peace',
            })}>
            <Flag size={15} aria-hidden /> {legends.offerPeace}
          </button>
        ) : <>
          {war.proposal === 'theirs' && (
            <button type="button" className="dip-button" data-tone="primary" disabled={busy} onClick={() =>
              void issue({ ...terms, action: 'accept' }, `At peace with ${war.name}.`, {
                title: `Make peace with ${war.name}?`,
                detail: 'Grants and faction rights resume except on worlds with a local blacklist. Recall active attacks to avoid a new war.',
                accept: 'Accept peace',
              })}>
              <Flag size={15} aria-hidden /> {legends.acceptPeace}
            </button>
          )}
          <button type="button" className="dip-button" disabled={busy} onClick={() =>
            void issue({ ...terms, action: 'refuse' }, 'Peace offer closed. Hostilities continue.')}>
            {war.proposal === 'theirs' ? legends.refusePeace : legends.withdrawOffer}
          </button>
        </>}
      </div>
    </article>
  );
}

function Hostilities({ wars }: { wars: Hostility[] }) {
  const legends = diplomacyLabels[usePanelLanguage()];
  const { issue, busy, channels, peerId } = useCouncil();
  const contacts = channels.filter((c) => !wars.some((w) => w.id === c.withId))
    .map((c) => ({ id: c.withId, name: c.withName }));
  const [choice, setChoice] = useState(peerId);
  const guest = contacts.find((p) => p.id === choice);
  return (
    <>
      <header className="dip-art">
        <h2>{legends.warAndPeace}</h2>
        <p>{legends.theseDecisionsAffectEveryWorld}</p>
      </header>
      {wars.length ? (
        <section className="dip-stack" aria-label={legends.activeHostilities}>
          {wars.map((war) => <PeaceTerms key={war.id} war={war} />)}
        </section>
      ) : <p className="dip-note">{legends.youAreAtPeaceWith}</p>}
      <div className="dip-stack dip-block">
        <h3 className="dip-eyebrow"><Swords size={16} aria-hidden /> {legends.declareWar}</h3>
        <p>{legends.warSuspendsAlliedRightsLanding}</p>
        <Picker label="Direct contact" value={guest?.id ?? ''} items={contacts} onChange={setChoice}
          placeholder={contacts.length ? legends.selectAContact : legends.noEligibleContacts} />
        <div className="dip-actions">
          <button type="button" className="dip-button" data-tone="danger" disabled={!guest || busy}
            onClick={() => guest && void issue({ kind: 'hostility', peerId: guest.id, action: 'war' },
              `At war with ${guest.name}.`, {
                title: `Declare war on ${guest.name}?`,
                detail: 'Every world on both sides suspends visitor rights, trade and sharing. Allied field units will be impounded. No attack will launch automatically.',
                type: guest.name, danger: true, accept: 'Declare war',
              })}>
            <Swords size={15} aria-hidden /> {legends.declareWar}
          </button>
        </div>
      </div>
    </>
  );
}

const sections = [
  { id: 'visitors', label: 'Visitors', Icon: UsersRound },
  { id: 'facilities', label: 'Ports and services', Icon: Anchor },
  { id: 'gates', label: 'Gate passes', Icon: Orbit },
  { id: 'wars', label: 'War and peace', Icon: Swords },
] as const;

export function Access() {
  const legends = diplomacyLabels[usePanelLanguage()];
  const { me } = useAppState();
  const { bodyId } = useCouncil();
  const worlds = me?.planets ?? [];
  const [picked, setPicked] = useState(bodyId);
  const id = worlds.find((w) => w.id === picked)?.id ?? worlds[0]?.id;
  const [section, setSection] = useState<typeof sections[number]['id']>(id ? 'visitors' : 'wars');
  const access = useFeed<AccessDossier>(id && section !== 'wars' ? `/diplomacy/access/${id}` : null);
  const war = useFeed<Hostility[]>('/diplomacy/hostilities');
  const world = access.data;
  const current = sections.find((s) => s.id === section)!;
  return (
    <>
      <aside className="comms-rail dip-stack" aria-label={legends.accessControls}>
        <Heading icon={KeyRound} note="Choose a colony, then a rule.">{legends.access}</Heading>
        <Picker label="Colony" value={id ?? ''} onChange={setPicked} items={worlds}
          placeholder={legends.noColonies} disabled={section === 'wars'} />
        <div className="dip-list" role="group" aria-label={legends.policy}>
          {sections.map(({ id: key, label, Icon }) => (
            <button type="button" key={key} className="dip-row" aria-pressed={key === section}
              disabled={!id && key !== 'wars'} onClick={() => setSection(key)}>
              <span className="dip-line"><Icon size={16} aria-hidden /> {label}</span>
              {key === 'wars' && !!war.data?.length && <span className="dip-tag" data-state="blocked">
                {war.data.length}
              </span>}
            </button>
          ))}
        </div>
        <p className="dip-note">{section === 'wars' ? legends.peaceAndWarApplyTo :
          legends.whenAColonyChangesHands}</p>
      </aside>

      {section === 'wars' ? (
        <section className="dip-sheet dip-stack" aria-label={legends.warAndPeace} key="wars">
          {war.data ? <>
            <Delayed error={war.error} retry={war.retry} />
            <Hostilities wars={war.data} />
          </> : <Waiting retry={war.retry} error={war.error} label="Checking treaties" />}
        </section>
      ) : !id ? <Empty icon={KeyRound} title={legends.noColonyInYourCare}>
        {legends.acquireAWorldToSet}
      </Empty> : !world ? (
        <Waiting error={access.error} retry={access.retry} label="Reading local policy" />
      ) : (
        <section className="dip-sheet dip-stack" key={world.id + section} aria-label={current.label}>
          <Delayed error={access.error} retry={access.retry} />
          <Heading icon={current.Icon} note={world.name}>{current.label}</Heading>
          {section === 'visitors' ? <Visitors world={world} /> :
            section === 'facilities' ? <Facilities world={world} /> : <Gates world={world} />}
        </section>
      )}
    </>
  );
}
