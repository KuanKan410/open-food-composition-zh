#!/usr/bin/env node
'use strict';
/**
 * Prepare forward/back-translation audit requests for an existing translation.
 *
 * Usage:
 *   node scripts/local_mt/prepare_audit.js <foods_zh.csv> <chunks_dir_or_names.csv> <out_dir> [source_col]
 *
 * - foods_zh.csv: final translation table with food_id, food_name_zh, quality_grade, note
 * - chunks dir: reads *-chunk-*.csv and joins food_name_en by food_id;
 *   or a CSV with food_id + source_col (default food_name_en)
 * - writes out_dir/audit-meta.json, forward.requests.jsonl (en->zh),
 *   back.requests.jsonl (zh->en)
 */
const fs = require('fs');
const path = require('path');
const { readCsv } = require('../jp/lib.js');

const [foodsArg, namesArg, outArg, sourceColArg] = process.argv.slice(2);
if (!foodsArg || !namesArg || !outArg) {
  console.error('usage: node scripts/local_mt/prepare_audit.js <foods_zh.csv> <chunks_dir_or_names.csv> <out_dir> [source_col]');
  process.exit(2);
}
const sourceCol = sourceColArg || 'food_name_en';

const foodsRows = readCsv(path.resolve(foodsArg));
const fh = foodsRows[0];
const fi = Object.fromEntries(fh.map((h, i) => [h, i]));
for (const c of ['food_id', 'food_name_zh', 'quality_grade', 'note']) {
  if (!(c in fi)) throw new Error(`foods_zh missing column ${c}`);
}

const names = new Map();
function addNameRows(rows, file) {
  const h = rows[0];
  const iId = h.indexOf('food_id');
  const iName = h.indexOf(sourceCol);
  if (iId < 0 || iName < 0) return false;
  for (const r of rows.slice(1)) {
    if (r[iId] && r[iName]) names.set(r[iId], r[iName].trim());
  }
  return true;
}
const namesPath = path.resolve(namesArg);
if (fs.statSync(namesPath).isDirectory()) {
  const files = fs.readdirSync(namesPath).filter((f) => /-chunk-\d+\.csv$/.test(f)).sort();
  if (!files.length) throw new Error(`no *-chunk-*.csv in ${namesPath}`);
  let found = 0;
  for (const f of files) if (addNameRows(readCsv(path.join(namesPath, f)), f)) found++;
  if (!found) throw new Error(`no chunk files have food_id + ${sourceCol}`);
} else {
  if (!addNameRows(readCsv(namesPath), namesPath)) {
    throw new Error(`names CSV missing food_id or ${sourceCol}`);
  }
}

const meta = [];
const forward = [];
const back = [];
const missing = [];
for (const r of foodsRows.slice(1)) {
  const id = r[fi.food_id];
  const zh = r[fi.food_name_zh];
  const src = names.get(id);
  if (!src) { missing.push(id); continue; }
  meta.push({
    food_id: id,
    food_name_en: src,
    food_name_zh: zh,
    quality_grade: r[fi.quality_grade],
    note: r[fi.note],
  });
  forward.push({ seq: id, food_id: id, source_text: src });
  back.push({ seq: id, food_id: id, source_text: zh });
}
if (missing.length) {
  console.error(`missing source names for ${missing.length} food_id(s), e.g. ${missing.slice(0, 10).join(', ')}`);
  if (missing.length === foodsRows.length - 1) process.exit(1);
}
const outDir = path.resolve(outArg);
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'audit-meta.json'), JSON.stringify(meta, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'forward.requests.jsonl'), forward.map((o) => JSON.stringify(o)).join('\n') + '\n');
fs.writeFileSync(path.join(outDir, 'back.requests.jsonl'), back.map((o) => JSON.stringify(o)).join('\n') + '\n');
console.log(JSON.stringify({ rows: meta.length, missing: missing.length, source_col: sourceCol, out_dir: outArg }));
