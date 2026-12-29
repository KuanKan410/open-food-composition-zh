#!/usr/bin/env node
'use strict';
/**
 * Build translation work-chunks for Canada CNF 2026.
 * Reads sources/CA/cnf_2026/Food_Name.csv + lookup tables and writes:
 *   sources/CA/chunks/CA-chunk-01..NN.csv (UTF-8 BOM + CRLF)
 *   sources/CA/chunks/MANIFEST.json
 *   sources/CA/chunks/out/ (empty directory; existing files untouched)
 *
 * Usage: node scripts/ca/build_chunks.js
 */
const fs = require('fs');
const path = require('path');
const { readCsv } = require('../jp/lib.js');
const { balancedChunks } = require('../ch/build_chunks.js');

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'sources', 'CA');
const DATA = path.join(DIR, 'cnf_2026');
const CHUNKS_DIR = path.join(DIR, 'chunks');
const OUT_DIR = path.join(CHUNKS_DIR, 'out');
const MAX_ROWS = 500;

const COLUMNS = [
  'seq', 'food_id', 'source_row', 'source_id',
  'food_name_en', 'food_name_fr', 'alternate_name_en',
  'food_group_code', 'food_group_en', 'food_source_code', 'food_source_en',
  'scientific_name', 'food_name_zh', 'quality_grade', 'note',
];

function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCsv(rows) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
function text(v) { return v == null ? '' : String(v).trim(); }

function main() {
  const foodRows = readCsv(path.join(DATA, 'Food_Name.csv'));
  const header = foodRows[0];
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  for (const name of ['Food_Code', 'Food_Description_EN', 'Food_Description_FR', 'Alternate_Description_EN', 'Food_Source_Code', 'CNF_Food_Group_Code', 'ScientificName']) {
    if (!(name in col)) throw new Error(`Food_Name.csv missing column ${name}`);
  }
  const groupRows = readCsv(path.join(DATA, 'CNF_Food_Group.csv'));
  const groupMap = new Map(groupRows.slice(1).map((r) => [text(r[0]), text(r[1])]));
  const sourceRows = readCsv(path.join(DATA, 'Food_Source.csv'));
  const sourceMap = new Map(sourceRows.slice(1).map((r) => [text(r[0]), text(r[1])]));

  const foods = [];
  const seen = new Set();
  for (let i = 1; i < foodRows.length; i++) {
    const r = foodRows[i];
    if (!r || r.every((x) => text(x) === '')) continue;
    const code = text(r[col.Food_Code]);
    if (!/^\d+$/.test(code)) throw new Error(`row ${i + 1}: bad Food_Code ${JSON.stringify(code)}`);
    if (seen.has(code)) throw new Error(`duplicate Food_Code ${code}`);
    seen.add(code);
    const en = text(r[col.Food_Description_EN]);
    if (!en) throw new Error(`row ${i + 1}: empty English name for ${code}`);
    const groupCode = text(r[col.CNF_Food_Group_Code]);
    const sourceCode = text(r[col.Food_Source_Code]);
    foods.push({
      seq: foods.length + 1,
      food_id: `124-CNF-${code}`,
      source_row: i + 1,
      source_id: code,
      food_name_en: en,
      food_name_fr: text(r[col.Food_Description_FR]),
      alternate_name_en: text(r[col.Alternate_Description_EN]),
      food_group_code: groupCode,
      food_group_en: groupMap.get(groupCode) || '',
      food_source_code: sourceCode,
      food_source_en: sourceMap.get(sourceCode) || '',
      scientific_name: text(r[col.ScientificName]),
      food_name_zh: '',
      quality_grade: '',
      note: '',
    });
  }
  if (!foods.length) throw new Error('no CNF foods found');

  fs.mkdirSync(CHUNKS_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const f of fs.readdirSync(CHUNKS_DIR)) {
    if (/^CA-chunk-\d\d\.csv$/.test(f)) fs.unlinkSync(path.join(CHUNKS_DIR, f));
  }

  const k = Math.ceil(foods.length / MAX_ROWS);
  const parts = balancedChunks(foods, k);
  const chunks = [];
  parts.forEach((part, idx) => {
    const chunk = `CA-chunk-${String(idx + 1).padStart(2, '0')}`;
    const rows = [COLUMNS, ...part.map((f) => COLUMNS.map((c) => f[c]))];
    fs.writeFileSync(path.join(CHUNKS_DIR, `${chunk}.csv`), '\uFEFF' + toCsv(rows), 'utf8');
    const first = part[0], last = part[part.length - 1];
    chunks.push({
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
  const manifest = {
    source: 'CA',
    dataset_code: 'CNF',
    iso_numeric: '124',
    source_database: 'CNF (Canada)',
    name_language: 'en',
    total_foods: foods.length,
    chunks,
  };
  fs.writeFileSync(path.join(CHUNKS_DIR, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ source: 'CA', foods: foods.length, chunks: chunks.length, sizes: chunks.map((c) => c.rows) }));
}

if (require.main === module) {
  try { main(); } catch (e) { console.error('CA BUILD CHUNKS FAILED:', e.message); process.exit(1); }
}
module.exports = { COLUMNS };
