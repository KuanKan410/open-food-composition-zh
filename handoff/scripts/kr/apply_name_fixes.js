#!/usr/bin/env node
'use strict';
/**
 * Apply food-name fixes (any CSV/TSV with header containing food_id and optional
 * food_name_zh / quality_grade / note columns) to the per-chunk outputs under
 * sources/KR/chunks/out/. Non-empty values overwrite; empty cells leave the
 * existing value unchanged. Re-run `node scripts/merge_food_chunks.js KR`
 * afterwards to regenerate sources/KR/translation/foods_zh.csv.
 *
 * Usage: node scripts/kr/apply_name_fixes.js <fixes.csv>
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.join(ROOT, 'sources', 'KR', 'chunks', 'out');

function readTable(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/)[0];
  if (firstLine.includes('\t') && !firstLine.includes(',')) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
    const header = lines[0].split('\t').map((s) => s.trim());
    const rows = lines.slice(1).map((l) => l.split('\t'));
    return [header, ...rows];
  }
  return readCsv(file);
}

function main() {
  const file = process.argv[2];
  if (!file) { console.error('usage: node scripts/kr/apply_name_fixes.js <fixes.csv>'); process.exit(2); }
  const rows = readTable(file);
  const head = rows[0];
  const idx = Object.fromEntries(head.map((h, i) => [h.trim(), i]));
  if (idx.food_id === undefined) { console.error('fixes file needs a food_id column'); process.exit(2); }
  const fixes = new Map();
  for (const r of rows.slice(1)) {
    const id = String(r[idx.food_id] || '').trim();
    if (!id) continue;
    fixes.set(id, {
      zh: idx.food_name_zh !== undefined ? String(r[idx.food_name_zh] || '').trim() : '',
      grade: idx.quality_grade !== undefined ? String(r[idx.quality_grade] || '').trim() : '',
      note: idx.note !== undefined ? String(r[idx.note] || '').trim() : '',
    });
  }

  let applied = 0;
  const missing = [];
  const seen = new Set();
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (!/^KR-chunk-\d\d\.csv$/.test(f)) continue;
    const p = path.join(OUT_DIR, f);
    const chunk = readCsv(p);
    const h = chunk[0];
    const ci = Object.fromEntries(h.map((k, i) => [k, i]));
    let changed = false;
    for (let i = 1; i < chunk.length; i++) {
      const id = chunk[i][ci.food_id];
      if (!fixes.has(id)) continue;
      const fx = fixes.get(id);
      if (fx.zh) { chunk[i][ci.food_name_zh] = fx.zh; changed = true; }
      if (fx.grade) { chunk[i][ci.quality_grade] = fx.grade; changed = true; }
      if (fx.note) { chunk[i][ci.note] = fx.note; changed = true; }
      applied++;
      seen.add(id);
    }
    if (changed) writeCsv(p, chunk, { bom: true, eol: '\r\n' });
  }
  for (const id of fixes.keys()) if (!seen.has(id)) missing.push(id);
  console.log(JSON.stringify({ applied, unique_fix_ids: fixes.size, missing_ids: missing }, null, 2));
  if (missing.length) process.exit(1);
}

main();
