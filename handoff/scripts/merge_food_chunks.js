#!/usr/bin/env node
'use strict';
/**
 * Validate translated JP/KR/CH/CA food-name chunks and merge them into
 * sources/<SRC>/translation/foods_zh.csv (upstream Food Info zh translation layout).
 *
 * Input : sources/<SRC>/chunks/out/<chunk>.csv (filled copies of chunks/*.csv)
 * Output: sources/<SRC>/translation/foods_zh.csv
 *
 * Usage : node scripts/merge_food_chunks.js JP|KR|CH|CA [--allow-missing]
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = process.argv[2];
if (!['JP', 'KR', 'CH', 'CA'].includes(SRC)) {
  console.error('usage: node scripts/merge_food_chunks.js JP|KR|CH|CA [--allow-missing]');
  process.exit(2);
}
const ALLOW_MISSING = process.argv.includes('--allow-missing');
const META = {
  JP: { source_database: 'MEXT (Japan)', countries: 'JP', name_language: 'ja', nameCol: 'food_name_ja' },
  KR: { source_database: 'RDA (Korea)', countries: 'KR', name_language: 'ko', nameCol: 'food_name_ko' },
  CH: { source_database: 'FSVO (Switzerland)', countries: 'CH', name_language: 'en', nameCol: 'food_name_en' },
  CA: { source_database: 'CNF (Canada)', countries: 'CA', name_language: 'en', nameCol: 'food_name_en' },
}[SRC];

function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { if (cur.endsWith('\r')) cur = cur.slice(0, -1); row.push(cur); cur = ''; rows.push(row); row = []; }
    else cur += c;
  }
  if (cur !== '' || row.length) { if (cur.endsWith('\r')) cur = cur.slice(0, -1); row.push(cur); rows.push(row); }
  return rows.filter((r) => r.length > 1 || (r[0] || '').trim() !== '');
}
function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

const dir = path.join(ROOT, 'sources', SRC, 'chunks');
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'MANIFEST.json'), 'utf8'));
const missing = [];
const merged = [];
const gradeCount = {};
let errors = 0;

for (const ch of manifest.chunks) {
  const inRows = parseCsv(fs.readFileSync(path.join(dir, path.basename(ch.file)), 'utf8'));
  const header = inRows[0];
  const outPath = path.join(dir, 'out', path.basename(ch.output));
  if (!fs.existsSync(outPath)) {
    missing.push(path.basename(ch.output));
    continue;
  }
  const outRows = parseCsv(fs.readFileSync(outPath, 'utf8'));
  const oh = outRows[0];
  if (JSON.stringify(oh) !== JSON.stringify(header)) {
    console.error(`[${ch.chunk}] header mismatch`); errors++; continue;
  }
  if (outRows.length - 1 !== inRows.length - 1) {
    console.error(`[${ch.chunk}] row count ${outRows.length - 1} != expected ${inRows.length - 1}`); errors++; continue;
  }
  const iName = header.indexOf(META.nameCol);
  const iZh = header.indexOf('food_name_zh'), iGrade = header.indexOf('quality_grade'), iNote = header.indexOf('note');
  for (let r = 1; r < outRows.length; r++) {
    const a = inRows[r], b = outRows[r];
    if (a[0] !== b[0] || a[1] !== b[1]) {
      console.error(`[${ch.chunk}] row ${r} seq/food_id changed (${a[0]}/${a[1]} -> ${b[0]}/${b[1]})`); errors++; break;
    }
    // Every non-target column must be byte-identical
    let changedOther = false;
    for (let c = 0; c < header.length; c++) {
      if (c === iZh || c === iGrade || c === iNote) continue;
      if ((a[c] || '') !== (b[c] || '')) { changedOther = true; break; }
    }
    if (changedOther) { console.error(`[${ch.chunk}] row ${r} protected column modified`); errors++; break; }
    if (!String(b[iZh] || '').trim()) { console.error(`[${ch.chunk}] row ${r} (${b[1]}) empty food_name_zh`); errors++; }
    if (!/^Q[123]$/.test(String(b[iGrade] || '').trim())) { console.error(`[${ch.chunk}] row ${r} (${b[1]}) bad quality_grade '${b[iGrade]}'`); errors++; }
    if ((String(b[iGrade] || '').trim() === 'Q2' || String(b[iGrade] || '').trim() === 'Q3') && !String(b[iNote] || '').trim()) {
      console.error(`[${ch.chunk}] row ${r} (${b[1]}) ${b[iGrade]} requires non-empty note`); errors++;
    }
    gradeCount[b[iGrade]] = (gradeCount[b[iGrade]] || 0) + 1;
    merged.push({ food_id: b[1], zh: b[iZh], src_name: b[iName], grade: b[iGrade], note: b[iNote] });
  }
}

if (missing.length) console.error('missing outputs:', missing.length, missing.slice(0, 8).join(', '), missing.length > 8 ? '...' : '');
if (!missing.length && merged.length !== manifest.total_foods) {
  console.error(`merged rows ${merged.length} != manifest total_foods ${manifest.total_foods}`); errors++;
}
const zhGroups = new Map();
for (const m of merged) {
  if (!zhGroups.has(m.zh)) zhGroups.set(m.zh, []);
  zhGroups.get(m.zh).push(m.food_id);
}
const dupZh = [...zhGroups].filter(([, ids]) => ids.length > 1);
if (dupZh.length) {
  console.error(`duplicate food_name_zh groups: ${dupZh.length}`);
  for (const [zh, ids] of dupZh.slice(0, 20)) console.error(`  ${JSON.stringify(zh)}: ${ids.join(', ')}`);
  errors++;
}
if (errors) { console.error('errors:', errors); process.exit(1); }
if (missing.length && !ALLOW_MISSING) process.exit(1);

const outDir = path.join(ROOT, 'sources', SRC, 'translation');
fs.mkdirSync(outDir, { recursive: true });
const head = ['food_id', 'food_name_zh', META.nameCol, 'quality_grade', 'note', 'source_database', 'countries', 'name_language', 'food_category_id', 'nutrient_count', 'publication_date'];
const lines = [head.map(csvCell).join(',')];
for (const m of merged) {
  lines.push([m.food_id, m.zh, m.src_name, m.grade, m.note, META.source_database, META.countries, META.name_language, '', '', ''].map(csvCell).join(','));
}
fs.writeFileSync(path.join(outDir, 'foods_zh.csv'), '﻿' + lines.join('\r\n') + '\r\n', 'utf8');
console.log(JSON.stringify({ source: SRC, rows: merged.length, expected: manifest.total_foods, grades: gradeCount, output: `sources/${SRC}/translation/foods_zh.csv` }, null, 2));
