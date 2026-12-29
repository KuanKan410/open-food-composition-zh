#!/usr/bin/env node
'use strict';
/**
 * Shared helpers for the CA (Canadian Nutrient File 2026) build/verify pipeline.
 * Dependency-free (Node >= 20).
 */
const path = require('path');
const jp = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const REPO = path.join(ROOT, 'repo');
const CA_DIR = path.join(REPO, 'CanadianNutrientFile（2026）');
const SOURCE_DIR = path.join(ROOT, 'sources', 'CA');
const SNAPSHOT_DIR = path.join(SOURCE_DIR, 'cnf_2026');
const MAPS_DIR = path.join(__dirname, 'maps');
const AUDIT_DIR = path.join(CA_DIR, 'translation', 'audit');

const SOURCE_DB = 'CNF (Canada)';
const DATASET_CODE = 'CNF';
const ISO = '124';
const PRIMARY_NAME = 'food_name_en';
// Official Open Canada metadata `date_published` (see _open_canada_dataset.json).
const PUBLICATION_DATE = '2026-05-14';
const TOTAL_FOODS = 5993;
const EXPECTED_NUTRIENT_ROWS = 565409;
const EXPECTED_PAIRS = 172;
const EXPECTED_MAPPING_ROWS = 172;
const EXCLUDED_ZERO_ROW_CODES = ['329'];

const UNIT_ZH = { kJ: '千焦', KCAL: '千卡', G: '克', MG: '毫克', UG: '微克', IU: '国际单位' };
const SOURCE_UNIT_TO_TARGET = {
  Gram: 'G',
  kilocalorie: 'KCAL',
  kilojoule: 'kJ',
  Milligram: 'MG',
  Microgram: 'UG',
  'International Unit': 'IU',
  'Niacin Equivalents': 'MG',
};
const MAPPING_HEADER = [
  'source_col_or_key', 'source_name', 'source_unit', 'target_name', 'target_unit',
  'zh_name', 'unit_zh', 'conversion', 'status', 'note',
];
const EXPECTED_STATUS_COUNTS = { shared: 150, cnf_new: 22 };

function fail(msg) { throw new Error(msg); }

function inc(obj, key) { obj[key] = (obj[key] || 0) + 1; }

function sortKeys(obj) {
  const out = {};
  for (const k of Object.keys(obj).sort()) out[k] = obj[k];
  return out;
}

function countStats(counts) {
  const sorted = [...counts].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const mean = Number((counts.reduce((a, b) => a + b, 0) / counts.length).toFixed(2));
  return { min, max, mean };
}

/**
 * Canonicalise a numeric string to an exact plain decimal:
 * no exponent, no leading zeros, no trailing fractional zeros, -0 -> 0.
 */
function canonicalDecimal(raw) {
  const s = String(raw).trim();
  const m = s.match(/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/);
  if (!m) throw new Error(`bad numeric string: ${JSON.stringify(raw)}`);
  const neg = m[1] === '-';
  const intPart = m[2] || '';
  const fracPart = m[3] !== undefined ? m[3] : (m[4] || '');
  const exp = m[5] ? parseInt(m[5], 10) : 0;
  const rawDigits = intPart + fracPart;
  let digits = rawDigits.replace(/^0+/, '');
  if (!digits) return '0';
  let pointPos = intPart.length + exp - (rawDigits.length - digits.length);
  let ip, fp;
  if (pointPos <= 0) {
    ip = '0';
    fp = '0'.repeat(-pointPos) + digits;
  } else if (pointPos >= digits.length) {
    ip = digits + '0'.repeat(pointPos - digits.length);
    fp = '';
  } else {
    ip = digits.slice(0, pointPos);
    fp = digits.slice(pointPos);
  }
  ip = ip.replace(/^0+(?=\d)/, '') || '0';
  fp = fp.replace(/0+$/, '');
  const out = fp ? `${ip}.${fp}` : ip;
  return neg && out !== '0' ? `-${out}` : out;
}

/**
 * Normalise a CNF Nutrient_Amount cell to a canonical decimal string.
 * Returns null for blank / missing markers (none occur in the 2026 snapshot,
 * but the parser is explicit for defensive verification).
 * Any non-numeric marker throws rather than silently becoming zero or a row.
 */
function parseAmount(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).replace(/[\u00a0\u3000]/g, ' ').trim();
  if (!s) return null;
  if (/^(?:-|\.|n\.d\.|N\/A|NA|null)$/i.test(s)) return null;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) {
    throw new Error(`unparseable amount: ${JSON.stringify(raw)}`);
  }
  return canonicalDecimal(s);
}

let _nutrients = null;
function loadCaNutrients() {
  if (_nutrients) return _nutrients;
  const mapPath = path.join(MAPS_DIR, 'ca_nutrients.csv');
  const rows = jp.readCsv(mapPath);
  if (JSON.stringify(rows[0]) !== JSON.stringify(MAPPING_HEADER)) {
    fail('ca_nutrients.csv header mismatch');
  }
  const maps = rows.slice(1).map((r, i) => {
    if (r.length !== MAPPING_HEADER.length) {
      fail(`mapping row ${i + 2}: expected ${MAPPING_HEADER.length} columns, got ${r.length}`);
    }
    const o = {};
    MAPPING_HEADER.forEach((h, j) => { o[h] = r[j]; });
    return o;
  });
  if (maps.length !== EXPECTED_MAPPING_ROWS) fail(`mapping rows ${maps.length} != ${EXPECTED_MAPPING_ROWS}`);
  const seenKeys = new Set();
  const seenPairs = new Set();
  const statusCounts = {};
  for (let i = 0; i < maps.length; i++) {
    const m = maps[i];
    if (!/^\d+$/.test(m.source_col_or_key)) fail(`mapping row ${i + 2}: bad nutrient code ${JSON.stringify(m.source_col_or_key)}`);
    if (seenKeys.has(m.source_col_or_key)) fail(`mapping duplicate nutrient code ${m.source_col_or_key}`);
    seenKeys.add(m.source_col_or_key);
    if (!m.source_name || !m.source_name.trim()) fail(`mapping ${m.source_col_or_key}: empty source_name`);
    if (!(m.source_unit in SOURCE_UNIT_TO_TARGET)) fail(`mapping ${m.source_col_or_key}: bad source_unit ${JSON.stringify(m.source_unit)}`);
    if (!(m.target_unit in UNIT_ZH)) fail(`mapping ${m.source_col_or_key}: bad target_unit ${JSON.stringify(m.target_unit)}`);
    if (SOURCE_UNIT_TO_TARGET[m.source_unit] !== m.target_unit) {
      fail(`mapping ${m.source_col_or_key}: source_unit -> target_unit mismatch ${m.source_unit} -> ${m.target_unit}`);
    }
    if (m.conversion !== 'identity') fail(`mapping ${m.source_col_or_key}: unsupported conversion ${JSON.stringify(m.conversion)}`);
    if (!(m.status in EXPECTED_STATUS_COUNTS)) fail(`mapping ${m.source_col_or_key}: bad status ${JSON.stringify(m.status)}`);
    statusCounts[m.status] = (statusCounts[m.status] || 0) + 1;
    if (!m.target_name || !m.target_name.trim()) fail(`mapping ${m.source_col_or_key}: empty target_name`);
    if (!m.zh_name || !m.zh_name.trim()) fail(`mapping ${m.source_col_or_key}: empty zh_name`);
    if (!m.unit_zh || !m.unit_zh.trim()) fail(`mapping ${m.source_col_or_key}: empty unit_zh`);
    if (m.unit_zh !== UNIT_ZH[m.target_unit]) {
      fail(`mapping ${m.source_col_or_key}: unit_zh mismatch ${JSON.stringify(m.unit_zh)} != ${JSON.stringify(UNIT_ZH[m.target_unit])}`);
    }
    const pair = `${m.target_name}||${m.target_unit}`;
    if (seenPairs.has(pair)) fail(`mapping duplicate target pair ${pair}`);
    seenPairs.add(pair);
  }
  for (const [status, expected] of Object.entries(EXPECTED_STATUS_COUNTS)) {
    if ((statusCounts[status] || 0) !== expected) {
      fail(`mapping status ${status} count ${statusCounts[status] || 0} != ${expected}`);
    }
  }
  if (seenPairs.size !== EXPECTED_PAIRS) fail(`mapping distinct target pairs ${seenPairs.size} != ${EXPECTED_PAIRS}`);

  // Cross-check mapping keys/names/units against the source Nutrient_Name.csv.
  const nnRows = jp.readCsv(path.join(SNAPSHOT_DIR, 'Nutrient_Name.csv'));
  if (nnRows[0][0] !== 'Nutrient_Code' || nnRows[0][2] !== 'Nutrient_Unit' || nnRows[0][3] !== 'Nutrient_Name_EN') {
    fail('Nutrient_Name.csv unexpected header');
  }
  const defs = new Map();
  for (const r of nnRows.slice(1)) {
    if (defs.has(r[0])) fail(`Nutrient_Name.csv duplicate code ${r[0]}`);
    defs.set(r[0], { code: r[0], unit: r[2], name: r[3] });
  }
  for (const m of maps) {
    const d = defs.get(m.source_col_or_key);
    if (!d) fail(`mapping code ${m.source_col_or_key} missing from Nutrient_Name.csv`);
    if (d.name !== m.source_name) fail(`mapping ${m.source_col_or_key}: source_name ${JSON.stringify(m.source_name)} != ${JSON.stringify(d.name)}`);
    if (d.unit !== m.source_unit) fail(`mapping ${m.source_col_or_key}: source_unit ${JSON.stringify(m.source_unit)} != ${JSON.stringify(d.unit)}`);
  }
  const activeDefs = [...defs.keys()].filter((c) => !EXCLUDED_ZERO_ROW_CODES.includes(c));
  if (activeDefs.length !== maps.length) fail(`active source nutrients ${activeDefs.length} != mapping ${maps.length}`);
  for (const c of activeDefs) if (!seenKeys.has(c)) fail(`active source nutrient ${c} has no mapping row`);

  _nutrients = maps;
  return maps;
}

module.exports = {
  ROOT, REPO, CA_DIR, SOURCE_DIR, SNAPSHOT_DIR, MAPS_DIR, AUDIT_DIR,
  SOURCE_DB, DATASET_CODE, ISO, PRIMARY_NAME, PUBLICATION_DATE,
  TOTAL_FOODS, EXPECTED_NUTRIENT_ROWS, EXPECTED_PAIRS, EXPECTED_MAPPING_ROWS,
  EXCLUDED_ZERO_ROW_CODES, UNIT_ZH, SOURCE_UNIT_TO_TARGET, MAPPING_HEADER,
  EXPECTED_STATUS_COUNTS,
  parseAmount, canonicalDecimal, inc, sortKeys, countStats, fail,
  parseCsvText: jp.parseCsvText, readCsv: jp.readCsv, writeCsv: jp.writeCsv, csvCell: jp.csvCell,
  loadCaNutrients,
};
