/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.108 | docs/BACKLOG.md#O3-5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { tellCouncil } from './councilNotice.js';
import { askCouncil } from './councilDecision.js';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useState, type FormEvent } from 'react';
import { Anchor, Ban, Flag, KeyRound, Orbit, ShieldCheck, Swords, UsersRound } from 'lucide-react';
import type { AccessDossier, Hostility } from '@atg/shared';
import { useAppState } from '../state.tsx';
import { useCouncil, useFeed, whileOffered } from './orders.js';
import { Banner, Delayed, Empty, Heading, Picker, Switch, Waiting } from './Pieces.js';
import { Facilities, Gates } from './Facilities.js';

type Candidate = AccessDossier['candidates'][number];

type Legends = (typeof diplomacyLabels)['en'];
function standing(guest: Candidate, legends: Legends) {
  if (guest.banned) return legends.blacklisted;
  if (guest.hostile) return legends.atWar;
  if (guest.affiliated) return legends.factionAlly;
  if (guest.ally) return legends.localAlly;
  return legends.visitor;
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
    }, tellCouncil('accessSaved', guest.name, world.name),
    banned ? {
      ask: askCouncil('blacklist', guest.name, world.name), danger: true,
    } : revoking ? {
      ask: askCouncil('revokeRights', guest.name, world.name), danger: true,
    } : undefined);
  }
  return (
    <form className="dip-stack dip-block" onSubmit={submit}>
      <div className="dip-receipt">
        <h3>{guest.name}</h3>
        <span className="dip-line">
          {guest.banner && <Banner compact banner={guest.banner} />}
          <span className="dip-tag" data-state={guest.hostile || guest.banned ? 'blocked' : undefined}>
            {standing(guest, legends)}
          </span>
        </span>
      </div>
      {guest.hostile && <p className="dip-warning">
        {legends.warSuspendsAllGrantsAny}
      </p>}
      <Switch label={legends.localAlly} checked={ally} onChange={setAlly} disabled={banned}
        detail={guest.affiliated
          ? legends.allyByFaction
          : legends.allyByPermit} />
      <Switch label={legends.combatLanding} checked={combat} onChange={setCombat} disabled={banned}
        detail={world.sanctuary
          ? legends.combatSanctuary
          : legends.combatOrdinary} />
      <Switch label={legends.blacklistVisitor} checked={banned} onChange={(checked) => {
        setBanned(checked);
        if (checked) {
          setAlly(false);
          setCombat(false);
        }
      }} detail={legends.blacklistDetail} />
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
    <Empty icon={UsersRound} title={legends.noKnownVisitors} action={legends.findContacts} onAction={() => navigate('signals')}>
      {legends.hailASovereignOrReceive}
    </Empty>
  );
  return (
    <>
      <p>{legends.thesePermitsApplyOnlyTo} {world.name}{legends.aFactionTieAlsoCounts}</p>
      <Picker label={legends.visitor} items={people} value={guest.id} onChange={setChoice} />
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
              <span>{standing(candidate, legends)}</span>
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
            void issue({ ...terms, action: 'propose' }, tellCouncil('peaceOffered', war.name), {
              ask: askCouncil('offerPeace', war.name),
            }, whileOffered<Hostility[]>('/diplomacy/hostilities', (wars) =>
              wars.some((w) => w.id === war.id && w.proposal === 'mine')))}>
            <Flag size={15} aria-hidden /> {legends.offerPeace}
          </button>
        ) : <>
          {war.proposal === 'theirs' && (
            <button type="button" className="dip-button" data-tone="primary" disabled={busy} onClick={() =>
              void issue({ ...terms, action: 'accept' }, tellCouncil('peaceMade', war.name), {
                ask: askCouncil('makePeace', war.name),
              })}>
              <Flag size={15} aria-hidden /> {legends.acceptPeace}
            </button>
          )}
          <button type="button" className="dip-button" disabled={busy} onClick={() =>
            void issue({ ...terms, action: 'refuse' }, tellCouncil('peaceClosed'))}>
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
        <Picker label={legends.directContact} value={guest?.id ?? ''} items={contacts} onChange={setChoice}
          placeholder={contacts.length ? legends.selectAContact : legends.noEligibleContacts} />
        <div className="dip-actions">
          <button type="button" className="dip-button" data-tone="danger" disabled={!guest || busy}
            onClick={() => guest && void issue({ kind: 'hostility', peerId: guest.id, action: 'war' },
              tellCouncil('warDeclared', guest.name), {
                ask: askCouncil('declareWar', guest.name), type: guest.name, danger: true,
              })}>
            <Swords size={15} aria-hidden /> {legends.declareWar}
          </button>
        </div>
      </div>
    </>
  );
}

const sections = [
  { id: 'visitors', Icon: UsersRound },
  { id: 'facilities', Icon: Anchor },
  { id: 'gates', Icon: Orbit },
  { id: 'wars', Icon: Swords },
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
        <Heading icon={KeyRound} note={legends.chooseColonyThenRule}>{legends.access}</Heading>
        <Picker label={legends.colony} value={id ?? ''} onChange={setPicked} items={worlds}
          placeholder={legends.noColonies} disabled={section === 'wars'} />
        <div className="dip-list" role="group" aria-label={legends.policy}>
          {sections.map(({ id: key, Icon }) => (
            <button type="button" key={key} className="dip-row" aria-pressed={key === section}
              disabled={!id && key !== 'wars'} onClick={() => setSection(key)}>
              <span className="dip-line"><Icon size={16} aria-hidden /> {legends.sections[key]}</span>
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
          </> : <Waiting retry={war.retry} error={war.error} label={legends.checkingTreaties} />}
        </section>
      ) : !id ? <Empty icon={KeyRound} title={legends.noColonyInYourCare}>
        {legends.acquireAWorldToSet}
      </Empty> : !world ? (
        <Waiting error={access.error} retry={access.retry} label={legends.readingPolicy} />
      ) : (
        <section className="dip-sheet dip-stack" key={world.id + section} aria-label={legends.sections[section]}>
          <Delayed error={access.error} retry={access.retry} />
          <Heading icon={current.Icon} note={world.name}>{legends.sections[section]}</Heading>
          {section === 'visitors' ? <Visitors world={world} /> :
            section === 'facilities' ? <Facilities world={world} /> : <Gates world={world} />}
        </section>
      )}
    </>
  );
}
