// @verifies docs/BACKLOG.md#O6-97 | docs/inventory/README.md

import test from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { openUnits, closedUnits, readInventory, problems, nestedOpen } from '../../scripts/inventory.mjs';

// Rule 1: openUnits (Good and Bad)
test('openUnits: good example with anchor/name and bad example with unnamed open line', () => {
  // Good
  const backlogGood = '<a id="O6-97"></a>\n- [ ] O6.97 · An inventory';
  const resGood = openUnits(backlogGood);
  assert.deepStrictEqual(resGood.units, ['O6-97']);
  assert.deepStrictEqual(resGood.unnamed, []);

  // Bad
  const backlogBad = '- [ ] Unnamed open task';
  const resBad = openUnits(backlogBad);
  assert.deepStrictEqual(resBad.units, []);
  assert.strictEqual(resBad.unnamed.length, 1);
});

// Rule 2: closedUnits (Good and Bad)
test('closedUnits: good example with closed unit and bad example without closed unit', () => {
  // Good
  const backlogGood = '<a id="O2-15"></a>\n- [x] O2.15 · Done unit';
  const resGood = closedUnits(backlogGood);
  assert.deepStrictEqual(resGood.units, ['O2-15']);

  // Bad
  const backlogBad = '- [ ] O2-15 · Open unit';
  const resBad = closedUnits(backlogBad);
  assert.deepStrictEqual(resBad.units, []);
});

// Rule 3: readInventory with bracket/parenthesis states & header property (Good and Bad)
test('readInventory: good example with brackets/parentheses and header flag, bad example with missing header', () => {
  // Good
  const textGood = `
# Inventory
| Place | What it needs | State | Proof |
|---|---|---|---|
| room | details | to do (pictures) | – |
Count: 1 places, 0 done, 1 to do.
  `;
  const resGood = readInventory(textGood);
  assert.strictEqual(resGood.header, true);
  assert.strictEqual(resGood.rows.length, 1);
  assert.strictEqual(resGood.rows[0].state, 'to do (pictures)');

  // Bad (no header)
  const textBad = `
| Other | Header | State | Proof |
|---|---|---|---|
| something | else | done | test |
  `;
  const resBad = readInventory(textBad);
  assert.strictEqual(resBad.header, false);
  assert.strictEqual(resBad.rows.length, 0);
});

// Rule 4: Proof empty when '', '-', '–', '—' (Good and Bad)
test('problems: good proof vs empty/dash proofs for done/not concerned', () => {
  const backlog = '<a id="O1-1"></a>\n- [ ] O1.1 · Test';
  
  // Good: done with valid proof
  const filesGood = {
    'O1-1': '| Place | What it needs | State | Proof |\n|---|---|---|---|\n| a | b | done | commit 1 |\nCount: 1 places, 1 done, 0 to do.'
  };
  assert.deepStrictEqual(problems({ backlog, files: filesGood }), []);

  // Bad: done with dash proof
  const filesBad = {
    'O1-1': '| Place | What it needs | State | Proof |\n|---|---|---|---|\n| a | b | done | – |\nCount: 1 places, 1 done, 0 to do.'
  };
  const probs = problems({ backlog, files: filesBad });
  assert.ok(probs.some(p => p.includes("done' row with empty proof")));
});

// Rule 5: Open unit missing table vs empty table (Good and Bad)
test('problems: open unit missing table or empty table is flagged', () => {
  const backlog = '<a id="O1-1"></a>\n- [ ] O1.1 · Test';
  
  // Bad 1: no header / no table
  const filesNoTable = {
    'O1-1': 'Some text without table\nCount: 0 places, 0 done, 0 to do.'
  };
  const probsNoTable = problems({ backlog, files: filesNoTable });
  assert.ok(probsNoTable.some(p => p.includes('has no table')));

  // Bad 2: header but zero rows (empty table)
  const filesEmptyTable = {
    'O1-1': '| Place | What it needs | State | Proof |\n|---|---|---|---|\nCount: 0 places, 0 done, 0 to do.'
  };
  const probsEmptyTable = problems({ backlog, files: filesEmptyTable });
  assert.ok(probsEmptyTable.some(p => p.includes('has an empty table')));

  // Good: table with rows
  const filesGood = {
    'O1-1': '| Place | What it needs | State | Proof |\n|---|---|---|---|\n| a | b | done | ok |\nCount: 1 places, 1 done, 0 to do.'
  };
  const probsGood = problems({ backlog, files: filesGood });
  assert.deepStrictEqual(probsGood, []);
});

// Rule 6: nestedOpen (Good and Bad)
test('nestedOpen: open line under closed unit vs open line under open unit', () => {
  // Good: indented open line under an open unit
  const backlogGood = '<a id="O1-1"></a>\n- [ ] O1.1 · Open unit\n  - [ ] Subtask open';
  assert.deepStrictEqual(nestedOpen(backlogGood), []);

  // Bad: indented open line under a closed unit
  const backlogBad = '<a id="O1-1"></a>\n- [x] O1.1 · Closed unit\n  - [ ] Subtask still open';
  const violations = nestedOpen(backlogBad);
  assert.strictEqual(violations.length, 1);

  // problems integration test for nestedOpen
  const probs = problems({ backlog: backlogBad, files: { 'O1-1': '| Place | What it needs | State | Proof |\n|---|---|---|---|\n| a | b | done | ok |\nCount: 1 places, 1 done, 0 to do.' } });
  assert.ok(probs.some(p => p.includes('Open line under a closed unit')));
});

// Rule 7: Unnamed open lines & missing-ok behavior (Good and Bad)
test('problems: open unit missing file vs missing-ok logic', () => {
  const backlog = '<a id="O1-1"></a>\n- [ ] O1.1 · Test';
  const filesEmpty = {};
  const probs = problems({ backlog, files: filesEmpty });
  assert.ok(probs.some(p => p.includes('has no inventory file')));
});

// Rule 8: Table header filtering and multiple tables (Good and Bad)
test('readInventory: multiple tables / headers ignored', () => {
  const text = `
| Old Table | Col2 | Col3 | Col4 |
|---|---|---|---|
| row1 | col2 | done | – |

| Place | What it needs | State | Proof |
|---|---|---|---|
| target | need | done | valid proof |
Count: 1 places, 1 done, 0 to do.
  `;
  const res = readInventory(text);
  assert.strictEqual(res.rows.length, 1);
  assert.strictEqual(res.rows[0].place, 'target');
});

// Rule 9 (part 1): closed units shared validation rule / no line to do (Good and Bad)
test('problems: closed unit with line to do is flagged', () => {
  const backlog = '<a id="O1-2"></a>\n- [x] O1.2 · Closed unit';
  const files = {
    'O1-2': '| Place | What it needs | State | Proof |\n|---|---|---|---|\n| a | b | to do | – |\nCount: 1 places, 0 done, 1 to do.'
  };
  const probs = problems({ backlog, files });
  assert.ok(probs.some(p => p.includes('still has a line to do')));
});

// Rule 9 (part 2): file whose name is no unit (Good and Bad)
test('problems: file whose name is not a valid unit is flagged', () => {
  const backlog = '<a id="O1-1"></a>\n- [ ] O1.1 · Test';
  const files = {
    'INVALID-UNIT': '| Place | What it needs | State | Proof |\n|---|---|---|---|\n| a | b | done | ok |\nCount: 1 places, 1 done, 0 to do.'
  };
  const probs = problems({ backlog, files });
  assert.ok(probs.some(p => p.includes('is not a valid unit')));
});

// Rule 9 (part 3): unknown state (Good and Bad)
test('problems: unknown state flagged', () => {
  const backlog = '<a id="O1-1"></a>\n- [ ] O1.1 · Test';
  const files = {
    'O1-1': '| Place | What it needs | State | Proof |\n|---|---|---|---|\n| a | b | maybe | ok |\nCount: 1 places, 1 done, 0 to do.'
  };
  const probs = problems({ backlog, files });
  assert.ok(probs.some(p => p.includes('unknown state')));
});

// Rule 9 (part 4): wrong count (Good and Bad)
test('problems: wrong count flagged', () => {
  const backlog = '<a id="O1-1"></a>\n- [ ] O1.1 · Test';
  const files = {
    'O1-1': '| Place | What it needs | State | Proof |\n|---|---|---|---|\n| a | b | done | ok |\nCount: 5 places, 5 done, 0 to do.'
  };
  const probs = problems({ backlog, files });
  assert.ok(probs.some(p => p.includes('wrong count')));
});

// Rule 9 (part 5): missing count line (Good and Bad)
test('problems: missing count line flagged', () => {
  const backlog = '<a id="O1-1"></a>\n- [ ] O1.1 · Test';
  const files = {
    'O1-1': '| Place | What it needs | State | Proof |\n|---|---|---|---|\n| a | b | done | ok |'
  };
  const probs = problems({ backlog, files });
  assert.ok(probs.some(p => p.includes('missing count line')));
});

const script = path.resolve(import.meta.dirname, '../../scripts/inventory.mjs');
// Rule 9 (part 6): Command line run on a temporary folder with spawnSync (exit 0 and 1)
test('command line: spawnSync on temp folder (success and failure)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-test-'));
  const docsDir = path.join(tmpDir, 'docs');
  const invDir = path.join(docsDir, 'inventory');
  fs.mkdirSync(invDir, { recursive: true });

  // Create BACKLOG.md with open unit O1-1
  fs.writeFileSync(path.join(docsDir, 'BACKLOG.md'), '<a id="O1-1"></a>\n- [ ] O1.1 · Test unit\n');

  // Run without inventory file -> should exit 1
  const resFail = spawnSync(process.execPath, [script, tmpDir], { encoding: 'utf8' });
  assert.strictEqual(resFail.status, 1);

  // Now create inventory file for O1-1
  fs.writeFileSync(path.join(invDir, 'O1-1.md'), '| Place | What it needs | State | Proof |\n|---|---|---|---|\n| a | b | done | ok |\nCount: 1 places, 1 done, 0 to do.');

  // Run again -> should exit 0
  const resSuccess = spawnSync(process.execPath, [script, tmpDir], { encoding: 'utf8' });
  assert.strictEqual(resSuccess.status, 0);

  // Clean up
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('an open line without a name is a problem', () => {
  assert.deepEqual(problems({ backlog: '- [ ] Something with no name at all\n', files: {} }), ['Open line without a name: - [ ] Something with no name at all']);
  assert.deepEqual(problems({ backlog: '- [x] Something with no name at all\n', files: {} }), []);
});
