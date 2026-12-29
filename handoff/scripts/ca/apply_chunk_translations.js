#!/usr/bin/env node
'use strict';
/**
 * Apply a translated JSON payload to a CA chunk, preserving all protected columns.
 *
 * Usage:
 *   node scripts/ca/apply_chunk_translations.js CA-chunk-01 path/to/translations.json
 *
 * JSON may be:
 *   [{"seq":1,"zh":"...","grade":"Q1","note":""}, ...]
 *   or [[1,"...","Q1",""], ...]
 *   or {"translations":[...]} / {"rows":[...]}
 * Rows are matched by seq; every input row must be supplied exactly once.
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const [chunkArg, jsonArg] = process.argv.slice(2);
if (!chunkArg || !jsonArg) {
  console.error('usage: node scripts/ca/apply_chunk_translations.js CA-chunk-NN translations.json');
  process.exit(2);
}
if (!/^CA-chunk-\d\d$/.test(chunkArg)) throw new Error(`bad chunk id: ${chunkArg}`);

const inputPath = path.join(ROOT, 'sources', 'CA', 'chunks', `${chunkArg}.csv`);
const outPath = path.join(ROOT, 'sources', 'CA', 'chunks', 'out', `${chunkArg}.csv`);
const rows = readCsv(inputPath);
const header = rows[0];
const idx = Object.fromEntries(header.map((h, i) => [h, i]));
const inputData = rows.slice(1);
const raw = JSON.parse(fs.readFileSync(path.resolve(jsonArg), 'utf8'));
const list = Array.isArray(raw) ? raw : (raw.translations || raw.rows);
if (!Array.isArray(list)) throw new Error('JSON must be an array or {"translations":[...]}');

const bySeq = new Map();
for (const item of list) {
  let rec;
  if (Array.isArray(item)) {
    rec = { seq: Number(item[0]), zh: item[1], grade: item[2], note: item[3] == null ? '' : item[3] };
  } else {
    rec = { seq: Number(item.seq), zh: item.zh ?? item.food_name_zh, grade: item.grade ?? item.quality_grade, note: item.note == null ? '' : item.note };
  }
  if (!Number.isInteger(rec.seq)) throw new Error(`invalid seq: ${JSON.stringify(item)}`);
  if (bySeq.has(rec.seq)) throw new Error(`duplicate seq ${rec.seq}`);
  bySeq.set(rec.seq, rec);
}

const errors = [];
const outRows = [header];
const zhSet = new Set();
for (let i = 0; i < inputData.length; i++) {
  const r = inputData[i];
  const seq = Number(r[idx.seq]);
  const t = bySeq.get(seq);
  if (!t) { errors.push(`row ${seq}: missing translation`); continue; }
  const zh = String(t.zh == null ? '' : t.zh).trim();
  const grade = String(t.grade == null ? '' : t.grade).trim();
  const note = String(t.note == null ? '' : t.note).trim();
  if (!zh) errors.push(`seq ${seq}: empty food_name_zh`);
  if (!/^Q[123]$/.test(grade)) errors.push(`seq ${seq}: bad grade ${JSON.stringify(grade)}`);
  if (/[\r\n]/.test(note)) errors.push(`seq ${seq}: newline in note`);
  if ((grade === 'Q2' || grade === 'Q3') && !note) errors.push(`seq ${seq}: ${grade} requires note`);
  if (zhSet.has(zh)) errors.push(`seq ${seq}: duplicate food_name_zh within chunk: ${zh}`);
  zhSet.add(zh);
  const out = r.slice();
  out[idx.food_name_zh] = zh;
  out[idx.quality_grade] = grade;
  out[idx.note] = note;
  outRows.push(out);
}
if (bySeq.size !== inputData.length) errors.push(`translation count ${bySeq.size} != input rows ${inputData.length}`);
if (errors.length) {
  console.error(`FAILED (${errors.length}):\n` + errors.slice(0, 60).join('\n'));
  process.exit(1);
}
fs.mkdirSync(path.dirname(outPath), { recursive: true });
writeCsv(outPath, outRows, { bom: true, eol: '\r\n' });
const grades = {};
for (const row of outRows.slice(1)) grades[row[idx.quality_grade]] = (grades[row[idx.quality_grade]] || 0) + 1;
console.log(JSON.stringify({ chunk: chunkArg, rows: outRows.length - 1, grades, output: path.relative(ROOT, outPath) }));
