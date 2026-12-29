#!/usr/bin/env node
'use strict';
/**
 * Build translation work-chunks for Finland Fineli Release 20 package.
 * Reads sources/FI/fineli_rel20/*.csv (Latin-1, semicolon-separated) and writes:
 *   sources/FI/chunks/FI-chunk-01..NN.csv (UTF-8 BOM + CRLF)
 *   sources/FI/chunks/MANIFEST.json
 *   sources/FI/chunks/out/ (empty directory; existing files untouched)
 *
 * Usage: node scripts/fi/build_chunks.js
 */
const fs = require('fs');
const path = require('path');
const { balancedChunks } = require('../ch/build_chunks.js');

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'sources', 'FI');
const DATA = path.join(DIR, 'fineli_rel20');
const CHUNKS_DIR = path.join(DIR, 'chunks');
const OUT_DIR = path.join(CHUNKS_DIR, 'out');
const MAX_ROWS = 500;

const COLUMNS = [
  'seq', 'food_id', 'source_row', 'source_id',
  'food_name_fi', 'food_name_sv', 'food_name_en', 'scientific_name',
  'food_type_en', 'food_group_en', 'food_name_zh', 'quality_grade', 'note',
];

function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCsv(rows) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
function text(v) { return v == null ? '' : String(v).trim(); }
function readSemi(file) {
  const raw = fs.readFileSync(file, 'latin1').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.length > 0);
  const header = lines[0].split(';');
  return lines.slice(1).map((line) => {
    const cells = line.split(';');
    const o = {};
    header.forEach((h, i) => { o[h] = cells[i] == null ? '' : cells[i]; });
    return o;
  });
}

function main() {
  const foodRows = readSemi(path.join(DATA, 'food.csv'));
  const names = {
    FI: new Map(readSemi(path.join(DATA, 'foodname_FI.csv')).map((r) => [r.FOODID, text(r.FOODNAME)])),
    SV: new Map(readSemi(path.join(DATA, 'foodname_SV.csv')).map((r) => [r.FOODID, text(r.FOODNAME)])),
    EN: new Map(readSemi(path.join(DATA, 'foodname_EN.csv')).map((r) => [r.FOODID, text(r.FOODNAME)])),
    TX: new Map(readSemi(path.join(DATA, 'foodname_TX.csv')).map((r) => [r.FOODID, text(r.FOODNAME)])),
  };
  const groupMap = new Map(readSemi(path.join(DATA, 'fuclass_EN.csv')).map((r) => [r.THSCODE, text(r.DESCRIPT)]));
  const typeMap = new Map(readSemi(path.join(DATA, 'foodtype_EN.csv')).map((r) => [r.THSCODE, text(r.DESCRIPT)]));
  const valueIds = new Set(readSemi(path.join(DATA, 'component_value.csv'))
    .filter((r) => text(r.FOODID) && text(r.BESTLOC) !== '')
    .map((r) => text(r.FOODID)));

  const foods = [];
  const seen = new Set();
  for (const r of foodRows) {
    const id = text(r.FOODID);
    if (!id || !valueIds.has(id)) continue;
    if (seen.has(id)) throw new Error(`duplicate FOODID ${id}`);
    seen.add(id);
    const fi = names.FI.get(id) || '';
    const sv = names.SV.get(id) || '';
    const en = names.EN.get(id) || '';
    if (!fi) throw new Error(`empty Finnish name for FOODID ${id}`);
    foods.push({
      seq: foods.length + 1,
      food_id: `246-FINELI-${id}`,
      source_row: foods.length + 2,
      source_id: id,
      food_name_fi: fi,
      food_name_sv: sv,
      food_name_en: en,
      scientific_name: names.TX.get(id) || '',
      food_type_en: typeMap.get(text(r.FOODTYPE)) || '',
      food_group_en: groupMap.get(text(r.FUCLASS)) || groupMap.get(text(r.FUCLASSP)) || '',
      food_name_zh: '',
      quality_grade: '',
      note: '',
    });
  }
  if (foods.length !== 4232) throw new Error(`expected 4232 Fineli foods with nutrient values, got ${foods.length}`);

  fs.mkdirSync(CHUNKS_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const f of fs.readdirSync(CHUNKS_DIR)) {
    if (/^FI-chunk-\d\d\.csv$/.test(f)) fs.unlinkSync(path.join(CHUNKS_DIR, f));
  }

  const k = Math.ceil(foods.length / MAX_ROWS);
  const parts = balancedChunks(foods, k);
  const chunks = [];
  parts.forEach((part, idx) => {
    const chunk = `FI-chunk-${String(idx + 1).padStart(2, '0')}`;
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
      first_name: first.food_name_fi,
      last_name: last.food_name_fi,
    });
  });
  const manifest = {
    source: 'FI',
    dataset_code: 'FINELI',
    iso_numeric: '246',
    source_database: 'THL (Finland)',
    name_language: 'fi',
    total_foods: foods.length,
    chunks,
  };
  fs.writeFileSync(path.join(CHUNKS_DIR, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ source: 'FI', foods: foods.length, chunks: chunks.length, sizes: chunks.map((c) => c.rows), missing_en: foods.filter((f) => !f.food_name_en).length, missing_group: foods.filter((f) => !f.food_group_en).length }));
}

if (require.main === module) {
  try { main(); } catch (e) { console.error('FI BUILD CHUNKS FAILED:', e.message); process.exit(1); }
}
module.exports = { COLUMNS };
