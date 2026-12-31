/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-25 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { PurposeLine } from './About';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import {acceptsSurface} from '../plans/designs'
import {FirstManifest} from './FirstManifest';
import {isProgramme} from '@atg/shared'
import {projectData} from '../engineering/projects'
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §5 | docs/DESIGN_GUIDE.md §5.1 | docs/DESIGN_SYSTEM.md §6 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §5. */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Card hand UI”/“Card hand v2”; docs/GAME_BOOK.md §17/§18; docs/DESIGN_SYSTEM_APP.md §5. */
/**
 * La main de cartes de construction (GB §17, DESIGN_SYSTEM_APP §5) :
 * ancrée en bas, art des cartes + chips de coût + badge de politique,
 * états désactivés AVEC raison (jamais un simple grisé muet).
 * L'UI n'est qu'une aide : chaque commande est re-vérifiée serveur.
 */
import { GeneratorCard } from './GeneratorReadings';
import { FirstMineNotice } from './FirstMineNotice';
import { allPlots, occupiedLots, plotsFor } from '../scenes/lots';
import { landLabels } from '../i18n/landLabels';
import { foreignCap } from '../plans/schemaHere';
import { useId, useMemo, useRef, useState } from 'react';
import { Hammer, FlaskConical, TriangleAlert } from 'lucide-react';
import {
  isGenerator,
  BUILDINGS,resolveCost,CLIMATE_CRYSTAL,type ResourceId,
  discountedUnlockCost,
  refusals,
  foreignPlot,
  TECH_NODES,
  type BuildingKey,
  type CostBundle,
  type TechNodeKey,
} from '@atg/shared';
import type { PlanetDetail } from '../api.js';
import {resourceName, type Language} from '../i18n/terms';
import { term, titleTerm } from '../i18n/catalogue';
import { textFor } from '../i18n/language';
import '../styles/planet-panels.css';
import { routeValue } from '../i18n/issuedNames';

export type CardAction =
  | { kind: 'unlock'; node: TechNodeKey }
  | { kind: 'select-place'; building: BuildingKey };

export interface CardState {
  key: BuildingKey;
  status: 'placeable' | 'unlockable' | 'blocked';
  /**
   * Le nœud tech est-il déjà déverrouillé ? Distingue un blocage
   * PRÉ-unlock (hors-ADN, masque, prérequis, unlock trop cher → vit dans
   * l'arbre tech) d'un blocage POST-unlock (pas de tuile, max, placement
   * trop cher → la carte DOIT rester dans la main, désactivée avec sa
   * raison, sinon un bâtiment déverrouillé devient introuvable — bug probe).
   */
  unlocked: boolean;
  reason?: string;
  shortOnResearch?: boolean;
  cost: CostBundle;
}

function costChips(cost: CostBundle, lang:Language) {
  return Object.entries(cost).map(([res, qty]) => (
    <span key={res} className="ls-cost-chip">
      {routeValue(qty as number, lang)}
      <span>
        {resourceName(lang,res)}
      </span>
    </span>
  ));
}

export function computeCardStates(planet: PlanetDetail,t = textFor('en'), lang: Language = 'en'): CardState[] {
  const available = new Set(planet.tech.available);
  const unlocked = new Set(planet.tech.unlocked);
  const mask = new Set(planet.tech.maskAllowed);

  const enough = (cost: CostBundle) =>
    Object.entries(cost).every(([res, qty]) => {
      const key = res === 'crystal_any' ? CLIMATE_CRYSTAL[planet.climate] : res;
      return (planet.stock[key]?.amount ?? 0) >= (qty ?? 0);
    });

  return (Object.keys(BUILDINGS) as BuildingKey[]).map((key) => {
    const def = BUILDINGS[key];
    const node = TECH_NODES[key];
    const unlockCost = discountedUnlockCost(def.unlockCost, planet.tech.researchCostFactor);
    if (key === 'wind_turbine' && !acceptsSurface(planet, key))
      return { key, status: 'blocked', unlocked: unlocked.has(key), reason: refusals.notices.turbineNeedsWind[lang], cost: def.placementCost };
    if (!available.has(key)) {
      return { key, status: 'blocked', unlocked: false, reason: t.planet.notInDna, cost: unlockCost };
    }
    if (!mask.has(key)) {
      return { key, status: 'blocked', unlocked: false, reason: t.planet.maskDenied, cost: unlockCost };
    }
    if (!unlocked.has(key)) {
      const missing = node.prerequisites.find((p) => !unlocked.has(p));
      if (missing) {
        return {
          key,
          status: 'blocked',
          unlocked: false,
          reason: `${t.planet.needPrereq} : ${term(lang, missing)}`,
          cost: unlockCost,
        };
      }
      if(isProgramme(key)){
        const {blocked,need}=projectData(planet,key)
        const cost={steel_h:need.steel,fuel_cells:need.cells,crystal_any:need.crystal}
        if(blocked)return {key,status:'blocked',unlocked:false,reason:colonyLabels[lang].climateLimit,cost}
        return {key,status:'unlockable',unlocked:false,cost}
      }
      if (!enough(unlockCost)) {
        return { key, status: 'blocked', unlocked: false, reason: t.planet.tooExpensive, shortOnResearch:true, cost: unlockCost };
      }
      return { key, status: 'unlockable', unlocked: false, cost: unlockCost };
    }
    // Déverrouillée → plaçable ? Les blocages ci-dessous sont POST-unlock :
    // la carte reste dans la main (unlocked: true), désactivée avec sa raison.
    const count = planet.buildings.filter((b) => b.key === key).length;
    if (def.maxInstances && count >= def.maxInstances) {
      return {
        key,
        status: 'blocked',
        unlocked: true,
        // @spec docs/BACKLOG.md#O5-25 — the words of the server's refusal.
        reason: refusals.notices.buildingCap(def.maxInstances)[lang],
        cost: def.placementCost,
      };
    }
    if (def.usesTile && !plotsFor(planet, key).size) {
      const reason = foreignCap(planet, key) === undefined ? t.planet.noFreeTile
        : planet.land?.plots ? landLabels[lang].schema.free(0, planet.land.plots) : refusals.notices.onlyOnArtificialLand[lang];
      return { key, status: 'blocked', unlocked: true, reason, cost: def.placementCost };
    }
    return { key, status: 'placeable', unlocked: true, cost: def.placementCost };
  });
}

/** The hand and the readout share the same political and DNA checks.
 * Only material deficits cross over to the readout. */
/** Whether this design has a place on this world at all. */
export function legalSurface(planet: PlanetDetail, key: BuildingKey) {
  // Learned as a step towards another design: it has no place here.
  if (foreignCap(planet, key) !== undefined && !foreignPlot(key)) return false;
  return acceptsSurface(planet,key)
}

/** A crew can reopen an idle workshop. Otherwise point only to a card
 * available here, with ground for the building after research. */
export function canReachWorkshop(planet: PlanetDetail) {
  if (planet.buildings.some(b => b.key === 'workshop')) return true;
  if (!legalSurface(planet, 'workshop') || occupiedLots(planet.buildings, planet.tiles).size >= planet.tiles) return false;
  return computeCardStates(planet).some(c => c.key === 'workshop' && c.status !== 'blocked');
}

export function firstFreight(planet: PlanetDetail, cards=computeCardStates(planet),lang:Language='en') {
 const plots=allPlots(planet.buildings,planet.tiles);
 if(occupiedLots(planet.buildings,plots).size>=plots)return [];
 return cards.filter(({key, status, unlocked, shortOnResearch})=>{
   const d=BUILDINGS[key];
   return status==='blocked'&&!unlocked&&shortOnResearch&&legalSurface(planet,key)
     && !isProgramme(key) && (!d.usesTile||plotsFor(planet,key).size>0) && (!d.maxInstances||planet.buildings.filter(b=>b.key===key).length<d.maxInstances)
 }).map(card=>{
   const id=card.key;
   const printed=(planet.tech.plans?.[id]??0)>0
   const research=resolveCost(printed?{}:card.cost,planet.climate);
   const construction=resolveCost(BUILDINGS[id].placementCost,planet.climate);
   const materials=new Set([...Object.keys(research),...Object.keys(construction)] as ResourceId[]);
   const entries=[...materials].map(key=>({
     key, label:resourceName(lang,key),
     research:research[key]??0,placement:construction[key]??0,available:planet.stock[key]?.amount??0
   }));
   return {id,printed,label:titleTerm(lang,id),image:'/generated/models/building-'+id+'-1.webp',entries};
 }).sort((a,b)=>Number(b.id==='mine')-Number(a.id==='mine')||BUILDINGS[a.id].tier-BUILDINGS[b.id].tier);
}

export function CardHand({
  onResearch, onFleet, lang,
  planet,
  selectedCard,
  selectedRecipe = null,
  onAction,
}: {
  onResearch:()=>void;
  onFleet:()=>void;
  lang:'en'|'fr';
  planet: PlanetDetail;
  selectedCard: BuildingKey | null;
  /** Recipe picked for the raised card. It tells an ore mine from another. */
  selectedRecipe?: string | null;
  onAction: (a: CardAction) => void;
}) {
  const legends = colonyLabels[usePanelLanguage(lang)];
  const t = textFor(lang);
  // A keyboard-raised card takes its full width so the neighbouring
  // spines remain reachable. Keep that width through pointerdown/up to
  // avoid moving a button out from under the pointer before the click.
  const [unfolded,spread]=useState<BuildingKey|null>(null);
  const pressing=useRef(false);
  const noticeId=useId();
  const cards = useMemo(() => computeCardStates(planet,t,lang), [planet,t,lang]);
  // AO (directive responsable 2026-07-19) : la main est FILTRÉE — le
  // catalogue PRÉ-unlock (hors-ADN, masque, prérequis, unlock trop cher)
  // vit dans l'arbre « Technology DNA ». Mais toute carte DÉVERROUILLÉE
  // reste dans la main, même momentanément bloquée (pas de tuile, max,
  // placement trop cher) : sinon un bâtiment déverrouillé devient
  // introuvable et impossible à construire (bug probe, 2026-07-20).
  // Tri : posables, puis déverrouillables, puis déverrouillées-bloquées.
  const order = { placeable: 0, unlockable: 1, blocked: 2 } as const;
  const hand = useMemo(
    () =>
      cards
        .filter(c=>legalSurface(planet,c.key))
        .filter(
          (c) =>
            c.status === 'placeable' ||
            c.status === 'unlockable' ||
            (c.status === 'blocked' && c.unlocked),
        )
        .sort(
          (a, b) =>
            order[a.status] - order[b.status] ||
            BUILDINGS[a.key].tier - BUILDINGS[b.key].tier,
        ),
    [cards,planet.civil?.artificial],
  );

  return (
    <section aria-label={t.planet.cardHand} className="ls-card-dock" data-title={colonyLabels[lang].constructionDeck} data-fan="true"
       onPointerDownCapture={()=>{pressing.current=true}}
       onPointerUpCapture={()=>{pressing.current=false}}
       onPointerCancel={()=>{pressing.current=false}}
       onPointerLeave={()=>{pressing.current=false}}
       onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))spread(null)}}
       >
      {hand.length === 0 && (
        <FirstManifest objectives={firstFreight(planet,cards,lang)} lang={lang} onResearch={onResearch} onFleet={onFleet}/>
      )}
      {hand.map((card, i) => {
        const def = BUILDINGS[card.key];
        const isSelected = selectedCard === card.key;
        const bill = !card.unlocked && isProgramme(card.key) ? projectData(planet,card.key,undefined,lang) : null;
        // @spec docs/BACKLOG.md#O5-25 — said before the click. A full world has the refusal instead.
        const single = def.maxInstances === 1 && !planet.buildings.some((b) => b.key === card.key);
        const previewId = single && isGenerator(card.key) && planet.power ? noticeId + '-yield-' + card.key : undefined;
        const description = [noticeId + card.key, previewId].filter(Boolean).join(' ');
        return (
          <article
            key={card.key}
            title={card.reason || undefined}
            tabIndex={0}
            aria-label={term(lang,card.key)+' · '+term(lang,card.status)}
            data-plan={card.key}
            data-use-target={'card:'+card.key}
            data-spread={unfolded===card.key || isSelected || undefined}
            onFocus={()=>{if(!pressing.current)spread(card.key)}}
            onClickCapture={()=>spread(card.key)}
            data-state={card.status}
            onKeyDown={e=>{
              if(e.altKey||e.ctrlKey||e.metaKey)return;
              const el=e.currentTarget;
              if(e.key==='ArrowRight'||e.key==='ArrowLeft'||e.key==='Home'||e.key==='End'){
                const next=e.key==='Home'?el.parentElement?.firstElementChild:
                  e.key==='End'?el.parentElement?.lastElementChild:
                  e.key==='ArrowLeft'?el.previousElementSibling:el.nextElementSibling;
                if(next instanceof HTMLElement){
                  e.preventDefault();
                  next.focus({preventScroll:true});
                  next.scrollIntoView({block:'nearest',inline:'nearest'});
                }
              } else if((e.key==='Enter'||e.key===' ')&&e.target===el){
                e.preventDefault();
                if(card.status==='unlockable')onAction({kind:'unlock',node:card.key});
                else if(card.status==='placeable')onAction({kind:'select-place',building:card.key});
              }
            }}
            className="ls-construction-card"
            style={{ '--card-i': i } as React.CSSProperties}
            data-selected={isSelected ? 'true' : 'false'}
            data-blocked={card.status === 'blocked' ? 'true' : undefined}
          >
            <span className="ls-card-spine" aria-hidden="true">
              <img src={'/generated/models/building-'+card.key+'-1.webp'} width={48} height={48} alt="" draggable="false" />
              <span>{term(lang,card.key)}</span>
            </span>
            <div className="ls-card-body" data-bill={bill?true:undefined}>
              <strong className="ls-card-title">
                {term(lang,card.key)}
                {def.politics && (
                  <span className="ls-card-politics">
                    {t.archetypes[def.politics]} {legends.protocol}
                  </span>
                )}
              </strong>
              <span className="ls-card-purpose"><PurposeLine kind="building" itemKey={card.key} /></span>
              {bill?<div className="project-due">
                {bill.lines.map(k=><div key={k}>
                 <span>{k==='cores'&&bill.need[k]===1?legends.colonizer:bill.labels[k]}</span>
                 <b>{bill.need[k]===0?legends.paid:bill.need[k]+(k==='cores'?'':' T')}</b>
                </div>)}
                {single&&<div><span className="ls-card-single">{legends.onePerPlanet}</span></div>}
              </div>:<div className="ls-card-costs">{costChips(resolveCost(card.cost,planet.climate),lang)}
                {single&&<span className="ls-card-single">{legends.onePerPlanet}</span>}
              </div>}
            </div>

            <div className="ls-card-viewport" aria-hidden="true">
              <img
                className="ls-card-art"
                src={'/generated/models/building-'+card.key+'-1.webp'}
                draggable="false"
                alt=""
                width={400}
                height={400}
              />
              <span className="ls-card-tier">
                {legends.tierMark}{def.tier} · {term(lang,card.status)}
              </span>
            </div>

            <div className="ls-card-action-zone">
              {/* A mine may be the ore mine itself: wait for its recipe. */}
              {!bill && card.status !== 'blocked' &&
                (card.key !== 'mine' || !card.unlocked || (isSelected && !!selectedRecipe)) && (
                <FirstMineNotice
                  id={noticeId + card.key}
                  world={planet}
                  oreT={card.cost.ore ?? 0}
                  instalments={card.unlocked}
                  recipe={isSelected ? selectedRecipe : null}
                  node={card.unlocked ? undefined : card.key}
                />
              )}
              {single && isGenerator(card.key) && planet.power &&
                <GeneratorCard id={previewId} kind={card.key} power={planet.power} lang={lang} />}
              {card.status === 'unlockable' && (
                <button
                  type="button"
                  className="ls-button ls-button--violet ls-button--block"
                  aria-describedby={description}
                  onClick={() => onAction({ kind: 'unlock', node: card.key })}
                >
                  <FlaskConical size={12} aria-hidden /> {isProgramme(card.key)?legends.reviewFunding:t.planet.unlockFirst}
                </button>
              )}
              {card.status === 'placeable' && (
                <button
                  type="button"
                  className={`ls-button ls-button--block ${
                    isSelected ? 'ls-button--accent' : ''
                  }`}
                  data-use-key
                  onClick={() =>
                    onAction({ kind: 'select-place', building: card.key })
                  }
                  aria-pressed={isSelected}
                  aria-describedby={description}
                >
                  <Hammer size={12} aria-hidden /> {t.planet.place}
                </button>
              )}
              {card.status === 'blocked' && card.unlocked && (
                // Déverrouillée mais temporairement impossible à poser (pas
                // de tuile, max atteint, placement trop cher) : la carte RESTE
                // dans la main, avec sa raison VISIBLE (jamais un grisé muet).
                // Dès que la contrainte se lève, le bouton « Place » revient.
                <p className="ls-card-blocked">
                  <TriangleAlert size={12} aria-hidden />
                  <span>{card.reason}</span>
                </p>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
