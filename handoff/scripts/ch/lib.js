#!/usr/bin/env node
'use strict';
/**
 * Shared helpers for the CH (FSVO Swiss Food Composition Database 7.1) build/verify pipeline.
 * Dependency-free (Node >= 20).
 */
const path = require('path');
const jp = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const REPO = path.join(ROOT, 'repo');
const CH_DIR = path.join(REPO, 'SwissFoodCompositionDatabase（7.1）');
const SOURCE_DIR = path.join(ROOT, 'sources', 'CH');
const XLSX = path.join(SOURCE_DIR, 'Swiss_food_composition_database.xlsx');
const MAPS_DIR = path.join(__dirname, 'maps');
const AUDIT_DIR = path.join(CH_DIR, 'translation', 'audit');

const SOURCE_DB = 'FSVO (Switzerland)';
const PUBLICATION_DATE = '2026-07-01';
const EXPECTED_FOODS = 1246;
const EXPECTED_PAIRS = 45;

// Target units use the project-wide FIHD vocabulary (note: energy kJ is lowercase).
const UNIT_ZH = { kJ: '千焦', KCAL: '千卡', G: '克', MG: '毫克', UG: '微克' };
// Workbook header unit suffix (note: U+00B5 MICRO SIGN) -> target unit.
const SOURCE_UNIT_TO_TARGET = { kJ: 'kJ', kcal: 'KCAL', g: 'G', mg: 'MG', 'µg': 'UG' };
const MAPPING_HEADER = [
  'source_col', 'source_header', 'source_unit', 'target_name', 'target_unit',
  'zh_name', 'unit_zh', 'conversion', 'status', 'note',
];
const EXPECTED_STATUS_COUNTS = { shared: 39, jp: 4, ch_new: 2 };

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
 * Normalise a Swiss workbook cell to a canonical decimal string.
 * Returns null for missing markers ('n.d.', '-', blank).
 * Rules: 'tr.' (trace) and '<x' (below limit of detection) -> '0';
 * plain numbers and scientific notation -> exact decimal, with Excel float
 * noise canonicalised (e.g. 74.099999999999994 -> 74.1);
 * any other text throws.
 */
function parseAmount(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).replace(/[\u00a0\u3000]/g, ' ').trim();
  if (!s) return null;
  if (s === '-' || s.toLowerCase() === 'n.d.') return null;
  if (/^tr\.?$/i.test(s)) return '0';
  if (s.startsWith('<')) {
    if (!/^<\d+(\.\d+)?$/.test(s)) throw new Error(`unparseable amount: ${JSON.stringify(raw)}`);
    return '0';
  }
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) {
    throw new Error(`unparseable amount: ${JSON.stringify(raw)}`);
  }
  const n = Number(s);
  if (!Number.isFinite(n)) throw new Error(`unparseable amount: ${JSON.stringify(raw)}`);
  return expandExponent(String(n));
}

let _nutrients = null;
function loadChNutrients() {
  if (_nutrients) return _nutrients;
  const rows = jp.readCsv(path.join(MAPS_DIR, 'ch_nutrients.csv'));
  if (JSON.stringify(rows[0]) !== JSON.stringify(MAPPING_HEADER)) {
    throw new Error('ch_nutrients.csv header mismatch');
  }
  const maps = rows.slice(1).map((r, i) => {
    if (r.length !== MAPPING_HEADER.length) {
      throw new Error(`mapping row ${i + 2}: expected ${MAPPING_HEADER.length} columns, got ${r.length}`);
    }
    const o = {};
    MAPPING_HEADER.forEach((h, j) => { o[h] = r[j]; });
    o.source_col = Number(o.source_col);
    return o;
  });
  if (maps.length !== EXPECTED_PAIRS) throw new Error(`mapping rows ${maps.length} != ${EXPECTED_PAIRS}`);
  maps.sort((a, b) => a.source_col - b.source_col);
  const statusCounts = {};
  for (let i = 0; i < maps.length; i++) {
    const m = maps[i];
    if (!Number.isInteger(m.source_col) || m.source_col !== 8 + 3 * i) {
      throw new Error(`mapping source_col not contiguous at 8..140 step 3: got ${m.source_col} at index ${i}`);
    }
    if (!m.source_header || !m.source_header.trim()) throw new Error(`empty source_header col ${m.source_col}`);
    if (!(m.source_unit in SOURCE_UNIT_TO_TARGET)) throw new Error(`bad source_unit ${JSON.stringify(m.source_unit)} col ${m.source_col}`);
    if (!(m.target_unit in UNIT_ZH)) throw new Error(`bad target_unit ${JSON.stringify(m.target_unit)} col ${m.source_col}`);
    if (SOURCE_UNIT_TO_TARGET[m.source_unit] !== m.target_unit) {
      throw new Error(`source_unit -> target_unit mismatch col ${m.source_col}: ${m.source_unit} -> ${m.target_unit}`);
    }
    if (!m.source_header.endsWith(`(${m.source_unit})`)) {
      throw new Error(`source_header unit suffix mismatch col ${m.source_col}: ${m.source_header} vs ${m.source_unit}`);
    }
    if (m.conversion !== 'identity') throw new Error(`bad conversion col ${m.source_col}: ${m.conversion}`);
    if (!(m.status in EXPECTED_STATUS_COUNTS)) throw new Error(`bad status col ${m.source_col}: ${m.status}`);
    if (!m.target_name || !m.target_name.trim()) throw new Error(`empty target_name col ${m.source_col}`);
    if (!m.zh_name || !m.zh_name.trim()) throw new Error(`empty zh_name col ${m.source_col}`);
    if (!m.unit_zh || !m.unit_zh.trim()) throw new Error(`empty unit_zh col ${m.source_col}`);
    if (m.unit_zh !== UNIT_ZH[m.target_unit]) throw new Error(`unit_zh mismatch col ${m.source_col}: ${m.unit_zh} != ${UNIT_ZH[m.target_unit]}`);
    statusCounts[m.status] = (statusCounts[m.status] || 0) + 1;
  }
  for (const [status, expected] of Object.entries(EXPECTED_STATUS_COUNTS)) {
    if ((statusCounts[status] || 0) !== expected) {
      throw new Error(`mapping status ${status} count ${statusCounts[status] || 0} != ${expected}`);
    }
  }
  const pairs = new Set(maps.map((m) => `${m.target_name}||${m.target_unit}`));
  if (pairs.size !== EXPECTED_PAIRS) throw new Error(`duplicate target pairs in mapping: ${pairs.size}/${EXPECTED_PAIRS}`);
  _nutrients = maps;
  return maps;
}

module.exports = {
  ROOT, REPO, CH_DIR, SOURCE_DIR, XLSX, MAPS_DIR, AUDIT_DIR,
  SOURCE_DB, PUBLICATION_DATE, EXPECTED_FOODS, EXPECTED_PAIRS,
  UNIT_ZH, SOURCE_UNIT_TO_TARGET, MAPPING_HEADER, EXPECTED_STATUS_COUNTS,
  parseAmount, expandExponent, trimCanonicalDecimal, formatDigits,
  parseCsvText: jp.parseCsvText, readCsv: jp.readCsv, writeCsv: jp.writeCsv, csvCell: jp.csvCell,
  loadChNutrients,
};
