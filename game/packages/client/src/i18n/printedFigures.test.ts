/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @verifies docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 | docs/MANUAL_PLAN.md §10.110 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/*
 * A figure is printed in the language of the screen. Three rules, read from the
 * source with the compiler:
 *  1. `toFixed` and its cousins only draw (SVG, CSS, shaders), round (`Number()`, `+`)
 *     or give their digits to `drawnFigure`, which writes the mark of the language;
 *  2. a locale formatter names a language, and never one language for both;
 *  3. a measured quantity (a share, a division, a decimal constant, a name ending
 *     in T, Pc, PerDay...) is never printed raw.
 * Rule 3 reads names, arithmetic and constant types: a decimal that hides from all
 * three escapes it.
 */

const DIGITS = /^(toFixed|toPrecision|toExponential)$/;
const LOCALE_CALL = /^toLocale(String|DateString|TimeString)$/;
/** Attributes a player reads or hears. Every other attribute holds geometry or keys. */
const READ_ATTRIBUTE = /^(title|aria-label|placeholder|alt|label|aria-valuetext|value|reading|text|formatted|detail)$/;
const DRAWN_PROPERTY = /^(d|transform|style|width|left|top|backgroundPosition|strokeStyle|fillStyle|font)$/;
/**
 * A `value` on one of these is what a field holds, not what a screen writes.
 * `Analog` is the game's own dial: `value` turns it, `formatted` is what it reads.
 */
const FIELD_ELEMENT = /^(input|select|option|meter|progress|textarea|data|Analog|Meter)$/;
const DRAWN_TEMPLATE = /^`(rgba?\(|hsla?\(|[ML] ?\$\{|rotate\(|translate\()/;
const MEASURE = /(^|[a-z])(T|U|Pc|PerDay|Tons|Kg)$|^(tons|tonnes|amount|distance|pc|kg|rate|percent|fraction)$/i;
const MEASURE_SUFFIX = /[a-z](T|U|Pc|PerDay|Tons|Kg)$/;
/** Prices, multipliers, hull points and pool reserves carry decimals too. */
const FRACTION = /([a-z](Price|Amount|Mult|Multiplier|Ratio)|^(price|amount|ratio|multiplier|spot|rx|ry|hp|maxHp|toll|qty|repairOre))$/;
const MEASURE_WORD = /^(tons|tonnes|amount|distance|pc|kg|rate|percent)$/;

/** Uses that draw, compare or name, which the rules above cannot tell apart. */
const DRAWING: Readonly<Record<string, readonly string[]>> = {
  // The one formatter.
  'i18n/issuedNames.ts': ['value.toFixed(precision)'],
  // The Codex's own pair: `bookFor` hands one to each language.
  'codex/facts.ts': ["n.toLocaleString('en-US')"],
  'codex/language.tsx': ["x.toLocaleString('fr-FR', { maximumFractionDigits: 12 })"],
  // Paths, points and view boxes of SVG drawings, CSS positions and a shader.
  // The fuel gauge writes its coordinates with this; its French label puts the comma back.
  'components/fuelIndicator.ts': ['+v.toFixed(2)'],
  'components/EfficiencyCurve.tsx': ['point.x.toFixed(1)', 'point.y.toFixed(1)', 'xFor(U_MAX).toFixed(1)', 'xFor(0).toFixed(1)'],
  'access/SignalPlate.tsx': ['x.toFixed(2)', 'y.toFixed(2)'],
  'custody/SealClocks.tsx': ['(radius * Math.cos(angle)).toFixed(2)', '(radius * Math.sin(angle)).toFixed(2)'],
  'programmes/PatrolEditor.tsx': ['point.x.toFixed(2)', 'point.y.toFixed(2)', 'a.x.toFixed(2)', 'a.y.toFixed(2)', 'b.x.toFixed(2)', 'b.y.toFixed(2)'],
  'registry/OrbitalProbability.tsx': ['toX(point.distancePc).toFixed(2)', 'toY(point.relativeDensity).toFixed(2)'],
  'registry/CharterPlot.tsx': ['-VIEW_SIZE / 2'],
  'exchange/PoolDepth.tsx': ['(10 + paidT / first.gaveT * 500).toFixed(2)', 'y(receivedT).toFixed(2)'],
  'bourse/market.ts': ['92 - 82 * sum / height'],
  'scenes/debrisField.ts': ['(arc.reach + across).toFixed(1)'],
  'watch/ActionInset.tsx': ['value.toFixed(2)'],
  'watch/SupplyStrip.tsx': ['((index + 1) * 100) / CARTRIDGE_CELLS'],
  'components/StorageCurve.tsx': ['u * 100'],
  // A CSS width; and the text a quantity field and an order hold, shown through `shown` and `drawnFigure`.
  'components/SupplyLine.tsx': ['100 * Math.min(1, n / Math.max(1e-9, gauge.capacity))', 'Number(n.toFixed(6))', 'sellT'],
  'registry/SustainPanel.tsx': ['Math.round(fraction * 10_000) / 100'],
  'combat/fleet/aerosolCurtain.ts': ['value.toFixed(5)'],
  'programmes/passagePort.ts': ['THROAT_RADIUS.toFixed(3)'],
  // A canvas font size.
  'engineering/census.ts': ['size.toFixed(2)'],
  // Digits handed to `drawnFigure` where they are painted or spoken.
  'engineering/clearance.ts': ['v.toExponential(2)', 'v.toFixed(places)'],
  'engineering/lifeline.ts': ['(Math.floor(v * 10) / 10).toFixed(1)'],
  'components/search.ts': ['(value * 1000).toFixed(0)', "value.toFixed(unit === 0 || value >= 99.95 ? 0 : 1)"],
  'programmes/transferGlass.ts': ['(0).toFixed(digits)', 'value.toExponential(2)', 'value.toFixed(digits)', 'value.toPrecision(1)', 'value.toExponential(1)', 'value.toPrecision(4)', 'Number(value.toPrecision(4))'],
  // A developer's error, thrown and never shown.
  'custody/serviceTrack.ts': ['MIN_SPAN'],
  // Reads the digits of a number back; nothing of it is printed as it stands.
  'components/FirstManifest.tsx': ['value.toPrecision(SIGNIFICANT_DIGITS)'],
  'diplomacy/OneWayPass.tsx': ['value.toExponential()'],
  // A request and what a field holds, both read back as numbers.
  'bourse/api.ts': ['mT'],
  'components/panel/MarketBlocks.tsx': ["posted?.rate ?? '0.5'", 'posted?.rate', "posted?.dailyLimitT ?? '0'", 'posted?.dailyLimitT'],
  'exchange/AutoOrders.tsx': ['rule.belowT', 'rule.buyT'],
  'exchange/Hospitality.tsx': ['offer?.keepFloorT ?? 0', 'offer?.keepFloorT', 'offer?.price ?? 1', 'offer?.price'],
  'exchange/MarketTerms.tsx': ['terms.dailyLimitT', 'terms.absoluteLimitT', 'previous?.rate ?? 1', 'previous?.rate'],
  'exchange/Proposals.tsx': ["posted?.kind === 'resource' ? posted.tons : 1", 'posted.tons', "counter?.give.kind === 'resource' ? counter.give.tons : 1", 'counter.give.tons'],
  'exchange/Auctions.tsx': ['held || reserveT', 'reserveT'],
  // Whole numbers: days, hours, percentages rounded down.
  'custody/workReading.ts': ['percent', 'amount'],
  'custody/InspectionReticle.tsx': ['seal.percent'],
};

export interface Finding {
  readonly file: string;
  readonly line: number;
  readonly rule: 'digits' | 'locale' | 'raw';
  readonly code: string;
}

function drawn(node: ts.Node): boolean {
  for (let at: ts.Node | undefined = node; at; at = at.parent) {
    if (ts.isJsxAttribute(at) && !READ_ATTRIBUTE.test(at.name.getText())) return true;
    if (ts.isJsxAttribute(at) && at.name.getText() === 'value' && FIELD_ELEMENT.test(at.parent.parent.tagName.getText()))
      return true;
    if (ts.isTemplateExpression(at) && DRAWN_TEMPLATE.test(at.getText())) return true;
    if (ts.isPropertyAssignment(at) && DRAWN_PROPERTY.test(at.name.getText())) return true;
  }
  return false;
}

/** `Number(x.toFixed(2))` rounds; the number it gives is judged where it is printed. */
function rounds(call: ts.CallExpression): boolean {
  let held: ts.Node = call;
  while (ts.isConditionalExpression(held.parent) || ts.isParenthesizedExpression(held.parent)) held = held.parent;
  const parent = held.parent;
  if (ts.isCallExpression(parent) && /^(Number|drawnFigure)$/.test(parent.expression.getText())) return true;
  if (ts.isPrefixUnaryExpression(parent) && parent.operator === ts.SyntaxKind.PlusToken) return true;
  return ts.isPropertyAccessExpression(parent) && parent.name.text === 'startsWith';
}

/** Written for one language only: a block or a file that carries its name. */
function writtenFor(node: ts.Node, language: 'en' | 'fr'): boolean {
  for (let at: ts.Node | undefined = node; at; at = at.parent) {
    if ((ts.isPropertyAssignment(at) || ts.isVariableDeclaration(at)) && at.name.getText() === language) return true;
    if (language === 'fr' && ts.isFunctionDeclaration(at) && at.name && /french/i.test(at.name.text)) return true;
  }
  const file = node.getSourceFile().fileName;
  return language === 'fr' ? /Fr\.tsx?$|\/fr\.ts$/.test(file) : /\/en\.ts$|\/codex\/(strings|combatCopy)\.ts$/.test(file);
}

/** The French block of a per-language table, or the French branch of a ternary. */
function frenchOnly(node: ts.Node): boolean {
  for (let at: ts.Node = node; at.parent; at = at.parent) {
    const parent: ts.Node = at.parent;
    if (ts.isPropertyAssignment(parent) && parent.name.getText() === 'fr') return true;
    if (ts.isConditionalExpression(parent)) {
      const test = parent.condition.getText();
      if (/^(fr|french|lang ?===? ?'fr')$/.test(test) && parent.whenTrue === at) return true;
      if (/^lang ?===? ?'en'$/.test(test) && parent.whenFalse === at) return true;
    }
  }
  return false;
}

/** The other side of a ternary that asks for French: English keeps its point. */
function englishBranch(node: ts.Node): boolean {
  for (let at: ts.Node = node; at.parent; at = at.parent) {
    const parent: ts.Node = at.parent;
    if (!ts.isConditionalExpression(parent)) continue;
    const test = parent.condition.getText();
    if (/^(fr|french|lang ?===? ?'fr')$/.test(test) && parent.whenFalse === at) return true;
    if (/^lang ?===? ?'en'$/.test(test) && parent.whenTrue === at) return true;
  }
  return false;
}

function leaves(node: ts.Expression): ts.Expression[] {
  if (ts.isParenthesizedExpression(node)) return leaves(node.expression);
  if (ts.isConditionalExpression(node)) return [...leaves(node.whenTrue), ...leaves(node.whenFalse)];
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind;
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) return leaves(node.right);
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken)
      return [...leaves(node.left), ...leaves(node.right)];
  }
  return [node];
}

/** A constant such as `0.2` says in its type that it carries decimals. */
function fractional(type: ts.Type): boolean {
  if (type.isUnion()) return type.types.some(fractional);
  return type.isNumberLiteral() && !Number.isInteger(type.value);
}

/** Can this number carry decimals, going by how it is written? */
function measured(node: ts.Expression): boolean {
  if (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) return measured(node.expression);
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind;
    if (op === ts.SyntaxKind.SlashToken) return true;
    if (op === ts.SyntaxKind.AsteriskToken && [node.left, node.right].some((side) => side.getText() === '100'))
      return true;
    return measured(node.left) || measured(node.right);
  }
  if (ts.isCallExpression(node))
    return node.expression.getText() === 'Number' && !/^(on|open|busy)$/.test(node.arguments[0]?.getText() ?? '');
  // `+x.toFixed(2)` is a rounded number again, and prints its point.
  if (ts.isPrefixUnaryExpression(node)) return node.operator === ts.SyntaxKind.PlusToken || measured(node.operand);
  const name = ts.isPropertyAccessExpression(node) ? node.name.text : ts.isIdentifier(node) ? node.text : '';
  return FRACTION.test(name) || (MEASURE.test(name) && (MEASURE_SUFFIX.test(name) || MEASURE_WORD.test(name)));
}

export function inspect(program: ts.Program, root: string): Finding[] {
  const checker = program.getTypeChecker();
  const text = (type: ts.Type): boolean =>
    type.isUnion() ? type.types.every(text) : !!(type.flags & ts.TypeFlags.StringLike);
  const numeric = (type: ts.Type): boolean =>
    type.isUnion()
      ? type.types.some(numeric)
      : !!(type.flags & (ts.TypeFlags.NumberLike | ts.TypeFlags.BigIntLike));
  const found: Finding[] = [];
  for (const source of program.getSourceFiles()) {
    if (!source.fileName.startsWith(root) || /\.test\.tsx?$|\/testkit\//.test(source.fileName)) continue;
    const file = source.fileName.slice(root.length);
    const report = (node: ts.Node, rule: Finding['rule']) => {
      const code = node.getText().replace(/\s+/g, ' ');
      if (DRAWING[file]?.includes(code)) return;
      const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      if (!found.some((f) => f.file === file && f.line === line && f.code === code))
        found.push({ file, line, rule, code });
    };
    const shaders = file.startsWith('scenes/three/');
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
        const method = node.expression.name.text;
        if (DIGITS.test(method) && !shaders && !drawn(node) && !rounds(node)) report(node, 'digits');
      }
      const toLocale =
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        LOCALE_CALL.test(node.expression.name.text);
      const intl = ts.isNewExpression(node) && /^Intl\.(NumberFormat|DateTimeFormat)$/.test(node.expression.getText());
      if (toLocale || intl) {
        const tag = (node as ts.CallExpression).arguments?.[0];
        if (!tag || tag.getText() === 'undefined') report(node, 'locale');
        else if (ts.isStringLiteralLike(tag)) {
          const spoken = tag.text.startsWith('fr') ? 'fr' : 'en';
          if (!writtenFor(node, spoken) && !(spoken === 'fr' && frenchOnly(node))) report(node, 'locale');
        }
      }
      let printed: ts.Expression[] = [];
      if (ts.isJsxExpression(node) && node.expression) {
        const holder = node.parent;
        if (ts.isJsxElement(holder) || ts.isJsxFragment(holder)) printed = [node.expression];
        else if (ts.isJsxAttribute(holder) && READ_ATTRIBUTE.test(holder.name.getText())) printed = [node.expression];
      } else if (ts.isTemplateSpan(node)) printed = [node.expression];
      else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
        const left = checker.getTypeAtLocation(node.left);
        const right = checker.getTypeAtLocation(node.right);
        if (text(left)) printed = [node.right];
        else if (text(right)) printed = [node.left];
      } else if (ts.isCallExpression(node) && node.expression.getText() === 'String') printed = [...node.arguments];
      // An English block keeps the point it already writes.
      if (!shaders && printed.length && !drawn(node) && !writtenFor(node, 'en') && !englishBranch(node)) {
        for (const leaf of printed.flatMap(leaves)) {
          const type = checker.getTypeAtLocation(leaf);
          if (fractional(type) || (measured(leaf) && numeric(type))) report(leaf, 'raw');
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

/** A program over sources held in memory, for the rules themselves. */
function sample(source: string): Finding[] {
  const name = '/sample/Panel.tsx';
  const options: ts.CompilerOptions = { jsx: ts.JsxEmit.ReactJSX, strict: true, noLib: false, types: [] };
  const host = ts.createCompilerHost(options, true);
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (file, version, ...rest) =>
    file === name ? ts.createSourceFile(file, source, version, true, ts.ScriptKind.TSX) : read(file, version, ...rest);
  const exists = host.fileExists.bind(host);
  host.fileExists = (file) => file === name || exists(file);
  return inspect(ts.createProgram([name], options, host), '/sample/');
}

const rules = (source: string) => sample(source).map((finding) => finding.rule);

describe('the rules', () => {
  it.each([
    ['digits', 'declare const x: number; export const a = <p>{x.toFixed(2)} pc</p>;'],
    ['digits', 'declare const x: number; export const a = `${x.toFixed(1)} T`;'],
    ['digits', 'declare const x: number; export const a = <i title={x.toPrecision(2)} />;'],
    ['locale', 'declare const x: number; export const a = x.toLocaleString();'],
    ['locale', "declare const x: number; export const a = x.toLocaleString('en-US');"],
    ['locale', "declare const x: number; export const a = x.toLocaleString('fr-FR');"],
    ['locale', 'export const a = new Intl.NumberFormat(undefined);'],
    ['raw', 'declare const amountT: number; export const a = <p>{amountT} T</p>;'],
    ['raw', 'declare const s: { distance: number }; export const a = `${s.distance} pc`;'],
    ['raw', "declare const r: number; export const a = Math.round(r * 100) / 100 + '%';"],
    ['raw', 'const UPKEEP = 0.2; export const a = `${UPKEEP} cells`;'],
  ])('refuses (%s) %s', (rule, source) => {
    expect(rules(source)).toContain(rule);
  });

  it.each([
    'declare const x: number; export const a = <path d={`M${x.toFixed(2)} 0`} />;',
    'declare const x: number; export const a = `rgba(0,0,0,${x.toFixed(3)})`;',
    'declare const x: number; export const a = Number(x.toFixed(6));',
    'declare const x: number; export const a = +x.toFixed(6);',
    'declare const x: number, drawnFigure: (t: string) => string; export const a = `${drawnFigure(x.toFixed(1))} T`;',
    'declare const x: number; export const a = <input value={x / 2} />;',
    'declare const toll: { amountT: number }; export const en = { line: `${toll.amountT} T` };',
    "declare const x: number; export const a = { en: x.toLocaleString('en-US'), fr: x.toLocaleString('fr-FR') };",
    'declare const level: number; export const a = <p>{level}</p>;',
    'const CREW = 3; export const a = `${CREW} crew`;',
    'const UPKEEP = 0.2; declare const french: boolean; export const a = french ? `deux` : `${UPKEEP} cells`;',
    'declare const amountT: string; export const a = <p>{amountT} T</p>;',
  ])('lets through %s', (source) => {
    expect(rules(source)).toEqual([]);
  });
});

describe('the whole client', () => {
  it('prints every figure in the language of the screen', () => {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const config = ts.parseJsonConfigFileContent(
      JSON.parse(readFileSync(root + 'tsconfig.json', 'utf8').replace(/^\s*\/\/.*$/gm, '')),
      ts.sys,
      root,
    );
    // From source: with `@atg/shared` unbuilt its figures would have no type, and pass unseen.
    const shared = root + '../shared/src/index.ts';
    const program = ts.createProgram(config.fileNames, { ...config.options, paths: { '@atg/shared': [shared] } });
    expect(program.getSourceFile(shared)).toBeDefined();
    const found = inspect(program, root + 'src/').map((f) => `${f.file}:${f.line} [${f.rule}] ${f.code}`);
    expect(found).toEqual([]);
  }, 120_000);
});
