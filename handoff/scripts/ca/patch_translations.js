#!/usr/bin/env node
'use strict';
/**
 * Apply targeted food-name translation patches to CA chunks/out files.
 *
 * Usage: node scripts/ca/patch_translations.js patches.json
 * patches.json is either:
 *   { "124-CNF-2": {"zh":"...", "grade":"Q1", "note":""}, ... }
 * or [ {"food_id":"124-CNF-2", "zh":"...", "grade":"Q1", "note":""}, ... ]
 * Only provided fields are changed. Protected columns are never touched.
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'sources', 'CA', 'chunks', 'out');
const [patchArg] = process.argv.slice(2);
if (!patchArg) { console.error('usage: node scripts/ca/patch_translations.js patches.json'); process.exit(2); }
const raw = JSON.parse(fs.readFileSync(path.resolve(patchArg), 'utf8'));
const patches = new Map();
if (Array.isArray(raw)) {
  for (const p of raw) patches.set(p.food_id, p);
} else {
  for (const [id, p] of Object.entries(raw)) patches.set(id, p);
}
if (!patches.size) throw new Error('no patches');

const files = fs.readdirSync(OUT).filter((f) => /^CA-chunk-\d\d\.csv$/.test(f)).sort();
const all = [];
let changedRows = 0;
let changedFiles = 0;
for (const file of files) {
  const p = path.join(OUT, file);
  const rows = readCsv(p);
  const h = rows[0];
  const idx = Object.fromEntries(h.map((x, i) => [x, i]));
  let changed = false;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const pch = patches.get(r[idx.food_id]);
    if (!pch) continue;
    let rowChanged = false;
    const fields = [['food_name_zh', 'zh'], ['quality_grade', 'grade'], ['note', 'note']];
    for (const [col, key] of fields) {
      if (Object.prototype.hasOwnProperty.call(pch, key) && pch[key] != null) {
        const val = String(pch[key]).trim();
        if (r[idx[col]] !== val) { r[idx[col]] = val; rowChanged = true; changed = true; }
      }
    }
    if (rowChanged) changedRows++;
  }
  if (changed) { writeCsv(p, rows, { bom: true, eol: '\r\n' }); changedFiles++; }
  for (const r of rows.slice(1)) {
    if (!r[idx.food_name_zh].trim()) throw new Error(`${file} ${r[idx.food_id]}: empty zh`);
    if (!/^Q[123]$/.test(r[idx.quality_grade])) throw new Error(`${file} ${r[idx.food_id]}: bad grade`);
    if ((r[idx.quality_grade] === 'Q2' || r[idx.quality_grade] === 'Q3') && !r[idx.note].trim()) throw new Error(`${file} ${r[idx.food_id]}: missing note`);
    all.push(r);
  }
}
const missing = [...patches.keys()].filter((id) => !all.some((r) => r[1] === id));
if (missing.length) throw new Error(`patched food_ids not found in chunks/out: ${missing.slice(0, 10).join(', ')}`);
const seen = new Map();
for (const r of all) {
  if (seen.has(r[12])) throw new Error(`duplicate global food_name_zh after patch: ${r[12]} (${seen.get(r[12])}, ${r[1]})`);
  seen.set(r[12], r[1]);
}
console.log(JSON.stringify({ files: files.length, changed_files: changedFiles, changed_rows: changedRows, total_rows: all.length }));
