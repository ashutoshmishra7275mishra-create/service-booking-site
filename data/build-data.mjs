/**
 * Reproducible original-to-output data pipeline for Slotwise (Task 1).
 * Reads supplied `data/practice-data.csv` without modifying it, preserves
 * `service_id` and `available_slot` as text per `data/data-dictionary.csv`,
 * and writes:
 *   1. `data/services-working.json` (separate working JSON copy)
 *   2. `js/data.js` (browser-loadable bundle for file:// and HTTP)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const PRACTICE_CSV = path.join(rootDir, 'data', 'practice-data.csv');
const DICTIONARY_CSV = path.join(rootDir, 'data', 'data-dictionary.csv');
const WORKING_JSON = path.join(rootDir, 'data', 'services-working.json');
const BROWSER_DATA_JS = path.join(rootDir, 'js', 'data.js');

function parseSimpleCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = lines[0].split(',').map((h) => h.trim());
  const rows = lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.trim());
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    return obj;
  });
  return { headers, rows };
}

const dict = parseSimpleCsv(fs.readFileSync(DICTIONARY_CSV, 'utf8'));
const expectedFields = dict.rows.map((r) => r.field);

const practice = parseSimpleCsv(fs.readFileSync(PRACTICE_CSV, 'utf8'));
if (JSON.stringify(practice.headers) !== JSON.stringify(expectedFields)) {
  throw new Error(
    `Header mismatch: expected [${expectedFields.join(', ')}], got [${practice.headers.join(', ')}]`
  );
}

// Keep missing values empty rather than silently replacing them; convert numeric fields only if valid integer/number strings.
const workingRecords = practice.rows.map((row) => ({
  service_id: String(row.service_id),
  name: String(row.name),
  duration_min: /^\d+$/.test(row.duration_min) ? Number(row.duration_min) : row.duration_min,
  price: /^\d+(\.\d+)?$/.test(row.price) ? Number(row.price) : row.price,
  available_slot: String(row.available_slot),
}));

fs.writeFileSync(WORKING_JSON, JSON.stringify(workingRecords, null, 2) + '\n', 'utf8');

const jsBanner = [
  '// AUTO-GENERATED from data/practice-data.csv by data/build-data.mjs',
  '// Synthetic practice data only — no real client, credential, or PII values.',
  `window.SERVICES_SOURCE = 'data/practice-data.csv';`,
  `window.SERVICES_RAW = ${JSON.stringify(workingRecords, null, 2)};`,
  '',
].join('\n');

fs.writeFileSync(BROWSER_DATA_JS, jsBanner, 'utf8');

console.log(
  `Built ${workingRecords.length} synthetic records from data/practice-data.csv -> data/services-working.json & js/data.js`
);
