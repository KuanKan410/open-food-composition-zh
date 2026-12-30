#!/usr/bin/env node
'use strict';
/**
 * Prepare JSONL translation requests from a food-name chunk.
 *
 * Usage:
 *   node scripts/local_mt/prepare_requests.js <chunk.csv> <source_col> <output.jsonl>
 * Example:
 *   node scripts/local_mt/prepare_requests.js sources/DK/chunks/DK-chunk-01.csv food_name_en sources/DK/translation/mt_drafts/DK-chunk-01.requests.jsonl
 */
const fs = require('fs');
const path = require('path');
const { readCsv } = require('../jp/lib.js');

const [chunkArg, sourceCol, outArg] = process.argv.slice(2);
if (!chunkArg || !sourceCol || !outArg) {
  console.error('usage: node scripts/local_mt/prepare_requests.js <chunk.csv> <source_col> <output.jsonl>');
  process.exit(2);
}
const rows = readCsv(path.resolve(chunkArg));
const header = rows[0];
const idx = Object.fromEntries(header.map((h, i) => [h, i]));
if (!(sourceCol in idx)) throw new Error(`source column ${sourceCol} not in header`);
if (!('seq' in idx) || !('food_id' in idx)) throw new Error('chunk must have seq and food_id columns');
const out = [];
const errors = [];
for (let i = 1; i < rows.length; i++) {
  const r = rows[i];
  const text = (r[idx[sourceCol]] || '').trim();
  if (!text) errors.push(`row ${i + 1}: empty ${sourceCol}`);
  out.push({ seq: Number(r[idx.seq]), food_id: r[idx.food_id], source_text: text });
}
if (errors.length) {
  console.error('FAILED:\n' + errors.slice(0, 30).join('\n'));
  process.exit(1);
}
fs.mkdirSync(path.dirname(path.resolve(outArg)), { recursive: true });
fs.writeFileSync(path.resolve(outArg), out.map((o) => JSON.stringify(o)).join('\n') + '\n');
console.log(JSON.stringify({ chunk: path.basename(chunkArg), source_col: sourceCol, requests: out.length, output: outArg }));
