# Signal service · O1 / O3 / O6

## 1. Receiver

From any authenticated main station, a TV key opens a retractable
television in the cockpit. Leave the game running. Let the player hide
the set quickly, return to the same selection, open it again, pause
bulletins, move backward and forward, and read the complete story.
Never start a broadcast over the player's actions. Give the keyboard
and pointer equivalent controls. The receiver has its own styling but
obeys the common CRT preference, motion preference and mixer.

## 2. Presenters

Commission three original newsreaders, one per People in the game
(Human, Forged and Vess). Each has a stable on-air name, species, clothes
and studio. Use generated art with multiple matched poses in a GIF-like
loop, including speaking, breathing, blinking, eye or mechanical lamp
changes and quiet poses. Keep the receiver bezel, glass and captions
physically separate from the people. Preserve a clear portrait when
animation is disabled. Change presenters with the receiver. Voice, if
present, never substitutes for the full text.

## 3. Editorial policy

The player asked for stories about new colonies, the appointment of
governors, changes of government and faction, changes to gate tolls
and upcoming or actual openings. These are examples of events. Each
name and statement must come from the game. Use only a recorded people
or occupation. A founding player is not necessarily a colony's species.
Never invent a ruler, election, date, free crossing, system, or species
for an unknown population. Use story time, simulation clock and real
gate phase so an old estimate never presents itself as a current opening.
Show resource and price in the units the player pays. Recognize revisions
and withdrawals. Keep alerts distinct from atmospheric studio transitions.

## 4. The Silence

Keep the spatial and diplomatic information boundary intact. A live
news service can cover the known universe of the observer. It cannot
announce unknown planets, their existence, unexplored destinations or
secret contacts. The server filters each story. Use actual rights, live
visibility and the lowest disclosure sufficient for each story. Internal
government, a named official and any sensitive founding detail require
authority at the level of that fact. Never send hidden content for local
masking, private coordinates, internal inventories, unshared scans,
permit lists or private communications. Do not mix viewers' histories.
If access lapses, remove unavailable information on the next reading.
During signal loss or silence give a truthful station message.

## 5. Transmission

Use a distinct channel ident, local time or date, presenter name and
compact headline with a news caption. Legible text has priority over
animated glass. Keep long names readable. Use the universal audio
controls and a local mute for the set. Stop video timers and sound when
the set is closed or its viewer signs out. Do not restart the same item
because the server was polled or the map redrawn. Pausing an item
continues to respect authorization changes.

## 6. Proof

Exercise different observers on the same development network, including
an uninformed observer, a participant and a former viewer. Check event
chronology and freshness under acceleration. Play from the home screen
with keyboard and pointer, tune to all three presenters, pause, replay,
close, reconnect and revisit after a real event. Inspect motion, clipping,
quiet mode, focus, sound, older headlines, names and the empty state.
The receiver must stay off unless the player opens it.

## 7. Relay desk and service contract

Relay is a news service in the authenticated console. Tune channel 1 for
Elias Venn (Human), 2 for Sable Nine (Forged), 3 for Iri Vaal (Vess).
These are the identities of the original studio presenters, never
names assigned to governors. Each host reads the same authorized
edition. Keep the chosen channel and local quiet setting for this
viewer. Do not retain stories or play an audio source on disk for this
viewer. Show each complete text on request, including in reduced motion
and without any audio device. Each presenter speaks a short station
ident on tuning (AUDIO_PLAN §11). Bulletins stay as complete text, with a
tuning signal and a mechanical local mute.

### 7.1 Live read

Authenticated `GET /news` returns the server reading time, time scale
and at most 32 authorized items in reverse event order, with an opaque
story id as a stable tiebreaker. An item has a real event time, kind and
only its required display fields. The endpoint must not be cached.
Filter before limiting. Use one read-only repeatable snapshot of the
same sight footprint as the chart, including current permitted shares.
No historical intelligence or paid reports can confer access.

* Entry into service of a settlement is the completed expedition, with
  the current founder and foundation time both matching the story.
  Starting a reservation is insufficient. Neither the race of the
  Sovereign nor that of one passenger describes a population.
  The bulletin also names the peoples of the settlers who landed. This mix
  is written with the event, in the founding transaction, and is never read
  again from the world: births, deaths, departures and conquest leave the
  report unchanged. The settlers are the residents that the founding put on
  the world: the passengers of a colony ship, those of every transport that
  founds a chartered world, or those who move to a commissioned artificial
  world. Crew, founder and governor do not count. One people is named.
  Several are listed from the largest, and two equal groups follow the order
  Human, Forged, Vess. The item carries the ordered names only, never a
  count or a share. A report written before this mix was recorded keeps its
  former text: nothing is guessed. The people add no right of access: who
  receives the report does not change.
* Permanent governors appointed from a colony ship and by a local
  order are internal to the owner. Name the recorded people and role.
  The item also carries the gender and the face number of the governor in
  service, read from the character, and the screen shows the portrait
  beside the text. French agrees with the gender.
  Omit a governor whose service has ended, and any predecessor's cabinet.
* Only ratified charters go on air. Admission requires current active
  membership or a currently visible world flying this active banner.
  The public bulletin gives the charter name and insignia. Drafts,
  signatories and a retired identity alone cannot provide access.
* Both ends of a gate must be presently visible and occupied. Link
  construction and toll orders identify the recorded controller only
  while still sovereign at an end. The other end can be named without
  claiming its present owner built the gate. Retire a construction
  estimate on activation. If the date passes before the worker confirms,
  describe commissioning as pending. Report only the latest material
  toll revision per route. Distinguish new, adjusted, restored and waived
  tolls, with resource and base price where applicable. A posted price is
  not a personal quote, access permit or statement about a player's
  exemption. Suppress repeated equivalent amounts and superseded terms.
* A news write belongs to the transaction earning the event. Abort or
  refuse without a visible trace. Never reconstruct old events by guessing
  from an existing building, an NPC, the current flag or a deadline.

### 7.2 Tuning and accessibility

The TV key or N opens the receiver. Give it three tactile news
presets, the only channel selector on the set, a
visible tuned-channel indicator, previous, next, pause, replay, complete
copy, local sound and close controls. Escape returns focus to the TV key.
Do not steal typed shortcuts. Leave game navigation active elsewhere.
Stop effects, clock and reads on close. A refresh should replace the
visible edition promptly even when paused. Discard old responses on
close, loss of access and session change. Never leave revoked news on
screen as a network-error fallback. No backfill on a dark channel.

### 7.3 Identical appointments, timing and selection

Two officials of the same role and people are independent appointments.
Bind an announcement to its actual councillor internally. Remove it from
broadcast as soon as the person leaves office, including when another
matching person stays. Never expose a councillor identifier. Suppress
any legacy appointment whose subject cannot be established.

Collect the live edition inside one snapshot after acquiring a connection.
Return server time at dispatch. A wait for the connection cannot extend
an ETA. Preserve millisecond precision for timestamps in the wire format.
Allow previous and next to traverse the complete current set in displayed
order, also in pause. Keep the fair interleaving policy for automatic play.

### 7.4. The destination of each preset

Each of the three keys has a visible number and the name of its presenter.
Give the selected station a physical light and a pressed state. Keep
keyboard activation: digits 1 to 3, left and right arrows. Leave the
speaker and world names intact. The set carries news only: trading has its
own station (BOURSE §9).
