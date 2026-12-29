#!/usr/bin/env node
'use strict';
/**
 * Build translation work-chunks for Norway Matvaretabellen API snapshot.
 * Reads sources/NO/api/*.json and writes:
 *   sources/NO/chunks/NO-chunk-01..NN.csv (UTF-8 BOM + CRLF)
 *   sources/NO/chunks/MANIFEST.json
 *   sources/NO/chunks/out/ (empty directory; existing files untouched)
 *
 * Usage: node scripts/no/build_chunks.js
 */
const fs = require('fs');
const path = require('path');
const { balancedChunks } = require('../ch/build_chunks.js');

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'sources', 'NO');
const API = path.join(DIR, 'api');
const CHUNKS_DIR = path.join(DIR, 'chunks');
const OUT_DIR = path.join(CHUNKS_DIR, 'out');
const MAX_ROWS = 500;

const COLUMNS = [
  'seq', 'food_id', 'source_row', 'source_id',
  'food_name_nb', 'food_name_en', 'latin_name',
  'food_group_id', 'food_group_nb', 'food_group_en',
  'food_name_zh', 'quality_grade', 'note',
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
  const nb = JSON.parse(fs.readFileSync(path.join(API, 'foods.nb.json'), 'utf8')).foods;
  const en = JSON.parse(fs.readFileSync(path.join(API, 'foods.en.json'), 'utf8')).foods;
  const groupsNb = new Map(JSON.parse(fs.readFileSync(path.join(API, 'food-groups.nb.json'), 'utf8')).foodGroups.map((g) => [String(g.foodGroupId), text(g.name)]));
  const groupsEn = new Map(JSON.parse(fs.readFileSync(path.join(API, 'food-groups.en.json'), 'utf8')).foodGroups.map((g) => [String(g.foodGroupId), text(g.name)]));
  const enById = new Map(en.map((f) => [String(f.foodId), f]));
  if (nb.length !== enById.size) throw new Error(`NB/EN food count mismatch: ${nb.length}/${enById.size}`);

  const foods = [];
  const seen = new Set();
  for (const f of nb) {
    const id = String(f.foodId);
    if (seen.has(id)) throw new Error(`duplicate foodId ${id}`);
    seen.add(id);
    const e = enById.get(id);
    if (!e) throw new Error(`missing English foodId ${id}`);
    const nameNb = text(f.foodName);
    const nameEn = text(e.foodName);
    if (!nameNb) throw new Error(`empty Norwegian name for ${id}`);
    const gid = String(f.foodGroupId);
    foods.push({
      seq: foods.length + 1,
      food_id: `578-MTB-${id}`,
      source_row: foods.length + 2,
      source_id: id,
      food_name_nb: nameNb,
      food_name_en: nameEn,
      latin_name: text(f.latinName || e.latinName),
      food_group_id: gid,
      food_group_nb: groupsNb.get(gid) || '',
      food_group_en: groupsEn.get(gid) || '',
      food_name_zh: '',
      quality_grade: '',
      note: '',
    });
  }
  if (foods.length !== 2121) throw new Error(`expected 2121 Norwegian foods, got ${foods.length}`);

  fs.mkdirSync(CHUNKS_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const f of fs.readdirSync(CHUNKS_DIR)) {
    if (/^NO-chunk-\d\d\.csv$/.test(f)) fs.unlinkSync(path.join(CHUNKS_DIR, f));
  }

  const k = Math.ceil(foods.length / MAX_ROWS);
  const parts = balancedChunks(foods, k);
  const chunks = [];
  parts.forEach((part, idx) => {
    const chunk = `NO-chunk-${String(idx + 1).padStart(2, '0')}`;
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
      first_name: first.food_name_nb,
      last_name: last.food_name_nb,
    });
  });
  const manifest = {
    source: 'NO',
    dataset_code: 'MTB',
    iso_numeric: '578',
    source_database: 'MTB (Norway)',
    name_language: 'nb',
    total_foods: foods.length,
    chunks,
  };
  fs.writeFileSync(path.join(CHUNKS_DIR, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ source: 'NO', foods: foods.length, chunks: chunks.length, sizes: chunks.map((c) => c.rows), missing_group: foods.filter((f) => !f.food_group_en).length }));
}

if (require.main === module) {
  try { main(); } catch (e) { console.error('NO BUILD CHUNKS FAILED:', e.message); process.exit(1); }
}
module.exports = { COLUMNS };
