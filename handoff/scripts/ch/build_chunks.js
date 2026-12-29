#!/usr/bin/env node
'use strict';
/**
 * Build translation work-chunks for the CH (Swiss Food Composition Database 7.1)
 * English workbook.
 *
 * Standalone builder: reads sources/CH/Swiss_food_composition_database.xlsx and writes
 *   sources/CH/chunks/CH-chunk-01..03.csv  (UTF-8 BOM + CRLF; 416 / 415 / 415 rows)
 *   sources/CH/chunks/MANIFEST.json
 *   sources/CH/chunks/out/                 (empty directory; existing files are left untouched)
 * It never touches JP/KR chunks or sources/CHUNKS_MANIFEST.json.
 *
 * Usage: node scripts/ch/build_chunks.js
 */
const fs = require('fs');
const path = require('path');
const { Workbook } = require('../xlsx.js');

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'sources', 'CH');
const XLSX = path.join(DIR, 'Swiss_food_composition_database.xlsx');
const CHUNKS_DIR = path.join(DIR, 'chunks');
const OUT_DIR = path.join(CHUNKS_DIR, 'out');

// Workbook layout: header at row index 2 (Excel row 3), data from index 3 (Excel row 4).
// Columns: 0 ID, 1 ID V 4.0, 2 ID SwissFIR, 3 Name, 4 Synonyms, 5 Category, ...
const HEADER_INDEX = 2;
const DATA_START_INDEX = 3;
const EXPECTED_HEADER = ['ID', 'ID V 4.0', 'ID SwissFIR', 'Name', 'Synonyms', 'Category'];

// Generic first, then Branded; both feed the single seq 1..1246 sequence.
const SHEETS = [
  { name: 'Generic Foods', code: 'G', expected: 1216 },
  { name: 'Branded foods', code: 'B', expected: 30 },
];
const TOTAL_EXPECTED = 1246;
const CHUNK_COUNT = 3;

const COLUMNS = [
  'seq', 'food_id', 'source_row', 'sheet', 'source_id',
  'food_name_en', 'synonyms_en', 'category',
  'food_name_zh', 'quality_grade', 'note',
];

function cellText(v) {
  return v == null ? '' : String(v).trim();
}

function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function toCsv(rows) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// Split n items into k chunks whose sizes differ by at most one; earlier chunks
// take the extra items (1246, 3 -> 416 / 415 / 415).
function balancedChunks(arr, k) {
  const n = arr.length;
  const base = Math.floor(n / k);
  const rem = n % k;
  const parts = [];
  let pos = 0;
  for (let i = 0; i < k; i++) {
    const size = base + (i < rem ? 1 : 0);
    parts.push(arr.slice(pos, pos + size));
    pos += size;
  }
  return parts;
}

function collectFoods() {
  const wb = new Workbook(XLSX);
  const foods = [];
  const idSheet = new Map(); // raw ID -> sheet name, for within/cross-sheet uniqueness

  for (const spec of SHEETS) {
    const rows = wb.readSheet(spec.name);
    if (rows.length <= DATA_START_INDEX) throw new Error(`${spec.name}: workbook sheet has no data rows`);
    const header = EXPECTED_HEADER.map((_, c) => cellText((rows[HEADER_INDEX] || [])[c]));
    if (header.join('|') !== EXPECTED_HEADER.join('|')) {
      throw new Error(`${spec.name}: unexpected header at row index ${HEADER_INDEX}: ${JSON.stringify(header)}`);
    }

    let count = 0;
    for (let i = DATA_START_INDEX; i < rows.length; i++) {
      const row = rows[i] || [];
      // Only rows whose first column (ID) is non-empty are data rows; trailing blanks are ignored.
      const idText = cellText(row[0]);
      if (!idText) continue;
      if (!/^\d+$/.test(idText) || String(parseInt(idText, 10)) !== idText) {
        throw new Error(`${spec.name} row ${i + 1}: ID is not canonical integer text: ${JSON.stringify(row[0])}`);
      }
      if (idSheet.has(idText)) {
        throw new Error(`${spec.name} row ${i + 1}: duplicate ID ${idText} (already seen in ${idSheet.get(idText)})`);
      }
      idSheet.set(idText, spec.name);
      count++;

      const name = cellText(row[3]);
      if (!name) throw new Error(`${spec.name} row ${i + 1}: empty Name (ID ${idText})`);

      foods.push({
        seq: foods.length + 1,
        food_id: `756-FSVO-${spec.code}${idText}`,
        source_row: i + 1,
        sheet: spec.name,
        source_id: idText,
        food_name_en: name,
        synonyms_en: cellText(row[4]),
        category: cellText(row[5]),
        food_name_zh: '',
        quality_grade: '',
        note: '',
      });
    }
    if (count !== spec.expected) {
      throw new Error(`${spec.name}: expected ${spec.expected} foods, found ${count}`);
    }
  }

  if (foods.length !== TOTAL_EXPECTED) {
    throw new Error(`expected ${TOTAL_EXPECTED} foods in total, found ${foods.length}`);
  }
  const ids = new Set(foods.map((f) => f.food_id));
  if (ids.size !== foods.length) throw new Error('CH food_id collision');
  return foods;
}

function main() {
  const foods = collectFoods();

  fs.mkdirSync(CHUNKS_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  // Drop only stale CH-chunk CSVs from a previous run; never touch chunks/out/.
  for (const f of fs.readdirSync(CHUNKS_DIR)) {
    if (/^CH-chunk-\d\d\.csv$/.test(f)) fs.unlinkSync(path.join(CHUNKS_DIR, f));
  }

  const parts = balancedChunks(foods, CHUNK_COUNT);
  const manifestChunks = [];
  parts.forEach((part, idx) => {
    if (!part.length) throw new Error(`CH chunk ${idx + 1} is empty`);
    const chunk = `CH-chunk-${String(idx + 1).padStart(2, '0')}`;
    const rows = [COLUMNS, ...part.map((f) => COLUMNS.map((c) => f[c]))];
    fs.writeFileSync(path.join(CHUNKS_DIR, `${chunk}.csv`), '\uFEFF' + toCsv(rows), 'utf8');
    const first = part[0];
    const last = part[part.length - 1];
    manifestChunks.push({
      chunk,
      file: `chunks/${chunk}.csv`,
      output: `chunks/out/${chunk}.csv`,
      rows: part.length,
      seq_from: first.seq,
      seq_to: last.seq,
      food_id_from: first.food_id,
      food_id_to: last.food_id,
      first_food_id: first.food_id,
      last_food_id: last.food_id,
      first_name: first.food_name_en,
      last_name: last.food_name_en,
    });
  });

  const manifest = { source: 'CH', total_foods: foods.length, chunks: manifestChunks };
  fs.writeFileSync(path.join(CHUNKS_DIR, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log(JSON.stringify({
    source: 'CH',
    foods: foods.length,
    chunks: manifestChunks.length,
    sizes: manifestChunks.map((m) => m.rows),
    dir: path.relative(ROOT, CHUNKS_DIR),
  }));
}

if (require.main === module) main();
module.exports = { main, balancedChunks, csvCell, toCsv, COLUMNS };
