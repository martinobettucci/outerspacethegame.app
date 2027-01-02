/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§3, 6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§3, 6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/**
 * One unit symbol, one clock and one population format, read from the source of
 * every client module. A screen added later obeys the rule or fails here.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';

const ROOT = new URL('..', import.meta.url).pathname;

function modules(folder = ROOT): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return modules(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

type Rule = (node: ts.Node, source: ts.SourceFile) => boolean;

const parse = (name: string, text: string) =>
  ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true);

function check(source: ts.SourceFile, rule: Rule): string[] {
  const name = source.fileName;
  const found: string[] = [];
  (function visit(node: ts.Node) {
    if (rule(node, source)) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      found.push(`${name}:${line + 1} ${node.getText(source).replace(/\s+/g, ' ').slice(0, 90)}`);
    }
    ts.forEachChild(node, visit);
  })(source);
  return found;
}

let files: ts.SourceFile[] = [];
beforeAll(() => {
  files = modules().map((path) => parse(relative(ROOT, path), readFileSync(path, 'utf8')));
}, 60_000);
const audit = (rule: Rule, exempt: readonly string[] = []) =>
  files.filter(({ fileName }) => !exempt.includes(fileName)).flatMap((source) => check(source, rule));
const sample = (text: string, rule: Rule) => check(parse('sample.tsx', text), rule).length;

/** A lower-case t standing alone after a number, or opening the text after a value. */
const TONNE = /(?:^|[\d}(%\s\u00a0\u202f])[kMG]?t(?=$|[\s\u00a0\u202f.,;:)/·+−-])/u;
const literal = (node: ts.Node) =>
  ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) ||
  ts.isTemplateMiddle(node) || ts.isTemplateTail(node);
const smallTonne: Rule = (node) => {
  if (!literal(node)) return false;
  const text = (node as ts.LiteralLikeNode).text;
  // Alone, 't' is a unit where it is a value to print and a name where it is a key.
  if (text === 't') {
    const { parent } = node;
    return (
      (ts.isPropertyAssignment(parent) && parent.initializer === node) ||
      ts.isVariableDeclaration(parent) || ts.isArrayLiteralExpression(parent) ||
      (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) ||
      (ts.isConditionalExpression(parent) && parent.condition !== node) || ts.isJsxText(node) || ts.isTemplateTail(node) ||
      (ts.isJsxAttribute(parent) && parent.name.getText() === 'unit') ||
      (ts.isJsxExpression(parent) && !ts.isJsxAttribute(parent.parent))
    );
  }
  return !/\b(?:gl_|vec[234]|float|uniform)\b/.test(text) && TONNE.test(text);
};

/** Intl and toLocale* write device time unless told otherwise. */
const deviceClock: Rule = (node, source) => {
  if (ts.isPropertyAccessExpression(node) && node.expression.getText(source) === 'Intl') {
    return node.name.text === 'DateTimeFormat' && !ts.isTypeReferenceNode(node.parent);
  }
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return false;
  const { name, expression } = node.expression;
  if (/^toLocale(?:Date|Time)String$/.test(name.text)) return true;
  if (name.text !== 'toLocaleString') return false;
  return /\bnew Date\(|\b(?:date|instant|target|deadline)$/i.test(expression.getText(source));
};

const PEOPLE =
  /\b(?:population(?:Estimate)?|popCap|employedActives|settlers|residents|inhabitants)\b|\b(?:pyramid|deaths|exodus)\.(?:children|actives|seniors)\b/;
/** A head count handed to a number format of its own. */
const ownHeadCount: Rule = (node, source) => {
  if (!ts.isCallExpression(node)) return false;
  const callee = node.expression.getText(source);
  if (/(?:^|\.)(?:format|number|count|decimal|toFixed)$/.test(callee) && !/toFixed$/.test(callee)) {
    return node.arguments.some((value) => PEOPLE.test(value.getText(source)));
  }
  return /\.(?:toLocaleString|toFixed)$/.test(callee) && PEOPLE.test(callee);
};

describe('one symbol for a tonne', () => {
  it('writes T everywhere, prefixes included', () => {
    // captionPairs lists every symbol a caption may carry; handbookIndex, French elisions.
    expect(audit(smallTonne, ['i18n/captionPairs.ts', 'codex/handbookIndex.ts'])).toEqual([]);
  }, 60_000);

  it('tells a unit from a word, a key and a contraction', () => {
    for (const text of ["`${n} t`", "' t/d'", "'12 t.'", "' kt'", '<b>{n} t</b>', "({ unit: 't' })", "'Lot (t)'", '<Field unit="t" />', '`${n}t`']) {
      expect(sample(text, smallTonne), text).toBe(1);
    }
    for (const text of ["'don’t'", "key === 't'", "`${n} T`", "'at the port'", "'T/j'"]) {
      expect(sample(text, smallTonne), text).toBe(0);
    }
  });
});

describe('one clock', () => {
  it('writes every instant with the shared UTC formats', () => {
    // bridgeCopy requires an explicit zone and prints its name.
    expect(audit(deviceClock, ['access/bridgeCopy.ts'])).toEqual([]);
  }, 60_000);

  it('never announces the zone of the reader', () => {
    const zone: Rule = (node) => literal(node) && /\byour local time\b|\bvotre heure locale\b/i.test((node as ts.LiteralLikeNode).text);
    expect(audit(zone)).toEqual([]);
  }, 60_000);

  it('never reads an instant back from a stringified number', () => {
    // The relay sends an epoch: Date.parse would answer NaN and the screen a dash.
    const restrung: Rule = (node, source) =>
      ts.isCallExpression(node) && node.expression.getText(source) === 'Date.parse' &&
      /^(?:String\(|`)/.test(node.arguments[0]?.getText(source) ?? '');
    expect(audit(restrung)).toEqual([]);
  }, 60_000);

  it('refuses device time and leaves numbers alone', () => {
    for (const text of [
      "new Date(x).toLocaleString('en-US')",
      'when.toLocaleTimeString()',
      "new Intl.DateTimeFormat('fr-FR')",
      'target.toLocaleString(lang)',
    ]) {
      expect(sample(text, deviceClock), text).toBe(1);
    }
    expect(sample("stock.toLocaleString('en-US')", deviceClock)).toBe(0);
    expect(sample("new Intl.NumberFormat('en-US')", deviceClock)).toBe(0);
  });
});

describe('one population format', () => {
  it('hands every head count to the shared format', () => {
    expect(audit(ownHeadCount)).toEqual([]);
  }, 60_000);

  it('recognises a private head count', () => {
    expect(sample('NUMBER.format(planet.population)', ownHeadCount)).toBe(1);
    expect(sample('planet.popCap.toLocaleString(tag)', ownHeadCount)).toBe(1);
    expect(sample('Math.floor(world.population).toLocaleString(lang)', ownHeadCount)).toBe(1);
    expect(sample('formatPeople(lang, planet.population)', ownHeadCount)).toBe(0);
  });
});

describe('whole names in the Technology Constellation', () => {
  it('never shortens a node with an ellipsis or a single forced line', () => {
    const css = readFileSync(join(ROOT, 'styles/tech-tree.css'), 'utf8');
    const rules = [...css.matchAll(/\.tech-tree-node__copy[^{]*\{[^}]*\}/g)].map(([rule]) => rule).join('\n');
    expect(rules).toContain('.tech-tree-node__copy strong');
    expect(rules).not.toMatch(/ellipsis|nowrap|overflow:\s*hidden/);
  });
});
