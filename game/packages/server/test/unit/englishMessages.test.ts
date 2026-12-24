/** @verifies docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @verifies docs/BACKLOG.md#O6-29 | docs/DESIGN_SYSTEM_APP.md */
import { notices, type Description } from '../../src/messages/catalogue.js';
import { guards } from '../../src/messages/guards.js';
import { manifest } from '../../src/messages/manifest.js';
import { validation } from '../../src/api/problem.js';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, it } from 'vitest';

const sourceRoot = fileURLToPath(new URL('../../src/', import.meta.url));
const french = [
  /[àâäæçéèêëîïôöœùûüÿ]/iu,
  /\b(?:le|la|les|un|une|des|du|de|au|aux|ce|cet|cette|ces|votre|vos|vous|nous|il|ne|pas|est|sont)\b/i,
  /\b(?:pour|sur|dans|avec|sans|ici|que|ou|et|avant|depuis|toujours|rien|seulement|encore|assez)\b/i,
  /\b(?:bonjour|merci|bienvenue|erreurs?|veuillez|choisissez|connexion|doit|faut|trop|deja)\b/i,
  /\b(?:aucune?s?|inconnue?s?|introuvables?|invalides?|indisponibles?|insuffisante?s?|manquante?s?)\b/i,
  /\b(?:requis(?:es?)?|interdite?s?|pleine?s?|seule?s?|vaisseaux?|mondes?|coques?|sondes?|soutes?|quai)\b/i,
  /\b(?:cible|actif|joueurs?|ressources?|quantite|niveau|chantier|planetes?|batiments?|offres?|limite)\b/i,
  /\b(?:prix|taux|carburants?|moteurs?|gouverneurs?|jours?)\b/i,
];

// These service helpers forward a refusal to CommandError or to a validation issue.
const refusals = new Set(['unavailable', 'forbidden', 'insufficient', 'missing', 'denied', 'invalid']);

function messageOf(node: ts.Node, file: string): ts.Expression | undefined {
  if (ts.isPropertyAssignment(node) || ts.isPropertyDeclaration(node)) {
    const key = ts.isComputedPropertyName(node.name) ? node.name.expression : node.name;
    if ((ts.isIdentifier(key) || ts.isStringLiteralLike(key)) && key.text === 'message') {
      return node.initializer;
    }
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    const { left } = node;
    if (ts.isPropertyAccessExpression(left) && left.name.text === 'message') return node.right;
    if (ts.isElementAccessExpression(left) && ts.isStringLiteralLike(left.argumentExpression)
      && left.argumentExpression.text === 'message') return node.right;
  }
  if (ts.isNewExpression(node) || ts.isCallExpression(node)) {
    const name = ts.isPropertyAccessExpression(node.expression) ? node.expression.name : node.expression;
    if (!ts.isIdentifier(name)) return;
    if (name.text === 'CommandError' || name.text === 'RegistrationError') return node.arguments?.[1];
    if (file === join('api', 'server.ts') && name.text === 'Error') return node.arguments?.[0];
    if (file.startsWith('services') && refusals.has(name.text)) return node.arguments?.[0];
  }
}

it('keeps command refusals and API messages in English', () => {
  const issues: string[] = [];
  const files = readdirSync(sourceRoot, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.[cm]?tsx?$/.test(name))
    .sort();
  expect(files.length).toBeGreaterThan(0);

  for (const name of files) {
    const code = readFileSync(join(sourceRoot, name), 'utf8');
    const source = ts.createSourceFile(name, code, ts.ScriptTarget.Latest);

    function check(node: ts.Node) {
      // Inspect cooked text on both sides of each interpolation, including conditional branches.
      if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
        const text = (ts.isTemplateExpression(node)
          ? [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join('…')
          : node.text).normalize('NFC');
        if (french.some((pattern) => pattern.test(text)) || text.includes('§')) {
          const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
          issues.push(name + ':' + (line + 1) + ' ' + text);
        }
      }
      ts.forEachChild(node, check);
    }

    function visit(node: ts.Node) {
      const message = messageOf(node, name);
      if (message) check(message);
      ts.forEachChild(node, visit);
    }

    visit(source);
  }
  expect(issues).toEqual([]);
});

it('also checks the default English wording behind the named command references', () => {
  const issues: string[] = [];
  for (const [key, entry] of Object.entries({ ...notices, ...guards, ...manifest, ...validation })) {
    const reason = typeof entry === 'function'
      ? (entry as (...args: number[]) => Description)(1, 2, 3, 4)
      : entry;
    if (french.some((pattern) => pattern.test(reason.en))) issues.push(key + ' ' + reason.en);
  }
  expect(issues).toEqual([]);
});
