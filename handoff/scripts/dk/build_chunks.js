#!/usr/bin/env node
'use strict';
/**
 * Build translation work-chunks for Denmark FCDB v6.1 (Frida API snapshot, release 11).
 * Reads sources/DK/api/foods.json + foodDetails.jsonl.gz and writes:
 *   sources/DK/chunks/DK-chunk-01..NN.csv (UTF-8 BOM + CRLF)
 *   sources/DK/chunks/MANIFEST.json
 *   sources/DK/chunks/out/ (empty directory; existing files untouched)
 *
 * Usage: node scripts/dk/build_chunks.js
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { balancedChunks } = require('../ch/build_chunks.js');

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'sources', 'DK');
const API = path.join(DIR, 'api');
const CHUNKS_DIR = path.join(DIR, 'chunks');
const OUT_DIR = path.join(CHUNKS_DIR, 'out');
const MAX_ROWS = 500;

const COLUMNS = [
  'seq', 'food_id', 'source_row', 'source_id',
  'food_name_da', 'food_name_en', 'danish_synonyms', 'english_synonyms',
  'food_group_en', 'parent_food_group_en', 'scientific_name',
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
  const map = new Map();
  const textData = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8');
  for (const line of textData.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const o = JSON.parse(line);
    map.set(String(o.id), o.data);
  }
  return map;
}

function main() {
  const foods = JSON.parse(fs.readFileSync(path.join(API, 'foods.json'), 'utf8'));
  const details = readJsonlGz(path.join(API, 'foodDetails.jsonl.gz'));
  if (details.size !== foods.length) throw new Error(`details count ${details.size} != foods ${foods.length}`);

  const out = [];
  const seen = new Set();
  for (const f of foods) {
    const id = String(f.id);
    if (seen.has(id)) throw new Error(`duplicate food id ${id}`);
    seen.add(id);
    const d = details.get(id);
    if (!d) throw new Error(`missing details for id ${id}`);
    const nameDa = text(f.nameDanish || d.nameDanish);
    const nameEn = text(f.nameEnglish || d.nameEnglish);
    if (!nameDa) throw new Error(`empty Danish name for id ${id}`);
    const synDa = Array.isArray(d.danishSynonyms) ? d.danishSynonyms.map(text).filter(Boolean).join('; ') : '';
    const synEn = Array.isArray(d.englishSynonyms) ? d.englishSynonyms.map(text).filter(Boolean).join('; ') : '';
    const sci = d.taxonomy && d.taxonomy.taxonomicName ? text(d.taxonomy.taxonomicName) : '';
    out.push({
      seq: out.length + 1,
      food_id: `208-FCDB-${id}`,
      source_row: out.length + 2,
      source_id: id,
      food_name_da: nameDa,
      food_name_en: nameEn,
      danish_synonyms: synDa,
      english_synonyms: synEn,
      food_group_en: text(d.foodGroupNameEnglish),
      parent_food_group_en: text(d.parentFoodGroupNameEnglish),
      scientific_name: sci,
      food_name_zh: '',
      quality_grade: '',
      note: '',
    });
  }
  if (out.length !== 1390) throw new Error(`expected 1390 Danish foods, got ${out.length}`);

  fs.mkdirSync(CHUNKS_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const f of fs.readdirSync(CHUNKS_DIR)) {
    if (/^DK-chunk-\d\d\.csv$/.test(f)) fs.unlinkSync(path.join(CHUNKS_DIR, f));
  }

  const k = Math.ceil(out.length / MAX_ROWS);
  const parts = balancedChunks(out, k);
  const chunks = [];
  parts.forEach((part, idx) => {
    const chunk = `DK-chunk-${String(idx + 1).padStart(2, '0')}`;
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
      first_name: first.food_name_da,
      last_name: last.food_name_da,
    });
  });
  const manifest = {
    source: 'DK',
    dataset_code: 'FCDB',
    iso_numeric: '208',
    source_database: 'FCDB (Denmark)',
    name_language: 'da',
    total_foods: out.length,
    chunks,
  };
  fs.writeFileSync(path.join(CHUNKS_DIR, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ source: 'DK', foods: out.length, chunks: chunks.length, sizes: chunks.map((c) => c.rows), missing_en: out.filter((f) => !f.food_name_en).length, missing_group: out.filter((f) => !f.food_group_en).length }));
}

if (require.main === module) {
  try { main(); } catch (e) { console.error('DK BUILD CHUNKS FAILED:', e.message); process.exit(1); }
}
module.exports = { COLUMNS };
