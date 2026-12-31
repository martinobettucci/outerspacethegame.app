// @spec docs/BACKLOG.md#O6-97 | docs/inventory/README.md

import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 3. readInventory(text)
 * Rows of the table `| Place | What it needs | State | Proof |` as objects,
 * and the last line `Count: N places, D done, T to do.`.
 * `to do` and `doing` count as to do. A state may be followed by detail in brackets or parentheses.
 * Also returns `header: true|false`: true when the row `| Place | What it needs | State | Proof |` was met.
 */
export function readInventory(text) {
  const lines = text.split(/\r?\n/);
  const rows = [];
  let countLine = null;
  let inTable = false;
  let header = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('Count:')) {
      countLine = trimmed;
      inTable = false;
      continue;
    }
    if (trimmed.startsWith('|')) {
      const parts = trimmed.split('|').map(p => p.trim());
      if (parts.length >= 5) {
        const place = parts[1];
        const whatItNeeds = parts[2];
        const stateRaw = parts[3];
        const proof = parts[4];

        // Check for table header
        if (place.toLowerCase() === 'place' && parts[2].toLowerCase() === 'what it needs' && parts[3].toLowerCase() === 'state' && parts[4].toLowerCase() === 'proof') {
          inTable = true;
          header = true;
          continue;
        }
        // Skip separator line like |---|---|---|---|
        if (place.replace(/-/g, '') === '' || place.startsWith(':')) {
          continue;
        }

        if (inTable) {
          rows.push({
            place,
            whatItNeeds,
            state: stateRaw,
            proof
          });
        }
      }
    } else if (trimmed === '' && inTable) {
      // Empty line can terminate a table, or we check next non-table line
      // But table rows usually contiguous. Let's keep inTable true until non-table line.
    } else if (!trimmed.startsWith('|') && trimmed !== '') {
      inTable = false;
    }
  }

  let count = null;
  if (countLine) {
    const match = countLine.match(/Count:\s*(\d+)\s*places?,\s*(\d+)\s*done,\s*(\d+)\s*to do\./i);
    if (match) {
      count = {
        places: parseInt(match[1], 10),
        done: parseInt(match[2], 10),
        toDo: parseInt(match[3], 10)
      };
    }
  }

  return { rows, count, header };
}

function parseUnitsInternal(backlogText, targetStatus) {
  const lines = backlogText.split(/\r?\n/);
  const units = [];
  const unnamed = [];
  let pendingAnchor = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const anchorMatch = line.match(/<a id="([^"]+)">/);
    if (anchorMatch) {
      pendingAnchor = anchorMatch[1];
      continue;
    }

    const isMatch = targetStatus === 'open' 
      ? (line.startsWith('- [ ] ') || line.startsWith('- [~] '))
      : line.startsWith('- [x] ');

    if (isMatch) {
      let id = pendingAnchor;
      if (!id) {
        const clean = line.replace(/^- \[[ x~]\] \*\*?/, '');
        const match = clean.match(/^([A-Za-z0-9.]+)(?:\s*[·—]|\s+—|\s+[·—])/);
        if (match) {
          id = match[1].replace(/\./g, '-');
        }
      }

      if (id) {
        units.push(id);
      } else if (targetStatus === 'open') {
        unnamed.push(line.slice(0, 80));
      }
      pendingAnchor = null;
    } else if (!line.startsWith(' ') && !line.startsWith('\t') && line.trim() !== '') {
      pendingAnchor = null;
    }
  }

  return targetStatus === 'open' ? { units, unnamed } : { units };
}

/**
 * 1. openUnits(backlogText)
 */
export function openUnits(backlogText) {
  return parseUnitsInternal(backlogText, 'open');
}

/**
 * 2. closedUnits(backlogText)
 */
export function closedUnits(backlogText) {
  return parseUnitsInternal(backlogText, 'closed');
}

/**
 * nestedOpen(backlog)
 * returns the open lines (- [ ] or - [~] ) indented by at least two spaces
 * whose nearest unindented unit line above (- [ ] , - [~] or - [x] ) is closed (- [x] ).
 * problems() pushes "Open line under a closed unit: <line, 100 characters at most>" for each.
 */
export function nestedOpen(backlog) {
  const lines = backlog.split(/\r?\n/);
  const violations = [];
  let lastUnindentedStatus = null; // 'open' ('[ ]' or '[~]') or 'closed' ('[x]')

  for (const line of lines) {
    // Check if line is an unindented unit line (- [ ] , - [~] or - [x] without leading spaces/tabs)
    if (/^- \[[ x~]\]/.test(line)) {
      if (/^- \[x\]/.test(line)) {
        lastUnindentedStatus = 'closed';
      } else {
        lastUnindentedStatus = 'open';
      }
      continue;
    }

    // Check if line is an indented open line (- [ ] or - [~] indented by at least two spaces)
    if (/^(?:[ \t]{2,})- \[[ ~]\]/.test(line)) {
      if (lastUnindentedStatus === 'closed') {
        violations.push(line);
      }
    }
  }

  return violations;
}

function isProofEmpty(proof) {
  if (!proof) return true;
  const t = proof.trim();
  return t === '' || t === '-' || t === '–' || t === '—';
}

function checkUnitRows(rows, unitId, prob, isClosed = false) {
  let computedPlaces = rows.length;
  let computedDone = 0;
  let computedToDo = 0;

  for (const row of rows) {
    const baseStateMatch = row.state.match(/^([a-z\s]+?)(?:\s*[\[\(].*[\)\]])?$/i);
    const baseState = baseStateMatch ? baseStateMatch[1].trim().toLowerCase() : row.state.toLowerCase();

    if (baseState === 'done') {
      computedDone++;
      if (isProofEmpty(row.proof)) {
        prob.push(`Unit ${unitId} has a 'done' row with empty proof or '–'.`);
      }
    } else if (baseState === 'not concerned') {
      if (isProofEmpty(row.proof)) {
        prob.push(`Unit ${unitId} has a 'not concerned' row with empty proof or '–'.`);
      }
    } else if (baseState === 'to do' || baseState === 'doing') {
      computedToDo++;
      if (isClosed) {
        prob.push(`Closed unit ${unitId} still has a line to do.`);
        break;
      }
    } else {
      prob.push(`Unit ${unitId} has unknown state '${row.state}'.`);
    }
  }
  return { computedPlaces, computedDone, computedToDo };
}

/**
 * 4. problems({ backlog, files })
 */
export function problems({ backlog, files }) {
  const prob = [];
  const openRes = openUnits(backlog);
  const closedRes = closedUnits(backlog);

  const allUnitSet = new Set([...openRes.units, ...closedRes.units]);

  for (const fileId of Object.keys(files)) {
    if (!allUnitSet.has(fileId)) {
      prob.push(`File ${fileId} is not a valid unit.`);
    }
  }

  for (const unitId of openRes.units) {
    if (!files[unitId]) {
      prob.push(`Open unit ${unitId} has no inventory file.`);
    } else {
      const inv = readInventory(files[unitId]);
      if (!inv.header) {
        prob.push(`Unit ${unitId} has no table.`);
      } else if (inv.rows.length === 0) {
        prob.push(`Unit ${unitId} has an empty table.`);
      } else {
        const { computedPlaces, computedDone, computedToDo } = checkUnitRows(inv.rows, unitId, prob, false);

        if (!inv.count) {
          prob.push(`Unit ${unitId} has a missing count line.`);
        } else {
          if (inv.count.places !== computedPlaces || inv.count.done !== computedDone || inv.count.toDo !== computedToDo) {
            prob.push(`Unit ${unitId} has a wrong count (expected ${computedPlaces} places, ${computedDone} done, ${computedToDo} to do).`);
          }
        }
      }
    }
  }

  for (const unitId of closedRes.units) {
    if (files[unitId]) {
      const inv = readInventory(files[unitId]);
      if (inv.header && inv.rows.length > 0) {
        checkUnitRows(inv.rows, unitId, prob, true);
      }
    }
  }

  for (const line of openUnits(backlog).unnamed) {
    prob.push(`Open line without a name: ${line}`);
  }

  const nestedViolations = nestedOpen(backlog);
  for (const line of nestedViolations) {
    const truncated = line.length > 100 ? line.slice(0, 100) : line;
    prob.push(`Open line under a closed unit: ${truncated}`);
  }

  return prob;
}

// Command line interface support
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const missingOk = args.includes('--missing-ok');
  const rootArg = args.find(arg => !arg.startsWith('--')) || '.';

  const backlogPath = path.join(rootArg, 'docs', 'BACKLOG.md');
  const inventoryDir = path.join(rootArg, 'docs', 'inventory');

  let backlogText = '';
  try {
    backlogText = fs.readFileSync(backlogPath, 'utf8');
  } catch (e) {
    console.error(`Could not read backlog at ${backlogPath}`);
    process.exit(1);
  }

  const files = {};
  try {
    const entries = fs.readdirSync(inventoryDir);
    for (const entry of entries) {
      if (entry.toLowerCase() === 'readme.md') continue;
      if (entry.endsWith('.md')) {
        const id = entry.replace(/\.md$/, '');
        const content = fs.readFileSync(path.join(inventoryDir, entry), 'utf8');
        files[id] = content;
      }
    }
  } catch (e) {
    // inventory dir might not exist or be empty
  }

  const probs = problems({ backlog: backlogText, files });

  const tolerated = (p) => missingOk && (p.includes('has no inventory file') || p.startsWith('Open line without a name'));
  const filteredProbs = probs.filter((p) => !tolerated(p));
  for (const p of probs) console.log(p);

  const openRes = openUnits(backlogText);
  const closedRes = closedUnits(backlogText);
  console.log(`Summary: ${openRes.units.length} open units, ${closedRes.units.length} closed units, ${openRes.unnamed.length} unnamed lines.`);

  if (filteredProbs.length > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}
