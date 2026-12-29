#!/usr/bin/env node
'use strict';
/**
 * Build translation work-chunks for the JP (MEXT) and KR (RDA) source tables.
 * Outputs one CSV per <=500-food chunk under sources/<SRC>/chunks/.
 * The chunks carry name/context columns + empty translation columns only.
 * Nutrient columns stay in the original XLSX and are intentionally NOT chunked.
 */
const fs = require('fs');
const path = require('path');
const { Workbook } = require('./xlsx.js');

const ROOT = path.join(__dirname, '..');
const MAX = 500;

function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCsv(rows) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
function cleanMultiline(s) {
  return String(s == null ? '' : s).replace(/\r?\n/g, ' / ').replace(/\s+/g, ' ').trim();
}
function balancedChunks(arr, max) {
  const n = arr.length;
  const k = Math.ceil(n / max);
  const per = Math.ceil(n / k);
  const out = [];
  for (let i = 0; i < n; i += per) out.push(arr.slice(i, i + per));
  return out;
}

function buildJP() {
  const dir = path.join(ROOT, 'sources', 'JP');
  const wb = new Workbook(path.join(dir, '20260327-mxt_kagsei-mext-000029402_02.xlsx'));
  // group code -> group name from the group sheets ("1穀類" ... "18調理済み流通食品類")
  const groupNames = {};
  for (const s of wb.listSheets()) {
    const m = s.match(/^(\d+)(.+)$/);
    if (m && s !== '表全体') groupNames[m[1].padStart(2, '0')] = m[2].trim();
  }
  const r = wb.readSheet('表全体');
  const foods = [];
  for (let i = 12; i < r.length; i++) {
    const row = r[i];
    if (!row || !row[1] || !/^\d+$/.test(String(row[1]).trim())) continue;
    const foodNo = String(row[1]).trim();
    const code = String(row[0]).trim().padStart(2, '0');
    foods.push({
      seq: foods.length + 1,
      food_id: `392-MEXT-${parseInt(foodNo, 10)}`,
      source_row: i + 1,
      food_no: foodNo,
      index_no: String(row[2] || '').trim(),
      food_group_code: code,
      food_group_name: groupNames[code] || '',
      food_name_ja: String(row[3] || '').trim(),
      remarks: cleanMultiline(row[61]),
    });
  }
  const ids = new Set(foods.map((f) => f.food_id));
  if (ids.size !== foods.length) throw new Error('JP food_id collision');
  return emit('JP', dir, foods, {
    columns: ['seq', 'food_id', 'source_row', 'food_no', 'index_no', 'food_group_code', 'food_group_name', 'food_name_ja', 'remarks'],
    prefix: 'JP',
  });
}

function buildKR() {
  const dir = path.join(ROOT, 'sources', 'KR');
  const wb = new Workbook(path.join(dir, 'Korean_Food_Composition_DB_10.4.xlsx'));
  const sheet = '국가표준식품성분 Database 10.4';
  const r = wb.readSheet(sheet);
  // 부록2 sheet name has a trailing space; locate it by prefix.
  const appendixSheet = wb.listSheets().find((s) => s.startsWith('부록2'));
  if (!appendixSheet) throw new Error('KR appendix2 sheet not found');
  const appendixRows = wb.readSheet(appendixSheet);
  const appendix = new Map();
  for (let i = 1; i < appendixRows.length; i++) {
    const a = appendixRows[i];
    if (!a || a[0] == null || String(a[0]).trim() === '') continue;
    appendix.set(String(a[0]).trim(), {
      food_code: String(a[1] || '').replace(/ /g, ' ').trim(),
      food_name_en: String(a[3] || '').replace(/ /g, ' ').trim(),
      scientific_name: String(a[4] || '').replace(/ /g, ' ').trim(),
    });
  }
  const foods = [];
  for (let i = 3; i < r.length; i++) {
    const row = r[i];
    if (!row || row.length === 0) continue;
    if (row[0] === '' || row[0] == null) continue;
    const names = String(row[3] || '').replace(/ /g, ' ').trim();
    if (!names) continue;
    foods.push({
      seq: foods.length + 1,
      food_id: `410-RDA-${parseInt(String(row[0]).trim(), 10)}`,
      source_row: i + 1,
      db_index: String(row[0]).trim(),
      book_index: String(row[1] || '').trim(),
      food_group: String(row[2] || '').replace(/ /g, ' ').trim(),
      food_source: String(row[4] || '').replace(/ /g, ' ').trim(),
      food_name_ko: names,
      ...(() => {
        const dbIndex = String(row[0]).trim();
        const ap = appendix.get(dbIndex);
        if (!ap) throw new Error(`KR appendix2 missing DB index ${dbIndex}`);
        if (!ap.food_name_en) throw new Error(`KR appendix2 empty English name for DB index ${dbIndex}`);
        return ap;
      })(),
    });
  }
  const ids = new Set(foods.map((f) => f.food_id));
  if (ids.size !== foods.length) throw new Error('KR food_id collision');
  return emit('KR', dir, foods, {
    columns: ['seq', 'food_id', 'source_row', 'db_index', 'book_index', 'food_group', 'food_source', 'food_name_ko', 'food_code', 'food_name_en', 'scientific_name'],
    prefix: 'KR',
  });
}

function emit(src, dir, foods, cfg) {
  const chunksDir = path.join(dir, 'chunks');
  const outDir = path.join(chunksDir, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(chunksDir)) {
    if (f.endsWith('.csv')) fs.unlinkSync(path.join(chunksDir, f));
  }
  const parts = balancedChunks(foods, MAX);
  const manifest = [];
  const nameCol = src === 'JP' ? 'food_name_ja' : 'food_name_ko';
  parts.forEach((part, idx) => {
    const id = `${src}-chunk-${String(idx + 1).padStart(2, '0')}`;
    const header = [...cfg.columns, 'food_name_zh', 'quality_grade', 'note'];
    const rows = [header];
    for (const f of part) rows.push([...cfg.columns.map((c) => f[c]), '', '', '']);
    fs.writeFileSync(path.join(chunksDir, id + '.csv'), '﻿' + toCsv(rows), 'utf8');
    manifest.push({
      chunk: id,
      file: `chunks/${id}.csv`,
      output: `chunks/out/${id}.csv`,
      rows: part.length,
      seq_from: part[0].seq,
      seq_to: part[part.length - 1].seq,
      food_id_from: part[0].food_id,
      food_id_to: part[part.length - 1].food_id,
      first_name: part[0][nameCol],
      last_name: part[part.length - 1][nameCol],
    });
  });
  fs.writeFileSync(path.join(chunksDir, 'MANIFEST.json'), JSON.stringify({ source: src, total_foods: foods.length, chunk_size_max: MAX, chunks: manifest }, null, 2) + '\n');
  console.log(src, 'foods:', foods.length, 'chunks:', manifest.length, 'sizes:', manifest.map((m) => m.rows).join(','));
  return manifest;
}

const all = {};
all.JP = buildJP();
all.KR = buildKR();
fs.writeFileSync(path.join(ROOT, 'sources', 'CHUNKS_MANIFEST.json'), JSON.stringify({ generated_at: new Date().toISOString(), JP: all.JP, KR: all.KR }, null, 2) + '\n');
