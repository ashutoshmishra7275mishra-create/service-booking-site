/**
 * Automated Node.js validation script for Slotwise (Task 1).
 * Evaluates js/data.js and js/app.js directly in a vm context,
 * cross-checks against data/practice-data.csv and data/synthetic-test-cases.json,
 * and writes:
 *   - validation/validation-results.csv
 *   - validation/test-log.txt
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const dataJs = fs.readFileSync(path.join(rootDir, 'js', 'data.js'), 'utf8');
const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
const practiceCsv = fs.readFileSync(path.join(rootDir, 'data', 'practice-data.csv'), 'utf8');
const syntheticCases = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'data', 'synthetic-test-cases.json'), 'utf8')
);

const sandbox = {
  window: {},
  console,
  URLSearchParams,
};
sandbox.window = sandbox;

vm.createContext(sandbox);
vm.runInContext(dataJs, sandbox);
vm.runInContext(appJs, sandbox);

const Slotwise = sandbox.Slotwise;
const rows = sandbox.SERVICES_RAW;

const csvDataLines = practiceCsv
  .replace(/^\uFEFF/, '')
  .split(/\r?\n/)
  .filter((l) => l.trim().length > 0)
  .slice(1);

const results = [];
const logs = [];
logs.push(`Slotwise Task 1 Validation Run — ${new Date().toISOString()}`);
logs.push(`Source dataset: data/practice-data.csv (${csvDataLines.length} data rows)`);
logs.push('');

// T01: Normal input
{
  const v = Slotwise.validate(rows);
  const slotList = Slotwise.slots(v.good);
  const pass =
    rows.length === csvDataLines.length &&
    rows.length === 24 &&
    v.good.length === 24 &&
    v.bad.length === 0 &&
    slotList.join(',') === '09:00,11:00,15:30';

  const expected = '24 valid records accepted, 0 rejected, slots 09:00/11:00/15:30';
  const observed = `${v.good.length} valid, ${v.bad.length} rejected, slots [${slotList.join(', ')}]`;
  const evidence = 'Node validation run + tests.html against data/practice-data.csv & js/data.js';

  results.push({ test_id: 'T01', test_case: 'Normal input', expected, observed, pass_fail: pass ? 'PASS' : 'FAIL', evidence });
  logs.push(`[${pass ? 'PASS' : 'FAIL'}] T01 Normal input -> ${observed}`);
}

// T02: Missing or empty input
{
  const vEmpty = Slotwise.validate(syntheticCases.missing_or_empty_cases[0].rows);
  const missingInput = syntheticCases.missing_or_empty_cases[1].rows;
  const vMissing = Slotwise.validate(missingInput);
  const pass =
    vEmpty.good.length === 0 &&
    vEmpty.bad.length === 0 &&
    vMissing.good.length === 0 &&
    vMissing.bad.length === 2;

  const errorDetails = vMissing.bad.map((b) => `row ${b.line}: ${b.errors.join('; ')}`).join(' | ');
  const expected = 'Empty dataset returns 0 valid records; 2 missing-field rows rejected without silent replacement';
  const observed = `empty(good=${vEmpty.good.length}, bad=${vEmpty.bad.length}); missing(good=${vMissing.good.length}, bad=${vMissing.bad.length})`;
  const evidence = `data/synthetic-test-cases.json -> ${errorDetails}`;

  results.push({ test_id: 'T02', test_case: 'Missing or empty input', expected, observed, pass_fail: pass ? 'PASS' : 'FAIL', evidence });
  logs.push(`[${pass ? 'PASS' : 'FAIL'}] T02 Missing or empty input -> ${observed}`);
  logs.push(`       Errors: ${errorDetails}`);
}

// T03: Constraint violation
{
  const baseline = rows[0]; // SERVICE-0001 to trigger duplicate ID check on last synthetic case
  const testRows = [baseline, ...syntheticCases.constraint_violation_cases];
  const v = Slotwise.validate(testRows);
  const pass = v.good.length === 1 && v.bad.length === 5;

  const errorDetails = v.bad.map((b) => `${b.row.service_id || 'row ' + b.line}: ${b.errors.join('; ')}`).join(' | ');
  const expected = '1 valid baseline accepted; 5 synthetic constraint violations rejected with specific reasons';
  const observed = `${v.good.length} valid, ${v.bad.length} rejected`;
  const evidence = `data/synthetic-test-cases.json -> ${errorDetails}`;

  results.push({ test_id: 'T03', test_case: 'Constraint violation', expected, observed, pass_fail: pass ? 'PASS' : 'FAIL', evidence });
  logs.push(`[${pass ? 'PASS' : 'FAIL'}] T03 Constraint violation -> ${observed}`);
  logs.push(`       Errors: ${errorDetails}`);
}

// T04: Malformed non-array / null row resilience
{
  const vNonArr = Slotwise.validate(null);
  const vBadRows = Slotwise.validate([null, undefined, 42]);
  const pass =
    vNonArr.good.length === 0 &&
    vNonArr.bad.length === 1 &&
    vBadRows.good.length === 0 &&
    vBadRows.bad.length === 3;

  const expected = 'Non-array and primitive/null rows rejected safely without runtime exception';
  const observed = `non-array bad=${vNonArr.bad.length}; malformed rows bad=${vBadRows.bad.length}`;
  const evidence = 'Node validation run verified no TypeError thrown';

  results.push({ test_id: 'T04', test_case: 'Malformed non-object input resilience', expected, observed, pass_fail: pass ? 'PASS' : 'FAIL', evidence });
  logs.push(`[${pass ? 'PASS' : 'FAIL'}] T04 Malformed input resilience -> ${observed}`);
}

// T05: Formatting & slot aggregation helpers
{
  const dur84 = Slotwise.dur('84');
  const dur60 = Slotwise.dur('60');
  const dur25 = Slotwise.dur('25');
  const price306 = Slotwise.money('306');
  const pass =
    dur84 === '1 h 24 min (84 min)' &&
    dur60 === '1 h (60 min)' &&
    dur25 === '25 min' &&
    price306 === '₹306';

  const expected = 'Duration keeps explicit min unit and price applies documented currency assumption';
  const observed = `dur(84)="${dur84}", dur(60)="${dur60}", dur(25)="${dur25}", money(306)="${price306}"`;
  const evidence = 'Slotwise.dur & Slotwise.money verified in Node';

  results.push({ test_id: 'T05', test_case: 'Unit formatting and currency assumption', expected, observed, pass_fail: pass ? 'PASS' : 'FAIL', evidence });
  logs.push(`[${pass ? 'PASS' : 'FAIL'}] T05 Unit formatting -> ${observed}`);
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const csvOut = [
  'test_id,test_case,expected,observed,pass_fail,evidence',
  ...results.map((r) =>
    [r.test_id, r.test_case, r.expected, r.observed, r.pass_fail, r.evidence].map(csvCell).join(',')
  ),
].join('\n') + '\n';

fs.writeFileSync(path.join(rootDir, 'validation', 'validation-results.csv'), csvOut, 'utf8');

const passedCount = results.filter((r) => r.pass_fail === 'PASS').length;
logs.push('');
logs.push(`Summary: ${passedCount}/${results.length} tests PASSED.`);
fs.writeFileSync(path.join(rootDir, 'validation', 'test-log.txt'), logs.join('\n') + '\n', 'utf8');

console.log(logs.join('\n'));
if (passedCount !== results.length) {
  process.exitCode = 1;
}
