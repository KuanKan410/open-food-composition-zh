#!/usr/bin/env node
'use strict';
/**
 * Validate one KR chunk output and check for cross-chunk zh-name collisions.
 * Usage: node scripts/kr/check_chunk_output.js <NN>
 */
const fs = require('fs');
const path = require('path');
const { readCsv } = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const NN = String(process.argv[2] || '').replace(/^0*/, '').padStart(2, '0');
if (NN === 'NaN' || !NN) { console.error('usage: node scripts/kr/check_chunk_output.js <NN>'); process.exit(2); }
const LOCKED = { '생것': '生的', '말린것': '干制', '삶은것': '水煮', '데친것': '焯水', '구운것': '烤制', '찐것': '蒸制', '볶은것': '炒制', '튀긴것': '油炸' };

const inp = readCsv(path.join(ROOT, 'sources', 'KR', 'chunks', `KR-chunk-${NN}.csv`));
const outPath = path.join(ROOT, 'sources', 'KR', 'chunks', 'out', `KR-chunk-${NN}.csv`);
if (!fs.existsSync(outPath)) { console.error('missing output:', outPath); process.exit(1); }
const out = readCsv(outPath);
const errors = [];
if (JSON.stringify(out[0]) !== JSON.stringify(inp[0])) errors.push('header mismatch');
if (out.length !== inp.length) errors.push(`row count ${out.length - 1} != ${inp.length - 1}`);
const grades = {};
const zhMap = new Map();
for (let i = 1; i < Math.min(out.length, inp.length); i++) {
  const a = inp[i], b = out[i];
  if (JSON.stringify(a.slice(0, 11)) !== JSON.stringify(b.slice(0, 11))) errors.push(`row ${i}: protected columns changed`);
  const zh = b[11], g = b[12], note = b[13];
  if (!zh || !zh.trim()) errors.push(`row ${i}: empty zh`);
  if (!/^Q[123]$/.test(g)) errors.push(`row ${i}: bad grade ${g}`);
  if (/[\r\n]/.test(zh + note)) errors.push(`row ${i}: newline in fields`);
  grades[g] = (grades[g] || 0) + 1;
  const parts = a[7].split(',').map((s) => s.trim());
  const last = parts[parts.length - 1];
  if (LOCKED[last] && !zh.replace(/\s/g, '').endsWith(LOCKED[last])) errors.push(`row ${i}: locked ${last} -> ${zh}`);
  if (!zhMap.has(zh)) zhMap.set(zh, []);
  zhMap.get(zh).push(b[0] + '|' + a[7]);
}
const dupWithin = [...zhMap.entries()].filter(([, v]) => v.length > 1);
const crossDup = [];
const outDir = path.join(ROOT, 'sources', 'KR', 'chunks', 'out');
for (const f of fs.readdirSync(outDir)) {
  const m = f.match(/^KR-chunk-(\d\d)\.csv$/);
  if (!m || m[1] === NN) continue;
  const other = readCsv(path.join(outDir, f));
  const oh = other[0];
  const iZh = oh.indexOf('food_name_zh'), iId = oh.indexOf('food_id'), iKo = oh.indexOf('food_name_ko');
  for (const r of other.slice(1)) {
    if (zhMap.has(r[iZh])) crossDup.push({ zh: r[iZh], here: zhMap.get(r[iZh]), other: `${f}:${r[iId]}:${r[iKo]}` });
  }
}
let bytes = fs.readFileSync(outPath);
const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
const crlf = bytes.toString('utf8').includes('\r\n');
console.log(JSON.stringify({ chunk: `KR-chunk-${NN}`, rows: out.length - 1, grades, bom, crlf, errors, duplicate_within: dupWithin.map(([z, v]) => `${z} -> ${v.join(' / ')}`), cross_chunk_duplicates: crossDup }, null, 2));
if (errors.length || dupWithin.length || crossDup.length) process.exit(1);
