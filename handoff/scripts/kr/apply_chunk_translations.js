#!/usr/bin/env node
'use strict';
/**
 * Apply per-chunk food-name translations (TSV: seq, food_name_zh, quality_grade, note)
 * onto a KR chunk CSV, preserving every protected column byte-for-byte.
 * Writes sources/KR/chunks/out/KR-chunk-NN.csv (UTF-8 BOM + CRLF).
 *
 * Usage: node scripts/kr/apply_chunk_translations.js <NN> <translations.tsv> [...more.tsv]
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const LOCKED = {
  '생것': '生的',
  '말린것': '干制',
  '삶은것': '水煮',
  '데친것': '焯水',
  '구운것': '烤制',
  '찐것': '蒸制',
  '볶은것': '炒制',
  '튀긴것': '油炸',
};

const [, , chunkArg, ...files] = process.argv;
if (!chunkArg || files.length === 0) {
  console.error('usage: node scripts/kr/apply_chunk_translations.js <NN> <translations.tsv> [...]');
  process.exit(2);
}
const NN = String(chunkArg).replace(/^0*/, '').padStart(2, '0');
const inPath = path.join(ROOT, 'sources', 'KR', 'chunks', `KR-chunk-${NN}.csv`);
const outPath = path.join(ROOT, 'sources', 'KR', 'chunks', 'out', `KR-chunk-${NN}.csv`);
const rows = readCsv(inPath);
const header = rows[0];
const data = rows.slice(1);
const idx = Object.fromEntries(header.map((h, i) => [h, i]));

const trans = new Map();
const errors = [];
for (const f of files) {
  if (!fs.existsSync(f)) {
    errors.push(`missing translations file: ${f}`);
    continue;
  }
  const text = fs.readFileSync(f, 'utf8').replace(/^﻿/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    if (li === 0 && /^seq\t/.test(line)) continue;
    const parts = line.split('\t');
    if (parts.length !== 4) {
      errors.push(`${path.basename(f)}:${li + 1}: expected 4 TSV columns (seq, food_name_zh, quality_grade, note), got ${parts.length}`);
      continue;
    }
    const seq = parts[0].trim();
    const zh = parts[1].trim();
    const grade = parts[2].trim();
    const note = parts[3].trim();
    if (!/^\d+$/.test(seq)) {
      errors.push(`${path.basename(f)}:${li + 1}: bad seq ${JSON.stringify(parts[0])}`);
      continue;
    }
    if (trans.has(seq)) {
      errors.push(`duplicate seq ${seq}`);
      continue;
    }
    trans.set(seq, { zh, grade, note });
  }
}

if (trans.size !== data.length) errors.push(`translation count ${trans.size} != chunk rows ${data.length}`);
for (let i = 0; i < data.length; i++) {
  const r = data[i];
  const seq = r[0];
  const t = trans.get(seq);
  if (!t) {
    errors.push(`missing seq ${seq}`);
    continue;
  }
  if (!t.zh) errors.push(`seq ${seq}: empty food_name_zh`);
  if (!/^Q[123]$/.test(t.grade)) errors.push(`seq ${seq}: bad quality_grade ${JSON.stringify(t.grade)}`);
  if (/[\t\r\n]/.test(t.zh) || /[\t\r\n]/.test(t.note)) errors.push(`seq ${seq}: tab/newline in zh or note`);
  const parts = r[7].split(',').map((s) => s.trim());
  const last = parts[parts.length - 1];
  if (LOCKED[last] && !t.zh.replace(/\s/g, '').endsWith(LOCKED[last])) {
    errors.push(`seq ${seq}: locked trailing term '${last}' must end with '${LOCKED[last]}' (got ${t.zh})`);
  }
}
for (const seq of trans.keys()) {
  if (!data.some((r) => r[0] === seq)) errors.push(`unknown seq ${seq} (not in chunk)`);
}

// Within-chunk duplicate Chinese names (hard error: must be differentiated).
const zhSeqs = new Map();
for (const r of data) {
  const t = trans.get(r[0]);
  if (!t || !t.zh) continue;
  if (!zhSeqs.has(t.zh)) zhSeqs.set(t.zh, []);
  zhSeqs.get(t.zh).push(r[0]);
}
for (const [zh, seqs] of zhSeqs) {
  if (seqs.length > 1) errors.push(`duplicate food_name_zh within chunk: "${zh}" -> seq ${seqs.join(', ')}`);
}

// Cross-chunk duplicate check against previously completed chunk outputs.
const outDir = path.dirname(outPath);
if (fs.existsSync(outDir)) {
  for (const f of fs.readdirSync(outDir)) {
    const m = f.match(/^KR-chunk-(\d\d)\.csv$/);
    if (!m || m[1] === NN) continue;
    const other = readCsv(path.join(outDir, f));
    const oh = other[0];
    const iZh = oh.indexOf('food_name_zh'), iId = oh.indexOf('food_id'), iKo = oh.indexOf('food_name_ko');
    for (const r of other.slice(1)) {
      if (zhSeqs.has(r[iZh])) {
        errors.push(`cross-chunk duplicate food_name_zh "${r[iZh]}" (${f} food_id=${r[iId]} ${r[iKo]}) -> current seq ${zhSeqs.get(r[iZh]).join(', ')}; add a distinguishing qualifier`);
      }
    }
  }
}

const warnings = [];
for (const r of data) {
  const t = trans.get(r[0]);
  if (!t || !t.zh) continue;
  if (/[,()]/.test(t.zh)) warnings.push(`seq ${r[0]}: half-width comma/paren in "${t.zh}"`);
}

if (errors.length) {
  console.error(errors.slice(0, 80).join('\n'));
  if (errors.length > 80) console.error(`... and ${errors.length - 80} more`);
  console.error(`FAILED: ${errors.length} error(s)`);
  process.exit(1);
}

const outRows = [header];
for (const r of data) {
  const t = trans.get(r[0]);
  const nr = r.slice();
  nr[idx.food_name_zh] = t.zh;
  nr[idx.quality_grade] = t.grade;
  nr[idx.note] = t.note;
  outRows.push(nr);
}
fs.mkdirSync(path.dirname(outPath), { recursive: true });
writeCsv(outPath, outRows, { bom: true, eol: '\r\n' });

const grades = {};
for (const r of outRows.slice(1)) grades[r[idx.quality_grade]] = (grades[r[idx.quality_grade]] || 0) + 1;
console.log(JSON.stringify({ chunk: `KR-chunk-${NN}`, rows: data.length, grades, duplicates: 0, warnings: warnings.length, warning_samples: warnings.slice(0, 10), output: `sources/KR/chunks/out/KR-chunk-${NN}.csv` }, null, 2));
