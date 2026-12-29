#!/usr/bin/env node
'use strict';
/**
 * Shared helpers for the JP component-table join pipeline.
 * Dependency-free (Node >= 20).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const REPO = path.join(ROOT, 'repo');
const JP_DIR = path.join(REPO, '日本食品標準成分表（八訂）');
const SOURCE_DIR = path.join(ROOT, 'sources', 'JP');
const BASE_DIR = path.join(__dirname, 'baseline');
const MAPS_DIR = path.join(__dirname, 'maps');
const AUDIT_DIR = path.join(SOURCE_DIR, 'translation', 'audit');

const EXTRA_TABLES = [
  { id: '04_amino', file: '20260327-mxt_kagsei-mext-000029402_04.xlsx', sheet: '表全体', idRow: 4, unitRow: 5, dataStartRow: 6, map: '04_amino.csv' },
  { id: '09_fatty', file: '20260327-mxt_kagsei-mext-000029402_09.xlsx', sheet: '表全体', idRow: 4, unitRow: 5, dataStartRow: 6, map: '09_fatty.csv' },
  { id: '13_carb', file: '20260327-mxt_kagsei-mext-000029402_13.xlsx', sheet: '表全体', idRow: 4, unitRow: 5, dataStartRow: 6, map: '13_carb.csv' },
  { id: '14_fiber', file: '20260327-mxt_kagsei-mext-000029402_14.xlsx', sheet: '表全体', idRow: 7, unitRow: 8, dataStartRow: 9, map: '14_fiber.csv' },
  { id: '15_organic_acid', file: '20260327-mxt_kagsei-mext-000029402_15.xlsx', sheet: '表全体', idRow: 4, unitRow: 5, dataStartRow: 6, map: '15_organic_acid.csv' },
];

// Per-100 g columns in these tables are NOT joined: rows are expressed per g
// reference nitrogen, per g protein, per 1 g lipid or per 100 g fatty acids.
const EXCLUDED_TABLES = [
  { id: '05', file: '20260327-mxt_kagsei-mext-000029402_05.xlsx', reason: 'アミノ酸成分表 第2表（基準窒素 1 g 当たり） — per 1 g reference nitrogen, not per 100 g of edible portion' },
  { id: '06', file: '20260327-mxt_kagsei-mext-000029402_06.xlsx', reason: 'アミノ酸成分表 第3表（アミノ酸組成によるたんぱく質 1 g 当たり） — per 1 g protein (amino acid composition), not per 100 g of edible portion' },
  { id: '07', file: '20260327-mxt_kagsei-mext-000029402_07.xlsx', reason: 'アミノ酸成分表 第4表（（基準窒素による）たんぱく質 1 g 当たり） — per 1 g reference-nitrogen protein, not per 100 g of edible portion' },
  { id: '10', file: '20260327-mxt_kagsei-mext-000029402_10.xlsx', reason: '脂肪酸成分表 第2表（脂肪酸 100 g 当たりの脂肪酸組成表） — composition per 100 g fatty acids, not per 100 g of edible portion' },
  { id: '11', file: '20260327-mxt_kagsei-mext-000029402_11.xlsx', reason: '脂肪酸成分表 第3表（脂質 1 g 当たり） — composition per 1 g lipid, not per 100 g of edible portion' },
];

/**
 * Normalise a JP source cell to a canonical decimal string.
 * Returns null for missing markers ('-', '*', blank).
 * Rules: parenthesised values keep the number; Tr/(Tr) -> '0'; '†' stripped;
 * Excel float noise canonicalised (1.1000000000000001 -> 1.1).
 */
function parseAmount(raw) {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).replace(/　/g, ' ').trim();
  if (!s) return null;
  s = s.replace(/†/g, '').trim();
  if (s === '-' || s === '*' || s === '−' || s === '－') return null;
  if (/^\(.*\)$/.test(s)) s = s.slice(1, -1).trim();
  if (s === '-' || s === '*' || s === '') return null;
  if (s === 'Tr' || s === 'TR' || s === 'tr') return '0';
  const n = Number(s);
  if (!Number.isFinite(n)) throw new Error(`unparseable amount: ${JSON.stringify(raw)}`);
  return expandExponent(String(n));
}

function expandExponent(str) {
  if (!/[eE]/.test(str)) return trimCanonicalDecimal(str);
  const m = str.match(/^([+-]?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
  if (!m) throw new Error(`bad numeric string: ${str}`);
  const sign = m[1] === '-' ? '-' : '';
  const digits = m[2] + (m[3] || '');
  const pointPos = m[2].length + parseInt(m[4], 10);
  return sign + formatDigits(digits, pointPos);
}

function trimCanonicalDecimal(str) {
  let s = str.trim();
  // Strip redundant leading zeros? Number() output already canonical.
  if (!/^[+-]?\d+(\.\d+)?$/.test(s)) throw new Error(`bad decimal: ${str}`);
  const neg = s.startsWith('-');
  if (neg || s.startsWith('+')) s = s.slice(1);
  const [ip, fp = ''] = s.split('.');
  const raw = ip + fp;
  const digits = raw.replace(/^0+(?=\d)/, '');
  const pointPos = ip.length - (raw.length - digits.length);
  const out = formatDigits(digits, pointPos);
  return (neg && out !== '0' ? '-' : '') + out;
}

function formatDigits(digits, pointPos) {
  let d = digits.replace(/^0+(?=\d)/, '');
  let pos = pointPos;
  if (d === '0') return '0';
  let ip, fp;
  if (pos <= 0) {
    ip = '0';
    fp = '0'.repeat(-pos) + d;
  } else if (pos >= d.length) {
    ip = d + '0'.repeat(pos - d.length);
    fp = '';
  } else {
    ip = d.slice(0, pos);
    fp = d.slice(pos);
  }
  ip = ip.replace(/^0+(?=\d)/, '');
  fp = fp.replace(/0+$/, '');
  return fp ? `${ip}.${fp}` : ip;
}

/**
 * Shift the decimal point of a canonical decimal string by `places`
 * (negative = divide by 10^|places|), exactly, without float rounding.
 */
function shiftDecimal(numStr, places) {
  let s = String(numStr).trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) throw new Error(`bad decimal: ${numStr}`);
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  const [ip, fp = ''] = s.split('.');
  let digits = ip + fp;
  let pointPos = ip.length + places;
  // strip leading zeros but keep pointPos consistent
  const lead = (digits.match(/^0+/) || [''])[0].length;
  if (lead > 0) {
    digits = digits.slice(lead) || '0';
    pointPos -= lead;
  }
  if (/^0*$/.test(digits)) return '0';
  const out = formatDigits(digits, pointPos);
  return (neg && out !== '0' ? '-' : '') + out;
}

function parseCsvText(text) {
  const src = text.replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell); cell = '';
    } else if (ch === '\r') {
      if (src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else if (ch === '\n') {
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row); }
  if (rows.length && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') rows.pop();
  return rows;
}

function readCsv(file) {
  return parseCsvText(fs.readFileSync(file, 'utf8'));
}

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function writeCsv(file, rows, { bom = false, eol = '\r\n' } = {}) {
  const text = rows.map((r) => r.map(csvCell).join(',')).join(eol) + eol;
  fs.writeFileSync(file, (bom ? '﻿' : '') + text, 'utf8');
}

let _zhVocab = null;
function loadZhVocab() {
  if (_zhVocab) return _zhVocab;
  const map = new Map();
  const files = ['USDA', 'AUSNUT', 'Ciqual', 'CoFID'].map((k) =>
    path.join(ROOT, 'repo-ref', `${k}_translation_food_nutrients_zh.csv`));
  for (const file of files) {
    const rows = readCsv(file);
    const h = rows[0];
    const iZh = h.indexOf('nutrient_name_zh');
    const iEn = h.indexOf('nutrient_name_en');
    const iU = h.indexOf('unit');
    const iUz = h.indexOf('unit_zh');
    if (iZh < 0 || iEn < 0 || iU < 0 || iUz < 0) throw new Error(`unexpected header in ${file}`);
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const key = `${r[iEn]}||${r[iU]}`;
      const val = { zh: r[iZh], unitZh: r[iUz] };
      const prev = map.get(key);
      if (prev && (prev.zh !== val.zh || prev.unitZh !== val.unitZh)) {
        throw new Error(`zh vocab conflict for ${key}: ${JSON.stringify(prev)} vs ${JSON.stringify(val)}`);
      }
      if (!map.has(key)) map.set(key, val);
    }
  }
  _zhVocab = map;
  return map;
}

module.exports = {
  ROOT, REPO, JP_DIR, SOURCE_DIR, BASE_DIR, MAPS_DIR, AUDIT_DIR,
  EXTRA_TABLES, EXCLUDED_TABLES,
  parseAmount, shiftDecimal,
  parseCsvText, readCsv, writeCsv, csvCell,
  loadZhVocab,
};
