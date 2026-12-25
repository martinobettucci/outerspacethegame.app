/** @verifies docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import ts from 'typescript';

// Detect browser actions that are useful in the integration suite but do not
// demonstrate that a captain can make a choice on screen. This is a lint,
// not a substitute for reviewing the journey and looking at its screenshots.
const forbidden = new Set([
  'selectOption',
  'selectText',
  'fill',
  'clear',
  'focus',
  'blur',
  'check',
  'uncheck',
  'setChecked',
  'setInputFiles',
  'setValue',
  'insertText',
  'tap',
  'touchscreen',
  'dispatchEvent',
  'scrollIntoViewIfNeeded',
  'addInitScript',
  'addScriptTag',
  'addStyleTag',
  'setContent',
  'route',
  'routeFromHAR',
  'routeWebSocket',
  'addCookies',
  'clearCookies',
  'storageState',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'request',
  'fetch',
  'XMLHttpRequest',
  'evaluateHandle',
  'newCDPSession',
  'setExtraHTTPHeaders',
  'setGeolocation',
  'grantPermissions',
  'setOffline',
  'clock',
]);
const domActions = new Set([
  'click',
  'submit',
  'requestSubmit',
  'reset',
  'scrollTo',
  'scrollBy',
  'scrollIntoView',
  'setAttribute',
  'removeAttribute',
  'appendChild',
  'replaceChildren',
  'assign',
  'replaceState',
  'pushState',
  'execCommand',
]);

function shortcuts(source: string) {
  const file = ts.createSourceFile('journey.ts', source, ts.ScriptTarget.Latest, true);
  const violations: string[] = [];
  function report(node: ts.Node, action: string) {
    violations.push(file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1 + ' ' + action);
  }
  function visit(node: ts.Node, inDocument = false) {
    let member: string | undefined;
    if (ts.isPropertyAccessExpression(node)) member = node.name.text;
    if (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression))
      member = node.argumentExpression.text;
    if (member && (forbidden.has(member) || (inDocument && domActions.has(member)))) report(node, member);
    if (
      ts.isIdentifier(node) &&
      ['localStorage', 'sessionStorage', 'indexedDB', 'XMLHttpRequest', 'fetch'].includes(node.text) &&
      !ts.isPropertyAccessExpression(node.parent)
    )
      report(node, node.text);
    if (ts.isPropertyAssignment(node) && node.name.getText(file).replace(/['"]/g, '') === 'storageState')
      report(node, 'storageState');
    if (
      inDocument &&
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
      node.operatorToken.kind <= ts.SyntaxKind.LastAssignment &&
      (ts.isPropertyAccessExpression(node.left) || ts.isElementAccessExpression(node.left))
    )
      report(node, 'DOM assignment');
    if (ts.isCallExpression(node)) {
      const target = node.expression;
      const method = ts.isPropertyAccessExpression(target)
        ? target.name.text
        : ts.isElementAccessExpression(target) && ts.isStringLiteralLike(target.argumentExpression)
          ? target.argumentExpression.text
          : '';
      if (method === 'goto') {
        const url = node.arguments[0];
        if (!url || !isEntry(url)) report(node, 'navigation outside entry screens');
      }
      if (method === 'evaluate' || method === 'evaluateAll') {
        const body = node.arguments[0];
        if (
          !body ||
          !(
            ts.isArrowFunction(body) ||
            ts.isFunctionExpression(body) ||
            (ts.isIdentifier(body) && body.text === 'collectClipping')
          )
        )
          report(node, 'unreviewed page function');
        if (body) visit(body, true);
        return;
      }
    }
    ts.forEachChild(node, (child) => visit(child, inDocument));
  }
  visit(file);
  return violations;
}

function isEntry(target: ts.Expression): boolean {
  const binary = ts.isBinaryExpression(target) && target.operatorToken.kind === ts.SyntaxKind.PlusToken;
  if (
    binary &&
    ts.isStringLiteralLike(target.right) &&
    target.right.text === '/' &&
    ts.isPropertyAccessExpression(target.left) &&
    target.left.name.text === 'baseURL'
  )
    return true;
  const path = binary ? target.left : target;
  if (!ts.isStringLiteralLike(path)) return false;
  if (!binary && path.text === '/') return true;
  if (!/^\/studies\/(descent|fleet|yard)\/\?lang=(fr|en)?$/.test(path.text)) return false;
  if (!binary) return path.text.endsWith('fr') || path.text.endsWith('en');
  const suffix = target.right;
  return (
    ts.isParenthesizedExpression(suffix) &&
    ts.isConditionalExpression(suffix.expression) &&
    [suffix.expression.whenTrue, suffix.expression.whenFalse].every(
      (value) => ts.isStringLiteralLike(value) && ['en', 'fr'].includes(value.text),
    )
  );
}

describe('Player input evidence', () => {
  it('scans all journeys and their local helpers, independently of technical scenarios', () => {
    const root = fileURLToPath(new URL('./proof/', import.meta.url));
    const files = readdirSync(root, { recursive: true })
      .map(String)
      .filter((name) => name.endsWith('.ts'));
    assert.ok(files.some((name) => name.endsWith('.play.ts')));
    const failures = files.flatMap((name) =>
      shortcuts(readFileSync(resolve(root, name), 'utf8')).map((issue) => name + ':' + issue),
    );
    assert.deepEqual(failures, []);
  });
  for (const sample of [
    'await field.selectOption({label:home})',
    "await page['fill']('#name','done')",
    "await field.dispatchEvent('submit')",
    "await page.evaluate(() => document.querySelector('button').click())",
    "await input.evaluate(el=>el.value='1')",
    'await page.evaluate(()=>localStorage.clear())',
    "await page.goto('/?give=1')",
    'await page.goto(url)',
    "await page.request.get('/')",
    'await browser.newContext({storageState: state})',
    'await page.addInitScript(fn)',
    "await page.evaluate('hidden()')",
    "await page.evaluate(()=>fetch('/'))",
    'await page.clock.fastForward(10)',
  ])
    it('reports ' + sample, () => assert.ok(shortcuts(sample).length > 0));
  it('keeps ordinary input, observations and captured evidence available', () => {
    assert.deepEqual(
      shortcuts(`// await field.selectOption()
      await page.goto('/'); await list.click(); await page.keyboard.press('ArrowDown');
      await page.keyboard.type('localStorage'); await page.mouse.wheel(0,200);
      await page.screenshot(); await page.locator('body').evaluate(collectClipping);
      await label.evaluate(n=>n.getAttribute('aria-label'));
      await label.evaluate(n=>n===document.activeElement);`),
      [],
    );
  });
});
