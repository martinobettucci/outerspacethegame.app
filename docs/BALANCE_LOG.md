<!-- @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/BALANCE_LOG.md Round 92 -->
<!-- @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.233 | docs/MANUAL_PLAN.md §10.211 -->
<!-- @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 -->
<!-- @spec docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.205 -->
<!-- @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166 | docs/BALANCE_LOG.md Round 85 -->
<!-- @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/BALANCE_LOG.md Round 87 -->
<!-- @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/BALANCE_LOG.md Round 86 -->
<!-- @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 | docs/BALANCE_LOG.md Round 88 -->
<!-- @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 -->
<!-- @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/BALANCE_LOG.md Rounds 62, 84 -->
<!-- @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 -->
<!-- @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§29–30 | docs/DAT.md §14.166 | docs/BALANCE_LOG.md Rounds 80–82 -->
<!-- @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/BALANCE_LOG.md Rounds 71–73 -->
<!-- @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 -->
<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
<!-- @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/MANUAL_PLAN.md §10.139 -->
<!-- @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 -->
<!-- @spec docs/BACKLOG.md#O2-51 | docs/GAME_BOOK.md §12 -->
# BALANCE_LOG — simulated-campaign findings & applied patches

> Round-based log of the balancing loop: simulated long-run campaigns by
> archetype agents against `docs/DESIGN_GUIDE.md`, findings, and the patches
> applied. The guide always reflects the latest round.

---

## Round 1 — four archetype campaigns (2026-07-12)

Simulated 180-day campaigns: **Industrialist** (peaceful min-maxer),
**Corsair** (pirate/warlord), **Voyager** (free-to-play explorer/colonizer),
**Breaker** (adversarial exploit hunter). All did closed-form arithmetic
against guide v0.1 numbers.

### Convergent critical findings (multiple sims)

1. **Bootstrap deadlock (game-sealing).** Starter kit had no propulsion fuel;
   fuel is star-sourced; the harvest accessory was locked behind a T3
   Militarist foundry; probes inherited fueled-hull costs. Nobody's first
   flight could ever launch. → **PATCH 1–4.**
2. **Ranges below the isolation floor.** Best early range ~60–168 pc vs
   ≥300 pc spawn isolation: contact/trade mathematically impossible;
   time-to-first-trade target unmeetable. → **PATCH 5–8.**
3. **Population frozen at spawn.** `H = min(food, water, med)` with medicine
   unreachable early ⇒ growth = 0 forever; E_planet stuck at 0.36. → **PATCH
   9–11.**
4. **Fuel-cell chain off by ~30×.** Lithium-capped trace rates made cells
   0.18/day vs sinks in the thousands (stargate 12 yr, colony 30 yr). →
   **PATCH 12–15.**
5. **Tile arithmetic fails.** Needed ~10 buildings on 4–8 starter tiles, no
   demolition rule. → **PATCH 16–17.**
6. **Colonization gated & dominated.** T4 seed-mask (30%) + Militarist-only
   terraform core = ~87% of starters could never colonize; conquest strictly
   dominated colonizing (≈6:1 cheaper); conquest also contradicted landing
   rules (needs a dock the defender controls). → **PATCH 18–21.**

### Combat economy (Corsair)

7. Risk-free piracy ≈ **14× hauling ROI** (unarmed ships can't disengage;
   combat runs to destruction). → **PATCH 22 (disengage), 27 (containers ×3),
   30 (salvage cut).**
8. Crusader one-round alpha (784 ATK ≥ every unarmored HP pool). → **PATCH 23.**
9. Bee hull dead (ATK 3 solo, loses to one light turret). → **PATCH 24.**
10. Turrets ~11:1 outclassed by crusaders; turret costs/building HP undefined;
    hovering-ship targeting undefined. → **PATCH 25.**
11. Junk minefields free, permanent, anonymous, stackable; dead-gate exits
    100% intercept. → **PATCH 26.**
12. New-player farming (killing the starter's only hull) violated the 7-day
    retention hard requirement. → **PATCH 28.**

### Exploits (Breaker)

13. **NFT-extract = invulnerability/stasis toggle** (freeze before an attack
    or supernova, burn back after). → **PATCH 31.**
14. **NFT bridge = cross-account value teleporter** (starter-farm → pods →
    mint governor → wallet transfer → burn on main; de-facto RMT). →
    **PATCH 32.**
15. Pod pricing: stale-window arbitrage + scarce-resource near-free pods +
    median manipulation. → **PATCH 33.**
16. Sealed-auction shill bidding strictly optimal; hostile physical escrow
    (strandable refunds, storage-flooding, plunder-mid-auction). → **PATCH 34.**
17. Governor permanence launderable via friendly conquest; poisoned-governance
    planets sellable undisclosed. → **PATCH 35.**
18. Survival-extortion funnel (welcome, re-price food, starve, claim hull). →
    **PATCH 36.**
19. Aged-star assassination without counterplay. → **PATCH 37.**
20. Settler `ceil()` rounding nullified accident risk (cohorts of 19). →
    **PATCH 38.**

### Applied patches (now in DESIGN_GUIDE v0.2)

**Bootstrap & early game**
1. Starter kit: +150 u star-fuel (matched to nearest star), +1 Common pilot
   NPC, starting population 400 → **1 200** (u=0.6 ⇒ E_planet ≈ 0.95).
2. Probes: **fuel-free solar sail**, 10 pc/day, crewless (only crewless class),
   cost 15 ore + 10 silicon.
3. Harvest accessory: workshop recipe (20 steelL + 5 crystal + 5 gold) —
   **politics-free**; fuel economy never governance-gated.
4. All hull burn rates **÷4** (Cargo-S base range 60 → 240 pc).
5. Isolation floor 300 → **150 pc**; spawn guarantees: star ≤ 40 pc, ≥2
   uninhabited planets ≤ 60 pc, ≥1 active player in the 150–350 pc shell.
6. Telescope +150 → **+200 pc/level** (max 600 — always covers the shell).
7. Cargo-S/Civil-S survival 7 → **14 crew-days**.
8. (5)+(6) restore the <5-day first-contact/first-trade target.
9. Habitability `H = min(food, water) × (0.8 + 0.2·medSat)` — medicine boosts,
   never hard-gates; it still gates illness.
10. Growth r = 0.02 → **0.05**.
11. Trace mining 0.5 → **2 T/day**, flat (exempt from E).
12. Fuel cell recipe: **1 crystal + 1 silicon → 2 cells** (Nox ×2).
13. Crystal extractor 2/5/12 → **8/16/32 T/day**.
14. Generic industry throughput defined: **10/20/40 batches/day × E** by level.
15. Cell sinks rescaled: stargate 250 cells + 400 steelH + 100 crystals;
    artificial planet 8 000 cells + 15 000 steelH (+2 000 crystals, 10 cores).
16. Telescope & probe_pad were introduced as **tile-free infrastructure**;
    starter planets guarantee **≥8 tiles** + deposits {ore, carbon, hydrogen,
    climate crystal, lithium|gold}. **Superseded for telescope only by the
    owner decision of 2026-07-20:** telescope now consumes one tile and is
    unique per planet; `probe_pad` remains tile-free. The scope value itself
    (+200 pc/level) is unchanged.
17. **Demolish rule**: any building → 50% refund, tile freed, 6 h.
18. colony_program **T4 → T3 and never seed-masked**; terraform core minted at
    **shipyard_M** (politics-free).
19. Colony fitting 2 000 → **400 cells + 150 steelH + core**; min settlers
    500 → **200**; Civil-M eligible (not only L).
20. Conquest: **forced combat-landing** allowed once defenses are destroyed
    (fixes the dock contradiction); plunder 50 % → **25 %**.
21. Conquest **transfers planet-bound governors with the world** (consistent
    with planet-trade rule; closes the permanence-laundering exploit; canon
    "you lose the NPC" still holds — you lose it to the conqueror).
22. **Disengage rule**: speedEff ≥ 1.25× attacker's ⇒ exit combat after 3
    rounds (speed/armor finally matter; farming capped).
23. Heavy weapons 90/140 → **55/85** (no more 1-round crusader alpha).
24. Bee external-OBS penalty ×0.25 → **×0.6**.
25. Turrets: heavy ATK 70 → **160**, mitigation 0.30, costs published (light
    10 steelL / heavy 40 steelH); turrets fire on hovering ships at full ATK;
    building HP defined 150/300/600.
26. Junk: 15 HP per 30 T, max 1 field per 0.5 pc cell, **decay 10 %/day**,
    dump limit 5/day/ship, attribution readable at telescope L3, **no-dump
    zone 50 pc** around an only-planet starter, gate exits scatter arrivals
    U(0–5) pc.
27. Containers ×3: Cargo S/M/L = 3 / 6→18 / 24→72.
28. **New-account shield**: assets of accounts < 14 d cannot be engaged unless
    they fire first.
29. Salvage: cargo drop 40 % → 30 %, junk mass 30 % → 20 % (hulls no longer
    outvalue freight).
30. Placement cost default = **50 % of unlock cost**; market unlock gold →
    carbon.
31. NFT extract: **48 h "packing" state** (vulnerable, cancelled by hostile
    damage), blocked while any hostile event targets the asset or it is
    escrowed; frozen planets enter **custodial mode** (snapshot; production
    halts; still physically annihilated by supernova — *the token is a deed,
    not a bunker*).
32. Pods & NFT mint **locked for accounts < 45 d**; burned assets credit only
    the minting account for 60 d (kills farm-mint-transfer-burn RMT).
33. Pod pricing: purchases count into supply **immediately** (price impact),
    floor 5 units, cap 10 pods/day/account; census = trimmed weighted mean.
34. Auctions: winner pays **max(second + 5 %, reserve)**; single bidder pays
    reserve; escrow is **system-held**, auto-refunded, plunder-exempt; 1 %
    non-refundable listing bond (anti-shill).
35. Trade/auction listings **must display the effective governance mask**.
36. Auto-trade default max-price bound (3× census median) + survival-dry
    alarm + auto-flee default policy.
37. Stars **flare visibly below 5 % stock** (public within scope) — an
    evacuation/response window; harvest attribution at telescope L3.
38. Settler losses use a **fractional accumulator per route** (no free
    sub-20 cohorts).

### Deliberately NOT patched (accepted as design)

- Residential-before-sweet-spot being a trap: real strategy, keep.
- Toll gouging, junk area-denial (post-decay), thin-pair arbitrage, survival
  pricing (bounded): player politics — the game supplies levers.
- Piracy remaining somewhat more profitable than hauling at chokepoints:
  intended profession; target ratio ≈ 2–3×, monitored.

### Open monitors (test in round 2+)

- M1: fiat planet packs inject deposits (~28 000 T/planet; 45 000 to 49 000 T
  measured in Round 44). The regulator of Round 44 answers a spike of sales.
- M2: post-patch piracy-vs-hauling ratio (target 2–3×).
- M3: artificial-planet cost feasibility for a 3–5-planet empire (~100–200
  refinery-days — endgame-appropriate?).
- M4: single-bidder auctions now settle at reserve — reserve-setting UX.

---

## Round 2 — verification (2026-07-12)

Two fresh verifier campaigns against guide v0.2: an **early-game/economy
re-run** (Voyager+Industrialist merged) and a **combat/exploit re-audit**
(Corsair+Breaker merged). Findings and any further patches appended below.

### Round-2 findings (adversarial re-audit, 2026-07-12)

**Combat arithmetic (heavy 55/85, disengage, turret 160/0.30, bee ×0.6)**

- **R2-1 (minor).** Crusader alpha = 4×85×1.4 OBS = **476**, still ≥ every
  unarmored HP pool (max Cargo-L 400) — patch 23's "no 1-round alpha" goal is
  only met for armored targets (L1 armor suffices: 520 HP vs 405 dmg).
- **R2-2 (serious).** Disengage vs static defenses: turrets have speedEff 0,
  so **any** ship's speedEff ≥ 1.25×0 ⇒ every attacker auto-exits sieges
  after 3 rounds. A crusader kills 1–2 heavy turrets per risk-free 3-round
  pass (333 dmg/round vs 400 HP·0.30 mit), repairs at 20%/h, repeats; turret
  repair is undefined. Salami-siege costs the attacker only steel.
  *Fix: disengage applies only to the non-initiating ship in ship-vs-ship
  combat; planetary-defense engagements exempt.*
- **R2-3 (serious).** Aggressor disengage: escort policy "engage what engages
  the convoy" makes the escort the *attacker*, so an engine-L2 pirate
  (28.6 ≥ 1.25×22) kills the freighter in 3 rounds and auto-exits the escort
  — zero-commitment hit-and-run. *Fix: combat initiator forfeits disengage
  for the engagement.*
- **R2-4 (serious).** Disengage protects no intended victim: loaded Cargo-M/L
  speedEff ≤ 15.3 can never reach 1.25× a bee/bird (28–39). Only empty ships
  escape — i.e. only worthless targets. Patch 22 is a dead letter for haulers.

**Piracy ROI (M2 monitor: FAIL)**

- **R2-5 (game-breaking vs target).** Gate scatter U(0–5) pc < r_engage
  3×1.5 (OBS L2) = 4.5 pc ⇒ **≥81% intercept** from a single camper — "no
  pinpoint camping" fails arithmetically. Income per Cargo-M kill: 30%×18 T
  + 20%×~150 T junk ≈ 8–11 T-eq vs hauler ~1 T-eq/day ⇒ **~8–14× hauling**
  (target 2–3×). Containers ×3 raised pirate take 2.25× alongside hauler 3×.
  *Fix: scatter U(0–15) pc, salvage 15%, plus R2-3 aggressor lock so escorts
  actually deter.*

**Patch re-breaks**

- **R2-6 (serious).** Vault-before-attack survives patch 31: telescope
  warning at speed ≤30 pc/day is *days–weeks*, packing is 48 h — any
  telegraphed war is dodged by freezing. Conversely, the "blocked while a
  hostile event targets the asset" clause lets a griefer block a rival's
  legitimate extraction forever with free attack-postured flybys. *Fix:
  only actual damage cancels packing; frozen planets stay conquerable as a
  deed transfer (occupation lien).*
- **R2-7 (serious).** Burn-to-minter-60d is bypassed **without the bridge**:
  pod NPCs are ordinary tradeable non-fungibles — a 45-day farm account
  auctions its Legendary to the main for a token reserve in-game. 60 d is
  also maturity, not prevention, for staggered farm pipelines. *Fix:
  pod-sourced NPCs account-bound 60 d.*
- **R2-8 (serious).** Auction escrow = cheap invulnerability vault: relist
  any asset (planets included) at ~2× value on rolling 72 h auctions;
  "not attackable-in-escrow" grants permanent plunder/conquest immunity. The
  1% bond is denominated in the seller-chosen reserve resource, so a
  worthless self-abundant resource makes it free. *Fix: bond in cells (or %
  of census value); listed planets remain attackable, sale voids on
  conquest.*
- **R2-9 (serious).** 14-day shield abuse: free throwaway accounts are
  invulnerable scouts and mules — hover ISR over enemy worlds, and the
  100 T/day receive-cap still permits ~100 T/day blockade-proof smuggling.
  Unarmed starters can never "fire first", so the shield never drops. *Fix:
  shield voids beyond N pc of own starter or on any transfer to/from another
  account's assets.*
- **R2-10 (serious).** Forced combat-landing (patch 20) snipes colonies: a
  72 h-old colony has no turrets ⇒ "defenseless" ⇒ conquerable at hour ~97
  for one Combat-M sortie, torching ~400 cells + 150 steelH + core + 200
  settlers. Undermines the 15–30 d second-planet target. *Fix: 14 d conquest
  grace for freshly established colonies.*
- **R2-11 (OK).** Settler fractional accumulator holds: route-swapping gains
  at most <1 death per route ever; long-run toll is 5% regardless. Specify
  route = persistent (origin, destination) planet pair.
- **R2-12 (minor, accepted).** Governor-transfer-on-conquest makes
  legendary-governed worlds theft targets ("conquer the piñata"). Acceptable
  stakes-politics, but GAMEBOOK §12 says the NPC "is lost" on conquest —
  amend canon to "lost to the conqueror".

**New surfaces**

- **R2-13 (minor, spec bug).** LP-withdrawal guarantee vs physicality: if
  pool reserves sit in planet stock the owner can spend/strand them; if
  system-held, that is a *second* physicality exception contradicting §18
  "escrow is the sole exception". Define custody explicitly.
- **R2-14 (minor).** Premium floors: EV fine (€12.99 ⇒ E[qMult] ≈ 2.7 vs
  1.5 base — ~1.8× deposits for 4.3× price). But specify **clamp-to-floor**
  (F/E/D reroll as C), not truncation-renormalisation, else the €10 floor
  quietly gives 15.8% A-rolls vs the "A/B never purchasable" rule's intent.
- **R2-15 (minor).** Gate-exit scatter U(0–5) is *live* randomness,
  contradicting §1 "live play is fully deterministic" and GAMEBOOK §20
  no-RNG. *Fix: scatter = seeded hash(shipId, tick) — deterministic.*

**Hard requirement & targets**

- **R2-16 (PASS).** 7-day retention: shield (14 d) + no-dump 50 pc +
  unconquerable-only-planet + ping/chat unblockable + starter guarantee ⇒ no
  player action found that blocks days 1–7. Worst case (hostile sole
  neighbour) delays *trade*, not retention-path activities.
- **R2-17 (serious, target arithmetic).** First-trade <5 d is unmeetable at
  the far shell: neighbour at 350 pc vs Cargo-S fuel range 240 pc and
  survival ceiling 336 pc — far-shell spawns cannot even reach their
  guaranteed contact one-way. Needs shell 150–250 pc, or the target restated
  as "meet-in-the-middle" (75–175 pc each ⇒ 3.1–7.3 d).

**Canon conflicts (amend GAMEBOOK first, per its own rule)**

- **R2-18.** GAMEBOOK §13 AMM "toward perfect balance (50/50)" vs guide
  §11.2 owner-ratio seeding. — §16 "frozen = indestructible by the sim" vs
  guide §14 supernova annihilates frozen planets. — §6 "fixed void
  coordinate" vs exit scatter. — §12 conquest NPC "lost" vs transfer (R2-12).

**Round-2 verdict: ANOTHER ROUND** — R2-2/3/4/5 (combat & piracy), R2-6/7/8
(vault & laundering) and R2-10 need patches before v0.3 verification.

**Economy verifier findings (same round)**

- **R2-E1 (blocker).** Round-1 patch 18 was mis-applied: guide §5 still put
  terraform cores at shipyard_M (Industrialist) — free colonization re-sealed
  for non-Industrialists. *Fix: cores politics-free.*
- **R2-E2 (blocker).** Civil-M hulls required shipyard_M (T3 Industrialist,
  seed-maskable) — same re-seal. *Fix: T2 shipyard builds S+M hulls.*
- **R2-E3 (serious).** Silicon not in the starter guarantee ⇒ cell chain
  throttles to 4 cells/day after day ~4 (colony ≈ 100 d). *Fix: guarantee it.*
- **R2-E4 (serious).** Colony fitting's 150 steelH = 150 uranium (not
  guaranteed) ⇒ +75 d. *Fix: fitting uses steelL.*
- **R2-E5 (serious).** Tile budget: full chain = 10 tiles vs ≥8 guaranteed.
  *Fix: starter ≥10 tiles.*
- **R2-E6 (minor).** Oxygen not guaranteed ⇒ water gates pop ~2 000 after
  day 10. *Fix: guarantee it.*
- **R2-E7 (minor).** §19 targets self-contradict (second planet 15–30 d vs
  colony 30–45 d). *Fix: align 30–45 d.*
- **R2-E8 (minor).** Fuel unit ↔ ton conversion undefined (fuel hauling
  incomputable). *Fix: 1 u = 1 T.*
- **R2-E9 (OK).** Bootstrap-to-contact (day ~2), population dynamics
  (u=0.6→0.7 in ~10 d), burn ÷4, containers ×3, pop-1200 start: all verify
  clean; no new breaks from round-1 patches except those above.

### Round-2 applied patches (→ DESIGN_GUIDE v0.3)

39. Terraform core: **workshop L2 recipe, politics-free** (R2-E1).
40. **T2 `shipyard` builds S and M hulls** (common mask); T3 `shipyard_M` →
    bulk/faster M + prerequisite for L (R2-E2).
41. Starter guarantee: **≥10 tiles**; deposits add **silicon + oxygen** (now
    ore, carbon, hydrogen, oxygen, silicon, climate crystal, lithium|gold)
    (R2-E3/5/6).
42. Colony fitting: 400 cells + **150 steelL** + core (R2-E4).
43. **1 fuel unit = 1 T** (haulable in containers) (R2-E8).
44. Neighbor shell 150–350 → **150–240 pc** (inside Cargo-S fuel range);
    targets restated: contact **<3 d**, first physical trade **<8 d**;
    second-planet & colony targets aligned **30–45 d** (R2-17, R2-E7).
45. **Disengage reworked** (R2-2/3/4): only the **non-initiator** may
    disengage; initiator locked 20 rounds; vs structures no disengage;
    initiator = first hostile actor of the engagement group (defensive-policy
    responders are non-initiators); escape round = `ceil(3 ×
    attackerSpeed/victimSpeed)`, cap 8 — armor+speed together decide who gets
    away.
46. Piracy ROI: exit scatter **U(0–15) pc, seeded-hash deterministic**
    (R2-15), cargo salvage 30→**15%**, junk mass 20→**15%** (R2-5).
47. NFT vault killed (R2-6): packing cancelled **only by actual damage**
    within the window (no flyby denial); **frozen planets remain attackable &
    conquerable** — conquest rewrites the deed; a burned token yields the
    world only if the minter still controls it. *The token is a deed, and
    wars rewrite deeds.*
48. **Pod-sourced NPCs account-bound 60 d** (no trade/auction/mint) (R2-7).
49. Auctions: bond = **1% of census value, paid in cells**; **listed planets
    remain attackable** (sale voids on conquest); system escrow custody only
    for movable assets; relist cooldown 72 h (R2-8).
50. New-account shield **voids beyond 100 pc of own starter or on any
    inter-account transfer**; receive-cap unchanged (R2-9).
51. **New colonies: 14 d conquest grace** (blockade legal, conquest not)
    (R2-10).
52. LP custody defined: reserves physically on-planet; **LP claims survive
    conquest** (conqueror inherits pool obligations) (R2-13).
53. Premium quality floors **clamp** (reroll-below-floor-to-floor); A/B odds
    never rise above base (R2-14).
54. Crusader-vs-unarmored one-shot **accepted as design** (capital weapons
    should delete unarmored freighters; armor is the counter) (R2-1).
55. Settler route defined as persistent (origin, destination) pair (R2-11).

### Canon amendments applied to GAMEBOOK (per its change rule)

- §6: void exits scatter deterministically near the fixed coordinate.
- §12: conquest-bound NPCs are lost **to the conqueror** (transfer, not
  death); ship/building NPCs still die with their hosts.
- §13: AMM initial price = owner's seeding ratio (perfect-balance wording
  removed); escrow noted as the sole physicality exception.
- §16: frozen assets are deeds, not bunkers — supernova and conquest still
  apply; extraction requires a vulnerable packing window.
- §22: stars flare visibly below ~5% fuel (the one warning the universe
  gives); harvest attribution readable at high telescope levels.

## Round 3 — verification of v0.3 (2026-07-12) — **VERDICT: SATISFACTORY**

Focused verifier over patches 39–55: **all 17 present in the text and
arithmetically closing.** Key confirmations:
- Free (Civic) colonization chain end-to-end: colony lands **day ~32–43** —
  inside the 30–45 d target; workforce and refinery never bind; crystal
  extraction is the pacing input (as intended).
- First contact < 3 d; first physical trade **~7 d median** (meet-in-middle),
  far-shell one-sided ≈ 10 d — targets pass.
- Disengage v0.3: armored haulers escape, unarmored die, initiators commit,
  sieges favor defense (crusader vs 3 heavy turrets now loses) — no new
  degenerate found.
- Piracy ROI **~1.5–2.7×** hauling — inside the 2–3× professional band.
- Vaults closed: extraction needs 48 h undamaged; frozen/auctioned planets
  stay conquerable; pod-NPC laundering bound; shield mules geometrically
  impossible.

Six polish items found (all trivial/minor), applied immediately:
1. §17 stale "day 5" cross-ref → aligned with §19 targets.
2. `colony_program` declared **tile-free** (chain = 10 tiles = guarantee).
3. Host transfers inherit the **strictest account-bind** of bound NPCs.
4. Auction escrow ~50% uptime weak-vault → added to monitors (M5).
5. Colony grace defined: **no conquest and no a2g bombardment** for 14 d;
   blockade/tolls legal.
6. §18 summary now states the shield's void conditions.

**The balancing loop is closed. DESIGN_GUIDE v0.3 is the foundation spec.**
All [TUNE] values remain tunable by construction; monitors M1–M5 carry into
implementation playtesting.

---

## Honesty note & Round 4 (scheduled) — content-breadth audit (2026-07-12)

**Owner asked whether the emptiness found in the prop set also existed in the
mechanics and the simulation loop. Factual answer:**

- **Systems: complete and simulated.** Rounds 1–3 exercised every *system*
  (spawn/bootstrap, population/efficiency, depletion, tech unlock/place,
  industry chains, movement/interception, combat/conquest/hijack/salvage,
  AMM/auctions/pods, colonization, NFT bridge, monetization) with closed-form
  arithmetic on the core numeric set.
- **Content breadth: WAS thin, like the props.** Until today the guide carried
  stat tables for only ~10 buildings, 2 turrets and 1 hull-upgrade matrix;
  casino/diplomatic/commerce district effects were placeholders. The sims
  therefore validated the economy through the *core chain* (mine → refine →
  cells → ships/colony/war), NOT through the full catalog.
- **Fixed today (Session 14):** DESIGN_GUIDE §5.1 now carries the complete
  27-building catalog with per-level effects, §10.1 the complete 6-type/15-
  sprite ground-unit table, §8 the per-hull upgrade/accessory sets (incl.
  climate shields). All new values are [TUNE] and **NOT yet simulation-tested**.

**⇒ Round 4 (content balancing) is REQUIRED and scheduled (BACKLOG P0.4):**
archetype campaigns re-run against the full catalog — casino/commerce fee
economies, research_center unlock-discount stacking, cannon/anti-air vs hull
matchups, shield-gated climate operations, weapon-foundry item throughput.
Until Round 4 passes, catalog-wide values are draft, and this log says so.

---

## Round 4 — content-catalog balancing (2026-07-12) — **PATCHED → guide v0.4**

Two campaigns over the full Session-14 catalog (per the CLAUDE.md
completeness rule — no half-tested content).

### 4a — Content economy (7 findings)
- **F1 casino/commerce/market stack:** no dominance (trade-tax ≈ 1:80 vs
  production) but T3 commerce was economically dead + two wording bugs
  (percentage-points reading = game-breaking; market L3 zeroed the house cut
  the casino multiplies). → fees restated in **basis points** (LP 25 bp,
  house 25 bp), casino +5% **relative**/level, market L3 cuts the **LP leg**
  only, "happiness slot" deleted.
- **F2 research stacking → free unlocks (−105% worst case):** discounts now
  **multiply, best scientist only, hard cap −50%**.
- **F3 fuelcell_plant "×2 per level pair" ambiguity** (worst readings ×8 or
  double yields): own line **40/80/160 batches/day**, yields unchanged;
  **max 1 extractor per deposit** (anti vein-stacking).
- **F4 residential L3 vs bell:** trap confirmed & healthy (E-trough 0.96→0.72,
  ~24 d regrowth); stated **additive +15 pp/level** + mandatory UI projection.
- **F5 weapon_foundry burst buckets:** → **continuous mint** (1 item /
  168·84·42 h × E); monitor **M6: items minted vs destroyed**.
- **F6 diplomatic ping-range contradicted scope canon** (fog-of-war leak):
  → ping **quota** +10/day/level + share-grant slots +2/level; treaty ≡
  standing share/route grant.
- **F7 (blocker) 19 missing T2+ unlock costs:** full cost table adopted into
  §5.1 (colony_program kept light to preserve the day-32–43 window).

### 4b — Content military (8 findings + shield rule)
- Full unit×hull matchup table computed: **ladder sound** (lights kill bees,
  heavies kill birds, only crusaders crack garrisons).
- **F2 tank_ground dead** (no reachable target): → fires on **landed &
  force-landing ships ×1.5** — punishes the 24 h conquest hold.
- **F3 cannon range undefined:** → **hover band only (~1 pc)**; engage-bubble
  sieges stay untouched (intended).
- **F4 "atmospheric" undefined** (AA clause unreachable): defined = hovering /
  landed / force-landing; per-unit targeting matrix stated.
- **F5 tank_combined strictly dominated:** ATK 50 → **70** at 30 steelL.
- **F6 fortress math:** 40×heavy-L2 needed ~28 crusaders (5:1 defender edge,
  unbreakable turtle). → **garrison slots weighted by level (L1/L2/L3 =
  1/2/3)** ⇒ maxed defense ≈ 14 crusaders; monitor **M7: assault-vs-turtle
  cost ratio (target 2–3:1)**.
- **F7 raze scale:** one bird razed a colony in ~1.5 h; Mercantile worlds
  couldn't build ANY defense (turret_light was Militarist). → buildings
  **untargetable while garrison > 0**, building HP **×10** (1 500/3 000/
  6 000), **turret_light politics-free** (self-defense is never gated).
- **F8 minors:** turret_light mit 0 explicit; bee-a2g fitting warning (UI);
  initiator may withdraw after the 20-round lock by leaving range.
- **Climate-shield rule adopted** (closes GAMEBOOK §27 open): hostile-
  environment ops without the matching shield = deterministic hull wear
  5 %/day; temperate always safe (no starter grief); buildings exempt.

**Verdict: catalog balanced under the patched wording — guide bumped to
v0.4.** No round 1–3 system patch re-opened. Monitors now M1–M7.

---

## Erratum round 4b-F7b + Round 5 (2026-07-12) — BUILD ≠ INSTALL

**Owner correction (canon):** manufacturing and installing are separate acts
— the keystone of the whole economy. Ground units (cannons, turrets, tanks)
are **portable items**: produced where politics/tech allow ("raising the
card" on a military world), then hauled (1 large item/container), traded, and
installed anywhere the owner has delivery + permission. Worlds with no
military production defend by **importing units** or **hovering defensive
ships** — protection is a market, not a politics flag.

- **4b-F7b ("turret_light politics-free") is SUPERSEDED** — it patched the
  symptom (Mercantile worlds defenseless) instead of the cause (conflated
  build+install). Production returns to Militarist; installation is never
  politics-gated. GAMEBOOK §9 now carries the principle as canon.
- Audit of prior rounds under the corrected model: rounds 1–3 did not model
  unit provenance (unaffected); 4b fortress/garrison math is provenance-
  independent (stands); 4a economy numbers unaffected — a NEW defense-items
  market opens (intended; it is the point).

**Round 5 (targeted verification, launched):** produce→haul→install chain
timings vs raze threats; defense-import market viability for a Mercantile
hub; exploit sweep on the separation (units as plunder-proof value storage,
uninstall-before-conquest, install-during-siege, mercenary garrison
swapping).

### Round 5 — results (PATCHED → guide v0.5)

- **R5-1 (blocker):** no unit-production line existed → **military_district
  produces units** (1 / 48·24·12 h × E by level, queue, levels ≤ district
  level, cost = §10.1 column) + 6 unit-card unlock costs adopted.
- **R5-2 (verified):** Mercantile hub imports 6 heavy turrets from 100 pc in
  **≈8 d ex-stock / 14 d ex-works** — inside the 14 d colony grace if ordered
  at founding. Fee income alone can't fund defense (trading margins must —
  "protection is a market", intended). **Monitor M8**: defense-package cost
  vs hub income mix; UI nudge "order defense at founding".
- **R5-3 (pass):** naked window = haul time only (first turret re-shields
  buildings); 1 armored hovering Combat-M ≈ 1 raider bird — documented.
- **R5-4/6 (serious):** uninstall-under-siege & install-conveyor → one rule:
  **siege lock** (no install/uninstall while hostiles engaged) + off-siege
  concurrency 3.
- **R5-5 (serious):** plunder-proof warehousing → warehoused items count as
  stock for the 25% plunder (census value); installed units captured with
  the world.
- **R5-7 (minor):** mercenary garrison swap legitimate; **upkeep follows the
  unit everywhere**, unpaid ⇒ offline.
- **R5-8 (minor):** ground units added to the §14 mintable list (uninstalled
  only).

**Verdict: BUILD ≠ INSTALL holds.** Round-5b confirmation pass pending (the
R5-2 arithmetic used the proposed rates — re-check now that they are in the
guide). Monitors: M1–M8.

### Round 5b — confirmation (guide v0.5 → v0.5.1)

- Text check: all 7 round-5 patches present, no garbles.
- R5-2 re-run at official rates: **ex-stock 7.0 d / ex-works 13.7 d** vs the
  14-d grace — confirmed, thin ex-works margin (~7 h): the "order defense at
  founding" nudge is load-bearing (M8).
- Lone-bee lock: no durable grief (garrisons kill it ≤1 round; undefended
  worlds rotate ~1 bee/2 d and one hired escort ends it — counterplay is the
  keystone working as intended).
- **Two wording patches applied (v0.5.1):** (1) conquest voids outbound item
  listings — escrowed items return to stock BEFORE plunder (closes the
  25:1 escrow-vault dodge; upgrades monitor M5 to patched); (2) siege lock =
  **active combat event only** (hover/posture never locks installs);
  (+ clarifier: offline units don't count toward garrison>0).

**ROUND 5 CLOSED — CONFIRMED. BUILD ≠ INSTALL is verified canon.**
Monitors: M1–M8. Guide at v0.5.1.

---

## Round 6 — warehouse & fungible caps (2026-07-12) — PATCHED → guide v0.7

### 6a — Warehouse logistics & exploits
- **Factory blocking PASS:** storage costs ≈55% of stored value + a tile —
  hoarding >2–3 months is physically impossible; the block forces markets.
- **Docks specified:** L1 2 S / L2 +2 M / L3 +2 L, dock accepts hulls ≤ size.
  **Serious:** fresh colonies have S docks only → heavy-unit delivery needs
  spaceport L2 first — M8 nudge extended ("upgrade spaceport at founding");
  R5-2 margin shrinks but holds.
- **Crew release vs pod sink: SURVIVES** (pilot demand −60–80%, carried by
  governors/rarity/war churn). Monitor **M9** (pods vs NPC deaths vs governor
  installs); tuning lever = release cost/cooldown, never revoking the canon.
- **Forward staging on ally worlds: accepted** (FOBs are politics; the cache
  is the ally's conquest-spoil). Monitor **M10**: allied-parked standing cost
  0.1 cells/day IF forward-caching dominates.
- **Crewed sales:** listing auto-releases crew to seller. **Impound rule**
  adopted for ally betrayal (hold-fire → 72 h auto-uninstall).
- **Gate-raid doctrine stated:** warehouse ground reserves = the only
  reactive defense vs 0–12 h gate arrivals.
- Buffer has no L slot → heavy production requires a warehouse [owner to
  confirm]. Foundry vs 10-item buffer: never binds (~18–74 d).

### 6b — Fungible storage caps (owner-directed study)
- **F1 (game-breaking, fixed):** without a base allowance the starter spawns
  OVER cap (mines halted day 0) — the owner's "plancher" is mandatory.
  **Adopted: S 800 / M 1 000 / L 1 200 T free allowance.**
- **F2 (game-breaking, fixed):** full-bell throttle would punish LOW stock
  (post-pickup death spiral) — **one-sided brake** adopted (free ≤0.7,
  right-branch above, halt at 1).
- Depot ladder kept (200/400/600 T) + leveling costs; tile tax 5–20% ≤ 20% ✓;
  blockade pressure: starter 24 d (retention-safe), hubs 4–9 d (weapon on
  target timescale); depots = siege endurance.
- Fuel shares the cap; **AMM pool reserves count against caps** (depot farms
  = Mercantile specialization); swaps may overfill, only production halts.
- Plunder bounded by 0.25×cap → predictable raid yields; census totals
  bounded → pod price floors stabilized.

**Verdict: warehouse + caps sound — guide v0.7. Monitors M1–M10.**

---

## Round 7 — market topology & manual channel (2026-07-12) — PATCHED → v0.8

- **F1 (pass):** max-hub (7 channels) fits a 20-tile large with 3 tiles spare
  — but only ~1.4% of worlds qualify; rational hubs run 2–4 pairs; breadth
  migrates to multi-planet networks. Fees never fund breadth (4-yr payback)
  — margins do, per R5-2. Pair scarcity is physical, as intended.
- **F2 (patched, 1 line):** cells-star is the ONLY feasible multi-resource
  topology (N−1 buildings vs N(N−1)/2) — cells-as-reserve is now design
  fact; cross non-cells trades pay 100 bp.
- **F3 (patched):** "hospitality triad" convention (food/water/fuel vs cells)
  + UI nudge — survival auto-trade never breaks silently (25% alarm +
  auto-flee already prevented deaths).
- **F4a (serious, patched):** manual-offer spam → 1 open offer/(buyer,item),
  20/day/account, 48 h expiry.
- **F4b (stated):** public warehouse = advertisement AND leak; war reserves
  → private. The split is the strategic choice.
- **F4c (patched):** census publishes GLOBAL totals only; private contents
  never enumerated to players.
- **F4d (accepted):** manual channel can't touch the AMM (fungibles never
  enter warehouses); item fee-bypass ≈ the 1% bond — relationship trading.
- **F5 (serious, patched):** dock-squat trade-DoS (6 throwaway Cargo-S lock
  a hub) → max grounded dwell 24 h + auto-undock eviction (off-siege);
  allies with a share grant browse from orbit (no dock); reserve 1–2 docks.

**VERDICT: topology viable — guide v0.8. No prior round re-opened.**

### Addendum round 7 — merchant-planet exception (owner canon)

Mercantile-governed planets trade survival resources (water/food/oxygen)
innately: no market building, owner-set keep-floor, surplus tradeable at
owner-set fixed rate. Round-7 stance confirmed by owner: everything else
stays player-lore outside hardcoded mechanics. **Monitor M11:** innate
survival trading vs market-building economy (does it cannibalize food/water
pairs? — expected no: it *frees* merchant tiles for value pairs) — verify in
the next full round rather than a dedicated sim (single small rule).
Flagged interpretations: merchant = effective Mercantile governance; strict
survival list (no fuel); pricing = fixed-rate + house cut.

### Addendum round 7 (owner amendments)

- **Fuel joins the merchant innate list** (water/food/oxygen/fuel) — the
  whole hospitality triad is redundant on merchant worlds.
- **Market trade slots = building level (1/2/3)** — round-7 tile arithmetic
  improves a fortiori: max-hub 7 channels now = 3 buildings (L3+L3+L1)
  instead of 7; the cells-star remains optimal (N−1 SLOTS, fewer tiles);
  F1/F2 conclusions hold with more headroom. No re-simulation required —
  the constraint only loosened in the already-verified direction.

---

## Round 8 — governance specializations (2026-07-12) — PATCHED → v0.9.1

- **F1a (game-breaking, fixed):** the sanctuary read as an orbital umbrella
  let hostile fleets park immune at third-party sanctuaries 5 pc from their
  targets (~5.5 h surprise, nothing ever at risk). Root cause: OUR
  over-broad interpretation — owner said "ON the planet". **Fixed: ground
  truce + docked-with-rights only; hover band = normal space; Combat hulls
  dock only with explicit grant; undock = normal space immediately.**
- **F1b (verified trade-off, stated):** full-diplo mask forecloses market
  L2+ — sanctuaries are mediation grounds/manual bazaars, never AMM hubs.
  The asymmetry IS the balance; do-not-fix note added.
- **F1c (accepted):** pirate fencing at neutral ground = politics.
- **F1d (PENDING OWNER):** 1 Rare diplomat makes any mining medium
  unconquerable forever (re-opens R5-5 plunder-proofing). Proposed: sanctuary
  additionally requires **diplomatic_district L3** (earned status ≈ cost of a
  defense package). Canon-level → submitted, not applied.
- **F2 (patched):** stacking formula base × {1, 1.6, 2.0}; Militarist = rate
  (never queues); Industrialist = durations only (never batches/day), retool
  ≤1/24 h; Scientific intel hard-capped +1 tier; permission privileges never
  stack.
- **F4 (patched):** privilege magnitudes = archetype constants, never scaled
  by the NPC's stat roll; G-term uses tier only. Stat-roll economy verified
  sound (smooth rarity overlap; "perfect" Legendary ≈0.03% of pods; 10/day
  cap binds wealth — not a paywall).
- **F5 (patched):** neutral ground waives contact, never the owner's
  blacklist; round-7 dwell/eviction unchanged.
- **F6 (noted):** sanctuary gates indestructible but exits scatter mostly
  outside the zone; zone defined = ground + docks.
- **F3:** post-F1a/F1d parity plausible; **Monitor M12** — governor-install
  shares by archetype, trigger >50% (lever: magnitudes, never masks).

### Round 8 — F1d resolved (owner approved)

Sanctuary = **earned status**: full-diplo governors **+ diplomatic_district
L3 built**. Closes the one-Rare-diplomat-unconquerable-mining-world hole and
re-closes R5-5. Round 8 fully closed; monitors M1–M12.

## Round 9 — Population & Employment v2 (2026-07-19) — **PATCHED → guide v0.10**

First round with a **numerical simulator** (`tools/balance/pop_v2_sim.py`,
dt = 0.1 day) instead of closed-form arithmetic: v2 is dynamic (waves,
momentum, spirals) and had to be integrated through time under scripted
management policies. Economy (build costs/pace) abstracted per Rounds 1–8;
governance/brake/runPct orthogonal (= 1).

### Findings → patches (all applied to DG §3.2-v2)

1. **F1 — natality 0.020 froze the arc.** Net growth ≈ +0.2 %/day (births
   barely beat senior deaths): exodus pressure would arrive ≈ J+500 vs the
   J+35 anchor. Sweep (n × child-epoch) showed the child epoch is LOCKED
   by the pyramid anchor (18/55/27 IS the stationary pyramid of 20/60/30) —
   the only lever is natality. **PATCH: n = 0.12/0.18/0.24** (+~4 %/day
   boom; exodus J+37–39).
2. **F2 — popScale floor 0.5 inverted the opening.** Small worlds' jobs
   shrank so far the starter was job-saturated from day 3 (target J+20).
   **PATCH: floor 1.0** — the shifting optimum bites beyond pop_ref only;
   saturation lands J+21.1.
3. **F3 — starter pop 650 was born over capacity.** The managed arc needs
   the starter BELOW early job capacity. **PATCH: starter ≈ 350** at the
   stable pyramid (~15 % early losses through grace — "the settler's
   life" — then boom).
4. **F4 — naïve death clocks never finished.** `P/horizon per day` on a
   shrinking P decays exponentially; canon says *everyone* dies.
   **PATCH: linear to a FIXED deadline** set at stock-out, cleared on
   recovery. Measured exact: water +3 d, food +10 d, oxygen instant.
5. **F5 — over-cap parabola 15× too weak.** At 0.015 the boom outran it
   (worlds settled at 2.3 × cap). **PATCH: 0.25** → equilibrium ≈ 1.31 ×
   cap (peak 1.48), clinics still shift it upward.

### Verified behaviours (no patch needed)

- **The over-staffing trap works as designed**: pinning τ at tolerance by
  cramming everyone into buildings floors Ē at 0.12 and divides production
  by 8 — visibly the wrong play. Rational loop = staff at optimum, export
  cohorts ≥ 200 (the colonization minimum): Ē ≈ 1.0 held for 70 days,
  deaths ÷ 2.5, 1 339 settlers exported (the planet becomes an expansion
  engine — the owner's thesis, demonstrated).
- **No-export worlds drown** by ≈ J+55 (τ pinned, Ē 0.12) — exodus or ruin.
- Neglect 10 d fully recoverable; 30 d only by amputation (≈ ⅓ of people).
- Colony 200 stabilizes (min 195 → 1 406 by J+60) under the 14-day grace.
- Comptoir under siege (30-day stocks, imports cut): extinct J+38 —
  the siege→extinction→recolonization path is REAL; flagged to P5 (it is a
  slow, plunder-free conquest — watch, maybe price it).
- No-residential worlds halve every ≈ 45 days (slow senescence) —
  residential is "practically mandatory" without being a cliff.

### Verdict

**ALL SIX owner anchors GREEN** with the patched values: saturation
J+21.1 (target ≈ 20) · exodus J+39.1 (target ≈ 35) · neglect 10/30 d
recoverable/irreversible · clocks 3/10/instant exact · stationary pyramid
18.2/54.5/27.3 · colony stabilizes · siege measured. Boom worlds skew
young (up to ~55 % children) — accepted as identity ("nursery worlds").
Implementation may start on guide v0.10.

---

## Round 9 addendum — medicine age burden (2026-07-20)

Owner-approved correction: medicine is not weighted like food/water.
Actives consume 1×, children 1.25× and seniors 1.5× [TUNE-v1]. At the
stationary 18.2/54.5/27.3 pyramid this is 1.182 adult-equivalent medicine
heads per resident. The 350-head starter therefore burns 0.04135 T/day
(64×1.25 + 191 + 95×1.5), versus 0.02864 T/day under the incorrect shared
0.6 C/S ration.

No dynamic re-simulation is required: medicine remains optional (no death
clock and no natality life-flux factor), so the six Round-9 survival/growth
anchors are structurally unchanged. The correction only raises the physical
medicine sink; even lab L1's 10 T/day nominal output remains far above a
starter's burn, preserving a sellable surplus by design.

Implementation closed on 2026-07-20: the shared C/A/S burden now feeds the
authoritative PostgreSQL rebase, and four otherwise identical integration
worlds prove reserve, zero stock, exact exhaustion and full lab supply. The
survival anchors remain unchanged; the implementation adds no medicine clock
and the compatibility natality helper now excludes medicine.

---

## Round 10 — §2.2b spawn: pocket luck & the latent frontier (2026-07-21) — **PATCHED → guide v0.11**

Second numerical round (`tools/balance/spawn_v2_sim.py`), a **Monte-Carlo
universe-filler**: §2.2b is a stochastic *generator* whose balance is
emergent across a filling universe, so we fill one player-by-player with the
exact spawn rules and measure the anchors. Backed by three archetype
campaigns (Voyager / Breaker / Latecomer). Every sim constant mirrors the
shipped code; a mid-round audit corrected `DEPOSIT_SIZE_MULT` proxy to the
real `{s1, m3, l10}` (rich worlds skew large → reward spread across ρ ≈ 10×,
not the ~flat first pass).

### Findings → patches

1. **F1 — the richness gradient was DEAD ON ARRIVAL (game-shaping).** Shipped
   `ρ_eff` keyed on distance from the *universe centre* (saturates at
   100 000 pc), but the settled cluster is a slow √N random-walk:
   `max d_center ≈ 13 600 + 117.6·√N`. Median world reaches ρ>floor only at
   ~31 000 players and ρ=1.0 at ~1.4 M — unreachable. Sim: **0.000 %** of
   bonus worlds ever exceed ρ 0.50 even at 40 000 players; 59–85 % pinned at
   the exact floor 0.25. The "abandoned buildings, richer DNA, higher supply"
   the feature promises **never fired**. → **PATCH 10-1.**
2. **F2 — reward vs reach (Voyager).** At floor ρ0.25 a bonus world is a
   ×1.5-deposit wild rock with ~0.45 buildings (usually none), 75 % with no
   star, at 800–4000 pc — beyond every single-ship colony reach (best tank
   ~640 pc; Civil-L survival 1980 pc; probe round-trip ~700 pc). The 800 pc
   floor is correct (clears telescope 660 + probe reach → genuinely latent);
   the reward simply wasn't worth the epic trip. → **PATCH 10-1 + 10-2.**
3. **F3 — `stargate_yard` (tier 4) was in `RUIN_POOL` (Breaker, CONFIRMED
   defect).** The catalogue predicate swept the network-gating megastructure
   into the rubble pool: a bonus world could spawn an abandoned L3
   `stargate_yard`, inherited working and force-unioned into DNA at L3. →
   **PATCH 10-3.**
4. **F4 — demolition refunded materials never paid (Breaker, CONFIRMED).**
   `demolishBuilding` credited 0.5 × `investedCost(def, level)` with no check
   that the current owner paid it — inherited ruins and the colony-kit
   auto-buildings salvaged for free (worst case an L3 `stargate_yard` ruin →
   2500 steel_h). → **PATCH 10-4.**
5. **F5 — multi-starter luck is a grindable public function (Breaker).**
   `rollPocketLuck` is deterministic on `(universeSeed, email)`; the repo's
   own `findLuckyDemoEmail` is a working brute-forcer (~90 free signups per
   2-starter). The 45-day bind contains the *value* of the extras (verified:
   they are `is_starter` + account-bound), but extinction/supernova launder
   the bind and the flags gate nothing yet. → **PATCH 10-5** (defence in
   depth) + monitor 10-M1.
6. **F6 — spawn TOCTOU (Breaker).** READ COMMITTED + no serialization lets
   concurrent registrations place pockets < 150 pc apart or a bonus inside a
   concurrently-committing player's scope. → **PATCH 10-6.**

### Verified behaviours (no patch)

- **Anchor A (pocket luck) GREEN.** `luckCount` thresholds are exactly
  P(+2)=0.1 %, P(+1)=1.0 % for starters and wilds; sim 0.96–1.19 % / 0.04–
  0.16 % is sampling noise. Extra starters are born colonized + fully granted
  + account-bound 45 d + `is_starter`.
- **Self-throttle works** (gently): skip rate rises with density (≈0 % early
  → 4–6 % under telescope adoption at large N). Frontier never starves.
- **Invisibility invariant holds at spawn** (structural: 800 pc floor > 660 pc
  max telescope scope); never visible to the spawner; register returns no
  bonus coords. Only the concurrency race (F6) can violate it.
- **DNA-cap lift by inherited ruins is intended** (spec 5–6); only its combo
  with the `stargate_yard` defect and the free-refund bug was exploitable —
  both fixed by 10-3/10-4.

### Applied patches (→ DESIGN_GUIDE §2.2b v0.11) — owner-approved 2026-07-21

- **PATCH 10-1 — re-anchor richness on the LIVE SETTLED CENTROID** (owner
  choice B'). `ρ_eff = 0.40 + 0.60 · clamp( dist(world, centroid_of_owned) /
  22 000, 0, 1 )`; floor **0.25 → 0.40** (every bonus world legibly "at least
  rich"); when `n_owned < 50`, fall back to distance-from-pocket
  `0.25 + 0.75·clamp((d_pocket−800)/3200,0,1)` (early adventurers still
  rewarded). The origin sits *inside* the population, so distance has real
  variance AND mean-distance-from-centroid = ⅔R grows as R ∝ √N → an
  **emergent temporal lift** ("later players' frontiers are richer"). **Sim
  (final config):** ρ climbs **0.53 → 0.77** across cohorts, **97.5 %** of
  worlds ρ>0.5 (0 % today), ruins **0.97 → 1.42**/world, value ×~1.6 and
  rising. Both owner goals — spatial "farther = richer" and temporal
  "outskirts richer over time" — met.
- **PATCH 10-2 — star chance scales with richness.** `P_star = 0.25 + 0.5·ρ`
  (0.40 at floor, up to 0.75). The farthest/richest worlds — highest logistics
  tax — get the refuel star that makes them viable waypoints. Sim star%
  **54 → 63 %** across cohorts.
- **PATCH 10-3 — ruin pool restricted to tier ≤ 2.** Explicit `ruinEligible`
  gate (not the raw catalogue predicate); pool = {telescope, depot, warehouse,
  spaceport, workshop, clinic, obs_station}. `stargate_yard` removed.
- **PATCH 10-4 — demolition refunds only owner-paid investment.** Each
  building records `config.investedPaid` (placement + level-ups actually
  paid); spawn ruins and colony-kit conversions record **0**. Demolish credits
  `0.5 × investedPaid`. Inherited value refunds nothing.
- **PATCH 10-5 — luck draw moved behind a rotatable secret.** The pocket-luck
  roll uses `SeededStream(HMAC(LUCK_PEPPER, email), 'pocket-luck')` instead of
  the world seed; `LUCK_PEPPER` a dedicated env var (injected in tests for
  determinism). Grinding now needs the secret; a leak is recoverable by
  rotation. Pocket geometry stays on `(seed, email)` for reproducibility.
- **PATCH 10-6 — spawn serialized.** `pg_advisory_xact_lock` at the top of
  `spawnStarterSystem` closes the registration race.

### Open monitors

- **10-M1 — starter bind laundering.** Before planet trade/conquest ship
  (P4/P5): carry `account_bound_until` across extinction/supernova (a reverted
  ex-starter stays bound to its last owner until expiry) and wire the
  `is_starter` / `account_bound_until` flags into every ownership-transfer /
  mint path (the designed "never mintable" guard).
- **10-M2 — band ceiling 4000 pc** stays a stargate-era goal under the
  centroid model (richness no longer rides on the unreachable tail). Revisit
  if stargate reach changes.
- All §2.2b values remain `[TUNE]`; re-run `spawn_v2_sim.py` after any change.

## Round 11 — W9f accessory catalog economics (2026-07-22) — **PATCHED → shared (RAM_SCOOP)**

First round to run **directly on the shipped constants**: the sim
(`tools/balance/gear_v1_sim.mjs`) imports `@atg/shared` dist — no python
proxy, no drift by construction. Seven batteries over the completed W9
catalog (24 passives, 9 continuous, 10 batch, enhanced grades):
expedition range, ram-scoop crossing, repair steel-per-HP parity,
jump-primer net time, gravity-sling price-per-day, batch-vs-continuous
smelting, hover endurance.

### Findings → patches

1. **F1 — ram_scoop wear was hull-shredding (CONFIRMED, patched).** At
   0.5 HP/pc × wearMult 2, a routine 60 pc field crossing cost a cargo_s
   **75 % of its hull** for +30 u of fuel; valued at the workshop repair
   tariff (0.1 T steel/HP) the harvested fuel was worth **0.10×** the
   steel bill. → **PATCH 11-1**: `RAM_SCOOP.wearHpPerPc` 0.5 → **0.1**
   (60 pc = 15 % cargo_s / 3 % cargo_l; value ratio 0.50 std / 0.67 enh
   — an insurance premium for deep-space refuelling, not a trap).
2. **F2 — jump_primer is an idle-time converter, not free speed
   (verified, no patch).** End-to-end the primer nets **+0.5 × charge**
   days only when the trip consumes the whole boost window
   (D ≥ 4.5 × charge × speed); overshooting the charge wastes it (net 0
   at charge 10 j on a 300 pc cargo_l run). Rule of thumb for players:
   charge ≈ D / (4.5 × speed). Working as intended — the value is
   pre-charging during forced dwell (loading, fabrication, docks).
3. **F3 — fab_bay penalizes small hulls by design (documented).**
   %-based input makes mobile self-repair cost 0.625 T/HP on a cargo_s
   (6.3× ground) but 0.125 T/HP on a cargo_l (1.3×) — the bay is the
   **Crusader's** repair path (W9g); small hulls are meant to dock.
4. **F4 — hull_patch_kit trivializes big-hull steel costs (owner
   canon, documented).** 1 T symbolique → +25 % max HP = 0.010 T/HP on
   a cargo_l (10× cheaper than ground). Counterweights: an accessory
   slot, 12 h immobilized per burst, space-only. Explicitly validated
   by the owner (« 1T steel symbolique ») — kept, watched.
5. **F5 — batch vs continuous asymmetry lands as designed (verified).**
   Smelting: yield 0.55 vs 0.50 and zero fuel for the batch, but
   **5.5× lower throughput** than the throttled arc_furnace — the
   taxonomy's promised trade (efficiency vs cadence) is real.
6. **F6 — hold-as-tank expedition math (verified).** cell_cracker
   stretches range ×3.0 (cargo_s) / ×3.4 (cargo_l) with cracking done
   en route; the decompressor beats it per-cell (50 vs 40 u) at the
   price of 1-day stops per cell (24 cumulative days on a cargo_l).
   Both fit hull speeds; no patch.
7. **F7 — passives price sanely (verified).** heat_recycler buys +53
   hover-days on a cargo_s tank for 20 steel + 10 silicon;
   gravity_sling saves 4 j per 120 pc (cargo_l) for 10 HP (1 T steel
   equivalent) gated to the 8 pc star window.

All other [TUNE] figures reviewed against the batteries and **frozen as
v1** (GEAR_CATALOG.md is the authoritative table). Verification: shared
210/210, actives/actives2 integration 13/13 re-run on the patched
constant (assertions read the constants — they adapt), serial sweep
368/368 pre-patch.

## Round 12 — earned openings, protected stores and voyage risk (2026-12-23)

**Protocol**. PostgreSQL in isolated development databases, service actions
and simulated event times. Run the same 12 address indices (0 through 11)
at ×1 and ×3600 using the returning-account campaign in
`packages/server/src/db/prepareCareer.ts`. Its eligibility date represents
a player who has waited 45 real days. This is separate from fresh sign-up.
It never accelerates a real account's seniority. Preserve 211 berths for
a 200-person settlement, since transit losses can invalidate a smaller
expedition. Initial three fresh careers had all failed the real-age check
at ×3600. One original 200-person departure arrived with 198.

**Paired observations**. Both multipliers gave 9 first trades in 12 runs
and 5 second settlements. Successful second settlements took 51.97 to
54.45 game days. The two sets of five times agreed within 0.00004 game
day. Five expeditions could not pay the offered recruitment price
(two oxygen, two fuel gas, one hydrogen). Two more could not afford the
Civil M launch. The 30–45 day solo target in DESIGN_GUIDE §19 remains
open. These measurements are policy outcomes, not a population-wide
probability of success.

**Three matched starts (0, 3, 6)**. At ×3600 all first trades succeeded.
Runs use identical start indices, different ordering constraints and
an observation horizon of 60 days.

| Policy | Settlements | Day range for successes |
| --- | ---: | --- |
| Reserve launch fuel before optional spending | 3/3 | 53.95–55.08 |
| Run a smelter ahead of the third mine level | 3/3 | 55.52–58.58 |
| Start two smelters early | 0/3 | — |
| One smelter with stock control | 3/3 | 55.52–56.58 |
| Add a second after housing | 3/3 | 54.27–59.95 |

Housing competed with both early smelters for carbon. Stock and
procurement timing matter. Avoid adding free starting equipment on
the evidence of that ordering alone. Compare a larger paired sample
and any change to a tunable constant separately.

**Return margin**. Carrying a tonne in the starting hold reduces range.
On the input-only route between Nuvon and Orrur, a first shipment
of 1 T across 178.65 pc cost 52.11 units. Buying 20 then 30 units for
0.4 T then 0.6 T at the destination made the 44.66-unit return possible.
13.1 units remained at home. No emergency grant. The offer protected
70 T, 30 T above that floor remained for sale. A route without a
willing fuel seller can still fail.

**Combat comparison**. The reproducible shared sweep covers 648
configurations and 2,088 rounds, with equal outcomes across ×1, ×60,
×600 and ×3600. In the 36 equal-pilot matches (24 pilots), light and
heavy forces each won 18. Medium forces won none. Compare equal
resource cost, sensors and fire concentration before moving hull
numbers. This is a finding, not a claim of combat balance.

## Round 13 — long industry on a Civic starter (2026-12-23)

On the isolated Sarim history, development ×3600, the starter roll
provided twelve tiles, medium size, temperate grade D, 14,225 T ore,
10,420 T crystal and no local uranium deposit. The colony used common
trace mining and four level-three storage depots by the end. Construction
and contributions were paid under the same rules as online commands.

- First colonizer from the colony programme and its active port on
  day 165.90. Four further modules at 200 T ore and 100 T carbon each
  were ready by day 216.40. The first four were paid into research.
- The second harvest consumed one housing bill in the first run. The
  next policy reserved 35 T carbon while farming and 159 T before the
  heavy run. No balance constant changed.
- Before last payment, at day 998.25 the project had received 1,900 T
  heavy steel, 1,420 T fuel cells and 460 T local crystal. The final
  placement reserve was not yet ready. At day 1,280, 3,148.15 of 3,400 T
  were in stock, with 1,102 T heavy steel, 835 T cells and 295 T local
  crystal. Remaining research and construction together cost 1,100 T,
  830 T, 290 T and one colonizer. A second account did not contribute.
- The same review and placement were exercised at the controls. From
  20,400 to 26,400 residents of potential capacity is a 29.41% increase.
  The clock step is one game day. The last two measured displays were
  24.426 and 24.619 real seconds from confirmation, including worker
  dispatch and reading the new grade.

This is evidence of feasibility over one favorable roll. The time
to research and resource cost on small worlds remain severe. Separate
results for assistance, paid imports and a broader cohort are needed
before changing the price or duration.

## Round 14 — whole residents and an indefinitely occupied factory

Development observation, ×3600, an earned L/A settlement. A second
industrial push failed to provide the ore for housing. Day 1,426.82,
465 displayed residents. Day 1,546.82, 59. Day 1,660.01, one.
Day 1,718.01, none visible. The same owner still made 109 T of heavy
steel over days 1,851.01 to 1,971.01. A read of the dev colony at a
later checkpoint confirmed 0.101 modeled resident, including 0.026
children and 0.025 seniors, with ownership retained. Rounding each
class to three decimals can preserve this state indefinitely. The
positive floor in E(u) then keeps production running. Exclude that
history from the successful orbital campaign. Keeping 12 T each
of carbon and ore before attempting to restore housing enabled a
separate paid T5 licence with 516 displayed residents after 2,102.7
days. This is a strategy comparison, with different recruitment and
pyramid trajectories. Verify the correction at the single-person
threshold independently.

### Reproduction before the last-resident correction

All four new development integration cases failed before the patch.
The 0.014 senior, the measured 0.026/0.050/0.025 split and the 0.999
cohort total all retained the owner. For 0.31 children and 0.69 active
adults, no seniors and no housing, a single dated day of aging returned
1.001. Apply POP_V2_PLAN BD.1.1 before interpreting the last departure.

## Round 15 — the first artificial world (2026-12-23)

The industrialist history of Draxath and Rysh uses a development
registration old enough for the ordinary recruitment check. Sector
speed ×3600 shortens simulation time. Account age is still measured in real time. The following checkpoints are one fresh service history,
`orbital_13`. The selection of a large ore-rich neighbour is deliberate.
No deposits, knowledge, people, materials or completed orders were
granted by a test endpoint. This is a feasibility case with a prepared
captain. A population estimate requires a larger sample.

| Milestone | Game day from registration | Population on site |
| --- | ---: | ---: |
| Civil M equipped on the starter | 224.64 | 770.966 |
| Rysh founded | 230.23 | 466 |
| First mine online | 239.97 | 433.116 |
| T4 gate research funded | 820.02 | 545.066 |
| T5 licence in seven payments | 1,891.32 | 812.167 |
| Active orbital yard | 2,765.32 | 568.314 |
| Ten physical cores delivered | 3,234.13 | 468.567 |
| All but the final shipment paid | 6,300.82 | 685.224 |
| Reserves set aside for the next expedition | 6,452.20 | 714.715 |
| End of historical preparation | 8,000 | 659.642 |

In this trajectory materials and industrial scheduling dominate the
sixty-day assembly itself. The span between the reserve and the end
of preparation is a maintenance interval selected for reproduction. Deployment can
begin as soon as the materials and crew are ready. A comparison should include assisted
production and delivery from other worlds. Keep any tuning decision
separate from this feasibility result.

The last-census test uses the same opening without age adjustment or
recruitment. At day 241 on Draxath the model measures 651.834 residents,
with 73 children, 393 working adults and 185 seniors able to board.
Those 651 departures leave 0.834 modelled residents. Day 244 did not
require the same confirmation, so the endpoint of the development
history is intentionally day 241.

At the end of preparation Draxath was already unclaimed. The long
industrial run on Rysh should therefore be considered a one-world
finish. On this run a player paid the last 25 T of heavy steel, 15 T
of cells and 8 T of crystal, let the full sixty days elapse and
commissioned Kepler Reach with 46 children, 108 adults and 46 seniors.
The later run `orbital_16` brought the hull near completion before login.
The yard received the penultimate shipment at day 6,366.88 and held
the reserves at day 6,506.26. The embarkation was 71, 97 and 32. Both
colonies started with two buildings and 300 T in stores. Each spent
100 T of cells to move 0.25 pc. There was still room for a working
population and the next outbound load at the parent.

The second path uses the same service rules with different timing.
These histories do not yet measure the three-to-five-world refinery
cost in M3. Retain the single-world bottleneck for comparison with
interplanetary freight. The mobilization time after final payment was
24 real minutes at ×3600. The pass through the new gate cost its
owner zero and still required a short approach flight.

## Round 16 — starter provisions and recovery (2026-12-23)

The first hauler at Zemi could still be reached by its pilot at day
17.96 of the opening accident history. At the final stop the transaction
had recorded 1.963044 T of food and the same amount of water. The remaining
amount is evaluated lazily from that point. The starter grant is 2 T for
each of the three stores. FLIGHT §12 protects the excess when the ordinary
refill target is lower. The initial ration for one pilot lasts 200 days
in open space before modifiers, with a 25% alarm on the normal fourteen
days at 196.5 days. The excess does not increase fuel capacity. No change
to the grant is implied by this observation.

A fresh career let the freighter fly half of the 150.78 pc between the
two homes, then wait with automatic return switched off. The home port
continued its industrial development. The freighter jettisoned two of
its three tonnes of ore on day 194 of its voyage. At day 207.5 the
survey reported a derelict at 495900.117405, 492852.199950 and a 0.5 T
field centred on the grid cell. This provides a natural recovery test
without a special fuel, survival or teleport command.

## Round 17 — crew supply proposal

O6.18 compares the existing universal food, oxygen and water reserve with
the proposed crew baskets in OVERHAUL §O6.18. Use the same complements,
departures and storage budgets for the comparison. Validate cold starts,
replenishment, shared reserves, the first function lost and competition
with commercial cargo. This is a counterfactual study.

### Equal days and equal mass

The experimental planner in shared/src/balance uses kilograms and the
existing oxygen rate. It solves all inventories together. A 14-day
Cargo S watch needs the following loads. The fourth row has one member
of each people. Only the third column limits by weight alone.

| Watch | kg for 14 days | Days at 288.4 kg per member | Temperate silicon kg/day |
|---|---:|---:|---:|
| Human | 288.4 | 14.00 | 0 with food_1 |
| Forged | 77.0 | 52.44 | 1.25 |
| Vess | 228.2 | 17.69 | 8 |
| Three members | 593.6 | 20.41 | 9.25 |

The last column counts silicon upstream using the actual temperate
cell and food_3 recipes. It prices neither other inputs nor labor.
Using weight alone would give a Forged pilot 3.75 times human endurance.
Preserve the slots per crew-day at ordinary supply stops. The study also
packs 2, 30 and 365 days. In a nine-day mixed watch, 7.5 kg of cells
runs out after three days. An awake human and Vess can still eat for
six more days. The question of minimum flight crew remains separate.
The emergency converter saves 63 kg of silicon per Vess in nine days
(9 rather than 72) at the price of ordinary rations and weight. It
needs a cost or a duration limit before adoption.

Spawn gives 2 T each of generic food, water and oxygen on board, and
food_1 at home. If generic food counted only as regular and no converter
were fitted, 30% of first pilots would lack charge, and another 10%
would lack cultured meals immediately. Those are probabilities from
the generator. Pack a sealed, non-commercial starter allowance of
the existing 200 days for the actual first pilot. A comparison with
one human, one Forged or one Vess lasts 200 days each with this
conversion. Keep fuel, merchandise and the gate reserve out of it.
No conversion or reserve debit has been made in the game.

## Round 18 — mixed colonies and production under blockade

Compare assignment, inputs, work and migration at constant headcount.
Keep the shortage scenario, parameters and series reproducible. Identify
when the proposed incentives become dominant or make recovery impossible.
See OVERHAUL §O6.19.

### Reproducible scenario

The original 500 residents comprise 220 humans (40/120/60), 110 adult
Forged and 170 Vess (40/100/30). Proportionally moving 200 whole
passengers yields 88 humans (16/48/24), 44 Forged and 68 Vess
(16/40/12). There are 132 workers at full service or 88 with all
chassis offline. The return preserves each group. The study compares
daily age flows of 20/60/30 days against 40/100/30. With 100 children
each, the human active population is higher on day 20 and the Vess on
day 100. At 120 total residents, 60 human workers equal 120 robots
at half service. Commissioning each new chassis provisionally requires
12 kg of steel, 4 kg of silicon and five energy units. The workshop
and aging rules here are test parameters. Real industry prices,
housing, illness and an overhaul curve would still be needed.

For the same mixed colony, assign 35 workers to one level-one refinery
(70% of its 50 nominal jobs, the peak of the existing efficiency curve).
The automatic queue uses the next group for vacancies. If only 22
Forged are available, 13 Vess can complete the watch. This is one
station and does not model all other demands on that same population.
In the following 12-day trials the first day after reassignment costs
10% for Forged and Vess, zero for humans. Maintained Forged gain 4%
after the first day. Vess reduce input per unit of output by 6% after
four days of steady work. Measure normalized output and inputs separately.

| First group | Output, daily change | Output, steady | Inputs, steady |
|---|---:|---:|---:|
| Human | 12 | 12 | 12 |
| Forged | 10.80 | 12.34 | 12.34 |
| Vess | 10.80 | 11.90 | 11.42 |

Charging all 44 active chassis 0.4 kg silicon each per day consumes
211.2 kg in every full-service trial. The local bonus cannot be treated
as overall profit. A real allocator must preserve the employees of
existing essential services.

### Sixteen-day stress

A second world has 35 active members per community. The 10 children
and 5 seniors per biological group count at 60%. On a temperate world
the 44 weighted Vess therefore need 44 kg of meal culture per day,
using 44 kg of silicon. Add 14 kg for 35 chassis and 12 kg for
24 kg of fleet cells. One day is stocked in each lane. Local production
is 35 kg/day. Imports supply 35 kg/day on days 1–4, zero on days 5–12,
then 70 kg/day on days 13–16. Process current needs first. Shipments
cannot unmake an existing buffer. Compare the same 210 kg deficit.
Meal shortage is a measure of output, with no projected deaths.
Refinery output uses the actual staffing curve, including its floor.

| Order | Worker-days idle | Missing meals kg | Missing cells kg | Refinery-days lost |
|---|---:|---:|---:|---:|
| Equal fulfillment fractions | 105 | 132 | 72 | 2.361 |
| Parts, meals, fleet | 0 | 138 | 144 | 0 |
| Meals, fleet, parts | 210 | 54 | 144 | 5.188 |
| Fleet, parts, meals | 0 | 210 | 0 | 0 |

All four meet full needs through day 6, recover service on day 13,
and restore one day in each lane on day 14. None protects all food.
Before implementing, test a protected subsistence floor, a food
substitution price and a warning showing the first affected service.
A healthy production total can hide a serious food shortage.

From game/, run `pnpm --filter @atg/shared exec vitest run src/balance`.
After building shared, the following prints the standalone report.

```sh
node --input-type=module -e '
import {colonyTrial,watchTrials} from "./packages/shared/dist/balance/compareWatches.js"
import {rationReceiver} from "./packages/shared/dist/balance/rationReceiver.js"
console.log(rationReceiver(["shared","parts","meals","fleet"].map(colonyTrial),watchTrials()))
' > ravitaillement.html
```

All six study suites passed with 113 tests.
The isolated report was also operated with Tab, arrow keys, End and
mouse at 1366 and 360 pixels. The study is deliberately absent from
the application entry point and database.

## Round 19 — the first longitudinal campaign readings

Development, 2026-12-23. Local reader 079.1, one database per career.
The historical stage in these demonstrations precedes installation
of the observer. Therefore the following are measurements of the
recorded samples, without a population-wide coverage claim.

| Sample | Observation | Interpretation |
|---|---|---|
| M1, Ryne Alpha, ×2400 | 1,371 census readings. From 350 residents and no fuel cells to 714.132 and 123.2447013918 cell tonnes | No finite relative change from zero. The public census still contains no private sources. |
| M2, M8, Zemi, ×1440 | One directed approach with a service stop. Seven hub receipts, seven missing independent conversion bases | Exclude the interrupted approach. No priced net income, piracy ratio or estimate of turret recovery time follows from this visit. |
| M3, Rysh, ×3600 | 24 paid deliveries. One habitat launched after 5,253.00675 days, including 1,840.875 operating refinery-days | 0.35044 active refineries on average. Two worlds at launch fall outside the 3–5 group. Actual production time greatly exceeds the 100–200 hypothesis, even without counting the final wait as refinery work. |
| M4, M5, Zemi | One fixed sale at 0.5 ore and one successful, single-bidder auction at its reserve. Two closed listings. 1.0123333 escrow days out of 2.8912333 article-days for three physical articles | 35.014% in escrow. An earlier visit measured 34.825%. The market is a small example with a player-set closing time. Do not extrapolate its rates. |
| M6, physical stores | A private integration scenario lost three distinct attached or carried fittings and a displayed article exactly once. Voluntary dismantling is separate | A forced integration loss verifies classification. It does not measure market turnover. |
| M7, ground assault, ×400 | One unfortified assault, 25 hits. Three personnel losses, two openings in the recorded history | No defender expenditure ratio can be inferred for a fortification. The real repair after reconnect restores the target. |
| M9, M12, Ornev, ×2400 | In the post-installation window two paid pods and one permanent appointment. One Mercantile out of one | A majority in one visit does not establish a dominant archetype. The same appointment appeared in the broadcast. |
| M10, Ryne Alpha | 0.791667 occupied ship-days, none on allied berths | The zero share has one ship in its denominator. A separate PostgreSQL test changes status in a clipped window, yielding exactly 10/29. |
| M11, Zemi | Seven signed trades grouped into six lines with known units, both sides present | Do not merge the fixed sale or the auction into the barter count. |

An artificial matched route in the pure calculator has 10 versus
4 cell tonnes per day, giving 2.5. Adding an uncollected wreck, a
day of observed loitering and an unmeasurable delay yields 8/2 versus
7/3, hence 12/7. The unmeasurable delay drops out explicitly. This
tests arithmetic only. The live M2 ratio remains unmeasured.

Do not change combat rewards, governor probabilities or premium
quality on these sample sizes. The refinery line merits a second
cohort with at least three established worlds and an audit of which
bills bind before any change to the late-game bill.

## Round 20 — what the Nox winch can bring home

O2.21. FLIGHT §19. In development, the control is a cargo S with a
single slot and the comparison is a cargo L with two. Two independent
histories reach the same pocket of Zemi. No change to the rolls, the
star or the deposits. The first workshop replaces the metamorphic
hull with a rig. Removing the hull clears its adaptation. The later
yard has enough heavy steel for a large hull. It physically needs an
L3 berth to bring the fitted hull out of the warehouse. It also needs
eight paid crew. The second fitting retains the original morph hull.

- A whole tonne takes six game hours. One tonne on a bare hold with
  80 HP costs one point of hull in the absence of other fields.
  Cancelling halfway costs half a point for zero crystals. Exposure
  stops when the seam runs out, including the other ships on site.
  The ambient field and the workshop schedule are independent.
- In the ×3,100 flight, the 54.41 pc outward leg took 13.60 fuel units.
  The 3 T hold filled in three lifts after the short aborted one.
  The full return needed 20.40 units. The resulting 25.7804 units at
  the dock include the time spent in orbit. The 3 T appeared in
  planetary stock. The ledger delta at the seam was −3 T.
- The ×3,600 flight started with 150 u of matching fuel in a 400 u
  tank. The outbound leg alone took 68.01 u. Radio adaptation kept
  the hull at 400 HP through the aborted and two successful lifts.
  Lifting all 24 T would have made the return impossible on this
  tank. Even ignoring loitering, a full return would cost 102.02 u.
  The captain stopped after 2 T for a homeward burn of 70.85 u. The ship
  reached port with 10.4573 u. The site lost 2 T, Zemi gained 2 T.
- A production cycle uses one Nox and one silicon for four fuel
  cells. The first journey therefore supplies the rare input for 12
  cells, worth twice the output of the same volume of Virid. Cells
  cannot refill a hot engine directly. Do not equate gross cell
  output with the fuel used in transit.

The comparison isolates neither total yard cost nor fuel opportunity
cost. These are engineering checks on two real voyages. No economy
coefficient is retuned from these observations. For this short route,
the small unshielded ship is viable if the owner accepts abrasions
and has a repairable port. An adapted industrial hauler still needs
a supply plan. Its protected working time alone gives no range
advantage.

## Round 21. How much will get back to Zemi?

O2.22, FLIGHT §19.1. Same port, deposit, pilot and ship fit as
Round 20. These are isolated local histories. No test endpoint,
injected stock, change of fuel, destination override or inspection
of an undiscovered field in the controls.

* Longshore, 24 containers, ×3600. The full-hold option showed
  a deficit just under 26 u. The return preset selected 8 T.
  This predicts the cost of the new payload, not the cost of the
  empty outbound trip. At confirmation the indicated margin was
  0.87 u. The pilot had working time in reserve. After the eight
  six-hour cycles, the course review showed 80.19 u and a 79.35 u
  departure charge. Its 0.84 u remaining is enough to get home,
  even though a further round back to Aldoth is unaffordable.
  0.65 u remained after approach and a manual landing. The ledger
  of the source and port agreed to 8.0000 T. The radio fitting kept
  the hull at 400 HP.
* Small freighter, ×3100, reduced motion. All 3 T fit within the
  proposed budget. The same read-only comparison confirmed exactly
  3 T and 25.81 u after landing. The unshielded pilot took the
  operational wear shown by the hull instruments.

The preset is a budget, not an autopilot. The tank also pays for
waiting between orders. Operating above this limit still makes
sense for local exchange, a planned tanker or a different harbour.
Retain the extra one-cycle allowance as a tuning parameter. No
change to cost, stock, thrust, damage, survival or probabilities.

## Round 22. Distribution, injection and the first landing

O5.5, OPTIONAL_SERVICES §5. Development only, no payment or external
settlement. The local office issued real titles inside the isolated
simulation. Docket numbering and real-time expiry are independent of
the accelerated game clock.

* Generate 1,000 whole packs of five, rotating through standard,
  E, D and C in equal numbers. Among all 5,000 draws there are 148 A
  and 318 B both before and after the requested floors. Lower grades
  changed from 509 C, 830 D, 1,263 E, 1,932 F to 1,511 C, 1,440 D,
  1,116 E, 467 F. The 5,028 candidate positions included 28 collisions
  or rejections. Accepted distances had a 49.45 pc median and
  105.23 pc 90th percentile. Retrying a blocked position preserved
  the original grade, surface and deposit roll.
* Nurin, simulated order, five worlds with a floor at C, ×3600.
  Comparing each dossier, physical initial reserves and the private
  journal in one read-only snapshot gives 309,199 T on each side.
  Five promised, five delivered, one cancelled offer, zero residual.
  A mined deposit still reconciles. Missing live deposits invalidate
  the audit. After supernova, replay the original deterministic
  climate, grade and deposit draw for the destroyed body and report
  how many reconstructions were required. This read creates no stock.
* Ormir sent 211 passengers and a three-person crew each time.
  The first attempt reached Kamid (40.58 pc) but could only hover
  over its own port on return. A level 1 port had been built after
  the Civil M was already at rest. In a separate career Savoth
  reproduced the level warning before both legs, the refused dock
  and the survival of the ship in orbit. The baseline travelled
  with one tonne each of water and cultured meals.
* The upgraded home port at Ormir paid for level 2 before the trip
  to Saxa. Ten passengers were lost, leaving 42 children, 109 active
  residents and 50 seniors. The party used 0.1642 T/day each of food
  and water at landing. The one-tonne loads therefore offered six
  complete days at constant demand. Verified the docked Civil with
  zero passengers, the new colony and no gifted spaceport.
* Thoke, cold, 37.08 pc. None of the 211 settlers could disembark
  with just water and food. The projected oxygen bill was 103.32 kg.
  A second flight by the starting hauler delivered 1 T of oxygen,
  1 T of water and 1 T of cultured meals. Nine whole oxygen days
  became available. After landing and the Civil's return the saved
  stock was 0.79392 T oxygen and 1.65654 T of each food and water.
  Both hulls were docked. No resources were spawned for this test.

The game-day bill changes with the cohorts. The gauges are projections
from the current manifest and stores. Do not promise the same duration
if another ship starts drawing on the site.

## Round 23. The first workshop after landfall

O5.5b. Use the actual amount needed by an unassisted world to
choose a freighter. The example is a temperate first landing with
an ordinary local research factor. The home port pays the normal
bills to build Invitation (Civil M) and Freightline (Cargo L), a
large port and a warehouse. Ten paid recruits plus the original
freight pilot released at storage suffice for two full crews. No
cargo is placed on either hull by the preparation.

The first development attempt supplied Invitation first to its
full tank of 100. The cargo ship drew the remaining 50 units at
construction. Further refuelling failed with insufficient gas.
With the same 150 initial units credit the first 25 to the Civil
on construction, load another 15 and leave 110 for Freightline
(100 at construction, then 10). Target a temperate ship-to-world
leg shorter than 30 pc. This gives both ships a return margin
even in the loaded forecast. Outbound travel includes the hold
penalty. A typical 24.96 pc voyage, Dralav, showed 46.16 u for
23 t in 24 spaces, leaving 63.84 u and a same-load return
margin of 17.68 u. A half-depleted initial tank is not mandatory
on every voyage. Plan capacity against distance.

A mine was 15 t of ore to study and 8 t to install. A depot was
10 t and 10 t. Keeping ore in the landed freighter still showed
a full shortfall on the planet. Unloading 23 t made the mine
researchable. Eight tonnes remained after research and zero after
starting construction. Cash, knowledge and buildings are separate.
Almim's mine opened at 34 workers and 4.99 t/day. In the first
local sample the remaining water and food measured 0.62462 t each.
A second cargo or local industry is essential. The ore journey
tests construction, not a steady-state economy.

### Round 24 · One plan or a second load of ore

O5.6a, OPTIONAL_SERVICES §6. Keep the 15 T print charge equal to
the mine's full research bill. At both ×1 and ×3600, the production
table, actual container function and analytical comparison agree.
On an empty, eligible surface, ordinary research and placement use
23 ore spaces. A source paying 15 still needs 8 at the destination,
plus one space for the copy. This frees 14 spaces. There is no
creation of raw material or saleable scrap.

| Standard hold | Ore alone | One design and 8 T | Loads saved |
| --- | ---: | ---: | ---: |
| Cargo S · 3 spaces | 8 | 3 | 5 |
| Cargo M · 6 spaces | 4 | 2 | 2 |
| Cargo L · 24 spaces | 1 | 1 | 0 |

These are lower bounds on outbound loads with no other cargo, not
promises of a viable route. Each ship still needs range, food,
water, oxygen and pilot cover. The analytical model includes a
separate configurable cost per trip. This table uses only its slot
and ore totals. The capacity examples with alternative tonnage
and printing discount in the sensitivity suite are hypothetical.
The live port charges the full bill. A scientific discount at
the receiving colony can make local payment cheaper.

The result changes with the destination's inventory. With 23 T
on hand, local acquisition uses no trip. Two prior live L deliveries
paid for 23 T in a single outbound journey. The new Orshm and
Nuxa deliveries used the same hull and just nine spaces. Neither
needed a second ore debit for the research. Keep one slot per
design for now. Consider the relative advantage on extremely
long, low-capacity routes when testing convoy logistics.

## Round 25 · A free world within reach and a fuel worth carrying [TUNE]

P0.4, GAME_BOOK §§19, 22 and 27, DESIGN_GUIDE §§2.2b and 8.3.
These are offline proposals. All numbers and schedules are [TUNE].
The scripts, paired raw runs and assumptions are in
`tools/balance/frontier/`. No live account or economy was sampled.

### A · Keep the join-driven frontier alone

Retain the existing trigger. An accepted birth rolls 1–3 distant
candidates at 800–4,000 pc with up to eight placements each. Preserve
current sight, separation from active assets, founding-world nova
safety, finite deposits, hidden star balances and one-time discoveries.
This adds zero periodic jobs, new records or automatic resource grants.

The main pressure is access. After one closed year, 96.5–97.1% of all
deposit mass remains under the mixed schedule, yet 58.8–60.5% of
founding worlds have exhausted their ore. At 10 / 50 / 200 founders,
41.3% / 34.2% / 20.5% of players have no unreserved target within a
laden Civil M leg. Even with perfect charts, distinct destinations can
serve only 46.9% / 51.7% / 67.6% of players at once. Allow a Civil L
with L3 fuel and the shares rise to 52.3% / 69.6% / 97.8%. Enhanced
plotting, trim and netting raise them to 58.6% / 80.5% / 100%.
These are single-leg ceilings, before crew, cost, diplomacy and relays.

Each cell below gives **closed / steady** means per admitted Sovereign.
Both start with N founders. Steady requests another N uniformly over
365 game days. The third column shows actual mean steady headcount.
There are 64 paired seeds per size. Free worlds include settlements
awaiting completion. T counts all natural deposits including inaccessible
poison seams. Stars are fuel-bearing bodies with positive stock. Ruins
are individual buildings nobody has yet seen at strategic detail.
A silhouette alone leaves the buildings undiscovered.

| N | Day | Steady players | Free worlds | Unmined T | Stars | Ruins |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 30 | 11 | 3.605 / 3.619 | 714,081 / 720,128 | 2.127 / 2.135 | 2.258 / 2.290 |
| 10 | 90 | 12 | 3.186 / 3.243 | 712,794 / 726,606 | 2.127 / 2.132 | 2.163 / 2.203 |
| 10 | 180 | 15 | 3.186 / 3.252 | 707,688 / 725,888 | 2.127 / 2.132 | 2.086 / 2.173 |
| 10 | 365 | 20 | 2.248 / 2.566 | 693,412 / 731,327 | 2.127 / 2.138 | 2.042 / 2.186 |
| 50 | 30 | 54 | 3.591 / 3.586 | 724,513 / 711,602 | 2.118 / 2.102 | 2.166 / 2.124 |
| 50 | 90 | 62 | 3.181 / 3.234 | 723,221 / 690,682 | 2.118 / 2.089 | 1.863 / 1.786 |
| 50 | 180 | 75 | 3.181 / 3.236 | 718,096 / 669,005 | 2.118 / 2.063 | 1.773 / 1.667 |
| 50 | 365 | 100 | 2.246 / 2.572 | 703,847 / 623,221 | 2.118 / 2.038 | 1.718 / 1.563 |
| 200 | 30 | 216 | 3.605 / 3.608 | 591,477 / 590,864 | 1.996 / 1.995 | 1.811 / 1.811 |
| 200 | 90 | 249 | 3.192 / 3.245 | 590,189 / 584,548 | 1.996 / 1.993 | 1.096 / 1.169 |
| 200 | 180 | 299 | 3.192 / 3.239 | 585,088 / 577,786 | 1.996 / 1.996 | 1.003 / 1.120 |
| 200 | 365 | 399.16 | 2.225 / 2.564 | 570,851 / 568,237 | 1.996 / 1.998 | 0.943 / 1.051 |

Each mixed pilot has a 5/12 chance of a first order at age 49.
The rest begin at 225. Orders recur every 180 days. Assume funded ships,
staffed production, continuing demand and a scout every 60 days from
age 45. Different formation ages and the live richness gradient change
per-player tonnes as the universe grows. Holding the final population
at 200 instead, 62 full pairs give 2.227 / 2.570 free worlds and
0.944 / 1.307 unseen buildings after a year. Two incomplete rosters
remain in the primary data. The study guide gives the same comparison
at every size and date, plus dispersion and mineable subsets.

**Stress tests.** At 200 closed founders, changing only the order
schedule to every 60 days from age 49 leaves 1.433 free worlds per
player. Only 0.1% could claim a distinct destination with the same
Civil M. Leaving the optional tonne of water at home in the mixed
case cuts missed orders from 2.4% to 1.2%. The fully intensive closed
case leaves 0.165 unseen buildings per player, versus 1.048 with scout
launches disabled. At 10 intensive founders, even the fitted Civil L
finds no target anywhere in 25 of 64 closed histories. No primary
history exhausted global worlds or ruins. No star flared. The largest
individual withdrawal was 0.383% of its initial stock. The model
harvests natal stars with up to four rigs and stops at full tanks.
Even the smallest S star would require 58 continuously operating rigs
at maximum yield to drain in a year, ignoring damage and tank limits.

**Do not count on admissions alone to rescue a crowded map.** Of
12,800 arrival requests after 200 founders, 54 failed the 512-draw
centre search under mixed activity and 5,654 under intensive activity.
Disabling just the intensive scouts reduced that last count to zero.
These are modeled attempts with one request per new identity. A failed
admission and a skipped bonus are different events. Check placement
pressure separately against actual fleet density. More distant regions
leave short routes unchanged. Replenishing seams or resetting ruins
would erase scarcity or reward repeat visits while those routes still
fail. This first-year result cannot establish indefinite sustainability.

### B · Use the economy table on the matched engine only [TUNE]

| Grade | Both speeds | Burn per pc | Unshielded field HP/day in flight | Signature |
| --- | ---: | ---: | ---: | ---: |
| Cold | ×1.000 | ×0.980 | ×1.020 | ×1.000 |
| Hot | ×1.020 | ×1.000 | ×1.020 | ×1.000 |
| Gas | ×1.010 | ×0.988 | ×0.970 | ×1.000 |

Apply once after load and equipment, before pricing the trip.
Preserve tooling at build, same-grade loading, neutral mixed probes
and the personal ship. Keep off-diagonal efficiency dormant. Leave
hover, sling charge, combat, junk and sensor geometry unchanged.
For a fixed field crossing before the HP floor, wear scales with
rate divided by speed. Hot breaks even, gas saves 3.96% and cold
pays 2% for its greater range.

The current diagonal and seven alternatives priced all nine standard
hulls, probes and the personal ship on 15 routes, including 54.41 and
178.65 pc. There were 1,605 typed cases per grade plus 120 controls.
The proposal loses no baseline outward or same-load return case.
Outward counts rise from 884 to 888 per grade. Return counts change
from 535 to 541 / 535 / 539 in cold / hot / gas order. In 888 cases
with competing feasible fuels, none strictly beats all competitors
on time, burn and actual HP together. Cold and hot each have two
additional sole-feasible wins. This conclusion survives adding
central and grazing scanner exposure and weighting by local supply.

Of 16,640 home ports, 5,614 / 5,620 / 5,406 start with a cold / hot /
gas star. Each receives only its natal fuel. Even assuming matching ships and L3
tanker access to stars in the L1 sky, just 35.3% / 52.3% / 68.1% of
homes in the three sizes have all grades in reach. At the nearest
foreign starter, the proposal keeps all 16,640 empty Cargo S legs and
raises one-tonne deliveries from 15,592 to 15,723. Returned trips
rise from 5,263 to 5,304 with an assumed matching seller and an
empty return. The split and roles tables cut the empty hot range
from 240 pc to 230.77 and 235.29 pc, losing 42 and 22 legs.

In the flat alternative, hot wins on all 890 comparable cases without
signature, including four sole-feasible routes. It wins every one of
12,752,810 locally weighted comparisons where available. Making that
choice depend on a larger detection radius would change who can see
whom. The reserve and diagonal tables give gas only two wins at a
5 pc rig offset on outbound time plus replacement fuel time. Reducing
gas burn from ×0.990 to ×0.988 gives cold / hot / gas wins of
0 / 668 / 220 at 5 pc, 155 / 357 / 376 at 5.5 pc and 607 / 42 / 239
at 6 pc. At 100 pc with that middle yield, an empty Cargo S prefers
hot, an empty Cargo L prefers gas and a full Cargo L prefers cold.
All three can return without a refill. The guide derives the two
breakpoints directly from the drive. Median margins are 8–14 game
minutes across those equal-supply tests. No single margin exceeds a
normal 24-hour yard change. Local stock and repeated routes should
guide the build. Market prices and actual traffic remain unmeasured.

### Round 26 · Openings, gear, combat and the Exchange

O3.4, O1.39, O2.30 and O2.31. Simulator, seeds, 25 tables and replay commands
are in `game/packages/shared/src/balance/`. It uses the shared rules and
the pure production function, without a database or a browser.

| Question | Measure | Decision |
| --- | --- | --- |
| Openings, 1,024 seeds | No extinction, famine or illness death in ten days | Keep |
| Research before the first mine | 152 colonies left without ore for a mine, 0 with 8 T kept | Warn before the order (O1.39) |
| Primer charged one hour, 300 pc | 30 days become 20.04, against 29.98 if the boost expires | Boost ends with its charge (O2.30) |
| Ore hopper on current holds | No extra ore in 51 cases | Read the effective hold after O2.28 (O2.31) |
| Late parcel, empty depot | Seller recovers up to 900 mT lost by the buyers | Late parcel pays them first (O3.4) |
| Remote lien of the whole stock | Plunder falls from 27.5 T to 0 | Half of the stock at most (O3.4) |
| Fee on small slices | 0 paid on 10 T | Round up (O3.4) |
| Seven days to deliver 1 T | 10 of 91 lanes feasible, 56 with ten days | Ten days (O3.4) |

Three proposals are set aside. A minimum ore deposit for starters would
weaken the scarcity that trade answers, for 9 colonies in 1,024. A 20 % bond
nearly doubles collateral for a modest gain. Medium air batteries and the
Civil M invoice stay as they are.

### Round 27 · What the player can actually settle on channel 4

O3.4 and O3.2d/f. The deterministic study in
`packages/shared/src/balance/bourseRound.test.ts` now applies the live
Round 26 rules. Keep the 7, 8 and 10 day sweeps as a comparison. The
10-day deadline raised feasible 1 T trips from 10 to 56 of 91. For
3 T the ten-day result remains 11 of 91. Cargo capacity alone is not a
guarantee of range. At 1× and 3600× a tie with the deadline is late.
A 110 T depot can pledge 50 T and its 5 T bond. The other 55 T remain
exposed. Local operations can subsequently spend free supplies. Keep
that case in the loss simulation. Across 1,001 free-stock levels the
late return rule gives no positive advantage from withholding delivery.

**Receipts.** A round trip at par for two visitors, 10 T each way,
costs 50 mT of each resource in one block, 60 in ten fills per leg and
200 in one hundred. The comparison and both receipts show the net.
With a merchant selling to another account, one hundred 100 mT fills
at 0.005 each consume one mT of quote each because the half tick rounds
up. The visitor is short 100 mT of base to reverse the entire position.
A smaller 9,800 mT reversal at exactly the same price leaves the
merchant down 100 mT in ore and up 52 mT in water. The two positions
balance. A last price alone is a poor guide to small trades. Show
quantity, the rounded fee and executable proceeds together. Keep the
rounding exposure under observation, especially on thin books.

**Played check.** Two live development accounts at 6500×, Drarim and
Zemi, 150.78 pc apart. On a 30 T depot the visitor selected 49 %. A
9 T bid at 2 plus its bond needed 19.8 T against 14.7 available. The
receipt refused it with a 5.1 T shortfall. A 1 T trade yielded 997 mT
of ore. A 300 mT resale yielded 598 mT of silicon. The remaining
obligation fell to 1,402 mT. Both crews reached the other port with
their respective loads. The visitor collected 600 mT in Drarim and
97 mT in Zemi. The other pilot collected the promised 100 mT of carbon.
Both claim lists were empty after collection.

### Round 28 · What remains after a forward resale or an option

The ordinary dev careers `commerce` and `clearing` supply accounts that
have already flown to meet. Their Exchange starts empty. No posted
offer, reputation, deposit, invented title or claim is granted. The
following observations used the keyboard and mouse after login.

- Two pilots at ×3400 and again at ×3700 on the narrow bridge. A forward
  for 1 T of ore against 2 T of silicon at seven days yielded 997 mT
  of ore. The spot book and the fourteen-day book had no such order.
  Reselling 300 mT at the same maturity yielded 598 mT of silicon.
  The same two net balances survived a reconnect. At maturity the
  visitor could seal 697 mT and the manifest required 1,402 mT in the
  opposite direction. No cargo was shipped before that date.
- Two pilots at ×1. A call written against 1 T of ore cost 300 mT of
  silicon. Its buyer put the right back on sale for 500 mT and withdrew
  the offer. The place then closed. Exercise was still possible for
  the original buyer. The posted position was 997 mT of ore.
- Three pilots at ×1. The first buyer paid 300 mT for a put and sold
  the whole right to the third pilot for 500 mT. The 25 bp fee on 500
  rounds up to 2 mT. The reseller held a net claim of 198 mT awaiting
  delivery. The last holder exercised, owed 1 T of ore and could
  withdraw 1,495 mT of silicon after the 500 mT premium and 5 mT fee.
  The house held the other side. The original holder could no longer
  exercise. A positive balance alone does not imply local availability.
- At ×4200, withdrawing a first unsold offer exposed the returned tonne.
  A second option was bought. After reconnecting and waiting seven
  game days, the right disappeared from both accounts. Its 300 mT
  premium was still payable. The ore had not changed hands.

The four cases support the date, custody, fee and netting rules. They
are not estimates of fair premiums. No price oracle, leverage or
additional asset is needed for these trades.

### Round 29 · Reserving one gun per side in live fleet duels

Measured by `src/balance/duelRound.test.ts` in the shared package. This is a fixed-range comparison of ready, unoccupied hulls. Neither side leaves, jettisons cargo, boards a vehicle or receives new orders. It does not estimate the cost of reaching that range. The calculations use the same battery, observation, armor and fitting rules as live fire.

- All 36 mirror cases end with both sides falling in the same volley. Three weapon choices and three armor levels on each S, M and L hull, plus the same nine S matchups with an external observer. Death occurs on the first volley reaching the armor total.
- With one, two, five and nine identical hulls opposing one same-size hull, all twelve comparisons spend one shot per side per round. Each larger wing loses one hull, however many reserves it has.
- A single installed cassette saves the lone unsupported S against its unmodified twin. Against an M or L twin the repair does not buy a survivor. The cassette costs one accessory slot plus fabrication and installation, cannot be reused, and the engineer trades half a salvo for up to twelve points of hull. This does not imply a standing repair plan is optimal.
- The M salvo router delivers 24 piercing damage against 30, 25.5 or 21 conventional damage at armor I, II or III respectively. Piercing only passes conventional damage at III. Fan fire delivers 6 per unarmored target from the same battery. One to five legal targets take 6 to 30 total. Six and eleven contacts still take 30 across five targets. A single legal interposing hull does not receive the returning four shares.
- The actual two-captain flight at Velix also gave 3.6 HP of damage on the first unassisted S evasion shot and 7.2 HP on the regular shot in the separate garrison journey. The cargo had a legal escape window. These runs do not establish balance for grouped arrivals or ground batteries.

### Round 30 · How many people actually leave their post? [TUNE]

O6.30 and O6.39. On a drop from 200 to 199 adults with shifts of 35, 7, 7, 3 and 1, rounding down per building left 48 workers. The new total is 52. With 198 adults remaining on the next count the total stays at 52. At 100 adults it is 26. The retained fraction belongs to the colony. It cannot staff an extra post on its own. No jobs are filled on population growth.

Replayed development careers on each side of the change (08c1a30 and the O6.39 implementation). Run prepareCareer with opening indices 0, 1, 3 and the control, reserve, paired and steady policies. For each of these twelve pairs use opening at normal time, opening at accelerated time (3,600) and returning at the same accelerated time, in separate databases. These 72 histories include three starts per policy, not 72 independent layouts.

| Mean per opening at normal time | Before | With shared rounding |
| --- | ---: | ---: |
| Residents on day 7 | 327.826 | 327.826 |
| Staff on day 7 | 183 | 187.25 |
| Residents on day 15 | 339.707 | 339.707 |
| Staff on day 15 | 179 | 182.25 |
| Staff on day 30 | 188.5 | 188.5 |
| Ore on day 30 (t) | 157.90 | 157.59 |
| Light steel on day 30 (t) | 132.96 | 133.22 |
| Colony hardware (days) | 49.77 | 49.81 |
| Second planet (days) | 55.51 | 55.55 |

At both revisions all twelve fresh accelerated accounts reached the 45 real day recruitment restriction. All twelve returning accounts at that speed matched the corresponding normal-time staff totals on days 7, 15 and 30 and settled within 0.00004 game day of the corresponding normal run. The new range at normal time was 52.52 to 61.87 days. Control averaged 52.95, reserve 54.11, paired 58.70 and steady 56.45. **All four still miss the 30 to 45 day design target.** The extra early staff prevent disproportionate losses in small shifts. The effect on settlement time is mixed and tiny on average. Look at capital, equipment and departure timing separately before changing costs.

For the incident itself, two new accounts in empty development worlds played soloWorld at 1,152 × 720 and 1,440 × 900. On each, turn the water service off, wait for the physical reserve to run out and the emergency countdown to start, restore service, sign out, sign in and pass the original deadline. Counts on the displayed age bands went from 64 / 191 / 95 to 38 / 185 / 95. Water and food were both recovering. The game used its ordinary service commands. These two visits exercise the same opening on different screens.

### Round 31 · Where the first colony ship waits [TUNE]

Development only, O6.40. On each index 0 through 11 use prepareCareer with control, reserve, priority and late. Run opening at 1, returning at 3,600 and opening at 3,600 in fresh demonstration databases. This gives 144 histories on twelve matched layouts. Returning is an eligible historical account, never an exception to the real recruitment delay. No hardware, passengers, discounts or fuel grants.

Each line below describes successful fresh normal-time careers. The seven intervals are consecutive game days, from registration through the first active shipyard, funds for the hull, actual construction, the remaining colony program, preparing and paying for departure, the crossing and confirmed ownership. Stopped runs are included in the denominator and have no invented travel times.

| Sequence | Settled | Yard | Saving | Assembly | Program | Ready to depart | Flight | Establish | Mean total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Control | 5/12 | 33.20 | 10.20 | 1 | 3.80 | 0 | 1.95 | 3 | 53.15 |
| Reserve fuel first | 9/12 | 33.22 | 10.22 | 1 | 3.78 | 1.72 | 1.79 | 3 | 54.73 |
| Reserve, prioritise metal | 9/12 | 31.56 | 12 | 1 | 3.67 | 1.72 | 1.79 | 3 | 54.73 |
| Prioritise metal, second furnace after the refinery | 9/12 | 35.64 | 9.56 | 1 | 4.39 | 1.72 | 1.79 | 3 | 57.10 |

Five controls failed on hiring and two on fuel. The other three sequences protected departure before recruiting and took real replacement shifts when short. In each, three starts still lacked fuel. Do not compare the mean of five successful controls to nine different successes as a speedup. The same nine succeeded under all three fuel-first sequences. Priority lent up to a quarter of working support shifts to extraction and light steel. It moved the yard forward, then spent the gain waiting for the Civil M bill. Five arrivals improved, one was unchanged and three were later, with zero net gain. All nine late-furnace arrivals were 0.50 to 3.25 days later than reserve.

Across all 48 normal histories the earliest settlement was 51.97 and the latest 59.39 game days. **Zero reached the target window of days 30 to 45.** Hardware alone, including blocked careers, averaged 48.17, 48.17, 48.25 and 50.52 days. All 48 accelerated returning histories matched their normal success or refusal, and successful times differed by at most 0.00004 game day. The 48 fresh accelerated registrations each encountered the 45 real day recruitment check. Revisit the combined material bill upstream of launch separately from real eligibility. No rules changed here.

Separate player evidence on an already advanced industry career (voyage 71) reached Nuri with 201 residents after the paid launch and establishment. This exercises the journey and does not measure the date from registration in the table.

## Round 32. How often a trip crosses a world

Development only, O2.47. Fresh galaxies rebuilt with the placement rules of the
generator, without a database. Four universe seeds, 1,000 players each, about
5,000 worlds. A world is met when the straight line passes within the radius,
between the two ends. 2,000 seeded trips per kind and per seed. The trips to
neighbours join each player to the five nearest, 5,000 per seed. The ranges cover
the four seeds.

| Trip | Median length (pc) | Met at 1 pc | Met at 2 pc |
| --- | ---: | ---: | ---: |
| Inside a pocket | 41 to 42 | 0.8 to 1.6 % | 2.1 to 2.9 % |
| To one of the five nearest players | 200 to 203 | 3.7 to 5.0 % | 7.7 to 8.7 % |
| To the player's own far world | 2,426 to 2,575 | 31.9 to 32.4 % | 51.5 to 52.7 % |
| Between any two players | 3,046 to 3,194 | 46.4 to 47.6 % | 69.0 to 71.0 % |

With 100 players at 1 pc, the same trips give 0.1 to 2.1 %, 3.2 to 6.2 %, 12.0
to 16.1 % and 14.3 to 18.3 %.

The last line is not a usual trip: it crosses the galaxy, six times the range of
a small cargo with improved tanks. Per 1,000 pc, a line meets 0.16 to 0.25 world
outside the pockets. **The radius stays at 1 pc.** Stops are rare near home and
belong to long expeditions.

One day of hover costs a small hull 0.2 u, the fuel of 1 pc. A probe on the
longest return trip, 1,386 pc, keeps 0.7 u, which is eleven days of hover at
0.06 u. No probe value changes.

Not measured: settlers lost, tolls, later colonies, telescopes and artificial
worlds. These are galaxies at registration, not after months of play.

## Round 33. Founding supplies taken from the departure world [TUNE]

Development only, O2.37. Measured on 4c7d570, before O2.29 and O2.30 changed fuel and travel. Returning careers at normal time, indices 0 to 3, four sequences, before and after the change. The player is a script that uses the ordinary orders. It buys nothing from other players. After the change it opens a hydrogen, an oxygen and a phosphor mine, then a waterworks and a farm, and keeps 2 T of each supply at home. Game days from registration to confirmed ownership of the second world.

| Sequence | Before, index 0 / 1 / 2 / 3 | Mean | After, index 0 / 1 / 2 / 3 | Mean | Change |
| --- | --- | ---: | --- | ---: | ---: |
| Control | 52.95 / 53.37 / blocked / 52.52 | 52.95 (3/4) | blocked / 74.37 / blocked / 60.77 | 67.57 (2/4) | not comparable |
| Reserve fuel first | 53.95 / 54.37 / 55.65 / 54.02 | 54.50 | 87.45 / 78.37 / 97.90 / 63.27 | 81.75 | +27.25 |
| Reserve, prioritise metal | 53.45 / 53.87 / 55.15 / 55.02 | 54.37 | 92.20 / 90.37 / 94.40 / 81.77 | 89.69 | +35.32 |
| Second furnace after the refinery | 56.45 / 55.37 / 58.15 / 57.27 | 56.81 | 87.45 / 83.87 / 93.15 / 84.02 | 87.12 | +30.31 |

The blocked controls stopped on the price of a recruit (oxygen before, lithium and phosphor after). In two careers of index 2 the last inputs ran out and the ship left with less than 2 T at home.

A starting world holds 22 to 24 T of oxygen and 35 to 39 T of water and food. The residents use about 0.3 T of water and food per day, so the meals and the water must be produced on trace mines. That wait explains most of the delay. The sequence opens its farm late, after the shipyard. A player who farms earlier or buys food should be faster, so read these figures as slow play and not as a floor. Before the change no career reached the window of days 30 to 45 either. Nothing was tuned in this round. O6.49 takes the pace further.

## Round 34. What a conquest takes once a stock is fully open

O3.7. `shareStudy` in `game/packages/shared/src/balance/bourseRound.ts` uses the
shared cover rules on one world holding 100 T of ore. A conquest takes 25 % of
what is left in stock. The owner signs the largest legal remote sale, bond
included, or has a pilot accept the largest legal carrier reward.

| Share | Sold (T) | Locked (T) | Taken while the order rests (T) | Taken once traded (T) | Taken with a reward accepted (T) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0 % | 0 | 0 | 25 | 25 | 25 |
| 25 % | 22.727 | 25 | 25 | 18.75 | 18.75 |
| 50 % | 45.454 | 50 | 25 | 12.5 | 12.5 |
| 75 % | 68.181 | 75 | 25 | 6.25 | 6.25 |
| 100 % | 90.909 | 100 | 25 | 0 | 0 |

A resting order protects nothing at any share. A trade protects its cover, but
the goods must still reach the buyer within ten game days, with the bond, the
containers and the convoy at risk. Water, food and oxygen keep the vital reserve.

A carrier reward needs one executed trade of 0.1 T, then locks goods with no
bond. Once a pilot has accepted it, a conquest does not take it. As long as
nobody has, it returns to the stock before the plunder, like a resting order
(O3.11). An accomplice can still accept it, for 24 game hours at a time,
the loading window, with a crewed ship that has visited both ends.

Not measured: how often players would arrange such trades, occupation time
against trade time, and worlds with mixed stocks.

## Round 35. One basis for a person, aboard and on a world [TUNE]

Development only, O2.38. `node packages/shared/src/balance/runRounds.mjs crews`, from `game/`. Pure calculation on the shared rules, no player simulated.

**Basis.** 1,024 starting worlds, residents fed at each of the two former rations. Days before the opening food or water runs out, without any production.

| Ration | Draw of the world | Shortest | Median | Longest |
|---|---:|---:|---:|---:|
| 0.001 T, resident | 0.286 T/day | 111.7 | 129.2 | 146.6 |
| 0.010 T, crew | 2.864 T/day | 11.2 | 12.9 | 14.7 |

Round 33 already found that meals explain most of the wait for the second world. The basis is 0.001 T.

**Range.** Every hull keeps its rated crew-days for each people, because each reserve is sized on the people aboard. Only the small combat hull is limited by its crew, at 61.2 pc for a tank of 200 pc, as before. Every other hull is limited by fuel.

| Small cargo, 14 days, one pilot | Human | Forged | Vess |
|---|---:|---:|---:|
| Load | 36.4 kg | 7.7 kg | 26.6 kg |

**First departure.** The allowance of 200 days weighs 520 kg for a Human, 110 kg for a Forged and 380 kg for a Vess. With the former 2 T of food, water and oxygen, a Forged pilot would be on standby and a Vess without a meal on the first day.

Not measured: the delay to the second world in played careers, and the price of cultured meals for a captain whose first pilot is a Vess. O2.39 measures the second colony.

## Round 36. What the gyro stabilizers save [TUNE]

O2.45. `landingWearStudy` in `game/packages/shared/src/balance/accessoryRound.ts`.
A landing costs 1 % of the hull. The study counts every ton of the accessory and
of its fitting, and the light steel of the repairs it avoids, 0.1 T per point.

| Hull | Wear per landing, bare / standard / enhanced (HP) | Landings that pay for the standard / enhanced model |
| --- | ---: | ---: |
| Combat S / M / L | 0.6 / 0.3 / 0.15, 1.8 / 0.9 / 0.45, 7 / 3.5 / 1.75 | 833 / 1000, 278 / 333, 71 / 86 |
| Cargo S / M / L | 0.8 / 0.4 / 0.2, 1.6 / 0.8 / 0.4, 4 / 2 / 1 | 625 / 750, 313 / 375, 125 / 150 |
| Civil S / M / L | 0.7 / 0.35 / 0.175, 1.5 / 0.75 / 0.375, 3.8 / 1.9 / 0.95 | 714 / 857, 333 / 400, 132 / 158 |

A bare ship loses half its hull in 50 landings, 100 with the standard model and
200 with the enhanced one. The steel saved never pays for it on a small hull in
ordinary play. The reason to fit it is a route that lands often, far from any
workshop. The price is close to the lowest of the catalogue, so it stays.

Not measured: the value of the general slot it occupies, nor the time a ship
spends in a workshop.

## Round 37. Time left and wear once the threshold is per star [TUNE]

O2.49. `starFlareStudy` and `flareFloorDays` in
`game/packages/shared/src/balance/starFlareRound.ts`, pinned by its test. Days
are game days; at the production speed (`TIME_SCALE` 4) four of them pass in one
real day.

**Time left when the smallest star starts to flare** (class S, 2,500,000 u).
The threshold is 1 %, 5 % or 20 %, that is 25,000, 125,000 or 500,000 u.

| Distance | Yield, one hull | One harvester: 1 % / 5 % / 20 % | A hundred: 1 % / 5 % / 20 % |
| --- | ---: | ---: | ---: |
| 0 pc (rig takes 80 HP/d) | 120 u/d | 208 / 1,042 / 4,167 | 2.1 / 10 / 42 |
| 4 pc (rig takes 3.2 HP/d) | 30 u/d | 833 / 4,167 / 16,667 | 8.3 / 42 / 167 |
| 5 pc | 16.875 u/d | 1,481 / 7,407 / 29,630 | 15 / 74 / 296 |
| 5.01 pc | 16.763 u/d | 1,491 / 7,457 / 29,828 | 15 / 75 / 298 |

Shortest warning: a hundred hulls at the star, 1 % of the smallest sun, 2.1 game
days, about 12 real hours in production. A captain who connects once a day can
miss it. Longest: the largest sun a draw allows (class L, 120,000,000 u) at
20 %, 200,000 game days for one hull. Such a star stays "unstable" for good.

**Wear of a long flare**, whole hull without repair down to the 1 HP floor (the
share lost is the same for every hull; a cargo S has 80 HP):

| Where | Share lost per game day | Days to the floor |
| --- | ---: | ---: |
| Within 5 pc, climate field shielded | 5 % | 19.8 |
| Within 5 pc, in the field, unshielded | 10 % | 9.9 |
| Same, enhanced flare dampers | 2.5 % | 39.5 |
| 4 pc, pumping, unshielded | 10 % + 3.2 HP | 7.1 |
| 5.01 pc, field shielded | none | never |

The floor is reached in 10 to 20 days while a flare lasts months to years. After
it, the flare costs nothing more: the toll never destroys.

**Defect of balance, named, not changed.** The flare wear stops at
`HAZARD_RADIUS_PC` = 5 pc, where the rig's own damage also stops. A harvester at
5.01 pc instead of 5 pc loses 0.7 % of its yield (16.763 against 16.875 u/d) and
pays no flare wear at all, however long the flare lasts. The warning then asks
nothing of a careful harvester until the supernova, which the radius R_nova
(40 pc for a class S) makes unavoidable within reach of the star. Neither
constant was touched by this unit.

Not measured: how many hulls players will in fact put on one sun, the share of
the pumping done by others, and how often a captain looks at the chart.

## Round 38. The worst and the best draw of a speciality [TUNE]

O2.40. `specialitySpread`, `strongestStacks` and `drawnPairs` in `game/packages/shared/src/balance/specialityRound.ts`. The study calls the rules of the game, never a copy. The baseline is a world with nobody at work: 102 h to raise a building to level 3, 20,330 T for every unlock, a fee of 2.5 T on a trade of 1,000 T, 20 hails per 24 h, 6 salvoes for a bare medium warship against its twin, 50 settlers lost in 1,000.

| Rarity | Draw, worst / best | Building time (h) | Every unlock (T) | Fee paid (T) | Fee collected (T) | Hails | Salvoes | Settlers lost |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Common | 2 / 6 % | 99.96 / 95.88 | 19,923 / 19,110 | 2.45 / 2.35 | 2.55 / 2.65 | 21 / 23 | 6 / 6 | 30 / 0 |
| Uncommon | 4 / 12 % | 97.92 / 89.76 | 19,517 / 17,890 | 2.40 / 2.20 | 2.60 / 2.80 | 22 / 26 | 6 / 6 | 10 / 0 |
| Rare | 6 / 18 % | 95.88 / 83.64 | 19,110 / 16,671 | 2.35 / 2.05 | 2.65 / 2.95 | 23 / 29 | 6 / 6 | 0 / 0 |
| Epic | 8 / 24 % | 93.84 / 77.52 | 18,704 / 15,451 | 2.30 / 1.90 | 2.70 / 3.10 | 24 / 32 | 6 / 5 | 0 / 0 |
| Legendary | 10 / 30 % | 91.80 / 71.40 | 18,297 / 14,231 | 2.25 / 1.75 | 2.75 / 3.25 | 25 / 35 | 6 / 5 | 0 / 0 |

- **The spread is felt, not decisive.** Inside one rarity the best draw is worth three times the worst. On the whole programme of a building that is 4 h for a common engineer and 20 h for a legendary one. In 9,994 pairs of real pods of one type and rarity the median ratio is 1.35 and the widest 2.98.
- **Rarity and luck overlap.** The best common (6 %) equals the worst rare (6 %). A pod of low rarity can be worth keeping. This is wanted by GAME_BOOK §12.
- **Strongest stacks.** Three Industrialist voices with the best legendary engineer: building time × 0.35. Three Scientific voices, a centre of level 3 and the best scientist: × 0.5, the cap of the unlocks holds. Hails + 75 %.
- **Soldier.** Fire grows with every point, but under 20 % it does not save a whole salvo in a duel of bare medium hulls. It counts in fleets and against armour, where damage adds up.
- **Pilot.** The last column of this table took the whole draw off the risk: from a draw of 5 % nothing was lost. The pilot now takes off a sixth of the draw; Round 48 replays the column.

Kept as they are: scale 1 for every speciality, one hail for two points. Not measured: the price that players will give to a good draw, the ground fire of a whole siege, and trade with several merchants at both ends.

## Round 39. Three peoples on a starting world [TUNE]

Development only, O2.39. `node packages/shared/src/balance/runRounds.mjs peoples 1024`, from `game/`. The careers of Round 9 (policy `reserve`) replayed on the same 1,024 worlds, with humans only, then with the drawn mix. Pure calculation on the shared rules, no player simulated.

**Second colony.** "New teams" supposes that no team ever settles, which is the worst case. All three reach a second world on the same 630 worlds, and the other careers stop for the same reasons.

| World | Shipyard, day | First hull, day | Second colony, day (p10 / median / p90) | Change, median | Births by day 10 |
|---|---:|---:|---:|---:|---:|
| Humans only | 33.5 | 45.25 | 53.71 / 54.83 / 55.93 | – | 10.7 |
| Mixed, settled teams | 33 | 44.75 | 53.50 / 54.59 / 55.67 | −0.25 | 8.7 |
| Mixed, always new teams | 34.25 | 46.75 | 55.54 / 56.69 / 57.88 | +2 | 7.4 |

The mix neither opens nor closes the window of days 30 to 45, which O6.49 takes further. Fewer births cost about 17 residents out of 411 on the day of departure.

**Supplies.** A starting world holds 41 Forged and 63 Vess in the median. Its fuel cells and cultured meals last 129 days in the median and 115 in the lowest tenth, like its food and water. Its silicon would pay the parts for more than a thousand days if nothing else used it. No career put a Forged on standby.

**Wear.** Without a workshop, 39 % of the Forged are worn out when the first expedition leaves, that is about 16 of 41. They wait and nothing is lost. A level 1 workshop at its best crew, 70 % of its posts, overhauls four a day and keeps 400 Forged in service. At all its posts it does 0.541 a day, which still keeps 54 in service.

**Price of a Forged, changed.** The study proposed 12 kg of steel, 4 kg of silicon and 5 kg of cells. Over 100 days a maintained Forged then used 46 kg of material and a neglected one 12 kg: neglect was the better choice. The price of a new Forged and of an overhaul is now ten times higher.

| One Forged, 100 days | Silicon | Steel | Total | Overhauls |
|---|---:|---:|---:|---:|
| Maintained | 60 kg | 40 kg | 100 kg | 1 |
| Neglected | 40 kg | 80 kg | 120 kg | 2 |

The upkeep also keeps 4 % of extra output and half of the workshop free.

Not measured: played careers, the price of cultured meals once the opening stock is gone, a blockade of silicon on a large mixed world, and combat.

## Round 40. What a Crusader builds far from a world [TUNE]

O2.46. No new price. Every bill, attack and hull value is the one of a world.

| Value | Aboard | On a world |
| --- | ---: | ---: |
| Probes per game day | 5 | 5 per active pad |
| Ground vehicle | 12 h | 48 / 24 / 12 h by district level, shortened by production and military interval |
| Places S / M / L | 54 / 36 / 18 | the same for three private level 3 warehouses, plus the ground buffer |
| Vehicle queue | shared with items and hulls | one line per military district |

Five probes of level 3 cost 375 T of ore and 225 T of silicon, or 600 T of the 800 T of stores, and up to 87.5 T of fuel. A full set of 108 vehicles takes 54 game days of a queue that builds nothing else. The bill of a stargate yard plan is 1,700 T, twice the stores: it needs deliveries during the work.

Not measured: a campaign supplied by a Crusader against one supplied from a world, and the value of plans printed without the research of a world.

## Round 41. The start of a second medium world at three quarters [TUNE]

O5.22. `game/packages/server/test/unit/secondWorldGovernance.test.ts`, on the production engine: 200 settlers (`COLONY_MIN_SETTLERS`), medium temperate world, ore, hydrogen and oxygen mines, waterworks, the seed stock of a colony, no governor, no ship.

| State | G | Ore per day | Days to pay a mine to L2 (24 T), then L3 (48 T), from mining alone |
| --- | ---: | ---: | --- |
| Governed | 1 | 10 | 2.4, then 4.8 |
| No governor (new rule) | 0.75 | 7.5 | 3.2, then 6.4 |
| No governor (former rule) | 0.5 | 5 | 4.8, then 9.6 |

Water never runs short at any of the three rates (the chain makes more than ten times the need): the rate sets the pace of a second world, not its survival. The missing governor still costs a quarter of every output. Not measured: research, the freight from the first world, and a full opening of the second world.

## Round 42. A night of eight real hours away [TUNE]

O6.54. `game/packages/server/test/unit/absenceRound.test.ts`, from the shared rules and the founding grant. At speed 4 the night holds 32 game hours, against 8 at speed 1.

| What can be lost | Speed 1 | Speed 4 |
| --- | --- | --- |
| Vital stocks of a founding world (32 T of water and of food, 350 people) | 0.12 T each | 0.47 T each: more than sixty nights in store |
| A world that runs dry as the night starts, people lost to thirst (worst daily reading) | 1/9 | 4/9 |
| The same, to hunger | 1/30 | 2/15 |
| A level 1 ore mine whose storage is full (output not produced, at the 10 T a day of Round 41) | 3.3 T | 13.3 T |
| Occupation of a world (24 game h) | cannot end | can end after 6 h |
| Boarding, emergency, fire, claim | 2 h, 2 h, 6 h, 2 h real | 30 min, 30 min, 1 h 30, 30 min |
| Impoundment (72 h), unemployment (3 d), colony grace (14 d), a full death clock | do not end | do not end |

Reading: a supplied world loses nothing by sleeping. The two losses that grew are a dry world (four times as many dead) and an undefended world under assault outside the shield of a new account. The second protection of an absent defender, no fall before 36 game hours (COMBAT §29.3), is specified and not served: it would cover this night. The shield (14 real days) outlasts the wait before the first recruitment (11 days 6 h). Not measured: played assaults, market orders filled during the night.

## Round 43. A second planet inside its window

O6.49. Published head `c2e03f7`, 26 December 2026, development databases only. The twelve openings of Round 31 (indices 0 to 11), four scripted sequences, 48 careers for each set of costs, observed for 100 game days. A career that never leaves counts as refused and stays in the medians.

```sh
# one fresh database per career, from game/packages/server
ATG_OPENING_INDEX=<0…11> TIME_SCALE=1 DATABASE_URL=postgres://…/atg_dev_proof_returning_<n> \
  node --import tsx src/db/prepareCareer.ts opening <control|reserve|priority|late>
# the shared model, from game/packages/shared
node src/balance/runRounds.mjs starter 256 reserve 1 returning
```

**The script first.** On the published head 19 of 48 careers settled and six stopped on an error of the script. The scripted player opened a farm it did not need, closed a mine too early, gave a Vess no meals, left with less fuel than its target asked and counted workers who were still building. These are faults of the player, not of the economy. The table compares sets of costs played by the same repaired script.

| Costs (one more change on each line) | Settled | Median, refusals counted | Range | First yard | Civil M | Equipment | Launch |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| Before: load 30 / 30 / 20 T, yard 150 / 80 / 20, Civil M 110 / 30 | 32/48 | 89.50 | 59.21 to 95.63 | 35.3 | 71.0 | 74.0 | 81.5 |
| 1. Founding load 12 / 12 / 8 T | 41/48 | 58.87 | 52.44 to 65.63 | 34.0 | 45.0 | 48.5 | 53.5 |
| 2. First yard 75 / 40 / 10 (**retained**) | 48/48 | 50.37 | 49.03 to 54.13 | 26.0 | 36.0 | 40.5 | 45.5 |
| 3. Civil M 70 / 20 (not retained) | 48/48 | 50.00 | 49.03 to 51.63 | 26.0 | 31.0 | 36.0 | 45.5 |

Days are medians. No career of any set settles before day 45.

**By sequence, with the retained costs**

| Sequence | Settled | Median | Range |
| --- | ---: | ---: | --- |
| Control | 12/12 | 49.93 | 49.03 to 51.33 |
| Reserve fuel first | 12/12 | 50.69 | 49.53 to 54.13 |
| Reserve, prioritise metal | 12/12 | 50.69 | 49.92 to 54.13 |
| Second furnace after the refinery | 12/12 | 50.92 | 49.42 to 54.13 |

The reserve sequence was played again at `TIME_SCALE=3600`: 12 of 12, the same median of 50.69 and the same range. The clock does not change the result.

**Why the target moves.** The first recruitment opens on game day 45 (O6.54, an owner decision) and a Civil M needs three recruits. The crossing takes about 1.7 days and the establishment three. With the half-price yard the equipment is ready around day 40 and waits for the crew: the cheaper Civil M gains 0.37 day on the median and is not kept. No price can bring the median into the window of days 30 to 45, so DESIGN_GUIDE §19 now asks for **45 to 60 game days**. The industry must be ready before the crew. All 48 careers of this series meet it.

**What is retained.** The founding load is 12 T of food, 12 T of water and 8 T of oxygen instead of 30, 30 and 20. The first yard costs 75 T of ore, 40 T of light steel and 10 fuel cells instead of 150, 80 and 20, and half of that again for the site. The Civil M, the levels of the yard and the colony programme keep their price.

**Careers that never left.** With the former costs, 16 of 48. Six controls (indices 0, 1, 2, 4, 5, 6) could not pay a recruit: hull, yard and founding stock had taken every good that a recruit accepts. Nine reached day 100 before a launch or a landing: reserve 1, 4 and 8, priority 4, 6, 8 and 10, late 4 and 8. They were still producing 30 T of water and food on trace mines, where the smaller load is already in the starting stock. One (priority 2) had no ore left to open a mine. The new load removes the last two causes. Seven controls (indices 1, 2, 4, 6, 8, 9, 10) still could not pay a recruit, short of 3 to 28 T of the good they held most of. That cause is a cost, and the half-price yard removes it: no career stays behind.

**What a launch leaves at home.** With the retained costs the departure world keeps between 57 and 89 game days of food and water, median 69. No scripted launch raises the new warning, and none starts a survival clock. `HOME_RESERVE_WARNING_DAYS` is 14 [TUNE]: long enough to raise a farm and a waterworks, and not measured on players.

**The other targets.** First contact on day 0.25 in every career. First physical trade between days 6.75 and 9.17, on time in 16 careers of 48, before and after: it depends on distance and fuel, not on these prices. In the shared model all 256 seeds now pay their programme (three ran out of ore before), 165 own a second world against 163, and the first ten days (population, deaths, contact, trade) do not move. A warship still needs its hull, its recruits and its equipment: only the yard comes about nine days earlier.

Not measured: a player who trades for the missing goods, two expeditions from one world, a colony founded without a new delivery on a world that cannot make its own air, and the effect of an earlier yard on the first raids between players.

### Measured again on worlds of three peoples

Head `4db6da5`, 26 December 2026. Each starting world now holds humans, Forged and Vess (Round 39). The retained costs do not change. The same 48 careers, `TIME_SCALE=1`, on a private PostgreSQL:

```sh
# one fresh database per career, from game/packages/server; ten at a time
ATG_OPENING_INDEX=<0…11> TIME_SCALE=1 DATABASE_URL=postgres://…/atg_dev_proof_returning_<n> \
  timeout 900 node --import tsx src/db/prepareCareer.ts opening <control|reserve|priority|late>
```

**The load of each people** comes from `foundingSupplies`, which fits the load of a group of humans to the peoples aboard. For 200 settlers each good lasts 60 game days, and the air 66.

| Group | Load of one expedition |
| --- | --- |
| Humans | 12 T food, 12 T water, 8 T oxygen |
| Forged | 3 T fuel cells, 3.6 T water |
| Vess | 9.6 T cultured meals, 9.6 T water, 4 T oxygen |
| Vess without cultured meals | 12 T food, 1.2 T silicon, 9.6 T water, 4 T oxygen |

A mixed party takes each in proportion to its rations.

**The script again.** The first series settled 41 of 48. Six careers of the last sequence set 3 fuel cells aside before closing their silicon mine, then asked for the margin a second time after the yard and stopped, short of ore for a new mine. The margin is now asked once. One control stopped at its first refused recruit, short of 3.4 T of phosphor; every sequence now waits for a price it cannot pay yet, as a player would, and keeps mining.

| Sequence | Settled | Median | Range | First yard | Civil M | Equipment | Launch | Careers that waited for a recruit, half-day shifts |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- |
| Control | 12/12 | 49.50 | 49.03 to 51.02 | 26.0 | 37.9 | 42.3 | 45.0 | 1, 2 |
| Reserve fuel first | 12/12 | 50.89 | 49.03 to 56.13 | 26.0 | 37.9 | 42.3 | 45.8 | 8, 35 |
| Reserve, prioritise metal | 12/12 | 56.11 | 49.53 to 60.88 | 24.0 | 47.0 | 47.0 | 51.0 | 12, 78 |
| Second furnace after the refinery | 12/12 | 56.95 | 53.53 to 60.13 | 31.5 | 48.3 | 48.3 | 52.0 | 12, 93 |
| All | 48/48 | 52.49 | 49.03 to 60.88 | 26.0 | 42.8 | 43.3 | 47.5 | 33, 208 |

Days are medians, refusals counted: no career ends refused. Twelve careers meet one refusal on their way, a first freight that asks for more fuel than the ship holds.

**Two careers finish after day 60**, late 2 at 60.13 and priority 2 at 60.88. Their farm and waterworks are ready near day 46.5, then each of the three recruits costs about 115 T of ore, three days of mining. The cause is in the game, not in the script, and no price is changed here. 39 careers of 48 now build a farm before their hull: the pantry of a mixed world no longer holds the load and the reserve when the yard is ready. That is why the later sequences launch later than in the series above. In 21 of 48 careers the Civil M is out after day 45: the industry is no longer always ready before the crew, which §19 of the guide asks for.

**What a launch leaves at home.** The departure world keeps between 46 and 104 game days of food and water, median 86. Two careers raise the warning, for cultured meals. None starts a survival clock. Contact stays on day 0.25 and the first physical trade is on time in 16 careers of 48.

## Round 44. The regulator of purchased worlds

O5.20, 26 December 2026. A model on the shared rules, with the code of the regulator itself: `server/test/unit/worldRegulatorRound.test.ts` holds every figure below.

```sh
# from game/packages/server
pnpm exec vitest run test/unit/worldRegulatorRound.test.ts
# the four measured openings, one fresh database each
ATG_OPENING_INDEX=<0|3|6|9> TIME_SCALE=1 DATABASE_URL=postgres://…/atg_dev_proof_returning_<n> \
  node --import tsx src/db/prepareCareer.ts opening reserve
```

**The model.** A thousand settled worlds hold 59.4 cells for 551 residents each, the mean of the four openings on day 35, and their stock stays level. From day 60, worlds are sold. Each is drawn by the generator of the game. A buyer settles it and makes the first cells after 20 game days, as in the openings, with one extractor, one mine and one refinery of level 1: 20 cells a day, 40 with Nox crystals, until a vein is dry. A world without silicon or crystal makes none. Nobody spends the added cells, which is the worst case for inflation.

| Sales a day, for 1,000 worlds | Sold from day 60 to | First reduced quote | Lowest share | Highest growth | Whole again | Worlds sold reduced |
| ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 119 | never | 100 % | 14 % | – | 0 of 60 |
| 3 | 119 | 125 | 92 % | 31 % | 150 | 0 of 180 |
| 5 | 119 | 116 | 83 % | 46 % | 150 | 20 of 300 |
| 10 | 119 | 106 | 69 % | 74 % | 150 | 140 of 600 |
| 3 | 399 | 125 | 87 % | 39 % | 350 | 675 of 1,020 |
| 10 | 399 | 106 | 69 % | 75 % | 369 | 2,630 of 3,400 |

**The return.** After a wave, the quotes are whole again on day 150, thirty game days after the end of the sales, when the last one leaves the window. Under steady sales they come back too, around days 350 and 369: the stock has grown and the same flow no longer adds a fifth to it in a month.

**What it takes away.** Over the two long series, 5.4 % and 12.2 % of the tonnes sold, and 5.6 % and 12.3 % of the cells that these worlds can ever make. A mine works at the same speed on a small vein, so a smaller deposit does not slow the inflation of the month: it shortens the life of the world. The regulator limits what a rush of sales adds in the long run. It is not a brake on the present.

**Two limits.**
- It acts late. The first cells come 20 days after a sale, so a short wave is almost over before the first reduced quote.
- It can be mistaken. Steady arrivals, arrivals that grow by 3 % a day and a launch of 100 players never start it. Arrivals that triple overnight on day 120, with one sale every ten days, reduce the quotes from day 152 to day 175, 24 days, because the newcomers all fill their stock in the same weeks. The buyer is told the share before paying.

**What is retained.** A window of 30 game days [TUNE], the threshold of 20 % of §19, the share 120 / (100 + growth) and the floor of 50 % [TUNE]. The floor needs a growth of 140 % and no series reaches it.

Not measured: real players, what they spend, purchased worlds worked with level 3 lines, and resold worlds.

## Round 45. Every accessory exists somewhere

BACKLOG O2.41, 26 December 2026. The rule under test is GEAR_CATALOG §4.2: an accessory has the tier of its host plus one, the keep probability already in force for that tier, and needs its host in the DNA.

```sh
# from game/packages/shared, after pnpm build. Eight seconds.
node src/balance/runRounds.mjs discovery 500
```

**Two galaxies.** The first is the poorest pocket the spawn can give, for 100 captains: one starting world and two wild ones each, 300 worlds, no lucky draw and no rich world. The second keeps the 100 starting worlds alone. 500 galaxies of each, 200,000 worlds.

**Result.** All 44 accessories can be learned somewhere in each of the 500 galaxies of 300 worlds. The rarest, `stargate_caller`, has 8.6 worlds on average and one at least. The next, `salvo_router`, never has fewer than 13. A world can learn 25 accessories at the median, 20 to 29 for eight worlds in ten, from 6 to 37 at the ends: none can learn everything.

| Accessory | Host | Tier | Worlds that can learn it | Mean per galaxy | Fewest in a galaxy | Starting worlds only | Galaxies without it, starting worlds only |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `stargate_caller` | `stargate_yard` | 5 | 2.9 % | 8.6 | 1 | 3.0 % | 24 |
| `salvo_router` | `weapon_foundry` | 4 | 9.0 % | 27.0 | 13 | 9.0 % | 0 |
| `deep_scan_pulse` | `research_center` | 4 | 12.5 % | 37.6 | 24 | 12.5 % | 0 |
| `course_optimizer` | `research_center` | 4 | 12.6 % | 37.7 | 22 | 12.6 % | 0 |
| `survey_suite` | `research_center` | 4 | 12.6 % | 37.8 | 21 | 12.6 % | 0 |
| `haggler_matrix` | `commerce_district` | 4 | 15.6 % | 46.8 | 28 | 15.9 % | 0 |
| `escape_thrusters` | `military_district` | 4 | 16.5 % | 49.4 | 30 | 16.4 % | 0 |
| `ballast_shielding` | `military_district` | 4 | 16.5 % | 49.6 | 32 | 16.2 % | 0 |
| `cell_decompressor` | `fuelcell_plant` | 3 | 39.4 % | 118.2 | 94 | 39.5 % | 0 |
| `cell_cracker` | `fuelcell_plant` | 3 | 39.6 % | 118.9 | 99 | 39.7 % | 0 |
| `solar_sails` | `fuelcell_plant` | 3 | 39.8 % | 119.4 | 98 | 39.7 % | 0 |
| `cryo_stasis_pod` | `lab` | 3 | 41.9 % | 125.7 | 103 | 41.8 % | 0 |
| `apothecary_still` | `lab` | 3 | 41.9 % | 125.7 | 97 | 41.7 % | 0 |
| `med_synth` | `lab` | 3 | 41.9 % | 125.8 | 100 | 41.9 % | 0 |
| `cryo_larder` | `lab` | 3 | 42.0 % | 126.1 | 99 | 41.8 % | 0 |
| `flare_dampers` | `obs_station` | 3 | 43.8 % | 131.5 | 107 | 44.1 % | 0 |
| `gravity_sling` | `shipyard` | 3 | 47.4 % | 142.2 | 117 | 54.6 % | 0 |
| `jump_primer` | `shipyard` | 3 | 47.5 % | 142.4 | 117 | 54.8 % | 0 |
| `gyro_stabilizers` | `shipyard` | 3 | 47.6 % | 142.8 | 121 | 55.1 % | 0 |
| `trim_vanes` | `shipyard` | 3 | 47.7 % | 143.2 | 117 | 55.1 % | 0 |
| `ram_scoop` | `refinery` | 2 | 74.7 % | 224.2 | 202 | 79.9 % | 0 |
| `heat_recycler` | `refinery` | 2 | 74.8 % | 224.4 | 202 | 79.9 % | 0 |
| `claim_rig` | `workshop` | 2 | 75.6 % | 226.9 | 206 | 75.8 % | 0 |
| `hull_patch_kit` | `workshop` | 2 | 75.9 % | 227.6 | 202 | 76.1 % | 0 |
| `electrolysis_vat` | `workshop` | 2 | 75.9 % | 227.7 | 198 | 75.7 % | 0 |
| `repair_cassette` | `workshop` | 2 | 75.9 % | 227.7 | 205 | 76.1 % | 0 |
| `electrolyzer_l2` | `workshop` | 2 | 75.9 % | 227.8 | 207 | 75.9 % | 0 |
| `advanced_refueling_system` | `workshop` | 2 | 76.0 % | 227.9 | 204 | 76.0 % | 0 |
| `junk_collector` | `workshop` | 2 | 76.0 % | 228.0 | 203 | 76.2 % | 0 |
| `berth_module` | `residential` | 2 | 76.0 % | 228.0 | 203 | 75.8 % | 0 |
| `salvage_grapnel` | `workshop` | 2 | 76.0 % | 228.0 | 193 | 76.2 % | 0 |
| `vivarium` | `workshop` | 2 | 76.0 % | 228.0 | 201 | 76.2 % | 0 |
| `electrolyzer` | `workshop` | 2 | 76.0 % | 228.2 | 206 | 76.3 % | 0 |
| `fab_bay` | `workshop` | 2 | 76.1 % | 228.4 | 207 | 76.2 % | 0 |
| `mooring_winch` | `warehouse` | 2 | 77.1 % | 231.3 | 203 | 79.7 % | 0 |
| `hydroponic_run` | `farm` | 2 | 77.3 % | 231.8 | 213 | 80.0 % | 0 |
| `ore_hopper` | `smelter` | 2 | 77.3 % | 232.0 | 210 | 80.3 % | 0 |
| `arc_furnace` | `smelter` | 2 | 77.3 % | 232.0 | 212 | 79.9 % | 0 |
| `bilge_purifier` | `waterworks` | 2 | 77.4 % | 232.1 | 205 | 80.0 % | 0 |
| `cargo_netting` | `warehouse` | 2 | 77.4 % | 232.1 | 210 | 79.9 % | 0 |
| `smelting_run` | `smelter` | 2 | 77.4 % | 232.2 | 210 | 80.1 % | 0 |
| `docking_clamps` | `spaceport` | 2 | 80.1 % | 240.2 | 221 | 80.0 % | 0 |
| `kedge_winch` | `spaceport` | 2 | 80.1 % | 240.4 | 216 | 80.3 % | 0 |
| `signal_mirror` | `telescope` | 1 | 95.0 % | 284.9 | 271 | 95.0 % | 0 |

**The real rolls.** The same count with the luck and the climates of the real spawn, and without the poison worlds, where nobody builds (10 % of the wild ones): 500 galaxies, 141,218 worlds, none incomplete, `stargate_caller` on 8.2 worlds on average and one at least. With one rich world per captain at the lowest richness of a populated universe (0.4), still none incomplete and 7 worlds at least.

**Limit.** With 8.2 worlds on average, about 3 galaxies in 10,000 would have no world for `stargate_caller` before anybody reaches a rich world. On starting worlds alone, 24 galaxies of 500 have none: its owner must settle a second world or buy the item, which the owner decision allows.

**The tier of the host was set aside.** It would leave 95 % of the accessories of a workshop and all those of a telescope on every world that has the building: nothing to discover.

**The price** follows the buildings: the unlock price over the placement price of the 29 buildings is between 1.8 and 2.0 for 28 of them, 1.0 for the depot. A study therefore costs two copies [TUNE]. Not measured: the effect of the study on the date of the first refit of a real player. The deterministic openings (Rounds 25 to 43) make no accessory before their second world, so their figures do not move.

**Re-measured with the level cap (26 December 2026).** A world now carries an accessory only if its host can reach the level the item asks for. Same command. The accessories of the workshop go from 76 % to 61 % of the worlds (starting worlds alone too), with 153 workshops at least in a galaxy of 300 worlds, 41 at least on starting worlds alone. The other shares of the table above do not change. A world learns 24 accessories at the median instead of 25, 5 to 37. All 44 are still present in each of the 500 galaxies of 300 worlds; on starting worlds alone, the same 24 lack `stargate_caller`. The count with the real rolls was not run again.

## Round 46. Services that follow their staff, on the starting world of three peoples

O5.23. Head `e5aff4f`, 26 December 2026, development databases only. The question: does the rule of DESIGN_GUIDE §3.4.1 keep the second planet inside days 45 to 60, and what does a captain have to change? The twelve openings and the four sequences of Round 43, `TIME_SCALE=1`, 48 careers for each line:

```sh
# one fresh database per career, from game/packages/server
ATG_OPENING_INDEX=<0…11> TIME_SCALE=1 DATABASE_URL=postgres://…/atg_dev_proof_returning_<n> \
  timeout 900 node --import tsx src/db/prepareCareer.ts opening <control|reserve|priority|late>
# the shared model, from game/packages/shared
node src/balance/runRounds.mjs starter 256 reserve 1 returning
```

| Rule and player | Settled | Median, refusals counted | Range | First yard | Civil M | Equipment | Launch | Careers that waited for a recruit, half-day shifts |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- |
| Before the rule (same as Round 43) | 48/48 | 52.49 | 49.03 to 60.88 | 26.0 | 42.8 | 43.3 | 47.5 | 33, 208 |
| The rule, player unchanged: homes last | 0/48 | 100 | none | 26.5 | 46.2 | 46.6 | none | 36, 262 |
| The rule, homes first (**retained player**) | 48/48 | 53.73 | 49.03 to 62.63 | 27.0 | 43.8 | 44.8 | 48.3 | 40, 253 |

Days are medians. By sequence, before and with the rule:

| Sequence | Before | With the rule | Range with the rule |
| --- | ---: | ---: | --- |
| Control | 49.50 | 50.44 | 49.03 to 52.62 |
| Reserve fuel first | 50.89 | 52.50 | 49.03 to 57.63 |
| Reserve, prioritise metal | 56.11 | 57.97 | 49.53 to 62.38 |
| Second furnace after the refinery | 56.95 | 59.15 | 55.03 to 62.63 |

**One building decides: the home.** The former scripted player gave its homes one person out of the ten that a home asks for, because nothing depended on it. With the rule its births fall to the floor. The hull is ready almost on time, then every launch is refused: "Fewer than 100 residents would remain at home." The shared model says the same: births in the first ten days fall from 10.65 to 1.44 and no seed of 256 settles. With the homes staffed first they are at 10.45 and 165 seeds settle, as before.

**What the rule costs a captain who staffs the homes first.** Career by career, 1.5 day on the median, between half a day earlier and 3.5 days later. The first yard comes one day later, because the hands of the homes are missing in the mines. The yard and the port need a crew only for the time of an order, so nobody has to choose between a port and a farm for good.

**The table is that of the final player**: services pass before idle lines, and a depot keeps only the hands that the goods to come ask for. All 48 careers were replayed with it. An earlier version that only put the homes first gave the same dates, except in two careers that settle half a day later. No opening builds a depot.

**Read before changing a price.** Five careers finish after day 60, against two before: priority 2, late 2, 3, 6 and 9, at 62.63 at most. The cause is the one of Round 43, the ore of the three recruits, one more day away. The median stays inside the window of §19 and no value is changed. The recruit price is the first thing to look at if a real opening runs late.

**What does not move.** First contact stays on day 0.25. The Civil M is out after day 45 in 21 careers, before and after. A world with its recommended crews keeps every duration, limit and range it had: `serviceCrew.test.ts` compares them.

Not measured: a captain who leaves the depots empty for good, a market between two captains whose crews are both short, the wait at the quay in a real war, and the balance after the first colony.

## Round 47. Fuel on proposals, sealed bids and the Exchange

O3.8, EXCHANGE §11.6, 26 December 2026, development databases only. The questions: share spent as payment, hulls out of fuel, price extortion, hoarding by worlds close to a star. No value is changed. Points 3 and 4 are read from the rules and the code, not played.

**1. Share of the fuel spent as payment.** Not measured: it needs players. The stream `fuel_payment` records every payment with its channel, and `manual`, `bid`, `order`, `premium`, `exercise` and `haulage` are now among them.

**2. What one tank pays.** Fair value of the demonstration universe of `commerce fuel` (census: ore 283 T, carbon 228 T, hot fuel 240 T, no cold or gas fuel), tonnes of fuel for one tonne of the good, cold / hot / gas:

| Census | Ore | Carbon | Water | Gold | Fuel cells |
| --- | --- | --- | --- | --- | --- |
| As prepared | 0.11 / 0.89 / 0.11 | 0.13 / 1 / 0.13 | 0.11 / 0.9 / 0.11 | 0.22 / 1.8 / 0.22 | 0.19 / 1.6 / 0.19 |
| Hot fuel × 10 | 0.11 / 4.5 / 0.11 | 0.13 / 5.2 / 0.13 | 0.11 / 4.5 / 0.11 | 0.23 / 9.2 / 0.23 | 0.2 / 7.9 / 0.2 |
| Hot fuel × 100 | 0.11 / 22 / 0.11 | 0.13 / 26 / 0.13 | 0.11 / 23 / 0.11 | 0.23 / 46 / 0.23 | 0.2 / 40 / 0.2 |

At the first line the tank of a medium cargo hull, 120 u, pays 135 T of ore in hot fuel. By hand a tank can therefore buy more than a hold carries.

**3. Hulls out of fuel.** The Exchange takes nothing from a tank: its depots are stocks and titles. A proposal keeps the reserve at signature and again at acceptance. A sealed bid is paid by hand and may empty the tank, like any purchase by hand. What it does not spend comes back to Claims as goods, and a hull fills its tank only at a world of its captain: a losing bid can leave a captain abroad with the fuel in the hold and too little in the tank. The sale says so under the deposit. O3.9 sets the limits.

**4. Price extortion.** No player sets the rate of the Exchange. A proposal uses its signed rate and maximum. At a sale, the fuel goes to the seller. A host rate of 0.001 for another captain’s goods would buy them for a thousandth of their price. The ordinary listing order requires the owner of the port. O3.12 covers custody where seller and host differ: fair value, fixed at opening for sealed bids (EXCHANGE §11.7).

**5. Hoarding near a star.** The fair value falls with the abundance of a fuel: with ten times more hot fuel in the universe, a tonne of ore costs 4.5 T of it instead of 0.89. A hoard does not keep its purchasing power on the Exchange or against the proposal. An owner who sets a rate by hand is not bound by it.

**Margin of an order paid by a stock.** 2 % above the quoted fuel [TUNE], so that a stock that drifts between the reading and the signature does not refuse. The server charges the cost of the moment, never the margin.

## Round 48. A pilot takes off a sixth of the draw [TUNE]

O2.40, DESIGN_GUIDE §3.2. Trip risk is now 5 % − (sum of the draws of the pilots aboard) ÷ 6, never below 0. Pure calculation on the shared rules, no player simulated. Run before and after the change, from `game/`, after building `shared`: `node packages/shared/src/balance/runRounds.mjs starter 1024` and `peoples 1024`, `specialitySpread` for the column of Round 38, and `opening` of `starterRound.ts` on the same 1,024 worlds for the losses of each founding.

**The settler column of Round 38**, settlers lost in 1,000, worst / best draw, one pilot, no privilege of government:

| Rarity | Draw, worst / best | Before | After |
| --- | ---: | ---: | ---: |
| Common | 2 / 6 % | 30 / 0 | 46.7 / 40 |
| Uncommon | 4 / 12 % | 10 / 0 | 43.3 / 30 |
| Rare | 6 / 18 % | 0 / 0 | 40 / 20 |
| Epic | 8 / 24 % | 0 / 0 | 36.7 / 10 |
| Legendary | 10 / 30 % | 0 / 0 | 33.3 / 0 |

Every rarity now counts. Only the best legendary draw cancels the risk alone.

**First founding from a starting world.** The scripted captain sends 211 settlers with three recruited characters and a Civic governor at home, which halves the risk.

| Career | Expeditions | Settlers lost, mean | Median / most | Expeditions with no loss |
| --- | ---: | ---: | ---: | ---: |
| Reserve fuel first, returning or new account | 635 | 3.11 → 4.34 | 5 / 5, unchanged | 194 → 2 |
| Control | 588 | 3.08 → 4.33 | 5 / 5, unchanged | 182 → 2 |

**Second colony.** Unchanged, on the same worlds. 635 of the 1,024 found it (62 %) with a returning account, on day 49.94 in the median (p10 48.74, p90 51.09), and on day 50.22 (49.23 to 51.17) with a new account. The other 389 stop for the reasons they had before: 357 have no temperate target, 32 lack people at home. The control career stays at 588. The three peoples of Round 39 and the stress trips of `starterStress` give the same output as before.

**No starting world loses its colony to this rule.** A founding needs 200 settlers on arrival. The 211 of the conservative load are sized for the full 5 %: with no pilot, no governor and the largest carried fraction of a route, 11 are lost and 200 land.

Kept: divisor 6, base risk 5 %. Not measured: a captain who embarks fewer than 211, the later flights between own colonies over a long game, and the price that players will give to a good pilot.

## Round 49. The beacon transponder against its neighbours

O2.50, 26 December 2026. Question: what should a part that changes no figure of flight or fight cost? Compared with the other parts of the observation slot, prices and times read from `items.ts`.

| Part | Host | Materials | Time |
| --- | --- | --- | ---: |
| **beacon_transponder** | observation station | 20 T silicon, 5 T gold | 24 h |
| signal_mirror | telescope | 25 T silicon, 5 T gold | 24 h |
| survey_suite | research centre | 30 T silicon, 10 T gold | 24 h |
| deep_scan_pulse | research centre | 35 T silicon, 15 T gold | 48 h |
| obs_l2 (upgrade) | shipyard | 40 T silicon, 10 T gold | 24 h |

Enhanced: 40 T silicon, 10 T gold, 48 h, at level 3, the common rule. Fitting 10 T light steel, 12 h, as for every neighbour. Study: twice the standard copy, 40 T silicon and 10 T gold.

**Retained [TUNE]: 20 silicon, 5 gold, 24 h.** It is the cheapest of the slot because it gives information away and adds no sight, speed or fire. Its real price is the slot: only Combat M (2) and Combat L (4) have one, and a transponder there takes the place of an aiming or survey part. The catalogue of accessories goes from 44 to 45 studies; the draw of each other accessory is unchanged.

Not measured: whether captains fit it at all, and whether civil or cargo hulls should be able to carry it (they have no observation slot today).

## Round 50 — A school on each world (O2.48) [TUNE]

Criteria before running: identical civilian figures, visible best gain (over 2% and no more than 10%), no common winner. From shared after build: `node src/balance/trades.mjs`. Fixed census, housing and ample inputs for 60 days. Start at the staffing peak, charge the lost posts through the efficiency curve and count gross batches. Four lines in order: ordinary extraction, meals, steel, cells. Search all 1,001 shares in steps of ten percentage points including the civilian remainder. Balanced means 20% each.

| World, adults | Daily baseline mix | Civilian | Balanced (kg steel) | Best (kg steel) | Best specialist shares | Gain |
|---|---|---:|---:|---:|---|---:|
| Starting, 191 | 10/65/20/5 | 6000 | 6165.90 (152) | 6390.51 (190) | 0/60/40/0 | 6.51% |
| Medium, 1200 | 55/20/15/10 | 6000 | 6172.85 (960) | 6341.88 (1200) | 60/40/0/0 | 5.70% |
| Old, 4000 | 10/5/30/55 | 6000 | 6152.95 (3200) | 6350.97 (4000) | 0/0/40/60 | 5.85% |

All gates pass. The one-day course at 5% capacity delays full staffing for roughly twenty counts. These are synthetic production portfolios, not observed colonies or a prediction of profit. Scarcity, ageing, congestion and the relative value of batches are outside this comparison.

## Round 51 · Contested descent (O4.21)

Before running: at parity ≤10% unprepared, 40–60% with good preparation,
hero delta ≤15 percentage points, no universal best, cheap screens penetrable,
strong screens costly. Count living arrivals, not conquests. Compare armour II
and a diversion separately, same hull condition. First guess: hover and two
landing exposures. Test one landing exposure if too lethal.

`shared/src/descent.test.ts`, SeededStream seed `51`, labels below, 10,000
paired draws per row, uniform 50–100% of fitted HP, combat M, no governor,
in range, upper first by ID, responders always available. Equal = two basic
emplacements (uniform turret or cannon plus uniform tank), against a ship
with one preparation. This measures tactical parity, not equal build prices.
Three full intervals gave 24.53 / 36.51%, two gave 62.82 / 100% (armour /
diversion). Masking 35% of the last hit gave 36.22 / 64.68. Keep three,
mask 20% and give armour its 15% descent shield. Results in percent; delta
in points adds both legendary specialists to armour, an upper bound on one.

|label and screen|none|II|diversion|delta|
|---|---:|---:|---:|---:|
|equal|0|50.72|52.30|6.65|
|cheap light I|0|100|100|0|
|strong heavy II + AA II|0|0|0|0|
|high heavy I + ground I|0|34.56|80.74|8.23|
|low ground III|0|73.46|0|6.14|

No preparation fails admission to the exchange by rule. Strong needs further
suppression; no estimate here of raid losses or odds of holding the world.

## Round 52. Carrying the launch point

O2.50, 26 December 2026. Bills from `items.ts`, grades and effects checked
in the generated GEAR_TABLE. One cargo slot each, 24 game hours to make,
12 to fit. All figures below are [TUNE].

| Part | Standard bill (T) | Light steel to fit (T) | Standard / enhanced |
| --- | --- | ---: | --- |
| Cargo netting | 15 light steel | 5 | 1 / 2 extra containers |
| Ore hopper | 25 light steel | 10 | +50 / +100 percent intake |
| Probe cradle | 25 light steel, 10 silicon | 10 | 1 / 2 probes |
| Berth module | 30 light steel, 10 aluminium | 10 | +25 / +50 percent passengers |

Retain the hopper frame plus guidance. Study and enhanced manufacture
each cost 50 T light steel and 20 T silicon. The latter takes 48 h at a
level three pad. A small freighter gives up its only cargo slot, even for
one probe; the second grade buys a second direction, never a longer leg.

Straight-line check using `PROBE`, `BUILD_FUEL_FRACTION` and `HULLS.cargo_s`:
17.5 u at birth / 0.05 u per pc gives a 350 pc fuel ceiling. Take a fully
fuelled empty small freighter 100 pc out at base rates: 25 of 60 u each
way, 100/24 game days outward. Release there and the ceiling along that
ray becomes 450 pc (full probe: 1,400 to 1,500). For a contact at 420 pc,
the probe spends 16 u instead of the unavailable 21. For a contact at
300 pc, a direct launch takes 2.5 days against 100/24 + 200/120 = 5.83
days carried, before the return trip. No manoeuvres, hazards, hover or
reserve allowance in these ceilings.

The working pad can still build five per game day at full rate and launch
them directly. The cradle makes none, restores no fuel and must return to
a pad to reload. Not measured: actual routes and losses in hostile space.

## Round 53. Taking a world by the ground (O4.23) [TUNE]

**Criteria set before the first run.** Count titles per order, including
turned-back and destroyed transports. At equal committed adult counts,
at most 10% without preparation and 40–60% with good preparation. Compare
one hero at a time on the same worlds, at most 15 percentage points either
way. A legendary officer cannot prepare a descent. No transfer before 36
whole game hours after the first landing against a standing order, even
with overwhelming reinforcements. Test the live protection gates separately.

- Pair the same defended colony with cheap finished depots and with works
  in progress. Finished sites must remain conquerable. Work must add no vote.
- Try to send every adult, then to circumvent the reserve with many hulls.
  Measure the vacant posts, lost production and time to replace the adults.
- Compare pure and mixed parties against different defences. Reject a single
  winner across all theatres, including ties. Charge both sides for losses.
- A protected new world must refuse every attempt. Also measure an exposed
  young colony, separately from the account shield.
- Split a force over small repeated landings. Track the same population,
  ammunition, route remainder, dead and survivors. No progress may survive
  a failed assault. A force cannot wear down the defence for free.
- Measure both outcomes in people and equivalent days of local production,
  with the assumptions and any unobserved recovery time stated explicitly.

**Experiment design [TUNE].** Pair one Civil M carrying two full containers
with the same number of defending adults before trip loss. Use the Round 51
two-gun screen, paid shots, half to full fitted integrity. Good means armour
II and a diversion, also try each alone. Draw both mixes independently,
without a hero. The first ground trial uses up to ten points of control an
hour per full soldier crew, 4% losses per effective enemy soldier per hour,
up to 65% saved by medics, and 55% cover from a linked battery plus 10%
per additional building level. Its support limit is one quarter of a crew,
its delay cap 50%, its deadline 72 hours. Compare after the full hold.
Repeat with fresh seeds. Separate clear and stronger approaches,
reinforcements and abuse controls from parity.

**Reproduction.** After building shared, call `groundStudy(2048, '53')`
in `dist/balance/groundRound.js`. Repeat separately with `'53-holdout'`.
One process per run, five-minute ceiling. The tests under `src/balance`
use a short prefix and a coarser trade grid. Counts include the entire
order even when the carrier turns or breaks up. All experiment settings
and retained coefficients are [TUNE].

Each order has its own `SeededStream` label `ground:i`. Cycle S, M, L.
Draw one to 8, 12 or 20 finished workplaces, respecting catalogue limits.
Levels I, II, III have weights 70, 25, 5. Use half the F population limit
at most, otherwise 1,100 plus 110 per site. The same 120 adults on each
side means equal commitment before the voyage. Soldiers take 5 to 16 of
20 equal shares. In shuffled order, each of engineer, medic and official
takes a uniform whole number of the remaining shares. The rest are civilians.
Draw independently for each side. The attacker has no knowledge of the
other order. Alternate a present defence putting armed sites first with
a standing defence in shuffled order. Start a fresh route. Six people die
in transit without a pilot.

At contact use the Round 51 upper and lower draws at level I, zero range,
no governor, available responders, established stores from Round 58 and
no orbital interruption. One paid shot at most per band. The Civil M has
its own HP, sampled at the same fraction in every paired comparison. Armour
is II, diversion is a qualifying personal replay. No outside raid is priced.

| Per 2,048 orders, seed 53 | Turned | Wrecked | Repelled ashore | Titles | Title rate |
|---|---:|---:|---:|---:|---:|
| Neither | 2,048 | 0 | 0 | 0 | 0% |
| Armour | 0 | 1,423 | 314 | 311 | 15.19% |
| Diversion | 0 | 1,422 | 294 | 332 | 16.21% |
| Both | 0 | 339 | 827 | 882 | 43.07% |
| No gun, neither | 0 | 0 | 1,986 | 62 | 3.03% |
| No gun, both | 0 | 0 | 836 | 1,212 | 59.18% |
| Light turret I, both | 0 | 0 | 933 | 1,115 | 54.44% |
| Heavy turret and anti-air II, both | 0 | 2,006 | 18 | 24 | 1.17% |

**Pace and response.** With both preparations, 1,709 carriers land
(83.45%). Of these, 882 take title. The title rate per order is 43.07%
(95% Wilson interval 40.94–45.22%). The first exchange gives 363 titles
(17.72%). Keep 25 points of control per full crew, 25% gun cover
and 15% per extra level, 5% casualties per effective enemy soldier, support
at one eighth, medical saving up to 65% and delay up to 30% (§29.3).
At this pace 72, 96 and 120 hours yield 753, 831 and 882 titles. Keep 120
to let slower fights finish, cap stalemates and release idle works. An
unprepared carrier still lands under a clear sky. Unlimited posting gives
1,212 titles there. A front of 25 gives 208 (10.16%). Keep 12, including
the guards on taken posts. The rest replace losses.

The paired results by size are 257/683, 295/683 and 330/682. One or two
buildings give 82/348, larger rosters 800/1,700. The all-sites rule makes
small holdings tougher. Keep both owner thresholds inclusive. A live defence
gives 445/1,024 titles, first hour 24. A standing order gives 437/1,024,
first hour 36. No early title. Even 10,000 soldiers joined by 20,000
more and a later live command cannot take one mine before hour 36.
A separate settlement at 24 would cut this protection short.

Send 60 more at hour 12, or mobilise 60 more locally. Each extra carrier
pays its own passage and descent with the store left after the first one.
All 1,709 launched reinforcements land. Attacker alone, defender alone and
both together give 1,354, 438 and 888 titles (66.11%, 21.39%, 43.36%).
No wave restarts the hold.

**One legendary crew member.** Compare all six classes separately on the
same orders, including the pilot's maximum ordinary trip roll. With both
preparations the pilot, engineer, soldier and scientist give 954, 885,
890 and 928 titles. Merchant and diplomat stay at 882. No officer lands
through a powered screen unprepared. Across both, either alone, neither
and the clear unprepared approach, the greatest absolute change is 3.52
points. Reject stacked grades and automatic preparation. The best member
per class gives at most 5% on that class's own task. No merchant exception
to §5. A leaflet is a separate choice, outside the calculation.

**Independent check.** On `53-holdout` another 2,048 orders give 0
unprepared titles through a screen, 43 without one (2.10%) and 876 with
both preparations against the pair (42.77%, 95% Wilson interval
40.65–44.93%). The largest hero change is 69 titles (3.37 points).
The earliest standing loss is hour 36. A 96-hour
cut would give 817 (39.89%). One or two sites give 84/351. These rates
depend on the distribution of sizes, crews and defences.

**Limits and counterexamples.**

- On twenty plots, add seventeen level-I depots to a mine, quay and depot.
  Before and during works the same 770/2,048 fall. No battle state changes.
  With all depots already finished 1,164 fall (56.84%). Count finished
  sites even when cheap. Reject a growing denominator during a fight.
- A rich fleet cannot take all 600 working adults in one load or by
  repeated draws. After sending 599 the source has 501 residents with
  one adult. Keep the habitat reserve and that adult on each debit. The
  floor alone is weak. After just 480 departures, 480 posts stand vacant,
  extraction falls 72.22%, adults recover on day 82 and skills on day 84
  in the supplied reference economy. Those 84 days cost 35.76 days of
  extraction. Do not leave a second workforce at home.
- Test all 1,001 compositions in tenths of a 120-person party. On each
  front use the same ladder of 12 to 144 local soldiers in steps of 12,
  one mine, full carrier HP and both preparations. Include every tie.
  No composition leads all three. For an open level-I mine five parties win all 12,
  including 96 soldiers, 12 medics and 12 civilians. With a light turret
  only 96 soldiers, 12 engineers and 12 medics do. On an armed level-III
  mine four tie at 9, including 60 soldiers, 24 engineers and 36 medics.
  All soldiers give 9, 7 and 6. All civilians give zero. With only 5%
  extra cover per level the coarser 126 parties in fifths leave one common
  leader (96 soldiers and 24 medics). At 15% neither grid has one.
- Six protected cases, zero admitted. Test last world, missing or active
  starter bond, shield at the radius, and grace one millisecond short at
  both clock speeds. No age guess substitutes for those rights. Test the
  exposed case separately. After protection a converted port and depot,
  200 adults, no gun and no local soldier can fall to two people without
  a minimum. Require 25 departing even with a larger hull. An unprepared
  order now needs 25 to take the empty defence at hour 36. With 20 local
  soldiers it takes 25 at hour 62. With 40 it takes 72 at hour 95.
  The lapse of protection still matters.
- On one armed mine against 60 soldiers, keep the same stock, residents,
  survivors and route fraction. Supply a fresh fully prepared M each time.
  A lone adult cannot start an operation. Out of 120 sent, six die in
  transit in every split below. No failed control carries over. Resetting
  voyage fractions on each wave of 30 would miss two deaths. Four minimum
  loads of 25 leave 20 at home below the minimum for a fifth attempt.
  All 100 die, five in transit and 95 ashore. The defenders lose 24.

| Loads | Ground dead, attackers / locals | Joined | Damage to hulls | Ore consumed (t) | Ground hours | Title |
|---|---:|---:|---:|---:|---:|---|
| 4 × 30 | 114 / 38 | 0 | 367.2 | 3.2 | 72 | No |
| 3 × 40 | 93 / 60 | 21 | 275.4 | 2.4 | 82 | Yes |
| 2 × 60 | 74 / 60 | 40 | 183.6 | 1.6 | 70 | Yes |
| 1 × 120 | 55 / 48 | 59 | 91.8 | 0.8 | 37 | Yes |

**Price on two working worlds.** Use a separate comparison so that a day
always buys the same basket. Each medium world has 1,100 residents, 600
working adults and five sites. Three level-III mines work ore, carbon and
silicon. A level-II quay and housing take the other 75 posts. Each mine
has 175. These are catalogue crews. Sending 120 leaves exactly 140 on each
mine, 40 on the quay and 20 in housing. The defending call costs the same
120 posts only on a living landing. `settleShift` applies the actual
teams, skills and production curve. Mean daily extraction at home drops
from 122.151 to 112.380 tonnes. Do not equate 20% fewer hands with 20%
less output.

One day of output is the original day's gross extraction on that side.
Freeze other census movements during the order. Allow one game day for
each outward or return trip. Charge vacancies through closure, each idle
mine at full loss, and only the crew shortfall on its working hours.
Use the same 2,048 draws with both preparations, plus the paired unprepared
turns. These five-site outcomes have their own denominator. Figures below
are means. Dead count residents, including passage. Each pair of day
columns gives the loss during the order and then during replacement.

| Outcome | Orders | Attack dead | Local dead | Joined ashore | Home days | Later at home | Local days | Later locally |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Taken | 885 | 35.66 | 49.07 | 84.34 | 0.257 | 2.800 | 1.516 | Title lost |
| Repelled | 824 | 98.16 | 48.15 | 21.84 | 0.447 | 2.794 | 2.420 | 0.212 |
| Wreck | 339 | 120 | 0 | 0 | 0.080 | 2.802 | 0 | 0 |
| Both failure modes | 1,163 | 104.53 | 34.11 | 15.47 | 0.340 | 2.796 | 1.714 | 0.150 |
| Turned | 2,048 | 11 | 0 | 0 | 0.160 | 0.022 | 0 | 0 |

A wreck also costs its three crew. On a turn 109 return home. A successful
attack costs the defence 1.116 tonnes of shot ore and passes 63.971 tonnes
of the remaining ore to the occupier, with §5 claims on the rest. The new
owner loses a further 0.133 mine days reopening captured sites. Shot ore
averages 1.144 tonnes across prepared failures. Keep it separate from
production. The price excludes ship replacement, diversion, fuel, other
materials and any future income from ownership.

At closure start a daily replacement clock. Fill housing, quay and mines
in that order. Use settled shifts, neutral governance, full deliveries,
regular exports and maintained chassis. Imported food and water give no
local growth credit. Apply ageing, wear, post-age births, census and the
real school, including class attendance and light steel. No migration,
new chassis, disease or unemployment deaths in this comparison. Stop at
the original count of adults and at least the original count in each
speciality. Charge the net difference from a full original day's extraction
each day. This measures a staffed economy under fixed conditions. It does
not predict the future of a specific colony.

After a capture the source reaches 600 adults in 25.68 game days and its
specialists in 28.23, spending 197.91 kg of light steel. Prepared failures
give 25.65 and 28.22 days, 192.94 kg. All reach both counts inside 90 days.
In the first reference pair, vary housing alone. Levels I, II and III
give 41/45, 25/28 and 20/22 days to adults/skills. Without housing neither
count returns in 90 days. The deficit in those 90 days is already 30.90
days of extraction. A bare world needs another source of workers.

## Round 54. One probe pad per planet, its level sets the starts [TUNE]

O5.25, 2026-12-27. A world has one pad. Full crew: 5, 10 and 15 starts a game day at
levels 1, 2 and 3.

**Does any scripted course need more than 5 starts a day?** No. The starting round
and its stress control buy one probe; the campaign round follows the starting round;
the works round places a pad and buys no probe; the saturated career sends five
scouts, exactly the level 1 figure; the orbital career sends one. None changes.

**Price of the higher quotas**, before (one more level 1 pad each five starts) and
after (one level higher). Goods for the pad alone; a probe still costs 15 T of ore and
10 T of silicon, so ten more probes a day cost 150 T and 100 T, far above any pad.

| Starts a day | | Ore, carbon (T) | Recommended staff, 400 / 4,000 people | Base works, hours |
| --- | --- | ---: | ---: | --- |
| 5 | before and after | 8, 5 | 10 / 14 | 6 |
| 10 | before: two pads | 16, 10 | 20 / 28 | 6, side by side |
| | after: level 2 | 32, 20 | 25 / 35 | 6 then 24 |
| 15 | before: three pads | 24, 15 | 30 / 42 | 6, side by side |
| | after: level 3 | 80, 50 | 52 / 74 | 6, 24 then 72 |

The DNA of no world caps the pad below level 3 (50,000 generated worlds), so 15 a day
stays within reach everywhere. Above 15 a world now needs another world or a Crusader,
which keeps 5 a day. One real cost appears: a pad under level works starts no probe,
like any building under works, and there is no second pad to carry the day meanwhile:
24 base hours for level 2, 72 for level 3.

## Round 57. Ten days with constructions paid as they progress [TUNE]

O5.28, DESIGN_GUIDE §6.0. Question: what do the first ten days of a new world become when a construction takes its goods along the way instead of at the order? `shared/src/balance/worksRound.ts`, the shared rules only, hour by hour, 64 starting worlds of three peoples for each speciality (seeds `balance-round-v1`, the first ones whose plans allow the list). Each speciality follows one list of ten or eleven works on its way to its own buildings, which ten days cannot reach. Unlocks are paid at once in both cases. The initial supply is the one of the game.

Four captains: **many** gives each order as soon as the world accepts it, and leaves out an order whose review sees no end. **One** waits for the end of a work. **Blind** gives every order without reading. **Rescued** is blind, then looks twice a day and abandons the youngest work when nothing brings the end.

Median works finished on day 10, and mean day of the end (day 10 for a work that is not finished):

| Speciality | Many, at the order | Many, as it goes | One, at the order | One, as it goes | Blind | Rescued | Lost by the rescue |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Militarist | 11/11 · 0.73 | 11/11 · 0.70 | 11/11 · 1.91 | 11/11 · 1.89 | 11/11 · 0.70 | 11/11 · 0.70 | 0 T |
| Industrialist | 11/11 · 0.84 | 11/11 · 0.80 | 11/11 · 1.94 | 11/11 · 1.91 | **8/11 · 2.88** | 11/11 · 0.91 | 8.7 T |
| Mercantile | 11/11 · 0.73 | 11/11 · 0.71 | 11/11 · 1.65 | 11/11 · 1.65 | **1/11 · 9.11** | 11/11 · 1.05 | 4.3 T |
| Scientific | 10/11 · 1.23 | 10/11 · 1.23 | 10/11 · 2.23 | 10/11 · 2.23 | 10/11 · 1.23 | 10/11 · 1.23 | 0 T |
| Civic | 9/10 · 2.07 | 9/10 · 2.05 | 9/10 · 2.20 | 9/10 · 2.20 | **8/10 · 2.80** | 9/10 · 2.11 | 8.6 T |
| Diplomatic | 10/11 · 1.20 | 10/11 · 1.18 | 10/11 · 2.16 | 10/11 · 2.16 | **1/11 · 9.11** | 10/11 · 1.44 | 4.7 T |

**The opening keeps its speed.** A captain who reads the review finishes the same works, up to an hour earlier on average. Starting many works at once still beats one at a time by 0.2 to 1.2 days: they share the days, not the goods.

**Starting everything blindly can stop everything.** The ore of a new world feeds about nine works. When ten start together, each takes a part and none ends, not even the ore mine. The same happens when the only mine of a good goes up a level that needs this good: it digs nothing until the end. The old rule refused the tenth order, so this trap is new. Four things answer it: the review says that no end can be foreseen, the note of the first mine now counts what open works still take and speaks while that mine is being built, one alert says which good is missing, and the key « Abandon » starts the others again. One or two works given up are enough, for 4 to 9 T.

**A loop of starts and abandons never pays.** Over 8,700 cases, every building, level and hundredth of a work, at most half of each good comes back. The plot stays busy during the demolition.

**People come first.** No work ever took below the three days kept for the residents, no home ran out of food or water, and nobody died, in any of the 2,304 careers of this table. One side effect: raising the only homes early stops births for a day, and leaves 320 residents instead of 348 on day 10.

Kept [TUNE]: one hour to start, one minute to stop, three days for people, half back. Considered and left out: making a younger work wait until the store can finish the older ones. It would remove the trap, but it sets goods aside, which the rule of the owner refuses. Not measured: real players, and worlds that receive goods from elsewhere.

## Round 56. Three foods that both peoples eat [TUNE]

O5.27, 27 December 2026. The table is DESIGN_GUIDE §4.2: staple rations 75 % for
Humans and Vess, preserved food 100 % for Humans and 50 % for Vess, cultured meals
the reverse. Before, every food was worth 100 % to Humans, and Vess lived on
cultured meals, or on ordinary food with silicon. A farm made one food at every
level. Scripts: `foodWorlds.mjs` for the worlds (1,024 starting worlds, 50,000
generated ones) and the careers of `openingProof.ts`. The first supplies of a new
world keep their quantities (owner, 02:25).

### Days of food at the start

350 residents, no farm. Lowest, tenth, median and ninetieth of 1,024 worlds.

| Population | Before | After |
| --- | --- | --- |
| Humans only | 111.7 / 115.2 / 129.2 / 143.2 | 83.8 / 86.4 / 96.9 / 107.4 |
| Vess only | 129.2 median | 129.2 median |
| Mixed, as a world really starts | 129.2 median | 85.5 / 89.2 / 100.1 / 109.8 |
| Forged only | eat nothing | eat nothing |

Humans lose 32.3 days and a mixed world 29.1, a quarter each. The staple rations of
the start do it: the same tonnes are worth 75 %. A world of Vess alone loses nothing,
its cultured meals are its fine food.

The first farm answers it on every world: 1,024 of 1,024 can pay for it from the
starting stock, it opens on day 0.25, and every one of them has silicon, so
cultured meals can always be made. At full staff it feeds all the
residents, whatever the people. With the starting stock alone and no mine, that farm
takes Humans to 146 days, Vess to 251.6 and a mixed world to 165.7. No start fails,
so the supplies stay as they are.

### The first colony

Forty-eight careers of the scripted player at real speed, twelve for each policy.
Median day of the first colony.

| Policy | Before | After |
| --- | ---: | ---: |
| control | 50.44 | 50.45 |
| reserve | 52.50 | 51.48 |
| priority | 57.97 | 58.74 |
| late | 59.15 | 59.44 |
| all | 53.73 (49.03 to 62.63) | 54.16 (49.03 to 64.12) |

48 of 48 leave before the change, 47 of 48 after. The missing one (reserve, third
world) sells its sulfur for recruits, then stands at 7.9 T of ore with its ore mines
off: a deadlock of the script, not hunger. The player of the script had to learn the
rule. The former one, which grows cultured meals and nothing else, leaves in 34 of 48.
The new one opens a sulfur trace mine and turns its farm to preserved food, as the
population desk invites a captain to do.

### Residents fed by one farm

At the best staff, level 1 / 2 / 3, inputs never short.

| Foods in service | Humans | Vess | Half and half |
| --- | --- | --- | --- |
| Staple (phosphor) | 7,500 / 15,000 / 30,000 | 9,375 / 18,750 / 37,500 | 8,333 / 16,667 / 33,333 |
| Preserved (sulfur) | 10,000 / 20,000 / 40,000 | 6,250 / 12,500 / 25,000 | 7,692 / 15,385 / 30,769 |
| Cultured (silicon) | 5,000 / 10,000 / 20,000 | 12,500 / 25,000 / 50,000 | 7,143 / 14,286 / 28,571 |
| Preserved and cultured | | | level 2: 21,429, level 3: 42,857 |
| Staple and preserved | | | level 2: 19,231, level 3: 38,462 |
| Staple and cultured | | | level 2: 17,857, level 3: 35,714 |
| All three | | | level 3: 42,857 |

A second food is worth 29 to 50 % more residents to a mixed world than the best or
the worst single one. A third brings no more mouths when the two fine foods are
there: it is a safety against a mine that runs dry. A trace mine gives 2 T a day of
the missing resource, which feeds 2,000 Humans in preserved food or 2,500 Vess in
cultured meals.

### Worlds of the galaxy

50,000 generated worlds, 45,015 with ground. Phosphor lies under 36.54 %, sulfur
36.57 %, silicon 36.65 %. None of the three under 24.63 %, one 45.53 %, two 25.29 %,
all three 4.55 %.

| Best value from local deposits | Humans | Vess |
| --- | ---: | ---: |
| 100 % | 36.57 % | 36.65 % |
| 75 % | 23.53 % | 23.63 % |
| 50 % | 15.27 % | 15.08 % |
| no food without imports or traces | 24.63 % | 24.63 % |

Before, Humans were fed at full value on 75.37 % of these worlds and Vess on 36.65 %.
Both peoples now live on 75.37 %, and the value depends on the ground.

Not measured: a galaxy of real captains who trade the three foods, and the price each
one finds on the Exchange.

## Round 58. The garrison pays for its shots (O4.25) [TUNE]

Question: how long a garrison holds on the usual store of a world, what a battle
costs against the ore of a day, and what the usual assaults give before and after.

Simulator: `shared/src/balance/ammunitionRound.ts`, on the assaults of the
combat round (every combat hull and mark, with and without support, against one
unit) and on the descent of Round 51 (medium hull, armour II, one gun, hull from
50 to 100 %). A new world holds 100 T of ore, 44 T of carbon, 28 T of silicon
and no steel; its mine gives 10 T of ore a day. An established world, after its
industrial years, holds 257 T of ore, 145 T of light and 49 T of heavy steel;
its mine gives 20 T a day.

**Shots held at level 1.**

| unit | ore a shot | new world | share | established | share | at full |
|---|---|---|---|---|---|---|
| light turret | 0.4 T | 250 | 75 % | 642 | full | 642 |
| heavy turret | 1.6 T | 62 | 50 % | 160 | full | 122 |
| orbital cannon | 1.2 T | 83 | 50 % | 214 | full | 163 |
| ground tank | 0.4 T | 250 | 75 % | 642 | full | 490 |
| anti-air tank | 0.6 T | 166 | 75 % | 428 | full | 428 |
| combined tank | 0.7 T | 142 | 75 % | 367 | full | 280 |

A shot is one round of 60 game seconds. The unit that holds the fewest, a heavy
turret at level 2 on a new world, still has 44 shots.

**What a battle costs.** An assault from hover lasts 6 rounds at most while the
unit fires; a hull met as it lands, 6 rounds at most. An average battle costs
from 0.1 to 0.55 days of one mine on a new world and from 0.05 to 0.21 on an
established one. The longest costs 0.96 day: a heavy turret on a new world.
No store runs short before seven of the longest battles of six rounds.

**Assaults before and after.** On an established world, nothing changes: the
materials of full fire are there, and the same hulls win the same battles. On a
new world, 18 attackers per unit and level: a light turret L1 loses to 12 where
it lost to 10, the other units move by at most two results. The descent moves
more, because three shots decide it. Arrivals under one gun, before and after:

| gun | before | new world |
|---|---|---|
| heavy turret II | 61 % | 100 % |
| anti-air tank I / II | 45 / 0 % | 83 / 37 % |
| combined tank I / II / III | 78 / 31 / 0 % | 100 / 72 / 28 % |
| ground tank III | 73 % | 100 % |

That is the rule asked for: a world without steel defends at half or three
quarters, and feeding its guns is what restores the screen of Round 51.

**Decision.** The quantities of DESIGN_GUIDE §10.1.1 are kept. A battle costs a
visible part of a day of ore without ever silencing a gun in the middle of an
assault; a siege that lasts drains the store, which is the point. These are
simulated stores and single units, not observed colonies: the quantities stay
[TUNE].

## Round 60. One character per building (O2.51) [TUNE]

Use the weakest new draw (Common, 4 % × 0.5) and the strongest (Legendary,
20 % × 1.5). Keep 40 % of the draw on the job, so the extra rate is
0.8 to 12 %. A medium world with one Rare governor has G = 1.06, a large
one with three Legendary governors G = 1.10. Take a single governor without
a useful privilege in the first case where the site permits it, otherwise
the weakest legal one. Take the best legal council in the second. For a
speciality compare with the lowest and highest eligible personal rolls
(6 and 30 % for the governors). Full settled crew, free space, ordinary
inputs, no other modifiers. Each arrow goes from the same council with a
vacancy to the occupied site.

| Level 1 | Weakest pair | Strongest pair |
|---|---:|---:|
| Mine on a deposit, T/day | 10.6 → 10.6848 | 11 → 12.32 |
| Farm, batches/day | 10.6 → 10.6848 | 11 → 12.32 |
| Shipyard, small hull, hours | 12 → 11.9048 | 6 → 5.3571 |
| Military district, hours per unit | 45.2830 → 44.9236 | 32.7273 → 29.2208 |
| Research centre, bill out of 100 | 84.60 → 84.60 | 56.70 → 56.70 |

G × (1 + P) stops at 1.232, below a quarter extra and far short of the
next level that doubles batches. On a large world missing a seat even the
best post only lifts 0.5 to 0.56. A yard keeps at least 0.5 / 1.12 of
base time and a district 0.75 / 1.232. The post cannot supply a missing
policy. The study has one scientist's discount. A strong holder with the
weak governor cuts 84.60 to 63.00. At level 3 the whole bill still floors
at 50. House fees and hails take one draw too. This rewards a good match
without a vacancy ever lowering the present rate or charging upkeep.

## Round 62. Restructuring a level 3 mine (O5.34) [TUNE]

**Keep 48 T of ore, 24 T of carbon, 24 T of silicon over 72 game hours.**
The shell costs the ore of the last level. The sorting machinery costs as
much again, split between two other common goods. This makes bringing a
missing load useful even to a world that has ore. The job takes as long as
the last level before the usual reduction for a government or engineer.

Run the shared rule for works and the storage brake with a steady census,
the peak crew (175k of 250k posts), a full run setting and no other work or consumption. For comparison
only, add the tonnes without pricing them. A dry mine makes 0, an absent
seam gives 2 and a good seam gives 40 T/day. The conversion gives nothing
while it runs, then 12 × 2 = 24 T/day. With price P, work time D in days
and former rate R, the crossing from the order is D + (P + RD)/(24 − R)
when R < 24. The previous levels are already paid in both cases.

| Price (ore, carbon, silicon) in T | Hours | From dry, days | From one trace, days | Gain at day 10 from dry, T |
|---|---:|---:|---:|---:|
| 48, 0, 0 | 24 | 3 | 3.27 | 168 |
| **48, 24, 24** | **72** | **7** | **7.64** | **72** |
| 96, 48, 48 | 144 | 14 | 15.27 | −96 |

The cheapest buys all the traces for the time of a retool. The dearest
still leaves the dry world behind after ten days. The middle price returns
its mass in four producing days, eleven days from the order at half run.
Recreating the *actual basket* takes 24 producing days for the ore and 12
for each of the others, hence day 27 with room in store. A good vein wins
throughout its life. The gap after the works is 216 T including the price,
then widens by 16 T/day overall and by 38 T/day on its own material.

**Small world.** One existing plot and one level 3 crew (175k at
population factor one, Round 84) replace a dead outlet. A separate trace for every
basic good would need twelve plots even where all twelve were absent.
On a three-deposit world with two good seams and one dry, keep both good
mines. Output goes from 80 to 104 T/day, including 18 T spread over the
nine absent goods. With three good seams conversion cuts 120 to 104 until
a new mine occupies another plot. For a buyer needing 20 T of one missing
good a day, 18 still have to come from elsewhere. There is no crystal,
fuel cell or finished good in the basket. This measures the remaining need
for trade, with prices left to the market.

**Payment.** At both clock speeds 1 and 3600, the full store pays 16, 8
and 8 T per game day. Halfway, abandoning returns 12, 6 and 6 T. An empty
store without income waits indefinitely. With the ore and carbon covered
and only 2 T/day of silicon coming in, the shared work simulation finishes
on day 12 from no silicon or day 6 from 12 T. Delivering all 24 T up front
saves nine days against the first case.

**Storage.** From empty just after completion, with no depot and nothing
else moving, at full speed the small world's 800 T would last 33.33 days.
Recomputing only at the rising edges 70%, 85%, 100% gives the following
days since completion. Further changes of rates or stock change the dates.

| Free cap, T | 70% | 85% | Full |
|---:|---:|---:|---:|
| 800 | 23.33 | 28.33 | 36.58 |
| 1,000 | 29.17 | 35.42 | 45.72 |
| 1,200 | 35.00 | 42.50 | 54.87 |

At 85% the brake leaves 1.213 T/day per material, 14.56 T/day in all.
A full store stops the twelve together. At 50% run the times double.

## Round 61. What a port without ore can earn (O3.10) [TUNE]

`shared/src/balance/portRound.ts` takes the server's actual prices and payment
rates. From `game` after the shared build, run
`pnpm --filter @atg/server exec vitest run test/unit/portRound.test.ts --minWorkers=1 --maxWorkers=4`.
The two clocks, ×1 and ×3600, agree for four censuses with 283 T of ore,
228 T of carbon and 0, 240, 2,400 or 24,000 T of hot fuel. The following
figures use the 240 T case of Round 47 as a control with the census
alone and a 10 % markup. Round 66 gives the current prices for this
same test.

**What “live on services” means here.** Over 30 days the port buys back every
tonne delivered or worked and feeds 700 active humans on a breathable world
(21 T each of water and human food). It extracts nothing. One staffed level
one workshop works on one small cargo hull at a time. At this population
`crewNeeded` gives 28 for that workshop, 21 each for a port and a market,
14 for a warehouse and 7 for a depot, all level one. These 91 posts fit
within the 700 adults. The balance assumes the other adults are employed
elsewhere on the world, with no income from their work credited here. A call takes five hours,
20 points in light steel, 10 T of hot fuel and 14 days of water, air and human
food for one pilot. The host earns only the price of light work. All prices
and replacement costs below are in tonnes of cold fuel. The freight surcharge
applies to the entire incoming cargo, including meals for the residents.

| Calls | Freight | Berth per day begun | Receipts | Delivered cost including residents | Net |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 0 % | Free | 0 | 42 | −42 |
| 120 | 0 % | Free | 440.4048 | 442.3680 | −1.9632 |
| 144 | 0 % | Free | 528.48576 | 522.4416 | +6.04416 |
| 120 | 5 % | Free | 440.4048 | 464.4864 | −24.0816 |
| 120 | 15 % | Free | 440.4048 | 508.7232 | −68.3184 |
| 120 | 15 % | 0.6 | 512.4048 | 508.7232 | +3.6816 |
| 120, all half price | 0 % | Free | 220.2024 | 442.3680 | −222.1656 |

**Result.** Each 3.3364 T of inputs earns 3.67004 T. The trial's 10 % on
cost holds before freight (9.09 % of sales). It takes 126 calls to cover
the residents at fair value, with room for 144 in an uninterrupted month.
At four calls a day the port imports 240 T of light steel, 1,200 T of hot
fuel and 22.68 T of water among other supplies. A paid berth can cover the
difference. This tests an existing port with stock,
space, available suppliers and customers. It assumes no construction,
financing, disruption or population growth. Demand is unmeasured.

**The return flight.** A bought small cargo hull with an empty hold and one
Forged pilot takes 0.0021 T of water and 0.00175 T of cells for seven days.
Paying from 20 T of hot fuel uses 0.0326095 T and leaves a reach of
79.869562 pc, enough for a 72 pc return in clear space. With an empty tank
too, reach is zero. Another ship of the captain at this port spends
2.864235 T of cold fuel on those stores and 20 T at the pump, for a reach
of 80 pc. No credit or free fuel is assumed.

## Round 59. Sun and wind on a new world (O5.30, O5.31) [TUNE]

After building shared, run `node game/packages/shared/src/balance/runRounds.mjs energy`. Starting at 2027-01-01 00:00 UTC, each reading covers 30 game days. For each of the four climates take the first 300 seeds `round-59/<climate>/<i>`, from zero, with at least six hours of daylight. Also take the first 100 at each of 10, 25 and 90 percent from that stream. These groups can overlap. Poison is a weather control only, with no buildable plots. The draw, wind and exact limits come from `worldSky`. A day is the sum of the clipped spells weighted by their duration. Wind uses the target of each spell, even if its name repeats. Each building works throughout, with room in store.

Each cell column gives **mean / lowest single day** in fuel cells per game day. The last column divides the pair mean by the upkeep of a deployed unit. The low of the pair is measured together.

| Climate | Daylight % | Level | Solar | Wind | Pair | Units |
|---|---:|---:|---:|---:|---:|---:|
| All | ≥25 | 1 | 0.1741 / 0.0375 | 0.0774 / 0.0118 | 0.2515 / 0.1118 | 1.26 |
| All | ≥25 | 2 | 0.2437 / 0.0525 | 0.1084 / 0.0165 | 0.3521 / 0.1565 | 1.76 |
| All | ≥25 | 3 | 0.2925 / 0.0630 | 0.1301 / 0.0198 | 0.4226 / 0.1878 | 2.11 |
| Temperate | 10 | 1 | 0.0718 / 0.0221 | 0.0666 / 0.0179 | 0.1383 / 0.0579 | 0.69 |
| Temperate | 10 | 2 | 0.1005 / 0.0309 | 0.0932 / 0.0251 | 0.1937 / 0.0811 | 0.97 |
| Temperate | 10 | 3 | 0.1205 / 0.0371 | 0.1119 / 0.0301 | 0.2324 / 0.0973 | 1.16 |
| Temperate | 25 | 1 | 0.1750 / 0.0651 | 0.0696 / 0.0169 | 0.2446 / 0.1214 | 1.22 |
| Temperate | 25 | 2 | 0.2450 / 0.0912 | 0.0975 / 0.0237 | 0.3424 / 0.1700 | 1.71 |
| Temperate | 25 | 3 | 0.2940 / 0.1094 | 0.1170 / 0.0285 | 0.4109 / 0.2040 | 2.05 |
| Temperate | 90 | 1 | 0.1762 / 0.0690 | 0.0725 / 0.0208 | 0.2487 / 0.1230 | 1.24 |
| Temperate | 90 | 2 | 0.2467 / 0.0966 | 0.1015 / 0.0291 | 0.3481 / 0.1722 | 1.74 |
| Temperate | 90 | 3 | 0.2960 / 0.1160 | 0.1217 / 0.0350 | 0.4177 / 0.2067 | 2.09 |
| Cold | 10 | 1 | 0.0705 / 0.0244 | 0.0760 / 0.0161 | 0.1466 / 0.0598 | 0.73 |
| Cold | 10 | 2 | 0.0988 / 0.0342 | 0.1064 / 0.0226 | 0.2052 / 0.0837 | 1.03 |
| Cold | 10 | 3 | 0.1185 / 0.0411 | 0.1277 / 0.0271 | 0.2462 / 0.1004 | 1.23 |
| Cold | 25 | 1 | 0.1771 / 0.0597 | 0.0829 / 0.0155 | 0.2600 / 0.1218 | 1.30 |
| Cold | 25 | 2 | 0.2480 / 0.0836 | 0.1161 / 0.0216 | 0.3640 / 0.1705 | 1.82 |
| Cold | 25 | 3 | 0.2975 / 0.1003 | 0.1393 / 0.0260 | 0.4368 / 0.2047 | 2.18 |
| Cold | 90 | 1 | 0.1769 / 0.0375 | 0.0774 / 0.0163 | 0.2543 / 0.1184 | 1.27 |
| Cold | 90 | 2 | 0.2476 / 0.0525 | 0.1084 / 0.0228 | 0.3560 / 0.1658 | 1.78 |
| Cold | 90 | 3 | 0.2971 / 0.0630 | 0.1300 / 0.0274 | 0.4271 / 0.1990 | 2.14 |
| Hot | 10 | 1 | 0.0717 / 0.0150 | 0.0896 / 0.0274 | 0.1613 / 0.1187 | 0.81 |
| Hot | 10 | 2 | 0.1003 / 0.0210 | 0.1254 / 0.0384 | 0.2258 / 0.1661 | 1.13 |
| Hot | 10 | 3 | 0.1204 / 0.0252 | 0.1505 / 0.0460 | 0.2709 / 0.1993 | 1.35 |
| Hot | 25 | 1 | 0.1801 / 0.0375 | 0.0897 / 0.0277 | 0.2698 / 0.1489 | 1.35 |
| Hot | 25 | 2 | 0.2521 / 0.0525 | 0.1256 / 0.0388 | 0.3777 / 0.2084 | 1.89 |
| Hot | 25 | 3 | 0.3025 / 0.0630 | 0.1507 / 0.0466 | 0.4532 / 0.2501 | 2.27 |
| Hot | 90 | 1 | 0.1798 / 0.0375 | 0.0854 / 0.0188 | 0.2652 / 0.1577 | 1.33 |
| Hot | 90 | 2 | 0.2517 / 0.0525 | 0.1196 / 0.0264 | 0.3713 / 0.2208 | 1.86 |
| Hot | 90 | 3 | 0.3020 / 0.0630 | 0.1436 / 0.0316 | 0.4456 / 0.2649 | 2.23 |
| Poison | 10 | 1 | 0.0687 / 0.0163 | 0.0731 / 0.0155 | 0.1418 / 0.0847 | 0.71 |
| Poison | 10 | 2 | 0.0962 / 0.0228 | 0.1024 / 0.0217 | 0.1986 / 0.1186 | 0.99 |
| Poison | 10 | 3 | 0.1155 / 0.0273 | 0.1228 / 0.0261 | 0.2383 / 0.1423 | 1.19 |
| Poison | 25 | 1 | 0.1705 / 0.0522 | 0.0747 / 0.0166 | 0.2453 / 0.1508 | 1.23 |
| Poison | 25 | 2 | 0.2388 / 0.0730 | 0.1046 / 0.0233 | 0.3434 / 0.2111 | 1.72 |
| Poison | 25 | 3 | 0.2865 / 0.0876 | 0.1255 / 0.0279 | 0.4120 / 0.2533 | 2.06 |
| Poison | 90 | 1 | 0.1710 / 0.0461 | 0.0739 / 0.0142 | 0.2448 / 0.1517 | 1.22 |
| Poison | 90 | 2 | 0.2394 / 0.0646 | 0.1034 / 0.0199 | 0.3428 / 0.2124 | 1.71 |
| Poison | 90 | 3 | 0.2872 / 0.0775 | 0.1241 / 0.0239 | 0.4113 / 0.2549 | 2.06 |

**Checks.** One, two and three installed units take 0.2, 0.4 and 0.6 cells a day. Across the 1,200 worlds at or above the sunlight threshold the pair covers 1.26, 1.76 and 2.11 units by level. At level 3 their thirty-day means range from 0.2915 to 0.5682. A short day or a poor sky can support fewer. A single day can give more.

The same production rule runs a trace mine without an ore deposit (2 T/day) and a level 1 refinery with 35 workers, silicon and temperate crystals (40 cells/day). The level 3 pair averages 0.42256 cells/day, 1.06 % of that refinery and 21.13 % of the mine by mass. There is no exchange rate here.

**Independent check.** Run `node game/packages/shared/src/balance/runRounds.mjs energy check`. The two further samples take the first 3,000 worlds per climate from `check-59/<climate>/<i>` and the first 5,000 of windy character per climate from `wind-59/<climate>/<i>`, with at least six hours of sun. They start on 1 March and 1 May 2027 at midnight UTC respectively. Each figure below is the **highest thirty-day mean of a level 3 pair** in that selection. The eight seeds with those means are also unit tests.

| Climate | March, all characters | May, windy only |
|---|---:|---:|
| Temperate | 0.57285 | 0.57701 |
| Cold | 0.56565 | 0.57319 |
| Hot | 0.54790 | 0.54941 |
| Poison | 0.58333 | 0.59646 |

Only the last peak changes. At 0.45, the best world across the original daylight groups gives 0.61036. At 0.44, six of the 12,000 independent worlds and 44 of the 20,000 windy worlds still exceed 0.6. Even 0.43 would give 0.61066 on the strongest windy world. The common peak of 0.42 leaves all the sampled means within the bound. The highest supports 2.98 units. The limit applies to these long averages. It does not clip the power of a particular spell.

**Price.** At placement, second and third levels the field takes 4/12/24 T of ore and 2/6/12 T of silicon. The turbine takes 3/9/18 T of ore and 1/3/6 T of carbon. The whole opening needs 66 ore, 7 silicon, 29 carbon and 16 hydrogen. Neither uses cells or advanced goods. Both placements together leave the opening within the starter margin of 1.5 times its bill, including the other basic sites and studying and placing the farm and waterworks.

## Round 64. One reference per good and an ordinary load (O3.13) [TUNE]

Build the shared package, then run `server/test/unit/portPriceRound.test.ts`
and `server/test/unit/portRound.test.ts` together.
The measurement in `shared/src/balance/portPriceRound.ts` takes the server's
quotes. The private calculation lives in `server/src/services/fairValue.ts`.
All the following are deterministic trials. No customer demand was sampled.

**Criteria before tuning.** A full small cargo must keep a profit after
one normal call and the way home. Removing or hoarding one good must
move no proposed rate by more than a factor of two, including rounding.
A captain budgeting twice the last proposal can then cover the new one.
The host must recover the cost of the goods used plus the stated markup
in the asked good. Repeat Round 61 on the same workshop and population.

**Unit of work.** Count one working day of a person, on land or aboard.
Use the level one jobs at the opening population, the whole crew nearest
the efficiency peak, the actual batches per day and the efficiency curve.
Use deposits, no bonuses, no shortage and room in store. Follow every
recipe through its inputs and output quantity, using the least work among
eligible lines. Charge only the final consignment for carriage. A small
hauler covers one day of nominal range (24 pc) full, comes back empty
and splits the time and propellant over three tonnes. One pilot, hot
engine, no upgrade. The same distance to the collecting point, both legs
empty, safe harvest less idle burn and a full tank on the way back give
the net energy cost. Count no fictitious factory power bill. For Nox
include the winch, hovering and replacing light steel for unshielded wear.
For salvage divide one scoop interval by what fits. This is a marginal
cost with plant and fittings in place. It excludes capital, acquisition of
crew, travel hazards outside the winch, scarcity of deposits and profit.

| Goods measured from the rules | Working days per delivered tonne |
| --- | ---: |
| All twelve mine goods | 4.790326 |
| Hot, cold and temperate crystals | 5.665326 |
| Nox | 2.946116 |
| Light steel, water | 15.290326 |
| Heavy steel | 18.790326 |
| Heavy water | 22.290326 |
| All three foods | 25.790326 |
| All three medicines | 21.590326 |
| Cells | 2.798024 |
| All three star fuels | 0.115812 |
| Junk | 1.623659 |

**Trip.** The captain has an agreed barter of five parts water for four
parts preserved food at a nearby port. This is an ordinary processed
cargo available from the opening stock. Count each parcel at the same
day's proposal in cold fuel. For a full S at equal market shares it is
3 T out and 2.4 T back. A partial container occupies a whole space.
Use the actual loaded speed and burn both ways, minimum human crew, one
landing, one day alongside, the outgoing burn replaced at the pump, enough
food, water and air for both legs, one point of light work and the return
burn valued at home. No toll, wait or market fee for this direct bargain.
A second ship of the captain, of the same size, pays at the pump from
its cold tank. Test the solo return separately, without the pump. The
trade is an assumption, so no profit is promised for an arbitrary offer,
distance or empty hold.

A young census has three minimum starter grants, one per star type, with
the midpoint mix of peoples. An old control has 100 T of every good.
Empty and hoarded replace its cold fuel with zero or a billion tonnes.
For the attack repeat with each of the 31 goods in turn, changing that
world alone. The huge inventory tests a limit beyond a normal warehouse.
This gives 2,883 pairs of rounded rates and 62 full S voyages per setting.
Each setting also runs the four censuses on all nine holds. With the
census alone and 10 % markup the old S loses 19.61660. Oxygen goes from
8 to 0.001 cold units per tonne, a factor of 8,000.

## Round 65. How far one world can move a price (O3.13) [TUNE]

Use the geometric mean of the working-day ratio and the inverse basket
price ratio. Before the first census the latter is one. Keep two
significant digits and the rate limits. At 10 % markup the first three
trials let the basket move freely. Then cap its cost at ten times the
basket floor and repeat. These are maximum factors over the 2,883 pairs.

| Weight on the work | Free basket | First cap | Full S profit at equal shares |
| ---: | ---: | ---: | ---: |
| 50 % | 846.15385 | 3.33333 | −17.18572 |
| 70 % | 57 | 2.06250 | −9.92163 |
| 90 % | 3.88889 | 1.30435 | +40.61044 |

Even 90 % alone fails. With the first cap, emptying water leaves the
full S at −16.43777. Round 61 also needs 256 calls where only 144 fit.
Keep an ordinary market reading intact and limit each tail instead.
Clip each basket price between half and twice the base basket. The
market ratio is now between one quarter and four. At 90 % on work the
largest possible factor between two unrounded quotes is
`16 ^ 0.1`. Two significant digits cost at most a factor of
`1.05 / 0.95` across the endpoints. Their product is below 1.46.
Clipping to the legal interval can only narrow it.

## Round 66. Both ends of the voyage (O3.13) [TUNE]

**Host.** With the symmetric limits and 90 % on the work, Round 61 at
240 T hot fuel needs 254 calls at 10 % markup, 150 at 17 % and 141 at
18 %. At 18 % the full month still loses 149.07821 when one world
hoards light steel. The least whole percentage covering all 62 stress
months is 19 % (threshold 18.62669 %). This gives at worst 142 calls
to break even and +88.80634 at 144. In the 240 T case the thresholds
are 134 calls and +345.99034. At 120 calls the month loses 450.17472.
At 15 % freight the old 0.6 berth still leaves −4,185.58152.
The Forged pilot spends 0.2638944 and reaches 78.9444224 pc. With a
dry tank the escort spends 22.611904 for 80 pc. Both clocks are tested.

**Repeat with 19 %.** Net profit of the full S after the call and return,
in cold fuel. The last column changes every good in turn. Only the last
row passes both the movement and profit tests.

| Work | Maximum factor | Young | Old | Empty | Hoarded | Lowest of 62 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 50 % | 2.04082 | −5.76548 | −18.10091 | −12.91784 | −27.21456 | −33.11464 |
| 70 % | 1.58333 | +10.05384 | −11.02794 | −7.72567 | −12.85455 | −32.04716 |
| 90 % | 1.20000 | +53.15369 | +39.02402 | +32.04319 | +42.29180 | +15.05147 |

**The bill.** Amount and share of the outgoing load at equal shares.
Landing, one day at the quay and the alternative of parking are each
zero on every hull. The pump replaces the outgoing burn. A dash means
there is no load against which to measure a share.

| Hold | Pump | Provisions | One point | Call | Net after return |
| --- | ---: | ---: | ---: | ---: | ---: |
| S full | 10.71 (4.41 %) | 0.627 (0.26 %) | 9.639 (3.97 %) | 20.976 | +39.024 |
| S half | 9.52 (7.84 %) | 0.592 (0.49 %) | 9.639 (7.93 %) | 19.751 | +6.749 |
| S empty | 7.14 (—) | 0.533 (—) | 9.639 (—) | 17.312 | −23.312 |
| M full | 21.42 (4.41 %) | 2.472 (0.51 %) | 9.639 (1.98 %) | 33.531 | +87.469 |
| M half | 17.85 (7.35 %) | 2.305 (0.95 %) | 9.639 (3.97 %) | 29.794 | +24.206 |
| M empty | 14.28 (—) | 2.132 (—) | 9.639 (—) | 26.051 | −38.051 |
| L full | 53.55 (2.75 %) | 11.866 (0.61 %) | 9.639 (0.50 %) | 75.055 | +434.445 |
| L half | 44.625 (4.59 %) | 10.988 (1.13 %) | 9.639 (0.99 %) | 65.252 | +174.498 |
| L empty | 35.7 (—) | 10.232 (—) | 9.639 (—) | 55.571 | −85.571 |

For the old S, holding the return cargo in the same three containers,
the break-even exchange is 0.69994 T of food per tonne of water. The
trial takes 0.8 T. Below the threshold the bargain loses money.

The poor port has the hot starter grant, a working workshop and quay
and the resident floor. It cannot deliver preserved food or repair.
On the full S it takes 10.98012 for 9.22699 supplied. The rich port
also holds 100 T each of preserved food and light steel. It takes
20.97598 for 17.62687. Both keep 19 % on the goods supplied in the
posted currency. Owner discounts, chosen conversion rates and freight
can consume it. A solo S skipping the pump pays the other services from
its hot tank and comes home with 31.73402 units. Charge every unit spent
or burned at home value. Profit is +40.73402. Across the 62 changes the
solo S keeps at least 30.70742 units on return and +16.76147 profit.
In the variant with a second S on site the largest refill bill is 11.781.

**Paying in another fuel.** Reprice each material in every other accepted
fuel, except the fuel being sold, for the same 62 changes. The port
converts the posted charge at one rounded rate. It can replace the material
at another. The 1,178 comparisons give 12.92857 % to 28.28200 % over the
cost of the material in that second fuel. In the least favourable case a
world hoards cold fuel and the repair in heavy steel is paid in hot fuel.
The posted 19 % is exact in the asked good. All other payments at the
proposed rates still cover replacement. Even assigning the least profitable
fuel to each line leaves the weakest full month at +88.80634. Three and
four significant digits narrow the spread to 18.23500–19.56754 % and
18.94937–19.07160 %, with +66.80342 and +72.57847 at worst. Keep the two
digits of EXCHANGE §11.7. Neither extra precision nor a new conversion
rule is needed for these bounds.

**Fixed charge.** A landing of 1,500 kg of ore on every hull would take
43.5 cold units, leaving −4.476, +43.969 and +390.945 on the three full
holds. Keep free landing as proposed. A host could ask 1,000 kg instead,
leaving +10.024 on the full S in that case. No new rule by hull size.

**First trip.** The first S draws 60 of 150 units at home and keeps its
200 days of stores. Cross all three pilots, drives and fills at 150 and
240 pc. Of 54 departures, 36 reach the neighbour. A second S with the
right payment fuel can fill 18 back to the top. A hot S full at 150 pc
has 3.75 left. Filling costs 66.9375, above that payer's tank. Taking
only enough to return empty costs 40.1625. At 240 pc even the empty hot
S arrives dry and needs 71.4 to return. A matching fuel cannot buy
itself and an unreachable port makes no sale. No change to flight.

## Round 63. Time and hands on a building (O5.35, O5.37) [TUNE]

**What to spend a free shift on.** For levels 1, 2 and 3 use 20, 50 and
100 adults. They are close to two fifths of the posts of an ordinary mine
(50, 120, 250). At 10, 25 and 50 a starter could open six fully staffed
crews of the first size alongside three normal mines. At 35, 84 and 175
three such mines would already lack 19 adults. With the chosen sizes
three mine crews and three works use 165 of the opening 191 adults.
An adult here is one simulation seat.

At fraction x of a full crew, take q = 2x/(1+x), capped at one.
A quarter of the crew saves 12%, half saves 20%, three quarters 25.71%
and the full crew 30%. A straight line would give the last half as much
as the first. A small colony needs a useful gain from a few free hands.
Multiply by a second reduction of q times the engineer benefit of §4.4:
zero when nobody helps, half the 10% ceiling at 30% engineers with a
full crew, the full gain at 60%. Count trained adults, never pupils.

**Opening trial.** `shared/src/balance/constructionRound.test.ts` replays
the opening, the staffing cost and the industrial limit. On 256 mixed
starters (starterWorld, indices 0 to 255),
order three mines on different deposits together. Only the works draw
ore during the trial, with no external supply. The stores have 100 to
130 T of ore and no light steel. Each run of advanceWorks finishes all
768 sites with no stop. Three empty crews take 6 hours, three full crews
4.2 hours. With one industrial voice those times are 4.5 and 3.15 hours.
The three sites together still use exactly 24 T. Neither starts with a
free rank. The smelter branch is present on all 256 worlds.

**Time and daily flow.** A mine costs 8, 24 and 48 T of ore. Read game
hours and T per game day at that pace, before clock rounding. The large
world has 8,000 residents including 4,000 adults. Each line with trades
uses a full crew.

| Crew, engineers by trade, rank, industrial voices, character | Fraction before floor | Hours at each level | Ore per day at each level |
|---|---:|---|---|
| None | 1 | 6 / 24 / 72 | 32 / 24 / 16 |
| Half | .8 | 4.8 / 19.2 / 57.6 | 40 / 30 / 20 |
| Full | .7 | 4.2 / 16.8 / 50.4 | 45.71 / 34.29 / 22.86 |
| Full, 1,200, I | .63175 | 3.7905 / 15.162 / 45.486 | 50.65 / 37.99 / 25.33 |
| Full, 2,400, III | .5355 | 3.213 / 12.852 / 38.556 | 59.76 / 44.82 / 29.88 |
| Full, 2,400, III, one, 20% | .3213 | 1.9278 / 7.7112 / 23.1336 | 99.60 / 74.70 / 49.80 |
| Full, 2,400, III, two, 20% | .25704 | 1.54224 / 6.16896 / 18.50688 | 124.49 / 93.37 / 62.25 |
| Full, 2,400, III, three, 20% | .2142 | 1.5 / 6 / 18 | 128 / 96 / 64 |
| Full, 2,400, III, three, 30% | .187425 | 1.5 / 6 / 18 | 128 / 96 / 64 |

The quarter binds with three voices and a good engineer. The strongest
combination would otherwise take 5.34 times the daily flow. The floor
limits it to four times. Suspension takes zero at every setting.

**The alternative job.** Move a whole crew out of a second mine at its
best setting for the faster build interval. Compare equal levels, ideal
deposits, G = 1, no other modifiers, the ordinary efficiency curve.
At population 350 the donor falls from 35 / 84 / 175 to 15 / 34 / 75.
The loss over the interval is 0.84 / 7.11 / 40.28 T. Early service of
the new level at its best brings 0.75 / 6 / 36 T before the ordinary
end. Stripping the other shift loses at each level. At population 8,000
the donor starts at 70 / 168 / 350. Its loss is 0.26 / 2.27 / 12.65 T.
A full crew there takes 0.5%, 1.25% or 2.5% of the adults. The player
makes the transfer explicitly. No job is stripped on starting works.

**Study.** Three successive common studies after the smelter, tiers 2,
3, 4. Pay 24 / 60 / 120 T of ore, 8 / 20 / 40 T of light steel and
0 / 10 / 20 T of silicon before discounts for 5 / 10 / 15% total.
The first asks for 0.8 day of an ideal first smelter. The three together
ask for 6.8 days and 204 T of ore besides the ore smelted. A first
shipyard and its study compete for 60 T of that steel. The ranks cost
enough to postpone while the player builds a fleet. No extra seed draw
can break the chain or change an older discovery.

## Round 70 — The extra ration at school (O2.54) [TUNE]

Criteria set before measuring. Repeat the 60 days and 1,001 allocations of
Round 50, with the same four lines and peak staffing. The best gain must exceed
2 % and stay at or below 10 %, with no common winner. At the default class size
an opening colony must keep feeding every people for at least 60 days. This
covers the entire comparison, including the first cycle of classes and more
than four times the 14-day employment grace. Use the opening provisions and
one level-one farm without replenishing its ingredients. Check mixed colonies
and the Forged on their own.

From shared after building, run `node src/balance/trades.mjs`. Seed
`balance-round-v1`, primary grants and the independent mix of peoples of
`gen/spawn.ts`. Hold the census fixed as in Round 50. Take the first 128
captains who can study and place housing and a farm with carbon left for at
least one batch. The studies and placements use 53 T of carbon. Use one
level-one farm making cultured meals, with the crew nearest its peak and the
real shift and ingredients. Serve the residents during construction. Compare
the civilian order with a full conversion to engineers, which fills every
available class until the last. For the smaller grants, also take the first
128 captains who can open housing, including grants at the minimum of 32 T
before the split between peoples. Credit no harvest in this second test.

Days to the first short ration or the first missing cells, minimum / median /
maximum. Each run spends the actual grams of the course on top of residents'
meals and cells. After the 60 days, the remaining stocks give the remaining
days at the same census. The farm has exhausted its carbon by then.

| Opening | Food, civilian | Food, training | Cells, civilian | Cells, training |
|---|---:|---:|---:|---:|
| One farm, 1–4 T harvested | 106.34 / 113.62 / 125.84 | 105.76 / 113.03 / 125.31 | 135.71 / 140 / 147 | 134.49 / 138.81 / 145.93 |
| No harvest | 85.54 / 98.62 / 112.48 | 84.95 / 98.00 / 111.95 | 111.43 / 126.25 / 143.48 | 110.41 / 125.23 / 142.54 |

All 191 adults finish by count 23. Water lasts at least 128.43 days in
both arms. The full search also tests the first eligible opening, captain
2, with 28.26 T of staple rations, 6.99 T of cultured meals, 1 T of cells,
41 T of water and 3 T of carbon left. Housing opens before the first count.
The other rows have housing from the start and ample provisions. The mixed
medium world has 600 Human, 300 Vess and 300 Forged adults.

As in Round 50, compare a fixed portfolio of 100 batches a day at peak
staffing, allowing for the posts left empty. Count the farm's harvest only in
the store. The four weights and the winning shares follow the same order as
Round 50. The equal order gives each trade, including civilians, 20 %.
The civilian result is 6,000 batches in every row.

| World | Weights | Equal | Best | Winning shares | Best gain | Extra cost of winner, kg |
|---|---|---:|---:|---|---:|---|
| Opening with farm | 10/65/20/5 | 6162.58 | 6382.71 | 0/60/40/0 | 6.38 % | 169.333 staple, 33.6 cultured, 5.25 cells |
| Starting, 191 | 10/65/20/5 | 6165.90 | 6390.51 | 0/60/40/0 | 6.51 % | 190 preserved |
| Medium, 1200 | 55/20/15/10 | 6172.85 | 6341.88 | 60/40/0/0 | 5.70 % | 1200 preserved |
| Old, 4000 | 10/5/30/55 | 6152.95 | 6350.97 | 0/0/40/60 | 5.85 % | 4000 preserved |
| Mixed, 1200 | 55/20/15/10 | 6172.85 | 6341.88 | 60/40/0/0 | 5.70 % | 600 preserved, 240 cultured, 75 cells |
| Forged, 4000 | 10/5/30/55 | 6152.95 | 6350.97 | 0/0/40/60 | 5.85 % | 1000 cells |

The 6,006 allocations leave no common winner, including ties. Keep the
extra ration at 1 kg of Human fine food and the class at 5 %. This study
measures batches and stores at fixed population. Births, ageing, prices and
later decisions of players are outside the comparison.

## Round 71. Who can still reach fuel (O3.9) [TUNE]

The decision concerns a payment from a tank. Count a loss only if the
ship could reach a source before the payment. Require zero such losses.
Measure price refusals separately, even at a price the old check would
reject. Repeat with `server/test/unit/fuelLimitsRound.test.ts`.

Use all nine ordinary hulls with each of the three engines, all three
probe levels and the personal craft. For each of these 31 fits take the
tank at 100, 50 and 5 %, the hold empty, half full (round up) and full,
and fuel at 24, 80 and 150 pc. Add one occupied box if it fits. Pay for
one or three missing tonnes of ore. Give each case two ports. In the
rich case there are 100 T of each good in the census. In the poor case
each star fuel falls to 50 T and ore rises to 170 T. The posted rates
are 29 and 26 respectively. In the poor case an owned but dry stop
stands a quarter of the way to the owner's fuel. These are independent
stress trials on the same drive and tank arithmetic as departure.
Empty racks repeat the same load. For probes the distance is to a
position within scoop range of a visible star. The test assumes a hull
that survives the scoop and one active slot. A probe does not acquire a hold or
the right to sign a circuit by appearing in this test.

Of 3,348 cases, 108 have no tank and 1,364 already lack the range.
Of the 1,876 with a return, 906 can pay and still fly back loaded with
a day to spare. The table counts losses of range when the price passes.

| Hull | Reachable before | Can pay safely | No floor | Nearest world, old load | Loaded to fuel plus a day |
| --- | ---: | ---: | ---: | ---: | ---: |
| Combat S | 180 | 18 | 36 | 18 | 0 |
| Combat M | 180 | 81 | 63 | 18 | 0 |
| Combat L | 204 | 183 | 21 | 9 | 0 |
| Cargo S | 180 | 36 | 54 | 18 | 0 |
| Cargo M | 180 | 78 | 66 | 33 | 0 |
| Cargo L | 192 | 168 | 24 | 12 | 0 |
| Civil S | 156 | 18 | 36 | 21 | 0 |
| Civil M | 160 | 63 | 67 | 34 | 0 |
| Civil L | 192 | 162 | 30 | 18 | 0 |
| Each probe level | 84 | 33 | 3 | 0 | 0 |
| Personal | 0 | 0 | 0 | 0 | 0 |
| Total | 1,876 | 906 | 406 | 181 | 0 |

A day alone also loses 406. Adding it to the old route still loses
180. A cold Civil S at 80 pc needs 17.248 u empty and 25.872 u after
loading. Paying 29 of its 50 leaves only 21. Keep the loaded way and
the day. Of the 181 failures, 169 occur by the dry stop and 12 even by
the rich port. The safe cases use 39,822 u in total, averaging 31.16 %
of the individual starting tanks. They split 618 / 288 / 0 by tank
level and 633 / 273 by one or three tonnes.

## Round 72. What a signed order may pay (O3.9) [TUNE]

Add a 15 pc exit to the remaining flight. Allow a full hold throughout
and one day at the end. Use the same price and an exchange of one for
one. There are 753 safe fuel substitutions on this stricter path.
The old comparison of the raw fuel tonnes with the basket stops all
753. A ceiling of 28 per missing tonne still stops 369. A ceiling of
30, half a small cargo tank, stops none. It leaves one unit of room
over the ordinary high quote. At a quoted price of 31 the limit of
30 refuses even the 660 cases
with the range to pay. Keep the check of three times the named
exchange price on the full ask including fees. Fuel completes that
ask at a separately limited rate. Do not silently extend the debit
authorised by a signature that predates this choice.

Check actual circuit currencies separately on the nine cargo fits.
Use one or three missing cells for as much carbon, or a toll of one
or three ore within its signed cap. Of 972 trials per payment, 270
purchases and 234 tolls leave the flight and its day. The old price
check stops all 504. The two checks together on a fresh signature
let all 270 purchases through. For a service, cap the whole fuel
charge. Of the 234 tolls, 144 pass and 90 large bills stop by design.
The captain may raise both applicable limits. There are no other
price stops on an affordable, in-limit flight. These are independent
settlements, without a promise of market depth, crew or permission.

## Round 73. What the captain keeps (O3.9) [TUNE]

Repeat the full hot cargo of Round 66 at 24 pc, returning alone
without using the pump. Charge the ordinary services and both burns.
At the poor port, pay for the missing food and light work at home at
replacement cost, with no port markup. Charge a further service in
ore on departure for home. The distance stays the same. Value all
amounts at that case's quoted rates in cold fuel. The last two
columns show the outcome if the captain accepted the larger bill.

| Port and hull | Net before | Net after one | Tank home after one | Net after three | Tank home after three |
| --- | ---: | ---: | ---: | ---: | ---: |
| Poor S | 30.767 | 4.767 | 15.744 | −47.233 | −36.256 |
| Poor M | 69.200 | 43.200 | 57.991 | −8.800 | 5.991 |
| Poor L | 350.719 | 324.719 | 281.658 | 272.719 | 229.658 |
| Rich S | 40.734 | 11.734 | 2.734 | −46.266 | −55.266 |
| Rich M | 90.889 | 61.889 | 43.889 | 3.889 | −14.111 |
| Rich L | 442.995 | 413.995 | 261.995 | 355.995 | 203.995 |

A negative tank measures a shortfall. No ship actually flies with it.
One tonne leaves all six a profit and the day. Three would strand
three and cost the poor M its profit even though it gets home. Keep
the service ceiling at 30. Larger ships can use a deliberate higher
ceiling. A limit protects fuel, it cannot guarantee a profit.

## Round 74. The last day of the crew

O2.47. Offline, four fresh galaxies of 1,000 captains, 20,045 planets.
Replay from game/packages/server with
`pnpm exec vitest run test/balance/lineStops.test.ts --minWorkers=1 --maxWorkers=4`.
Seeds line-74-0 to line-74-3. Use the generator's pocket search, planet rolls,
star radii and bonus placement with the registration draws, no ships at
registration. Each primary tries every other owner's home (Cargo S) or every
settleable wild or bonus planet (Civil M and L) within one full cold tank.
An empty hold, minimum human crew, no fittings. Home skies and a first-level
probe at the goal give sight. Keep departures able to pay the known hover
fuel and pack the known days plus one. Each trip is independent.

| Hull | Trips | Known stops | Trips surprised | At least twice | Crew aboard | Crew lost with a spare day | With full stores |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Cargo S | 17,229 | 724 | 60 | 0 | 17,229 | 60 | 0 |
| Civil M | 46,337 | 1,431 | 145 | 2 | 139,011 | 435 | 0 |
| Civil L | 89,326 | 3,035 | 1,012 | 12 | 714,608 | 8,096 | 0 |

A crew reaching zero at the same instant as arrival is already lost. Even
one unknown day can cost every hand. Requiring two spare days still fails
on the fourteen trips with two surprises. Requiring the actual number tells
the captain what is out of sight.

## Round 75. Passengers aboard the same flights

O2.47. Take 211 settlers per Civil flight, no pilot saving, neutral laws
and empty route carries. The ordinary final loss is 463,370 of 9,777,107
on Civil M and 893,260 of 18,847,786 on Civil L. Treating every surprise
as a fresh destination before that last assessment would kill another
1,468 and 10,228 respectively. Keep the route and its single final charge.
Settlers do not draw from the crew stores. With the spare day of Round 74,
30,595 and 213,532 passengers respectively would be aboard a hull whose
crew is lost. Count these as exposed, separate from passenger deaths.

## Round 76. Protect the compulsory day only

O2.47. Run the same 152,892 trips with the crew stores closed for the first
day of each surprise. **Zero additional crew losses and zero passengers
aboard a hull lost to those days.** A known day and each later day still
draw normally. No goods are created, transferred or added to the larder.
The advice stays the same on two identical charts.

Fuel still burns. At the limit of the tank, 2, 3 and 20 trips respectively
would need fuel to go on after the surprise. Advising a spare hover day
leaves 17,127, 45,963 and 88,888 departures respectively. None of those
needs extra fuel on these maps. The advice does not prohibit a longer
flight. A wait for fuel, combat, a toll or the captain's orders beyond the
compulsory day is real exposure. The study isolates the compulsory time.
It models no combat, trade, hazards, tolls, voluntary delays or rescue and
does not exercise the event queue.

## Round 77 — A young store (O5.29)

Before changing production code, use the rule of Round 57 at ×1 and ×3600. The mixed starter world at index zero has 126 T of ore, 1.64 T of cells and no light steel. Protect its three days of needs. Hold other flows at zero to isolate payment. Order a first mine, a level one emergency repair at one HP and a small cargo hull at standard pace. These are store tests, assuming the permits and services already exist. The repair finishes at hour two, the mine at hour six. They leave 110 T of ore. The hull has used zero of either input. Bring 40 T of light steel and 10 T of cells at hour six. At hour eighteen the hull is paid, with no steel and the initial 1.64 T of cells left. Same results on both clocks.

## Round 78 — A workshop at full load (O5.29)

Give a workshop 200 T of light steel, 50 T of temperate crystal and 50 T of gold. Run ten harvesting rigs in succession at full service. Halfway through one day the current rig has taken 10, 2.5 and 2.5 T. Both clocks finish ten rigs in ten days and leave zero of all three goods. There is no throughput gain or loss for a supplied line.

## Round 79 — Four works on the last tonne (O5.29)

In order, a depot level, a rig fitting, a small cargo hull and a level one light turret at a 48 h district. Give them one tonne of light steel, 30 T of ore and 10 T of cells. After three hours only the depot has taken anything. It used 993,055 g of steel at ×1 and 993,333 g at ×3600. The difference is the last whole real millisecond at the one-minute stop. Used plus left is 1,000,000 g each time. Bring 69 T of steel. All four finish within the next 48 hours and nothing remains, to the gram. Put the hull first instead and all four wait without drawing a gram, since the first hour of the hull needs more than a tonne.

Keep the priority and reserves of §6.0. Starting a cheap order ahead of a starved elder would keep the elder waiting. Suspending it explicitly is the way to give the next work its turn. The reproducible cases are in `balance/otherWorks.test.ts`. These measurements use stable flows, without weather, deliveries other than those named or changes of government.

## Round 80. The same orders through the server (O4.23) [TUNE]

**Question.** Does paying the crossing, individual shots and the final
division through the server functions change Round 53? Keep its two samples,
its 120 adults per side, the two gun draws, HP, orders, armour, diversion,
priorities and stores. Keep failures in the denominator. The acceptance band
is 40–60% for the prepared pair, at most 10% unprepared. Compare every
prepared result and final hour with the study.

**Reproduction for Rounds 80–82.** Run the server test
`test/balance/groundCampaign.test.ts` explicitly. Each label, `53` and
`53-holdout`, supplies 2,048 theatres. The test reuses the generators from
Round 53, calls the server load and passenger bill, steps the Civil through
the firing rotation and paid approach, opens the front, posts the adults
and settles the rolls. The shot receipts plus the quantities retained and
returned must balance each stock line in kilograms. Close each age of each
people and each adult trade, including the home port, local reserve, deaths
and people still aboard. The regular unit suite uses 512 other orders,
reloading state, repeating hours and comparing them with a single advance.
These are calculation tests. The database, contemporary changes in production,
player decisions and the cost of obtaining diversion are outside the sample.

| Orders per sample | Titles 53 | Titles 53-holdout |
|---|---:|---:|
| Pair, neither preparation | 0 | 0 |
| Pair, armour II | 311 | 312 |
| Pair, diversion | 332 | 296 |
| Pair, both | 882 | 876 |
| Clear, neither | 62 | 43 |
| Clear, both | 1,212 | 1,167 |
| Light turret I, both | 1,115 | 1,088 |
| Heavy turret and anti-air II, both | 24 | 25 |
| Both, attacking relief | 1,354 | 1,346 |
| Both, defending relief | 438 | 449 |
| Both, relief on both sides | 888 | 876 |

There are zero differences in 4,096 paired prepared outcomes and final
hours. The pair fires 4,096 times per sample under diversion. Wrecks account
for 339 and 326 orders, repulses on land for 827 and 846. Title rates
are 43.07% and 42.77%. Without preparation under clear skies they are
3.03% and 2.10%. A single legendary pilot gives the largest change with
both preparations, +72 and +69 titles, within the 15-point limit. A new
sample changes the draws, while the same draws reproduce Round 53.
Keep its settings.

## Round 81. A standing defence (O4.23) [TUNE]

Give the same standing call of 120 adults in every theatre with both
preparations. Use the shuffled building order of Round 53. Leave it in
force through the entire fight. The standing half of the original
alternation loses 437 and 427 of 1,024 worlds. On the full two samples
the attackers take 904 and 894 of 2,048 (44.14% and 43.65%). The first
transfer is at hour 36 in each. Mean transfer times among victories are
48.38 and 48.66 game hours after touchdown. The protection comes from the
clock of the first landing. There is no test of online presence.

## Round 82. The owner answers (O4.23) [TUNE]

Repeat Round 81 on the same worlds. A live answer makes the same call but
puts the linked sites first. For a late answer change only that priority
at hour one, with no second call. This isolates the clock difference between
the two replies. In the original live half the attackers take 445 and 449
of 1,024 worlds.

| Full paired samples | Titles 53 | Titles 53-holdout | First possible loss observed | Mean hours on wins |
|---|---:|---:|---:|---:|
| Answer by touchdown | 859 (41.94%) | 854 (41.70%) | 24 | 42.01 / 41.08 |
| Answer at hour one | 858 (41.89%) | 852 (41.60%) | 36 | 48.36 / 47.61 |

Compared with the standing defence, an immediate reply changes the winner
in 407 and 400 fights, with a net saving of 45 and 40 worlds for defenders.
It also permits earlier defeats. When priorities agree but the longer floor
remains, one and two victories respectively disappear. A site can be won
back between those edges. This is a result for these orders and draws.
Neither the opportunity to answer nor a later connection guarantees a win.

## Round 83. A team leaves the line (O5.38)

The same orders run at ×1 and ×3600. Time below is in game days.
From `game/`, run the shared unit tests in
`src/balance/starterRound.test.ts` and the server unit tests in
`test/unit/population.test.ts` (Round 83). The starting study uses
`cohort(256, { mixed: true }, true)`, stream `balance-round-v1`, with the
reserve policy. The other cases use the shift, census, loss of posts
and reserve forecast of a colony. They isolate one change at a time.

| Reading | Who stops and when | What gets the line moving |
|---|---|---|
| Starting world | The world starts without a recipe. On draw 6 the lithium and silicon mines lose their teams at day 7.25 when the smelter starts. In 256 mixed starts the lowest daily readings over days 1 to 10 are 29.538 T water and 21.916 T of foods 1 and 3 together. No world starves, dies or loses its route to ore. | A miner can restart either mine. All 256 reach their first hull order, median day 39.5. The human control reaches it on day 40 at the median. |
| Returning owner | On arrival, the farm and waterworks have no workers. The 1,000 adults have 10 T each of water and food 2. At today's rates each falls by 1 T a day. Both stores run out on day 10. Losses start then. Taken separately, the water clock ends on day 13 and the food clock on day 20. | Assign one adult to each now. Net water becomes +2.600 T/day, food +0.938 T/day. Both warnings clear. Replenish gases, carbon and sulphur to keep this up. |
| Assault | One adult dies out of 100. Two single posts shrink to one at that instant. Equal shares favour the earlier building id. If the waterworks keeps the post, food falls by 0.099 T/day. If the farm keeps it, the farm and people draw 2.037 T water/day. | At those fixed rates the 10 T reserves last 101.01 days for food or 4.91 days for water. One of the 98 free adults can restore the other post at once. Check water first. |
| Small old colony | One adult works the waterworks and nine seniors live here. The farm already stands still. After one daily census the colony has 0.983 adults and 8.717 seniors. It loses the post and draws 0.006213 T water/day. | It has no whole post to give. Supply the world and bring an adult. The colony can then assign one person, for net water of +5.531 T/day. It still needs food. |

The examples after the opening use level three, full rate for water and
35% for food 2, no construction, full government and enough ingredients
at the instant measured. One worker makes 5.538 T/day of water or
1.938 T/day of food. A reserve date holds the present rates fixed.
The assault case starts with a specified loss. It measures the effect of that loss and gives no odds of victory.
The ageing case holds supplies available through the first census.

**Proposal.** Keep the values. Give priority to water in the owner's
review after a loss and offer a settler delivery when no whole adult
can take a post. The small colony cannot solve that shortage with a slider.

## Round 84. A crew for the generic mine (O5.41)

**Keep the price, duration and output.** A dry level 3 mine is worth
converting for a range of materials when the colony can spare a team.
Keep a working rich seam. For one missing material alone, an ordinary
trace mine reaches the same 2 T/day with just 1k workers and a free plot.

The shared tests in `src/genericMine.test.ts` and
`src/balance/genericMine.test.ts` and the server units in
`test/unit/genericMine.test.ts` reproduce this comparison. Take a steady
population of 1,000k, neutral production, all workers present and enough
room. Compare gross tonnes from one plot, excluding other consumption,
prices and wages. A level 3 mine has 250k posts. Its peak is 175k.
For output Q, previous daily rate R, total bill P and work lasting D days,
the crossing day from the order is `D + (P + R × D) / (Q − R)` when
Q exceeds R. During the work the mine keeps the team and produces nothing.

| Crew present | T/day each | T/day total | Day ahead of dry | Day ahead of single trace | Gain over dry on day 10, T |
|---:|---:|---:|---:|---:|---:|
| 0 | 0 | 0 | never | never | −96 |
| 1k | 0.277 | 3.32 | 31.89 | 80.10 | −72.74 |
| 35k | 0.556 | 6.67 | 17.39 | 24.83 | −49.29 |
| 100k | 1.385 | 16.62 | 8.78 | 9.98 | +20.35 |
| 125k | 1.699 | 20.38 | 7.71 | 8.55 | +46.69 |
| **175k** | **2** | **24** | **7** | **7.64** | **+72** |
| 200k | 1.601 | 19.22 | 8.00 | 8.92 | +38.52 |
| 250k | 0.271 | 3.25 | 32.56 | 84.73 | −73.26 |
| 350k | 0.240 | 2.88 | 36.33 | 118.91 | −75.84 |

Across all 351 whole settings from 0 to 350k the separator recovers its
mass by day 10 with 83–214k against a dry seam, or 100–207k against
a single trace. An absent team also stops the single trace. At the peak
the bill of 48 T ore, 24 T carbon and 24 T silicon over 72 hours returns
in four producing days by mass. The actual basket takes until day 27
for ore and day 15 for each other good. Half run pushes the mass crossing
from dry to day 11. The other prices in Round 62 give the same comparison
at the peak.

| Bill in T (ore, carbon, silicon) | Hours | From dry, days | From single trace, days | Day 10 gain over dry, T |
|---|---:|---:|---:|---:|
| 48, 0, 0 | 24 | 3 | 3.27 | +168 |
| 48, 24, 24 | 72 | 7 | 7.64 | +72 |
| 96, 48, 48 | 144 | 14 | 15.27 | −96 |

**The cost of moving people.** Two good mines and one dry give 80 T/day
with 350k on the two good seams. The conversion adds nothing until
staffed. Giving it another 175k raises the sum to 104, with 18 T spread
over nine absent goods. Moving one whole crew from a good mine to the
separator instead leaves 64. With three good mines and the same 525k,
conversion cuts 120 to 104. At delivery a good vein is already 216 T
ahead including the bill. Its advantage grows by 16 T/day overall and
38 on its own material. A buyer needing 20 T/day of a missing good
still needs another 18. Twelve separate traces would need twelve plots,
even if all twelve were absent.

**Payment and storage at ×1 and ×3600.** The daily draw is 16, 8 and
8 T. Abandoning halfway gives back 12, 6 and 6 T. No supply means no
finish. With the other goods covered and silicon coming at 2 T/day,
0, 12 and 24 T in stock give completion on days 12, 6 and 3. A late
reading gives a second work its lithium only after a staffed delivery.

From an empty store at completion the small world would fill in 33.33
days without a brake. The server projects the following crossings from
the saved rates. At 85% a peak shift gives 1.213 T/day per material,
14.56 in all. Half run doubles each time. Half the crew gives a different
result because the curve is nonlinear. With nobody, no edge is due.

| Capacity, T | 70%, days | 85%, days | Full, days | Full at half run | Full with 87.5k present |
|---:|---:|---:|---:|---:|---:|
| 800 | 23.33 | 28.33 | 36.58 | 73.15 | 60.31 |
| 1,000 | 29.17 | 35.42 | 45.72 | 91.44 | 75.38 |
| 1,200 | 35.00 | 42.50 | 54.87 | 109.73 | 90.46 |

## Round 85. An attack at a meeting (O3.17) [TUNE]

**The control for Round 92.** At equal scarcity with only fragments to
collect, no ambush covers the fuel bill at 40 pc. A meeting can still cost
a whole hauler. It calls for trust or for an escort with the right order.

`src/balance/ambushRound.ts` and its test reproduce every figure below from
the shared rules: one shot a side in each round, simultaneous damage, then
the withdrawal. Ships are bare hulls with a minimum crew and a full hold.
The ambushers aim at the hauler first. Goods count in tonnes at equal
scarcity, where one tonne of any material has the same census value. A small
hauler with its load is worth 53 T, a medium one 156 T, a large one 474 T
and a medium warship 150 T.

| Hauler and escort | Against 1 medium warship | Against 3 medium | Against 1 large |
|---|---|---|---|
| Small, alone | destroyed, round 3 | destroyed, round 3 | destroyed, round 1 |
| Medium, alone | escapes, 10 HP of 160 | the same | destroyed, round 1 |
| Large, alone | escapes, 160 HP of 400 | the same | destroyed, round 2 |
| Small, medium escort on its first settings | destroyed | destroyed | both destroyed |
| Small, escort told to fight on | destroyed, ambusher destroyed too | both destroyed, 1 ambusher lost | both destroyed |
| Small, escort with a pilot told to protect cargo | intact, escort and ambusher both destroyed | the same, 1 ambusher lost | both destroyed |
| Small, two such escorts | intact, ambusher destroyed, no loss | intact, 2 lost on each side | intact, both escorts lost |

Numbers do not add shots, since each side fires once a round. A second
ambusher brings only spare hulls.

**What the ambusher earns in this control.** Treat the whole hold as
broken. Debris keeps 15% of this mass and of the build mass, and 20 T of it gives 11 T of light steel. The best case has a freighter
with a collector on the spot that takes all of it at once. Fuel is for the
warships alone, 40 pc each way. Ships use no ammunition in space.

| Attack | Steel recovered, T | Fuel, T | Warships lost, T | Result, T |
|---|---:|---:|---:|---:|
| 1 medium on a small hauler | 4.4 | 32 | 0 | −27.6 |
| 1 large on a small hauler | 4.4 | 80 | 0 | −75.6 |
| 1 large on a medium hauler | 12.9 | 80 | 0 | −67.1 |
| 1 large on a large hauler | 39.1 | 80 | 0 | −40.9 |
| 1 medium on a small hauler with an escort that protects it | 24.8 | 32 | 150 | −157.3 |

The best of the 90 cases loses 16.1 T. A lone medium warship breaks even on a
small hauler only within 5.5 pc of its base. Rarity only matters for the
intact share in Round 92. Boarding takes the surviving hold with the ship.

**Is the meeting worth it?** A market costs 0.25% of what is received in the
order book, or the two fees and the price move of a pool. The table gives the
chance of an ambush above which the market is cheaper for goods both can
handle.

| Load and loss | Order book | Pool of 1,000 T | Pool of 100 T |
|---|---:|---:|---:|
| 3 T, small hauler | 0.01% | 0.05% | 0.19% |
| 6 T, medium hauler, large ambusher | 0.01% | 0.04% | 0.23% |
| 24 T, large hauler, large ambusher | 0.01% | 0.14% | 1.00% |

- **Hauler without an escort.** For ordinary goods with a stranger, use the
  port. The fee is far smaller than the risk. A meeting is for a captain you
  trust, or for what no market takes: characters, passengers, packed
  vehicles, an uneven deal or a place without a port.
- **Hauler with an escort.** One medium escort with a pilot and the order to
  protect cargo saves the load from any number of medium warships and costs
  the ambusher a ship. On its first settings the escort leaves and saves
  nothing. A large warship still wins against one escort.
- **New account.** Its ships are the first row, without the initial
  protection. A loss is 53 T for a small hauler. Its worlds stay safe. The
  warning before departure is therefore worth more than any number.

Even turning 100% into debris leaves one medium warship short of its
fuel on a small hauler at 40 pc. These figures omit pilots' skills,
equipment marks, commander's fuel and played fights.

## Round 87. Recycling the Forged (O5.44) [TUNE]

**Keep half for a Forged in service, a quarter for a worn one, and no fuel
cell.** Building then recycling loses at every step, and neither the arc
furnace nor the market turns it into a gain.

Figures per 1k Forged, from `CHASSIS_COST`, `OVERHAUL_COST` and
`RECYCLE_SHARE`:

| Step | Light steel, T | Silicon, T | Fuel cells, T |
|---|---:|---:|---:|
| Build | −0.12 | −0.04 | −0.05 |
| Recycle in service | +0.06 | +0.02 | 0 |
| Recycle worn | +0.03 | +0.01 | 0 |
| Build, then recycle in service | −0.06 | −0.02 | −0.05 |
| Overhaul a worn one, then recycle it in service instead of worn | −0.01 | −0.01 | 0 |

The arc furnace takes junk. No step of building or recycling makes junk, so
it adds no link to the chain. The market only exchanges goods: each good comes
back from the round trip in a smaller amount than it went in, so selling the
goods directly always brings more than passing them through a Forged. An
overhaul made only to recycle costs more than it adds, and recycling is served
before overhauls.

A new home world holds 28k to 56k Forged that cost its captain nothing
(`STARTER_SHARES.forged` of `STARTER_POP`). Taking all of them apart gives at
most 3.36 T of light steel and 1.12 T of silicon, once, at 4k a day in a level
1 workshop, and costs those hands for good: a Forged is only replaced at full
price. The sum is small beside a single building level and is kept.

`src/chassisRecycle.test.ts` in `shared` holds the bound over 200 seeded
cases: what comes back never exceeds half of what a build takes.

## Round 86. Debris that lasts, and annoys whoever passes (O4.26) [TUNE]

**A hit costs 0.05 HP per tonne and 3 HP at most. A day in orbit costs a
twentieth of a hit, so 0.15 HP at most. Plating halves or quarters both.**
A field keeps 98.5 % of its mass each day. The old 0.5 HP per tonne would
take 11 HP per landing over one lost medium ship, and a whole small hull
over one lost large one.

The study is `shared/src/balance/debrisRound.ts` with its test. It uses the
battle model of Round 16 and the pure rule of `shared/src/junk.ts`, without
a server or a random draw. Both sides hold until one is gone.

**What battles leave.** 15 % of the mass of what is destroyed.

| Battle | Debris, T |
|---|---|
| One small ship: combat, cargo, civil | 6, 7.5, 6.75 |
| One medium ship | 22.5, 22.5, 21 |
| One large ship | 90, 67.5, 63 |
| Duel of two small, medium, large warships | 12, 45, 180 |
| Fleet battle, 24 crew a side, all size pairs | 222 to 540 |
| Fleet battle, 2,400 of materials a side | 396 to 720 |
| An assault of 24 small ships broken each day | 152.4 a day |
| The same after 60 days | 6,119. With one collector 4,914 |
| The largest fleet battle each day, after 60 days | 28,908 |

The median lost ship leaves 22.5 T. This is the common field.

**One passage.** One hit, whatever the hull.

| Field, T | Hit, HP | With plating | Enhanced | Orbit, HP a day | Gone after, days |
|---:|---:|---:|---:|---:|---:|
| 6 | 0.30 | 0.15 | 0.08 | 0.015 | 271 |
| 22.5 | 1.13 | 0.56 | 0.28 | 0.056 | 358 |
| 60 and more | 3 | 1.50 | 0.75 | 0.150 | 423 and more |

A landing and a take-off are two passages: 2.25 HP in the common field and
6 HP in the densest. A crossing is one.

**Orbit.** The first column is the common field, left alone. The others are
the densest field, kept dense by new battles.

| Hull, HP | Plating | HP lost in 30 days, common | 10 % lost, days | 50 % lost, days | Hull lost, days |
|---:|---|---:|---:|---:|---:|
| 60 | none | 1.36 | 40 | 200 | 453 |
| 60 | plated | 0.68 | 80 | 400 | 907 |
| 60 | enhanced | 0.34 | 160 | 800 | 1,813 |
| 70 | none | 1.36 | 47 | 233 | 520 |
| 70 | plated | 0.68 | 93 | 467 | 1,040 |
| 70 | enhanced | 0.34 | 187 | 933 | 2,080 |
| 150 | none | 1.36 | 100 | 500 | 1,053 |
| 150 | plated | 0.68 | 200 | 1,000 | 2,107 |
| 150 | enhanced | 0.34 | 400 | 2,000 | 4,213 |
| 380 | none | 1.36 | 253 | 1,267 | 2,587 |
| 380 | plated | 0.68 | 507 | 2,533 | 5,173 |
| 380 | enhanced | 0.34 | 1,013 | 5,067 | 10,347 |

The common field never takes 10 % of any of these hulls. The field of the
largest single battle takes 4.5 HP in 30 days, 7.5 % of the weakest hull.

**The weakest hull has 60 HP, not 70.** It is the small warship. Every limit
is checked against it. A probe has 50 HP: 30 days in the densest field take
4.5 HP, 9 % of it.

**With other wear.** One unshielded climate, star or flare takes 5 % of a
hull a day and stops at one point after about 19 days. Debris alone may go
on. At its ordinary pace it would take that last point in 7 days, so the
two together would lose a hull in 26. The last point therefore wears nine
times more slowly and holds 60 days in the densest field. With one such
toll a hull is lost after 79 days, with two after 70, with four after 65.
A nox pull is a toll of the same kind and stops at the same point.

**The collector.** It costs 20 T to build and gathers 30 T a day, worth 15 T
of light steel in an arc furnace. Two full scoops pay it back. One scoop
clears the common field and three clear a large wreck. A fleet battle takes
20 before a hit falls under 1 HP. A daily assault leaves 152 T a day, so one
collector does not keep up. The ceiling is what protects a hull there.

**Who needed the 10 %.** It held minefields back, and cargo thrown out no
longer leaves debris. It also limited how long a field stays on the chart.
A field of 22.5 T now stays 358 days instead of 51, so about seven times
more fields exist at once. Each keeps one row and one planned crossing per
ship that crosses it. Watch that count on a live sector.

**Targets.** All met: 3 HP at most per passage, about 1 HP in a common
field, under 10 % of the weakest hull in 30 days after one battle, no hull
lost before 60 days in any case tested.

## Round 89. A crew on a retool (O5.46) [TUNE]

Question: with a crew, how often can a plant change its product, and does it
make a level 3 mine or a farm too flexible? Durations from
`constructionPace`, full crew unless said, 40 t/day for a level 3 mine.

| Case | Retool, h | Changes a day | Mine output lost per change, t | Conversion, h |
|---|---:|---:|---:|---:|
| Nobody | 24.0 | 1.0 | 40.0 | 72.0 |
| Half crew | 19.2 | 1.25 | 32.0 | 57.6 |
| Full crew | 16.8 | 1.4 | 28.0 | 50.4 |
| + engineers by trade | 15.1 | 1.6 | 25.2 | 45.4 |
| + Prefabrication III | 12.9 | 1.9 | 21.4 | 38.6 |
| + best engineer character | 9.0 | 2.7 | 15.0 | 27.0 |
| One industrialist, nobody | 18.0 | 1.3 | 30.0 | 54.0 |
| Three industrialists, everything | 6.0 (floor) | 4.0 | 10.0 | 18.0 |

**No loop.** A retool takes no good and creates none, so there is nothing to
refund, and abandoning it gives back the old recipe only. Changing back and
forth always loses the production of each stop: at the floor, one change a day
still costs a level 3 mine a quarter of its day. The instant change of a
government of industrialists, once a day and without loss, stays much
stronger. A mine keeps one deposit at a time; two mines or a generic mine
still do better than one that alternates.

**Farm.** A line in refit is out of service and the other lines take its
batches, so a farm of level 2 loses one food for the duration, not its
output. That was true at 24 h. A crew shortens the gap.

**Watched.** A retool has no price, so its crew never waits and counts as
employed. A farm with a second line keeps its staff while a line refits: up to
the full crew of its level can be held this way, at the cost of a new order
several times a game day and of a food at each. Every other retool stops a
building whose own staff is larger than the crew. No value changes.

## Round 88. Burning surplus stock (O5.45) [TUNE]

Question: what does it cost to clear a full store by burning, and is it ever
better than selling, building a depot or stopping a mine? Read from the shared
rules (`burn.ts`, `production.ts`, the depot ladder) and the fair value of
Round 47. Not played.

**Clearing 300 T.** A store of 1,000 T holding ore, brought back to the 70 %
where the braking starts. Full team at the smelter.

| Way | Goods lost, T | Star fuel, T | Time, game days | Cost or gain |
| --- | ---: | ---: | ---: | --- |
| Burn, smelter level 1 | 300 | 30 | 7.5 | 75 T of light steel not made |
| Burn, level 2 | 300 | 30 | 3.75 | 75 T of light steel not made |
| Burn, level 3 | 300 | 30 | 1.9 | 75 T of light steel not made |
| Sell the ore | 0 | 0 | as the buyer comes | about 33 T of cold fuel earned |
| Two level 1 depots | 0 | 0 | 6 h each | 20 T of ore, two plots, 400 T more for good |
| Stop the mine | 0 | 0 | at once | nothing; the ore stays in the ground |

The steel lost is the same at every level: the smelter burns four times the
steel it would have made.

**What burning really frees.** A level 1 smelter at work takes 30 T of inputs
and gives 10 T of steel a day, so it already empties the store of 20 T a day.
Burning empties it of 40 T. Below the full store it therefore gains only 20 T a
day over letting the smelter work, when the smelter has its ore and carbon: 0.2 T
of star fuel for each tonne truly gained. At a full store production has
stopped, and the 40 T are all gained.

**Order of choice.** Stopping a mine costs nothing. Selling a tonne of ore at
the fair value of Round 47 earns about 0.11 T of cold fuel, where burning it
costs 0.1 T. A depot keeps the goods for a few tonnes of ore. Burning is the
worst choice, except on a world that is full, has no free plot and no buyer. No
value changes.

**Watched.** A captain with a stopped ship in open space can already throw cargo
out without star fuel; it takes a ship, a hold and the trips. Burning costs a
tenth in fuel and needs none of them.

## Round 90. Who is still working when help arrives (O2.58)

`game/packages/server/test/unit/hungerRound.test.ts` runs the same daily
census at ×1 and ×3600. Each run starts with the stable Human age mix on a
temperate S/B world, no illness or local food or water production. Imports
cover every need except the missing supply. Level 1 housing gets its
recommended crew first, then level 3 services take the remaining whole
workers, up to the recommended crew of each. No one hires replacements.
The daily count applies ageing, births, unemployment, the fixed deadline
and the ordinary loss of posts with its rounding credit. The comparison
changes only the sharing of clock deaths. **Before** spreads losses over
all ages. **After** takes children and seniors together first.

The store empties at day zero. Full supplies resume immediately after the
specified daily count, including any loss at the deadline. The three
readings give **residents / adults on shift / children** in the game's
population units. A whole post counts only while occupied. Both speeds
give the same figures to the last stored decimal.

| Start | Missing | Days | Rule | Rescue | +30 days | +60 days |
|---:|---|---:|---|---:|---:|---:|
| 500 | water | 1 | Before | 335.757 / 181 / 63.03 | 371.201 / 181 / 80.803 | 402.564 / 181 / 89.612 |
| 500 | water | 1 | After | 335.757 / 272 / 25.807 | 498.634 / 253 / 128.456 | 624.422 / 253 / 167.339 |
| 500 | water | 2 | Before | 168.411 / 90 / 31.987 | 143.923 / 81 / 17.517 | 118.648 / 66 / 12.357 |
| 500 | water | 2 | After | 171.3 / 170 / 0 | 223.408 / 136 / 40.337 | 239.914 / 134 / 45.571 |
| 500 | water | 3 | Before | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 500 | water | 3 | After | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 500 | food | 3 | Before | 356.819 / 190 / 70.089 | 397.119 / 190 / 87.907 | 430.629 / 190 / 97.151 |
| 500 | food | 3 | After | 360.936 / 269 / 39.663 | 518.441 / 257 / 134.08 | 642.457 / 257 / 172.207 |
| 500 | food | 6 | Before | 204.615 / 109 / 40.165 | 185.084 / 103 / 26.802 | 163.18 / 90 / 21.521 |
| 500 | food | 6 | After | 220.758 / 220 / 0 | 336.435 / 191 / 78.413 | 413.265 / 191 / 100.756 |
| 500 | food | 9 | Before | 50.448 / 27 / 9.228 | 39.661 / 23 / 3.385 | 29.592 / 16 / 1.779 |
| 500 | food | 9 | After | 58.324 / 58 / 0 | 56.593 / 38 / 3.642 | 46.04 / 27 / 3.274 |
| 2000 | water | 1 | Before | 1342.96 / 726 / 252.05 | 1482.12 / 726 / 321.613 | 1607.236 / 726 / 356.531 |
| 2000 | water | 1 | After | 1342.96 / 1090 / 103.185 | 1990.483 / 1016 / 511.575 | 2472.21 / 1016 / 651.104 |
| 2000 | water | 2 | Before | 673.567 / 363 / 127.872 | 601.176 / 337 / 83.713 | 523.212 / 291 / 66.46 |
| 2000 | water | 2 | After | 685.115 / 684 / 0 | 891.936 / 545 / 160.442 | 955.815 / 535 / 180.759 |
| 2000 | water | 3 | Before | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 2000 | water | 3 | After | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| 2000 | food | 3 | Before | 1427.017 / 764 / 280.107 | 1586.879 / 764 / 350.318 | 1722.218 / 764 / 387.386 |
| 2000 | food | 3 | After | 1443.502 / 1079 / 158.472 | 2069.183 / 1030 / 533.719 | 2535.868 / 1030 / 666.67 |
| 2000 | food | 6 | Before | 818.21 / 439 / 160.44 | 739.636 / 413 / 106.926 | 652.255 / 362 / 86.138 |
| 2000 | food | 6 | After | 882.671 / 881 / 0 | 1341.386 / 765 / 311.398 | 1645.803 / 765 / 399.698 |
| 2000 | food | 9 | Before | 201.724 / 110 / 36.86 | 158.571 / 92 / 13.522 | 118.305 / 67 / 7.098 |
| 2000 | food | 9 | After | 233.135 / 232 / 0 | 226.253 / 153 / 14.588 | 184.058 / 109 / 13.059 |

Water on day 1 saves the same population under both rules. It keeps 272
posts instead of 181 on the smaller world and 1,090 instead of 726 on
the larger one. Day 2 leaves no children. Day 3 leaves no survivors.

Food on day 6 saves 220 occupied posts instead of 109, or 881 instead of
439, with no children left at rescue. Births and retirements then change
the population on which the next losses fall. On day 9 even the larger
workforce cannot sustain the recovery with these crews. After 60 more
days the smaller world has fallen from 58.324 to 46.04 residents and
the larger from 233.135 to 184.058. Earlier relief matters. No other
value changes.

## Round 92. A hold worth fighting for (O4.27) [TUNE]

**Keep 15 % of each loose material intact.** A large warship can pay for
a short raid on an unguarded, exceptionally rich load. Sending more guns
costs fuel for the same shot. A pilot in an escort of the attacker's class
keeps the goods safe in all 18 matchups. A medium escort against a large
gun is a different bet.

**Method.** `shared/src/balance/battleCargoRound.ts` reuses the 90 fights of
Round 85, including retreat, simultaneous losses and the five escort orders.
Run each with ore and with gold, at 10 and 40 pc each way. Each row has
equal weight. For a reproducible stress price the census has 10,000 T of
each material except 200 T each of gold and preserved food. The common
basket values a tonne of either scarce good at 8 cells, the rest at 1.
These stocks and the bargain below are study inputs. No price is guaranteed.

- Charge the hot drive of every outbound warship, only survivors on the
  return, and the full cost of lost hulls. Load the prize into the survivors,
  counting partly filled boxes. A bare medium gun has no room, a large one
  has four boxes. No collector, help, decay or repairs in this first column.
- Also give the raiders the benefit of a free, instant freighter. It takes
  every intact tonne and smelts all the debris, including their own losses,
  at 11 T of steel for 20 T of junk. Charge no extra return load. This is
  an upper bound, as in Round 85. Only destroyed mass makes debris.
- Compare a hauler of the target's size taking a full load of water out
  and bringing back four parts preserved food for five water (Round 66).
  Subtract the water and both loaded flights. The exchange is in space.
  Both accounts omit crew stores, waiting, damage short of loss and tolls.

**Choice of share.** One large gun against a lone large hauler at 10 pc,
in cells after fuel. A full hauler carries 24 T. A full return costs the
gun 15 T of fuel after 10 T on the way out.

| Share | Gold aboard the gun, T | Net for gold | Net for ore |
| ---: | ---: | ---: | ---: |
| 5 % | 1.2 | −12.90 | −21.30 |
| 10 % | 2.4 | −4.55 | −21.35 |
| 12.5 % | 3 | +0.25 | −20.75 |
| 15 % | 3.6 | +3.80 | −21.40 |
| 20 % | 4 | +7.00 | −21.00 |

15 % is the first five-point step that pays and still fits a single gun.
At 40 pc even the gold loses 71.20. Across the 180 cases at each distance,
five near raids pay and no far raid pays with the warships alone. Every
paying case has a single large gun against a large gold load. The medium
escorts in the original five orders are too light to stop it.

| Mean in cells | Warships | Free collector | Hauling | Free collector against unguarded loads only |
| --- | ---: | ---: | ---: | ---: |
| 10 pc | −82.34 | −57.16 | +39.89 | −13.90 |
| 40 pc | −165.30 | −136.49 | −18.66 | −97.90 |

The comparison holds for each size separately and even if the free
collector attacks only unguarded haulers on average. A long journey can
lose money either way. An unopposed collector can make short raids on
ordinary hulls pay from steel alone. These means give every case equal weight.
The frequency of such opportunities in play remains unknown.

**Cover.** Add one pilot ordered to protect cargo in a hull matching the
gun, against one, two or three guns of that size. Every hauler escapes.
Each side loses one escort or gun. Even the free collector loses at least
129.25 cells (one medium gun, 10 pc). A medium escort alone, even two,
still fails to save a large hauler from a large gun.

**Small attackers.** Repeat the matrix separately with one to three small
warships. All haulers escape across the 180 comparisons. Even with free
collection the best return is −4 cells at 10 pc and −16 at 40 pc. In the
nine extra fights with a matching pilot each side loses one warship.
None of the 36 comparisons pays, even with a free collector (best −35.40).

**One owner, one or two accounts.** Give the same purse every recovery
with no flight bill. Give both yards the medium hull discount, but allow
recovery from the full frame. Destroying a full small ore hauler loses
48.21 cells, the least loss across the six loads. For the other account,
try every bare hull that can carry the prize back. A small civilian ship
wins for the two lighter loads and a medium hauler for the largest.
Together the two losses cost at least 89.92 cells. Even 24 T comes back as
at most 0.54 T. The return is at most 15 % intact and 8.25 % of broken mass as
steel per leg. A share at or below 0.1 T fades immediately. Each collection
uses the recipient's gross allowance, including a return trip and recovery
by the former owner. There is no credit on the outgoing leg and no new
allowance after an attack. See COMBAT §§1, 32 for the real UTC day.


## Round 91. A world for a ceasefire (O4.24) [TUNE]

**Criteria set before the run.** Pair all 2,048 orders per seed from
Rounds 53 and 80–82, including wrecks. Keep each approach, force, posting
order and stock identical with and without a diplomat on the M. Repeat
on the holdout. Check both censuses and every resource. No unprepared
title through the paired guns, no award before the floor, no extra
time or fire. Keep the 40–60% band on equal commitments with refusal
by default and the 15 point bound on the officer alone. Separate an
explicit instruction to surrender from that test. Measure the price of
that choice even if every commander follows it. Look for cases where
a patient attack wins more and cases where an offer saves people.

Use the first eligible posting. A careless commander leaves a standing
acceptance, an average one the usual refusal and standing priorities.
A careful one directs the linked sites first and answers in person.
Compare immediate decisions, silence, a counter and a later offer.
Count both rolls' deaths, elapsed siege hours and lost work in occupied
site-hours. Keep the cost of the descent separate. No decision uses
the other force, a private battery or the future outcome.

**Method.** Run `test/balance/groundLeaflet.test.ts` in the server
package with shared built. Each pair below gives seed 53 then
53-holdout. Titles are counts. Deaths and hours are means per order.
Deaths use the same census units as Round 80. Each is a thousand
inhabitants on the bridge. An idle hour costs one site its whole shift for that hour. This counts
closed sites while the front is open, including quiet hours. It does
not price output, transport, postwar reopening or the saved hull.
Losses en route and in wrecks total 50,934 / 49,452 census units
per sample in every paired row. No decision alters the number of paid shots on approach.

| Orders | Titles | Attacker deaths ashore | Defender deaths ashore | Hours of siege | Idle site-hours |
|---|---:|---:|---:|---:|---:|
| Standing, no offer | 904 / 894 | 48.71 / 49.83 | 39.63 / 40.18 | 65.44 / 66.56 | 249.15 / 252.99 |
| Careless, always cede at expiry | 1,703 / 1,720 | 30.52 / 30.90 | 27.18 / 27.16 | 43.55 / 44.05 | 180.65 / 181.21 |
| Average, refuse at expiry | 851 / 839 | 46.23 / 47.16 | 38.11 / 38.50 | 70.79 / 71.95 | 276.22 / 279.91 |
| Same orders, cede at once | 1,703 / 1,720 | 30.52 / 30.90 | 27.18 / 27.16 | 30.03 / 30.27 | 128.11 / 127.99 |
| Same orders, cede at hour 72 | 1,639 / 1,657 | 42.23 / 42.99 | 35.51 / 35.73 | 47.72 / 48.42 | 192.31 / 194.27 |
| Live priorities, no offer | 859 / 854 | 47.70 / 48.14 | 35.48 / 36.11 | 64.24 / 65.12 | 241.77 / 245.80 |
| Careful, answer from own losses | 856 / 862 | 43.31 / 43.12 | 33.76 / 34.09 | 56.00 / 55.64 | 217.55 / 217.41 |

**Time.** A plain pause that also moves the end by a day would put
752 / 766 unchanged fights past hour 120. Keep that deadline. Charge
the quiet hours against it. Close further attacking landings to prevent
waiting under cover for another party. With the default refusal,
1,153 / 1,176 offers cost the attacker 53 / 55 titles and gain none.
41.55% / 40.97% win. Immediate refusal reproduces the standing control
exactly. A counter left unanswered reproduces the default even with a
standing acceptance. No unprepared order passes both guns. On a clear
approach the unprepared wins fall from 62 / 43 to 51 / 39.

**Choices.** Ceding on every offer gives up 799 / 826 worlds that
would hold. This is a costly order to sign and never a default.
Immediate cession saves just as many people as waiting, with less
interrupted work. Waiting out a refusal saves people on 637 / 651
orders but costs more work on 832 / 826. In the careful pair a side
yields only after losing at least half its own posted force. Otherwise
the defender counters and the attacker refuses that counter. This gives
69 / 88 cessions and 247 / 261 withdrawals in 1,181 / 1,188 offers.
Attackers gain 9 / 14 titles and lose 12 / 6 against the live control.
312 / 343 orders spare lives. An offer can save a failing expedition
further losses or cost it the last hours needed to win. A commander
who needs the world has reason to fight on. These decisions illustrate
the trade and give neither side a forecast of the other.


<!-- @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 -->
## Round 93. Bringing people back to an inhabited world (O3.18) [TUNE]

One unit of population reads as 1k on the screen. The civilian carries up to
200, with a minimum party of 4. A quarter are Vess, rounded to the closest
whole seat. Each people divides its seats by largest remainders between
children, adults and seniors in the proportions 12, 80 and 8 %. The full ship
brings 150 Humans and 50 Vess, 24 children, 160 adults and 16 seniors. A
stationary Human pyramid would give only 109 adults. A ship of adults alone
would give 200 immediately transferable workers and no children.

**One price per seat, including stores.** Compare the cost of the same
number of adult Human daily rations on a world that needs air. Count
preserved food, water and oxygen at the current fair proposal of §11.5,
using cold star-fuel as the common unit. Convert the result here to tonnes of
ore for comparison. Give every good the same stock at the census.

| Days priced | Ore for 4 (T) | Ore for 200 (T) | Result |
|---:|---:|---:|---|
| 5 | 0.158 | 7.876 | Almost all the payment comes back in supplies. |
| 60 | 1.890 | 94.510 | Less than the stock of a Human founding. |
| **120** | **3.780** | **189.021** | An empty colony with 4 T of ore can restart. |
| 180 | 5.671 | 283.531 | Even a tonne of preserved food cannot buy four. |

The full party brings five days of its own rations, 690 kg of preserved food,
184 kg of cultured meals, 874 kg of water and 483 kg of oxygen. Keeping those
200 alive for 60 days at their present ages costs 82.105 T of ore, against
189.021 T to replace them. The 5 days alone cost 6.842 T. A rich colony
offering 500 T pays 189.020690 T. A poor one offering 4 T pays 3.780414 T.
One tonne of preserved food also buys four. A last gram below the minimum
buys nothing. Only the last good used rounds up to a gram. At the even
census, all 6,107 prices for one good buy the expected group. A gram
less buys one fewer or none at the minimum.

**Carrying them away.** A crossing of 200 at the ordinary 5 % loses ten.
A captain sends 211 of their own to be sure of landing 200. Founding with
the same two peoples takes 89.945 T of ore in supplies for 200 and consumes
a Civil M worth 325.862 T before crew, colonizer or fuel. It also brings
buildings and a grace period. Rescue grants none of these. Buying passengers
to send on adds the whole fare to the ordinary voyage and still leaves the
ship short of 200 after that crossing. A pod buys a single crew character
for 40 T of ore at this census, 5 T before a census. The arrivals fill no
character slots. They cannot replace even one of the three crew of a Civil M.

**Sensitivity.** Test the equal and empty census, then each of the 31
goods alone, hoarded among the others, or missing. Across these 95 readings
and all 197 party sizes the landed supplies return under 4 % of the fare.
At the same prices, even after crediting every supply, a seat costs
more than twice the materials of a new Forged. Four seats cost 3.537 to
4.060 T of ore or 0.817 to 0.874 T of preserved food. The fare grows in
direct proportion to the group. Splitting a purchase gives no discount.

**If prices change during the crossing.** For each good take its lowest
fare among the 95 markets, dropping even the last gram of rounding.
At the other end value that payment and all the supplies again in each
market. The cheapest of the 31 payments is a lower bound for any mixture.
For all 197 groups the cargo returns at most 4.73 % of this lower bound.
After crediting the entire cargo, a place still costs more than 1.84
times the materials of a new Forged. The group could keep eating,
drinking and breathing at its present ages for over 100 days for less.
This comparison grants free travel and no losses to the buyer.

**Bound for any two censuses.** The cold fuel basket ranges from 20
to 80 T, as does each other basket (Rounds 64–66). Split the fuel
basket into 60 bands one tonne wide. In each band the rate of a good
increases with the fuel basket and decreases with its own. Rounding
keeps this order. The fuel itself always trades at one for one.

Within each band price the fare at the low rates and the goods offered
at the high rates. At the destination do the opposite for the payment
and the cargo. Even allowing these extremes at once, the five days of
stores return less than 5.88 % of the fare across all 197 groups. After
resale, the net cost still exceeds 80 days of the group's rations or
1.47 chassis per seat. This bound also covers mixtures of goods and
prices between the 95 examples.

One captain with two worlds can buy at most 200 in the same 24 real
hours, at ×1 as at ×3600.

**Keep the colony.** On a temperate S/B world with 200 in the same mix,
level 1 housing with 10 workers, a local staple farm, waterworks and two
mines, the daily count gives 374.771 at day 7 and 401.017 at day 8,
including 175.484 adults. The same lines without homes leave 192.984 at
day 8. This counts ageing, unemployment and thinning shifts. Growth takes
work and yields children first, with no need to lose the parents.

**What can kill the arrivals.** Start 54 Forged in service beside the new
group, without production, homes or colony grace. With 3 T of fuel cells
and no spare silicon, the water lasts 0.95 days for four arrivals and
4.67 days for 200. With no cells the Forged stand by. On a hot world
with food and water but no oxygen, the shipment of air runs out after
5.13 and 5.11 days respectively.

On the poor hot world, give four adults the two gas mines, waterworks at
60 % and a staple line at 5 %, with 1 T each of carbon and phosphor. The first
short ration comes after 10.07 days without cells. Six arrivals and a second
worker at the waterworks at 10 % carry the same plots through 30 days.
No guarantee follows from the cargo alone. Read the actual colony after
payment, including its other consumers. The two speeds give the same
supply and census results in game days.

The comparisons use the live rules in `shared/src/rescue.test.ts` and
`server/test/unit/rescueRound.test.ts` under `game/packages` [TUNE].
