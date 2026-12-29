#!/usr/bin/env node
'use strict';
/**
 * Build translation work-chunks for Sweden (Livsmedelsdatabasen API snapshot).
 * Reads sources/SE/api/*.json(.gz) and writes:
 *   sources/SE/chunks/SE-chunk-01..NN.csv (UTF-8 BOM + CRLF)
 *   sources/SE/chunks/MANIFEST.json
 *   sources/SE/chunks/out/ (empty directory; existing files untouched)
 *
 * Usage: node scripts/se/build_chunks.js
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { balancedChunks } = require('../ch/build_chunks.js');

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'sources', 'SE');
const API = path.join(DIR, 'api');
const CHUNKS_DIR = path.join(DIR, 'chunks');
const OUT_DIR = path.join(CHUNKS_DIR, 'out');
const MAX_ROWS = 500;

const COLUMNS = [
  'seq', 'food_id', 'source_row', 'source_id',
  'food_name_sv', 'food_name_en', 'scientific_name',
  'food_type_sv', 'food_type_en', 'main_group',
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
function readJsonlGz(file) {
  const textData = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8');
  const map = new Map();
  for (const line of textData.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const o = JSON.parse(line);
    map.set(String(o.nummer), o.data);
  }
  return map;
}

function main() {
  const sv = JSON.parse(fs.readFileSync(path.join(API, 'livsmedel.sv.json'), 'utf8'));
  const en = JSON.parse(fs.readFileSync(path.join(API, 'livsmedel.en.json'), 'utf8'));
  const svFoods = sv.livsmedel || [];
  const enById = new Map((en.livsmedel || []).map((f) => [String(f.nummer), f]));
  if (svFoods.length !== enById.size) throw new Error(`SV/EN food count mismatch: ${svFoods.length}/${enById.size}`);
  const cls = readJsonlGz(path.join(API, 'klassificeringar.en.jsonl.gz'));

  const foods = [];
  const seen = new Set();
  for (const f of svFoods) {
    const id = String(f.nummer);
    if (seen.has(id)) throw new Error(`duplicate nummer ${id}`);
    seen.add(id);
    const e = enById.get(id);
    if (!e) throw new Error(`missing English record for nummer ${id}`);
    const nameSv = text(f.namn);
    const nameEn = text(e.namn);
    if (!nameSv) throw new Error(`empty Swedish name for nummer ${id}`);
    const clsList = cls.get(id) || [];
    const mainGroupObj = clsList.find((x) => x && x.typ === 'Main group');
    foods.push({
      seq: foods.length + 1,
      food_id: `752-SLV-${id}`,
      source_row: foods.length + 2,
      source_id: id,
      food_name_sv: nameSv,
      food_name_en: nameEn,
      scientific_name: text(f.vetenskapligtNamn || e.vetenskapligtNamn),
      food_type_sv: text(f.livsmedelsTyp),
      food_type_en: text(e.livsmedelsTyp),
      main_group: mainGroupObj ? text(mainGroupObj.kod || mainGroupObj.namn) : '',
      food_name_zh: '',
      quality_grade: '',
      note: '',
    });
  }
  if (foods.length !== 2606) throw new Error(`expected 2606 Swedish foods, got ${foods.length}`);

  fs.mkdirSync(CHUNKS_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const f of fs.readdirSync(CHUNKS_DIR)) {
    if (/^SE-chunk-\d\d\.csv$/.test(f)) fs.unlinkSync(path.join(CHUNKS_DIR, f));
  }

  const k = Math.ceil(foods.length / MAX_ROWS);
  const parts = balancedChunks(foods, k);
  const chunks = [];
  parts.forEach((part, idx) => {
    const chunk = `SE-chunk-${String(idx + 1).padStart(2, '0')}`;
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
      first_name: first.food_name_sv,
      last_name: last.food_name_sv,
    });
  });
  const manifest = {
    source: 'SE',
    dataset_code: 'SLV',
    iso_numeric: '752',
    source_database: 'SLV (Sweden)',
    name_language: 'sv',
    total_foods: foods.length,
    chunks,
  };
  fs.writeFileSync(path.join(CHUNKS_DIR, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ source: 'SE', foods: foods.length, chunks: chunks.length, sizes: chunks.map((c) => c.rows), missing_main_group: foods.filter((f) => !f.main_group).length }));
}

if (require.main === module) {
  try { main(); } catch (e) { console.error('SE BUILD CHUNKS FAILED:', e.message); process.exit(1); }
}
module.exports = { COLUMNS };
