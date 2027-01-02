/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/MANUAL_PLAN.md §10.192 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @spec docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O3-5 | docs/GAME_BOOK.md §9/14/19 | docs/DIPLOMACY.md §4 | docs/MANUAL_PLAN.md §5, §10.87 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
/** These labels describe visible rules only. No account or map lookups. */
export const diplomacyEn = {
  title: 'Comms & diplomacy',
  lead: 'Hail a visible inhabited world or a ship you can see. You can also hail the author of a market announcement. One hail at a time per captain: the button returns once they answer or dismiss it. A reply brings a copy into the channel. A faction hail through a member’s world goes to the founder. The antenna in the command bar shows hails and charter invitations.',
  signals: 'In Comms, open Signals. Ping back to start a private channel, or dismiss the hail. Only a reply establishes contact. The same pair can keep talking even at war.',
  typing: 'Use Enter to send and Shift + Enter for a new line. Drafts stay with their conversation while you switch tabs. Leaving Comms clears them.',
  tableTitle: 'Mediation tables',
  tables: 'A Diplomatic world can host a named table. Invite direct contacts or receive a local visitor docked there. Only participants see messages. Joining never opens a private channel. The host can remove a guest or close the discussion.',
  neutral: 'Cargo and civil ships may land at a neutral port without a prior introduction. A local blacklist or war still bars them. Losing Diplomatic governance suspends the table. Selling the planet closes it.',
  factionTitle: 'Founding and joining',
  found: 'Open Factions and draft a charter at an active headquarters. Invite contacts and wait for each signature. The founder pays from the seat when ratifying. Star-fuel can replace missing fuel cells. A draft can be cancelled. A ratified name, insignia and crest are permanent.',
  members: 'If a draft is ratified while you review it, check the new terms and decide again. A signature and a membership have different consequences. The founder edits the charter and appoints moderators. Moderators may invite contacts and exclude or readmit ordinary members. Members can leave. The founder stays. A retired banner carries no rights. Only current members can read the faction channel in Tables.',
  chartTitle: 'Sharing a chart',
  charts: 'Use Older and Newer in the report archive to reach outstanding offers and delivered copies. Latest returns from deeper pages. In Charts, give a contact a live view of a planet or the reach of an active telescope. Each uses a standing grant slot. Revocation removes only borrowed knowledge. A chart gives no control over the world or its stock.',
  copies: 'A scan report records what you saw with your own deep sight. Sending a copy is permanent. A sale reveals the target, date, location and price first. The buyer needs an eligible ship docked at the stated port with the requested cargo, or with star-fuel for the missing part. Only payment releases the report. Either party can close a pending sale.',
  caveat: 'Paying for a report or passage is a trade. It ends starter protection for both parties. The daily receipt limit for young accounts still applies.',
  grantsTitle: 'Managing the allowance',
  grants: 'Each diplomatic district level and each extra diplomatic voice on a world increase your limits. A private gate pass also uses a standing slot. Losing capacity keeps earlier grants in place and blocks new ones until you have room. A diplomat at work on one of your worlds adds hails, as stated on the card. The Governance chapter explains who holds a voice on a world.',
  illustrate: 'Try a single world',
  preview: 'Change the district and voices to see the contribution to an otherwise unmodified account. Nothing is saved.',
  district: 'District level',
  voices: 'Diplomatic voices',
  hails: 'Hails',
  slots: 'Grant slots',
  accessTitle: 'Admission and services',
  access: 'Open Access and choose a colony. An individual local ally or a current faction peer can enter under Friends. Neighbours requires a direct flight from a nearby planet. A detour or gate crossing does not qualify. Across active ports, the most permissive rule and longest stay apply.',
  visit: 'Reserved berths hold the smallest docks first. If no dock is free for your hull size, you can wait in orbit. If the port has no dock large enough, try another port. A visitor returns to orbit when the stay expires and starts drawing fuel again. Every visiting combat ship needs explicit clearance at a sanctuary, even one that can land outside a port. That clearance leaves normal port limits in place and orbit exposed. A combat clearance that a host granted you shows on the world card as soon as you see the world.',
  facilities: 'The host chooses who may use the workshop and posts a price in Port services. A visitor signs for hull points before work begins. Allied parking needs permission on the world and a private warehouse that accepts guests and has room for that size. At the host’s dock, choose Store at this ally. On the chart, Guest parking on the world card lists the sizes that still have a place. A vehicle admitted by parking alone stays out of rooms closed to guests. The host’s buffer is reserved for the host. A guest’s ship stays hidden even if the room opens later. Hosts also choose whether to admit allied field units. The host supplies upkeep while the guest retains command.',
  guest: 'Storing a ship releases its crew. You can still retrieve your own parked or purchased hull after a loss of rights. Crew it in the guest warehouse first and buy the supplies they need in Port services. Storing needs an active spaceport on that world. Retrieval needs a free berth, except where the world has no spaceport left. Siege, escrow and refitting can delay departure.',
  gates: 'Choose Inspect gate at the yard or on a ship at either end. Each world supplies its share as work advances. A shared gate needs both shares finished. If either side abandons it, both orders end and each world recovers half of what it supplied. Wait for Passage online before crossing. Amber bars across a portal mean you lack clearance. A link beyond sight reveals no distant chart. The gate owner can issue named passes to contacts. A private crossing without passes admits only the endpoint owners. A pass never pays the toll. The travelling ship pays with the quoted cargo. If its hold is short, choose a type of fuel under the gate and read what stays in the tank. If the panel says Far world lost, the gate still opens but leaves you in open space near the ruins, with no gate back. Check fuel and provisions for the return. Settlers and personal craft cannot take this exit.',
  warTitle: 'War and peace',
  war: 'Use Access to declare war on a direct contact. Opening fire can also begin hostilities. War suspends trade, mutual grants and allied rights across both empires. A local blacklist affects only the selected colony. Allied field units can be impounded as soon as rights lapse.',
  peace: 'Offer peace in War and peace. The other Sovereign must accept. Further attacks can interrupt negotiations. Peace can restore earlier permissions, except where a local blacklist remains. The notice of an offer still waiting, a peace or a report to be paid, leaves once the other side answers.',
  exact: {
    messages: 'Recent messages per channel',
    lengths: 'Message or charter length',
    tableLength: 'Table name length',
    name: 'Faction name length',
    tag: 'Insignia length',
    founders: 'Founders including proposer',
    mint: 'Ratification in fuel cells',
    grace: 'Retired banner',
    window: 'Hail window',
    baseHails: 'Base hails per window',
    baseGrants: 'Base standing grants',
    diplomat: 'Best diplomat at work, at most, in hails',
    increment: 'Per level or extra voice',
    tier: 'Planet grant tier',
    deep: 'Scan copy tier',
    report: 'Scan offer price range',
    young: 'Receipt limit per UTC day',
    age: 'Receipt limit period',
    distance: 'Direct flight limit',
    docks: 'Reserve limit per group per port',
    defaultStay: 'Standard visitor stay',
    limits: 'Visitor stay range',
    wear: 'Landing wear of maximum hull',
    guestCrew: 'Crew by size',
    retrieval: 'Deployment by size',
    impound: 'Impound period',
  },
  units: {
    hours: 'game h', real: 'real h', days: 'real days', pcs: 'pc', tonnes: 'T',
    chars: 'characters', sizes: 'S / M / L',
  },
} as const;
