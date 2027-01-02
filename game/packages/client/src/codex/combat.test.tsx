/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 | docs/MANUAL_PLAN.md §10.130 */
/** @verifies docs/BACKLOG.md#O4-21 | docs/MANUAL_PLAN.md §10.118 */
/** @verifies docs/BACKLOG.md#O4-18 | docs/COMBAT.md §§2/4/5 | docs/DIPLOMACY.md §5 | docs/MANUAL_PLAN.md §§5/6 */
/** @verifies docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/** @verifies docs/BACKLOG.md#O4-12 | docs/COMBAT.md §§4–5/14/23 | docs/DAT.md §14.52 | docs/DESIGN_SYSTEM_APP.md §14.72 | docs/MANUAL_PLAN.md §10.51 */
/** @verifies docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @verifies docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @verifies docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/MANUAL_PLAN.md §2/§6 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 */
import { renderToStaticMarkup as render } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  FLEET_REVIEW_MS, FLEET_RULES, FLEET_TACTICS, COLONY_GRACE_DAYS, COMBAT, DESCENT, GROUND, BPS_BASE, LANDING_SEATS, LEAFLET, FREE_GROUND_BUFFER, GARRISON_SLOTS_BY_LEVEL, GARRISON_SLOTS_PER_TILE,
  HULLS, MIN_CREW, UNIT_DEPLOY_MINUTES, UNIT_INSTALL_CONCURRENCY, UNIT_INSTALL_HOURS,
  UNIT_LEVEL_MULT, UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL, UNIT_UPKEEP_CELLS_PER_DAY,
  UPGRADE_EFFECTS, VEHICLE_CARGO_CONTAINERS, ALL_UNIT_KEYS, AMMUNITION, shotCost,
} from '@atg/shared';
import { titleTerm } from '../i18n/catalogue';
import { resourceName } from '../i18n/terms';
import {approachBriefing} from '../combat/approachBriefing';
import { asReal } from '../hooks/durations';
import { CODEX_FACTS } from './facts';
import {doctrineText} from '../combat/fleet/tacticsCopy';
import { CombatBody, OrbitalRefit, VehicleFreight, combatChapter } from './combat';
import {BookLanguage} from './language';
import { codexEn } from './strings';

describe('Codex · Defense & conquest', () => {
it('explains who can be called and when a party can win, in both languages', () => {
  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    const html = render(<BookLanguage lang={lang}><CombatBody/></BookLanguage>).replace(/\s/gu, ' ');
    const part = html.split(fr ? 'Groupe de débarquement' : 'Landing party')[1];
    expect(part).toBeDefined();
    expect(part).toContain(Object.values(LANDING_SEATS).join(' / '));
    expect(part).toContain(fr ? 'personne n’est appelé' : 'no one is called');
    expect(part).toContain(fr ? 'rejoint la population' : 'joins the population');
    expect(part).toContain(fr ? 'un soldat en vie' : 'a living soldier');
    expect(part).toContain(fr ? 'renforts' : 'reinforcements');
    expect(part).toContain(fr ? 'blindage de niveau ' + DESCENT.armour : 'level ' + DESCENT.armour + ' armour');
    expect(part).toContain(fr ? 'abandonner la planète' : 'abandon the world');
    expect(part).toContain(fr ? 'prochain recensement' : 'next census');
    for (const h of [COMBAT.occupationHours, GROUND.absentHours, GROUND.hours]) {
      expect(part).toContain(h + (fr ? ' heures de jeu' : ' game hours'));
    }
    const pct = GROUND.threshold * 100 / BPS_BASE + (fr ? ' %' : '%');
    expect(part!.split(pct).length).toBeGreaterThanOrEqual(3);
  }
});
it('walks both commanders through the controls that actually appear', () => {
  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    const html = render(<BookLanguage lang={lang}><CombatBody/></BookLanguage>).replace(/\s/gu, ' ');
    const part = html.split(fr ? 'Groupe de débarquement' : 'Landing party')[1]!;
    for (const name of fr
      ? ['Assauts','Vérifier l’embarquement','Vérifier le retour','Débarquer le groupe','Envoyer les priorités',
        'Envoyer des renforts','Se retirer de l’assaut','Enregistrer les consignes','Répondre à l’assaut',
        'Reprendre ma saisie','Opérations','milliers','télescope','guerre','Monter','Descendre','Réintégrer la colonie',
        'Confirmer l’ordre','Annuler','Renforts pour','Ouverture du quai','Ouvrir dans Flotte']
      : ['Assaults','Review embarkation','Review return','Land the party','Send priorities','Send relief',
        'Withdraw from the assault','Save standing orders','Answer the assault','Reuse my entry',
        'Operations','thousands','telescope','war','Move up','Move down','Return to the colony',
        'Confirm order','Cancel','Relief for','Quay opens','Open in Fleet']) expect(part).toContain(name);
    expect(part).toContain(fr ? 'Demander la reddition' : 'Ask for surrender');
    expect(part).toContain(fr ? 'Demander le retrait' : 'Request withdrawal');
    expect(part).toContain(fr ? 'Céder la planète' : 'Give up the world');
    expect(part).toContain(fr ? 'Accepter le retrait' : 'Accept withdrawal');
    expect(part).toContain(LEAFLET.first + (fr ? ' heures de jeu' : ' game hours'));
    expect(part).toContain((fr ? 'avant la fin de l’heure ' : 'before hour ') + LEAFLET.until);
    expect(part).toContain(LEAFLET.hours + (fr ? ' heures de jeu, heure en cours' : ' game hours including'));
    expect(part).toContain(LEAFLET.ships + (fr ? ' vaisseau de sa réserve' : ' ship of their own'));
    expect(part).toContain((1-COMBAT.plunderFraction) * 100 + (fr ? ' % des stocks' : '% of the stores'));
  }
});
it('says what the garrison spends to fire, from the shared table (O4.25)', () => {
  for (const lang of ['en', 'fr'] as const) {
    const html = render(<BookLanguage lang={lang}><CombatBody/></BookLanguage>).replace(/\s/gu, ' ');
    expect(html).toContain(lang === 'fr' ? 'Sans minerai, l’unité ne tire pas' : 'Without ore the unit does not fire');
    for (const key of ALL_UNIT_KEYS) {
      const cost = shotCost(key, 1), def = AMMUNITION[key];
      const tons = (n: number) => String(n).replace('.', lang === 'fr' ? ',' : '.') + ' T';
      expect(html).toContain(titleTerm(lang, key));
      expect(html).toContain(resourceName(lang, 'ore').toLowerCase() + ' ' + tons(cost.ore));
      expect(html).toContain(resourceName(lang, def.full).toLowerCase() + ' ' + tons(cost.other));
    }
  }
});
it('links the development study in the current language and separates it from the real landing lock',()=>{
 for(const lang of ['fr','en'] as const){
  const html=render(<BookLanguage lang={lang}><CombatBody/></BookLanguage>);
  expect(html).toContain('/studies/descent/?lang='+lang);
  expect(html).toContain(lang==='fr'?'descente sous le feu':'descent under fire');
  expect(html).toContain(lang==='fr'?'Une escouade ordinaire suffit':'A regular squad can complete');
  expect(html).toContain(lang==='fr'?'ne modifie ni la colonie ni votre carrière':'leaves your colony and career untouched');
 }
})
it('distinguishes retaliation and occupation from a surface strike',()=>{
  const text=render(<CombatBody/>)
  for(const term of ['From hover to occupation','interceptor can engage','This response never extends to buildings','still gets its shot', 'within '+COMBAT.bandPc+' pc', COMBAT.occupationHours+' uninterrupted game hours'])expect(text).toContain(term)
})
it('states the conditional objective and never asserts that a hidden battery exists',()=>{
  for(const fr of [true,false]){
    const precise=approachBriefing(fr,true)
    const free=approachBriefing(fr,false)
    expect(precise.objective).toContain(fr?'bâtiment choisi':'selected building')
    expect(free.objective).toContain(fr?'un seul bâtiment':'one exposed building')
    expect(free.objective).toContain(fr?'En leur absence':'If none are present')
    expect(precise.commitment).toContain(fr?'Aucun repli':'No withdrawal')
    expect(precise.duel).toBe(free.duel)
    expect(precise.first).toBe(free.first)
  }
})
  it('explains authorization, simultaneous relief and the need for fresh radar contact', () => {
    const page=render(<CombatBody/>);
    expect(page).toContain(asReal(FLEET_REVIEW_MS,'en'));
    for (const text of ['Fleets and expeditions','The slowest sets the pace','On a tie, the volley resolves first','Losing contact ends the hunt','Stop after this leg']) expect(page).toContain(text);
  });
  it('keeps the training exercise separate from a real career', () => {
    const page=render(<CombatBody/>);
    expect(page).toContain('/studies/fleet/?lang=en');
    expect(page).toContain('rel="noopener noreferrer"');
    expect(page).toContain('leaves your career untouched');
  });
  it('only uses authoritative numbers for the four disclosures', () => {
    const facts = CODEX_FACTS.combat;
    expect(facts.rules).toBe(COMBAT);
    expect(facts.graceDays).toBe(COLONY_GRACE_DAYS);
    expect(facts.minimumCrew).toBe(MIN_CREW);
    expect(facts.batteries).toEqual([HULLS.combat_s,HULLS.combat_m,HULLS.combat_l].map((h) => h.slots.weapon));
    expect(facts.sensors).toBe(UPGRADE_EFFECTS.obs);
    expect(facts.slotUse).toBe(GARRISON_SLOTS_BY_LEVEL);
    expect(facts.garrisonPerTile).toBe(GARRISON_SLOTS_PER_TILE);
    expect(facts.service).toBe(UNIT_UPKEEP_CELLS_PER_DAY);
    expect(facts.deploymentHours).toBe(UNIT_INSTALL_HOURS);
    expect(facts.warehouseMinutes).toBe(UNIT_DEPLOY_MINUTES);
    expect(facts.simultaneous).toBe(UNIT_INSTALL_CONCURRENCY);
    expect(facts.buildHours).toBe(UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL);
    expect(facts.unitScale).toBe(UNIT_LEVEL_MULT);
    expect(facts.reserve).toBe(FREE_GROUND_BUFFER);
    expect(facts.vehicles).toBe(VEHICLE_CARGO_CONTAINERS);
  });

  it('teaches commands without displaying private locations or a gated capability', () => {
    const html = render(<CombatBody />);
    expect(combatChapter.id).toBe('combat');
    expect(combatChapter.title).toBe(codexEn.combat.title);
    // Includes the attack sequence, the shot of each unit and, in development, the fleet simulator.
    const glossary=doctrineText(false);
    for(const k of FLEET_TACTICS) {
      expect(html).toContain(glossary[k][0]+' · '+glossary[k][1]+' · '+FLEET_RULES.fireShare[k]*100+'%')
    }
    expect(html).toContain('Keep tactic');
    expect(html).toContain('An unarmed ship can withdraw');
    expect(html.match(/<details/g)).toHaveLength(import.meta.env.DEV ? 10 : 8);
    expect(html).toContain(codexEn.combat.hold(COMBAT.boardingPc,COMBAT.boardingHours));
    expect(html).toContain(codexEn.combat.pocket(COMBAT.shieldPc,COMBAT.shieldDays));
    expect(html).toContain(codexEn.combat.escapeFormula(COMBAT.escapeRatio,COMBAT.escapeCap));
    expect(html).toContain(codexEn.combat.tons(COMBAT.receiptLimitT));
    // O4.18. The price, the moving cover and the end of a boarding.
    expect(html).toContain('already includes this world’s research savings');
    expect(html).toContain('follows the ship that provides it');
    expect(html).toContain('Fuel alone does not');
    expect(html).toContain('Expand encounter');
    expect(html).toContain('Replay salvo');
    expect(html).toContain('both game time and the real wait');
    expect(html).not.toMatch(/clock speed|game speed/);
    expect(html).not.toMatch(/Crusader|Orbital refit|@atg|Velix|Battalion|Vanguard/i);
    expect(render(<OrbitalRefit />)).toContain('Orbital refit');
    const slots = VEHICLE_CARGO_CONTAINERS;
    const freight = render(<VehicleFreight />);
    expect(freight).toContain([slots.s,slots.m,slots.l].join(' / '));
    for (const step of ['Vehicles ashore', 'Vehicle vaults', 'Load vehicle', 'Unload vehicle', 'guest parking', 'stranded'])
      expect(freight).toContain(step);
  });
});
