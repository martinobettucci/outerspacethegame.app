/** @spec docs/BACKLOG.md#O6-18 | docs/OVERHAUL.md §O6.18 | docs/BALANCE_LOG.md §17 | docs/GAME_BOOK.md §12 | docs/GAME_BIBLE.md §3 | docs/DESIGN_GUIDE.md §4.2 */
/** @spec docs/BACKLOG.md#O6-19 | docs/OVERHAUL.md §O6.19 | docs/BALANCE_LOG.md §18 | docs/GAME_BOOK.md §10/12 | docs/GAME_BIBLE.md §3 | docs/POP_V2_PLAN.md | docs/DESIGN_GUIDE.md §3.2-v2 */
/**
 * Rapport HTML autonome comparant quatre règles de répartition sous pénurie.
 * Seuls des libellés fixes et des nombres validés atteignent le balisage :
 * aucune chaîne reçue en entrée n'y est recopiée.
 */
export type Scenario = {
  policy: 'shared' | 'meals' | 'parts' | 'fleet';
  /** Fraction du besoin quotidien couverte, de 0 à 1, pour les jours 1 à 16. */
  online: readonly { day: number; parts: number; meals: number; fleet: number }[];
  /** Jours-robot d'arrêt cumulés. */
  idle: number;
  /** Repas non préparés, en kg. */
  missedMeals: number;
  /** Cellules non produites, en kg. */
  missedCharge: number;
  /** Journées productives standard de raffinerie perdues. */
  lostShifts: number;
};

export type Watch = {
  /** Clé attendue : human, forged, vess ou mixed. */
  name: string;
  /** Consommation quotidienne du quart entier, en kg. */
  kgDaily: number;
  heads: number;
  /** Autonomie avec 288,4 kg par personne, sans limite de rangement. */
  equalMassDays: number;
  /** Masse de la provision nominale de 14 jours, en kg. */
  nominalKg: number;
  /** Contrôlé, mais non affiché : aucune colonne du rapport ne l'utilise. */
  pioneerDays: number;
  siliconPerDay: number;
};

const DAYS = 16;
const TOLERANCE = 1e-9;
/** En dessous de ce seuil, l'arrondi affiché n'atteint plus 100 %. */
const FULL = 0.9995;

const POLICIES = [
  {
    id: 'shared',
    label: 'Partage équitable',
    rule: 'Aucun service n’a de rang fixe. Chaque répartition relève d’abord le service dont le besoin est le moins bien couvert, afin de protéger la fraction servie la plus basse.',
  },
  {
    id: 'parts',
    label: 'Priorité aux pièces',
    rule: 'Les pièces passent en premier, puis les repas des Vess, puis la flotte. Chaque rang ne reçoit que ce que le précédent a laissé.',
  },
  {
    id: 'meals',
    label: 'Priorité aux repas',
    rule: 'Les repas des Vess passent en premier, puis la flotte, puis les pièces. Chaque rang ne reçoit que ce que le précédent a laissé.',
  },
  {
    id: 'fleet',
    label: 'Priorité à la flotte',
    rule: 'L’énergie de la flotte passe en premier, puis les pièces, puis les repas des Vess. Chaque rang ne reçoit que ce que le précédent a laissé.',
  },
] as const satisfies readonly { id: Scenario['policy']; label: string; rule: string }[];

const PHASES = [
  { from: 1, to: 4, supply: '100', label: 'Approvisionnement normal' },
  { from: 5, to: 12, supply: '50', label: 'Approvisionnement réduit de moitié' },
  { from: 13, to: 16, supply: '150', label: 'Rétablissement, avec 50&nbsp;% d’excédent' },
] as const;

const CREWS = [
  { id: 'human', label: 'Humains' },
  { id: 'forged', label: 'Forgés' },
  { id: 'vess', label: 'Vess' },
  { id: 'mixed', label: 'Mixte <small>un Humain, un Forgé, un Vess</small>' },
] as const;

const WATCH_COLUMNS = [
  'Effectif',
  'Consommation du quart',
  'Provision nominale, 14&nbsp;jours',
  'Autonomie à 288,4&nbsp;kg par personne',
  'Silicium en amont',
] as const;

const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 });
const oneDecimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const twoDecimals = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

function amount(value: number, format: Intl.NumberFormat = oneDecimal): string {
  if (!Number.isFinite(value) || value < 0)
    throw new RangeError('Mesure attendue : nombre fini, positif ou nul.');
  return format.format(value);
}

/** Tolère le bruit des flottants aux bornes, refuse toute autre valeur hors de 0..1. */
function fraction(value: number): number {
  if (!Number.isFinite(value) || value < -TOLERANCE || value > 1 + TOLERANCE) {
    throw new RangeError('Couverture attendue : fraction comprise entre 0 et 1.');
  }
  return Math.min(1, Math.max(0, value));
}

/** Avec une longueur contrôlée par l'appelant, trouver chaque clé exclut les doublons. */
function pick<T>(items: ReadonlyArray<T>, matches: (item: T) => boolean): T {
  const found = items.find(matches);
  if (found === undefined)
    throw new RangeError('Entrée manquante ou répétée dans les données du rapport.');
  return found;
}

function coverageCell(value: number): string {
  const covered = fraction(value);
  const width = Number((covered * 100).toFixed(2));
  return `<td${covered < FULL ? ' class="short"' : ''}><div class="gauge"><b>${percent.format(covered)}</b><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="track" width="100" height="8"/><rect class="fill" width="${width}" height="8"/></svg></div></td>`;
}

function coverageTable(online: Scenario['online']): string {
  if (online.length !== DAYS || online.some((entry, index) => entry.day !== index + 1)) {
    throw new RangeError('Seize jours attendus, numérotés de 1 à 16 dans l’ordre.');
  }
  const groups = PHASES.map(({ from, to, label }) => {
    const rows = online
      .slice(from - 1, to)
      .map(
        (entry, index) =>
          `<tr><th scope="row">J${from + index}</th>${coverageCell(entry.parts)}${coverageCell(entry.meals)}${coverageCell(entry.fleet)}</tr>`,
      );
    return `<tbody><tr class="phase"><th colspan="4" scope="rowgroup">${label}</th></tr>${rows.join('')}</tbody>`;
  });
  return `<table class="coverage"><caption>Part du besoin quotidien couverte. <span class="key">En orange, besoin partiellement couvert.</span></caption>
<thead><tr><th scope="col">Jour</th><th scope="col">Pièces</th><th scope="col">Repas des Vess</th><th scope="col">Énergie de la flotte</th></tr></thead>${groups.join('')}</table>`;
}

function policyPanel(policy: (typeof POLICIES)[number], scenario: Scenario): string {
  const measures = [
    ['Forgés en veille', amount(scenario.idle), 'journées', 'Pour 35 Forgés affectés à la raffinerie'],
    ['Repas non préparés', amount(scenario.missedMeals), 'kg', 'Repas destinés aux Vess'],
    ['Cellules non produites', amount(scenario.missedCharge), 'kg', 'Énergie destinée à la flotte'],
    ['Raffinage perdu', amount(scenario.lostShifts), 'jours', 'Équivalent à pleine production'],
  ].map(
    ([label, value, unit, detail]) =>
      `<div><dt>${label}</dt><dd><strong>${value}</strong> ${unit}<small>${detail}</small></dd></div>`,
  );
  return `<section class="panel" id="panneau-${policy.id}" aria-labelledby="titre-${policy.id}">
<div class="brief"><h2 id="titre-${policy.id}">${policy.label}</h2><p>${policy.rule}</p><dl>${measures.join('')}</dl></div>
${coverageTable(scenario.online)}
</section>`;
}

// Les rôles explicites conservent la sémantique du tableau quand le CSS mobile le recompose en fiches.
function watchTable(watches: ReadonlyArray<Watch>): string {
  if (watches.length !== CREWS.length) throw new RangeError('Quatre équipages attendus.');
  const rows = CREWS.map(({ id, label }) => {
    const watch = pick(watches, (item) => item.name === id);
    if (!Number.isInteger(watch.heads) || watch.heads < 1 || (id === 'mixed' && watch.heads !== 3)) {
      throw new RangeError('Effectif attendu : entier positif, et trois personnes pour le quart mixte.');
    }
    amount(watch.pioneerDays);
    const values = [
      amount(watch.heads),
      `${amount(watch.kgDaily, twoDecimals)}&nbsp;kg/j`,
      `${amount(watch.nominalKg, twoDecimals)}&nbsp;kg`,
      `${amount(watch.equalMassDays)}&nbsp;jours`,
      `${amount(watch.siliconPerDay, twoDecimals)}&nbsp;kg/j`,
    ];
    const cells = WATCH_COLUMNS.map(
      (column, index) => `<td role="cell" data-label="${column}">${values[index] ?? ''}</td>`,
    );
    return `<tr role="row"><th role="rowheader" scope="row">${label}</th>${cells.join('')}</tr>`;
  });
  const heads = ['Équipage', ...WATCH_COLUMNS].map(
    (column) => `<th role="columnheader" scope="col">${column}</th>`,
  );
  return `<table class="crews" role="table" aria-labelledby="titre-quarts" aria-describedby="note-quarts"><thead role="rowgroup"><tr role="row">${heads.join('')}</tr></thead><tbody role="rowgroup">${rows.join('')}</tbody></table>`;
}

const SELECTED = POLICIES.map(({ id }) => `main:has(#choix-${id}:checked) #panneau-${id}`).join(',');

const STYLE = `
:root{color-scheme:dark;--ground:#07111d;--plate:#10243a;--well:#0a1929;--line:#35536f;--ink:#edf5fa;--soft:#b2c6d6;--teal:#5ee0d2;--amber:#ffa652;--track:#28425b}
*{box-sizing:border-box}
body{margin:0;padding:1rem;background:var(--ground);color:var(--ink);font:1rem/1.45 Bahnschrift,"DIN Alternate","Roboto Condensed","Liberation Sans Narrow","Arial Narrow",Arial,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:72rem;margin:auto;padding:clamp(.9rem,2.5vw,1.75rem);border:1px solid var(--line);border-radius:4px;background:repeating-linear-gradient(0deg,#ffffff05 0 1px,#0000 1px 3px),linear-gradient(165deg,#17314b,var(--plate) 45%,#0c1c2e);box-shadow:inset 0 1px #ffffff2b,inset 0 -2px #0006}
h1,h2,p,dl,dd,ol{margin:0}
h1{font-size:clamp(1.7rem,4.5vw,2.6rem);line-height:1.1;font-weight:600;text-wrap:balance}
h2{font-size:1.35rem;line-height:1.2;font-weight:600;color:var(--teal)}
p{max-width:68ch}
small{display:block;font-size:.875rem;font-weight:400;color:var(--soft)}
header{display:grid;gap:.6rem}
.notice{padding:.45rem .75rem;border:1px solid var(--amber);border-radius:2px;color:var(--amber);max-width:none}
.supply{display:grid;grid-template-columns:4fr 8fr 4fr;gap:3px;margin:1.25rem 0 .6rem;padding:0;list-style:none}
.supply li{padding:.4rem .4rem 0 0;border-top:6px solid var(--teal);font-size:.9rem;line-height:1.25;color:var(--soft);overflow-wrap:anywhere}
.supply li:nth-child(2){border-color:var(--amber)}
.supply strong{display:block;font-size:1.3rem;font-weight:600;color:var(--ink)}
.conditions{color:var(--soft)}
fieldset{min-width:0;margin:1.5rem 0 0;padding:0;border:0}
legend{padding:0 0 .5rem;font-weight:600}
.choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.4rem}
.choices label{display:flex;align-items:center;gap:.55rem;min-height:2.9rem;padding:.4rem .7rem;border:1px solid var(--line);border-radius:3px;background:linear-gradient(#224362,#152d46);box-shadow:inset 0 1px #ffffff2b;line-height:1.2;cursor:pointer}
.choices label:hover{border-color:var(--teal)}
.choices label:has(:checked){border-color:var(--amber);background:var(--well);box-shadow:inset 0 -3px var(--amber)}
.choices input{flex:none;width:1.1rem;height:1.1rem;margin:0;accent-color:var(--amber)}
.choices input:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
.panel,.watches{margin-top:.75rem;padding:clamp(.75rem,2vw,1.25rem);border:1px solid var(--line);border-radius:3px;background:var(--well)}
.panel{display:grid;gap:1.25rem}
.brief{display:grid;gap:.75rem;align-content:start}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:0 1.25rem}
dl div{padding:.55rem 0;border-top:1px solid var(--line)}
dt{color:var(--soft)}
dd strong{font-size:1.75rem;line-height:1.15;font-weight:600}
table{width:100%;border-collapse:collapse}
th{font-weight:600;text-align:left}
caption{padding-bottom:.5rem;text-align:left;color:var(--soft)}
.key{color:var(--amber)}
.coverage{table-layout:fixed}
.coverage th:first-child{width:2.9rem}
.coverage thead th{padding:.2rem .35rem .4rem 0;vertical-align:bottom;line-height:1.2}
.coverage tbody th,.coverage td{padding:.16rem .6rem .16rem 0}
.coverage tbody th{color:var(--soft)}
.coverage .phase th{padding:.45rem 0 .2rem;border-top:1px solid var(--line);font-size:.9rem;color:var(--teal)}
.gauge{display:grid;grid-template-columns:3.7rem minmax(0,1fr);align-items:center;gap:.4rem}
.gauge b{font-weight:600;white-space:nowrap}
.gauge svg{display:block;width:100%;height:.65rem}
.track{fill:var(--track)}
.fill{fill:var(--teal)}
.short b{color:var(--amber)}
.short .fill{fill:var(--amber)}
.watches{display:grid;gap:.75rem;margin-top:1.5rem}
.crews th,.crews td{padding:.5rem .75rem .5rem 0;border-top:1px solid var(--line);vertical-align:top}
.crews thead th{border:0;vertical-align:bottom;font-size:.9rem;line-height:1.25;color:var(--soft)}
.crews td,.crews thead th:not(:first-child){text-align:right}
@media screen{@supports selector(:has(*)){.panel{display:none}${SELECTED}{display:grid}}}
@media screen and (min-width:56rem){.choices{grid-template-columns:repeat(4,minmax(0,1fr))}.panel{grid-template-columns:18rem minmax(0,1fr);gap:2rem}}
@media screen and (max-width:44rem){
body{padding:.4rem}
.gauge{grid-template-columns:minmax(0,1fr);gap:.1rem;line-height:1.2}
.crews,.crews tbody,.crews tr{display:block}
.crews thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.crews tr{padding:.6rem 0;border-top:1px solid var(--line)}
.crews tbody th{display:block;padding:0 0 .25rem;border:0;font-size:1.1rem}
.crews td{display:flex;justify-content:space-between;gap:1rem;padding:.15rem 0;border:0;white-space:nowrap}
.crews td::before{content:attr(data-label);white-space:normal;text-align:left;color:var(--soft)}
}
@page{size:A4;margin:12mm}
@media print{
:root{color-scheme:light;--ground:#fff;--plate:#fff;--well:#fff;--line:#7c8b98;--ink:#0b1620;--soft:#3b4c5a;--teal:#00695f;--amber:#a34100;--track:#d5dde3}
html{font-size:11px}
body{padding:0}
main{max-width:none;padding:0;border:0;background:none;box-shadow:none}
fieldset{display:none}
.panel{grid-template-columns:17rem minmax(0,1fr)}
.panel,.watches,.crews tr{break-inside:avoid}
}`;

/** Produit le document complet. Lève une RangeError si les données sont incomplètes ou hors bornes. */
export function rationReceiver(data: ReadonlyArray<Scenario>, watches: ReadonlyArray<Watch>): string {
  if (data.length !== POLICIES.length) throw new RangeError('Quatre scénarios attendus.');
  const panels = POLICIES.map((policy) =>
    policyPanel(
      policy,
      pick(data, (item) => item.policy === policy.id),
    ),
  );
  const choices = POLICIES.map(
    ({ id, label }, index) =>
      `<label><input type="radio" name="regle" id="choix-${id}" value="${id}"${index === 0 ? ' checked' : ''}>${label}</label>`,
  );
  const supply = PHASES.map(
    ({ from, to, supply: level, label }) =>
      `<li><strong>${level}&nbsp;%</strong>J${from} à J${to}<br>${label}</li>`,
  );
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Protocole de ravitaillement</title><style>${STYLE}</style></head>
<body><main>
<header><h1>Protocole de ravitaillement</h1>
<p>Une colonie industrielle traverse seize jours, dont huit de pénurie. Quatre règles de répartition sont comparées dans les mêmes conditions.</p>
<p class="notice">Étude d’équilibrage. Aucune modification des parties en cours.</p></header>
<ol class="supply" aria-label="Niveau d’approvisionnement par période">${supply.join('')}</ol>
<p class="conditions">Il faut 70 kg de silicium par jour. La colonie en produit 35 kg et dispose d’un jour de réserve. Le blocus interrompt les importations du 5ᵉ au 12ᵉ jour.</p>
<fieldset><legend>Règle de répartition à afficher</legend><div class="choices">${choices.join('')}</div></fieldset>
${panels.join('\n')}
<section class="watches" aria-labelledby="titre-quarts"><h2 id="titre-quarts">Provisions des équipages de quart</h2>
${watchTable(watches)}
<p id="note-quarts" class="conditions">La consommation est celle du quart entier. L’autonomie suppose 288,4&nbsp;kg embarqués par personne, sans limite de rangement. Le silicium correspond au coût de production en amont, pour une industrie en milieu tempéré.</p></section>
</main></body></html>`;
}
