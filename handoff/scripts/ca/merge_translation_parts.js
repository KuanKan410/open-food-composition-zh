#!/usr/bin/env node
'use strict';
/**
 * Merge one or more translation JSON arrays into a single JSON array.
 * Usage: node scripts/ca/merge_translation_parts.js out.json part1.json [part2.json ...]
 */
const fs = require('fs');
const [out, ...parts] = process.argv.slice(2);
if (!out || !parts.length) {
  console.error('usage: node scripts/ca/merge_translation_parts.js out.json part1.json [part2.json ...]');
  process.exit(2);
}
const rows = [];
for (const p of parts) {
  const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
  const list = Array.isArray(raw) ? raw : (raw.translations || raw.rows);
  if (!Array.isArray(list)) throw new Error(`${p}: expected array or {translations:[...]}`);
  rows.push(...list);
}
const seqs = new Set(rows.map((r) => Array.isArray(r) ? r[0] : r.seq));
if (seqs.size !== rows.length) throw new Error(`duplicate seq across parts: ${rows.length} rows, ${seqs.size} seqs`);
fs.writeFileSync(out, JSON.stringify(rows, null, 0) + '\n', 'utf8');
console.log(JSON.stringify({ output: out, rows: rows.length }));
