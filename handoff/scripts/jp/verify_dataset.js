#!/usr/bin/env node
'use strict';
/**
 * Assertion-based validator for the JP dataset in repo/日本食品標準成分表（八訂）.
 * Exit 0 and print "OK" plus stats JSON on success; exit 1 with failures otherwise.
 */
const fs = require('fs');
const path = require('path');
const { Workbook } = require('../xlsx.js');
const {
  ROOT, JP_DIR, SOURCE_DIR, BASE_DIR, MAPS_DIR, AUDIT_DIR,
  EXTRA_TABLES, EXCLUDED_TABLES, readCsv,
} = require('./lib.js');

const errors = [];
function check(cond, msg) { if (!cond) errors.push(msg); }
function eq(actual, expected, msg) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    errors.push(`${msg}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

const F = {
  foods: path.join(JP_DIR, 'foods.csv'),
  fn: path.join(JP_DIR, 'food_nutrients.csv'),
  fz: path.join(JP_DIR, 'translation', 'foods_zh.csv'),
  fnz: path.join(JP_DIR, 'translation', 'food_nutrients_zh.csv'),
};
for (const [k, f] of Object.entries(F)) check(fs.existsSync(f), `missing ${k}: ${f}`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const foods = readCsv(F.foods);
const fn = readCsv(F.fn);
const fz = readCsv(F.fz);
const fnz = readCsv(F.fnz);

// --- headers ---
eq(foods[0], ['food_id', 'source_database', 'countries', 'name_language', 'food_name', 'food_category_id', 'nutrient_count', 'publication_date'], 'foods header');
eq(fn[0], ['food_id', 'nutrient_name', 'unit', 'amount_per_100g'], 'food_nutrients header');
eq(fz[0], ['food_id', 'food_name_zh', 'food_name_ja', 'quality_grade', 'note', 'source_database', 'countries', 'name_language', 'food_category_id', 'nutrient_count', 'publication_date'], 'foods_zh header');
eq(fnz[0], ['food_id', 'nutrient_name_zh', 'nutrient_name_en', 'unit', 'unit_zh', 'amount_per_100g'], 'food_nutrients_zh header');

// --- foods ---
const foodRows = foods.slice(1);
check(foodRows.length === 2538, `foods rows expected 2538, got ${foodRows.length}`);
const foodIds = foodRows.map((r) => r[0]);
check(new Set(foodIds).size === foodIds.length, 'foods food_id not unique');
check(foodRows.every((r) => r[5] === '' && r[7] === ''), 'food_category_id / publication_date must be empty');
check(foodRows.every((r) => r[1] === 'MEXT (Japan)' && r[2] === 'JP' && r[3] === 'ja'), 'fixed metadata columns changed');

// --- foods_zh ---
const fzRows = fz.slice(1);
check(fzRows.length === 2538, `foods_zh rows expected 2538, got ${fzRows.length}`);
eq(fzRows.map((r) => r[0]), foodIds, 'foods_zh food_id order vs foods.csv');
check(fzRows.every((r) => r[1] && r[1].trim()), 'empty food_name_zh');
const zhNameCounts = new Map();
for (const r of fzRows) zhNameCounts.set(r[1], (zhNameCounts.get(r[1]) || 0) + 1);
const dupNames = [...zhNameCounts].filter(([, n]) => n > 1);
check(dupNames.length === 0, `duplicate food_name_zh groups: ${dupNames.slice(0, 5).map(([k]) => k).join(' | ')}`);
check(fzRows.every((r) => ['Q1', 'Q2', 'Q3'].includes(r[3])), 'invalid quality_grade');

// --- food_nutrients & zh ---
const fnRows = fn.slice(1);
const fnzRows = fnz.slice(1);
check(fnRows.length === fnzRows.length, `food_nutrients rows ${fnRows.length} != food_nutrients_zh rows ${fnzRows.length}`);
const foodIdSet = new Set(foodIds);
const unitSet = new Set(['G', 'MG', 'UG', 'KCAL', 'kJ']);
const UNIT_ZH = { G: '克', MG: '毫克', UG: '微克', kJ: '千焦', KCAL: '千卡' };
const amountRe = /^(0|[1-9]\d*)(\.\d+)?$/;
const keySet = new Set();
const counts = new Map();
const nutrMap = new Map();
for (let i = 0; i < fnRows.length; i++) {
  const r = fnRows[i];
  const z = fnzRows[i] || [];
  const line = i + 2;
  if (!foodIdSet.has(r[0])) errors.push(`line ${line}: unknown food_id ${r[0]}`);
  if (!r[1] || !r[1].trim()) errors.push(`line ${line}: empty nutrient_name`);
  if (!unitSet.has(r[2])) errors.push(`line ${line}: bad unit ${r[2]}`);
  if (!amountRe.test(r[3])) errors.push(`line ${line}: bad amount ${JSON.stringify(r[3])}`);
  const key = `${r[0]}|${r[1]}|${r[2]}`;
  if (keySet.has(key)) errors.push(`duplicate key ${key}`);
  keySet.add(key);
  nutrMap.set(key, r[3]);
  counts.set(r[0], (counts.get(r[0]) || 0) + 1);
  if (z[0] !== r[0] || z[2] !== r[1] || z[3] !== r[2] || z[5] !== r[3]) {
    errors.push(`line ${line}: zh row misaligned with food_nutrients row`);
  }
  if (!z[1] || !z[1].trim()) errors.push(`line ${line}: empty nutrient_name_zh`);
  if (!z[4] || !z[4].trim()) errors.push(`line ${line}: empty unit_zh`);
  if (UNIT_ZH[r[2]] && z[4] !== UNIT_ZH[r[2]]) errors.push(`line ${line}: unit_zh ${JSON.stringify(z[4])} != ${UNIT_ZH[r[2]]} for unit ${r[2]}`);
}

// nutrient_count agreement
for (const r of foodRows) {
  if (String(counts.get(r[0]) || 0) !== r[6]) {
    errors.push(`foods.csv nutrient_count mismatch for ${r[0]}: ${r[6]} vs ${counts.get(r[0]) || 0}`);
  }
}
for (const r of fzRows) {
  if (String(counts.get(r[0]) || 0) !== r[9]) {
    errors.push(`foods_zh.csv nutrient_count mismatch for ${r[0]}: ${r[9]} vs ${counts.get(r[0]) || 0}`);
  }
}

// --- baseline preservation ---
const baseRows = readCsv(path.join(BASE_DIR, 'food_nutrients.csv')).slice(1);
for (const r of baseRows) {
  const key = `${r[0]}|${r[1]}|${r[2]}`;
  if (!nutrMap.has(key)) errors.push(`baseline row missing after join: ${key}`);
  else if (nutrMap.get(key) !== r[3]) errors.push(`baseline value changed for ${key}: ${r[3]} -> ${nutrMap.get(key)}`);
}
const baseFoods = readCsv(path.join(BASE_DIR, 'foods.csv')).slice(1);
for (let i = 0; i < baseFoods.length; i++) {
  const a = baseFoods[i].slice(); const b = foodRows[i].slice();
  a[6] = ''; b[6] = '';
  eq(b, a, `baseline foods row ${i + 2} changed`);
}

// --- anchors & helpers ---
const nutr = (fid, name, unit) => nutrMap.get(`${fid}|${name}|${unit}`);
function anchor(fid, name, unit, expected) {
  eq(nutr(fid, name, unit), expected, `anchor ${fid} ${name} ${unit}`);
}

// Task 2: 04 amino acids (392-MEXT-1001 = アマランサス 玄穀)
anchor('392-MEXT-1001', 'Isoleucine', 'G', '0.55');
anchor('392-MEXT-1001', 'Leucine', 'G', '0.82');
anchor('392-MEXT-1001', 'Lysine', 'G', '0.7');
anchor('392-MEXT-1001', 'Methionine', 'G', '0.21');
anchor('392-MEXT-1001', 'Cystine', 'G', '0.18');
anchor('392-MEXT-1001', 'Threonine', 'G', '0.52');
anchor('392-MEXT-1001', 'Tryptophan', 'G', '0.17');
anchor('392-MEXT-1001', 'Valine', 'G', '0.64');
anchor('392-MEXT-1001', 'Histidine', 'G', '0.36');
anchor('392-MEXT-1001', 'Arginine', 'G', '0.99');
anchor('392-MEXT-1001', 'Alanine', 'G', '0.75');
anchor('392-MEXT-1001', 'Amino acids, sulfur, total', 'G', '0.39');

// Task 3: 09 fatty acids (392-MEXT-1001 = アマランサス 玄穀)
anchor('392-MEXT-1001', 'Fatty acids, total saturated', 'G', '1.18');
anchor('392-MEXT-1001', 'Fatty acids, total monounsaturated', 'G', '1.48');
anchor('392-MEXT-1001', 'Fatty acids, total polyunsaturated', 'G', '2.1');
anchor('392-MEXT-1001', 'MUFA 18:1', 'G', '1.5');
anchor('392-MEXT-1001', 'PUFA 18:2 n-6 c,c', 'G', '2');
anchor('392-MEXT-1001', 'PUFA 18:3 n-3 c,c,c (ALA)', 'G', '0.036');
anchor('392-MEXT-1001', 'Fatty acids, total n-3 polyunsaturated', 'G', '0.04');

// Task 4: 13/14 carbohydrate & fibre (392-MEXT-1001 = アマランサス 玄穀)
anchor('392-MEXT-1001', 'Starch', 'G', '56.4');
anchor('392-MEXT-1001', 'Glucose', 'G', '0');
anchor('392-MEXT-1001', 'Fructose', 'G', '0');
anchor('392-MEXT-1001', 'Sucrose', 'G', '1.3');
anchor('392-MEXT-1001', 'Lactose', 'G', '0');
anchor('392-MEXT-1001', 'Trehalose', 'G', '0');
anchor('392-MEXT-1001', 'Fiber, soluble', 'G', '1.1');
anchor('392-MEXT-1001', 'Fiber, insoluble', 'G', '6.3');
anchor('392-MEXT-1001', 'Fiber, total dietary', 'G', '7.4');
// Task 4: 15 organic acids (392-MEXT-2068 = アメリカほどいも 塊根 生)
anchor('392-MEXT-2068', 'Oxalic acid', 'MG', '100');
anchor('392-MEXT-2068', 'Citric acid', 'MG', '300');
anchor('392-MEXT-2068', 'Malic acid', 'MG', '0');
// Final review fix: FIB-SDFP is the high-MW soluble fraction, not the HMWDF aggregate
anchor('392-MEXT-1006', 'Fiber, soluble, high molecular weight (AOAC 2011.25)', 'G', '4.3');
anchor('392-MEXT-1006', 'Total dietary fiber (AOAC 2011.25)', 'G', '12.2');
check(!fnRows.some((r) => r[1] === 'High Molecular Weight Dietary Fiber (HMWDF)'),
  'FIB-SDFP must not be emitted as the HMWDF aggregate');

// --- join stats & 04 mapping completeness / orphans ---
const statsFile = path.join(AUDIT_DIR, 'join_stats.json');
check(fs.existsSync(statsFile), 'missing join_stats.json');
if (fs.existsSync(statsFile)) {
  const stats = JSON.parse(fs.readFileSync(statsFile, 'utf8'));
  const t04 = stats.tables && stats.tables['04_amino'];
  check(!!t04, 'join_stats missing 04_amino');
  if (t04) {
    eq(t04.orphans, ['05038', '05039', '09048'], '04_amino orphans');
    check(t04.added_rows > 0, '04_amino added_rows must be > 0');
    check(t04.skipped_columns.includes('WATER') && t04.skipped_columns.includes('PROTCAA') && t04.skipped_columns.includes('PROT-'),
      '04_amino skipped duplicate columns');
  }
  const t09 = stats.tables && stats.tables['09_fatty'];
  if (t09) {
    check(t09.added_rows > 0, '09_fatty added_rows must be > 0');
    check(['WATER', 'FATNLEA', 'FAT-'].every((s) => t09.skipped_columns.includes(s)), '09_fatty skipped duplicate columns');
  }
  for (const [tid, skips] of [
    ['13_carb', ['WATER', 'CHOAVLM', 'CHOAVL']],
    ['14_fiber', ['WATER', 'FIBTG']],
    ['15_organic_acid', ['WATER', 'OA']],
  ]) {
    const t = stats.tables && stats.tables[tid];
    check(!!t, `join_stats missing ${tid}`);
    if (t) {
      check(t.added_rows > 0, `${tid} added_rows must be > 0`);
      check(skips.every((s) => t.skipped_columns.includes(s)), `${tid} skipped duplicate columns`);
    }
  }
  const t14 = stats.tables && stats.tables['14_fiber'];
  if (t14 && t14.skip_comparisons && t14.skip_comparisons.FIBTG) {
    const c = t14.skip_comparisons.FIBTG;
    eq([c.compared, c.same, c.different, c.aux_missing], [1451, 1267, 184, 106], '14 FIBTG vs main Fiber, total dietary comparison');
  }
  check(stats.final_foods === 2538, 'join_stats final_foods');
  check(stats.final_rows === fnRows.length, 'join_stats final_rows mismatch');
}
for (const fid of ['392-MEXT-5038', '392-MEXT-5039', '392-MEXT-9048']) check(!foodIdSet.has(fid), `orphan food_id leaked: ${fid}`);

function workbookIds(n) {
  const wb = new Workbook(path.join(SOURCE_DIR, `20260327-mxt_kagsei-mext-000029402_${n}.xlsx`));
  const rows = wb.readSheet('表全体');
  let idr = -1;
  for (let i = 0; i < Math.min(rows.length, 12); i++) {
    if ((rows[i] || []).some((c) => String(c || '').startsWith('成分識別子'))) { idr = i; break; }
  }
  if (idr < 0) throw new Error(`cannot find id row in ${n}`);
  const ids = [];
  const r = rows[idr] || [];
  for (let c = 4; c < r.length; c++) {
    const v = String(r[c] ?? '').trim();
    if (v) ids.push(v);
  }
  return { ids, rows, idr };
}
function mapRows(tableId) {
  const table = EXTRA_TABLES.find((t) => t.id === tableId);
  const file = path.join(MAPS_DIR, table.map);
  const rows = readCsv(file);
  const h = rows[0];
  return rows.slice(1).filter((r) => r.length > 1 && r.some((c) => c.trim() !== '')).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
const SKIP_BY_TABLE = {
  '04_amino': ['WATER', 'PROTCAA', 'PROT-'],
  '09_fatty': ['WATER', 'FATNLEA', 'FAT-'],
  '13_carb': ['WATER', 'CHOAVLM', 'CHOAVL'],
  '14_fiber': ['WATER', 'FIBTG'],
  '15_organic_acid': ['WATER', 'OA'],
};
for (const tableId of Object.keys(SKIP_BY_TABLE)) {
  const m = mapRows(tableId);
  const wb = workbookIds(tableId.slice(0, 2));
  eq(m.map((r) => r.source_id).sort(), wb.ids.slice().sort(), `${tableId} mapping source_id completeness`);
  for (const sid of SKIP_BY_TABLE[tableId]) {
    const row = m.find((r) => r.source_id === sid);
    check(!!row && row.conversion === 'skip' && row.target_name === '' && row.target_unit === '', `${tableId} ${sid} must be skip with empty target`);
  }
}

// --- excluded-table guard ---
const excludedIdSet = new Set();
for (const t of EXCLUDED_TABLES) for (const id of workbookIds(t.id).ids) excludedIdSet.add(id);
const nutrientNames = new Set(fnRows.map((r) => r[1]));
for (const id of excludedIdSet) {
  if (nutrientNames.has(id)) errors.push(`excluded nutrient id used as name: ${id}`);
}
for (const r of fnRows) {
  if (/mg\/g|%|mg \/g/i.test(r[2])) errors.push(`excluded unit leaked: ${r[2]}`);
}

// --- documentation synchronisation (Task 5) ---
{
  const N = fnRows.length, F = foodRows.length;
  const K = new Set(fnRows.map((r) => `${r[1]}||${r[2]}`)).size;
  const Nfmt = N.toLocaleString('en-US');
  const Ffmt = F.toLocaleString('en-US');
  const readme = fs.readFileSync(path.join(ROOT, 'repo', 'README.md'), 'utf8');
  const sourceDoc = fs.readFileSync(path.join(JP_DIR, 'SOURCE.md'), 'utf8');
  const dd = fs.readFileSync(path.join(ROOT, 'repo', 'DATA_DICTIONARY.md'), 'utf8');
  const qaFile = path.join(JP_DIR, 'translation', 'audit', 'qa_report.md');
  const qa = fs.existsSync(qaFile) ? fs.readFileSync(qaFile, 'utf8') : '';
  check(readme.includes(Nfmt), `README.md missing final nutrient row count ${Nfmt}`);
  check(readme.includes(Ffmt), `README.md missing food count ${Ffmt}`);
  check(sourceDoc.includes(Nfmt), `SOURCE.md missing final nutrient row count ${Nfmt}`);
  check(sourceDoc.includes(Ffmt), `SOURCE.md missing food count ${Ffmt}`);
  check(sourceDoc.includes(String(K)), `SOURCE.md missing distinct nutrient pair count ${K}`);
  check(sourceDoc.includes('Included component tables'), 'SOURCE.md missing included component-table section');
  check(sourceDoc.includes('Not included'), 'SOURCE.md missing excluded component-table section');
  check(dd.includes('amino-acid, fatty-acid and carbohydrate component tables are joined'),
    'DATA_DICTIONARY.md missing component-table joined note');
  check(qa.includes('## 9'), 'qa_report.md missing section 9');
  for (const s of ['04_amino', '09_fatty', '13_carb', '14_fiber', '15_organic_acid', '44,186', '80,703', '7,737', '3,427', '1,446',
    '05038', '05039', '09048', 'FIBTG', '05–07', '10–11']) {
    check(qa.includes(s), `qa_report.md section 9 missing ${s}`);
  }
}

// --- result ---
if (errors.length) {
  console.error('FAIL');
  console.error(errors.slice(0, 50).join('\n'));
  if (errors.length > 50) console.error(`... and ${errors.length - 50} more`);
  process.exit(1);
}
const countVals = [...counts.values()];
console.log('OK');
console.log(JSON.stringify({
  foods: foodRows.length,
  food_nutrients: fnRows.length,
  pairs: new Set(fnRows.map((r) => `${r[1]}||${r[2]}`)).size,
  nutrient_count: { min: Math.min(...countVals), max: Math.max(...countVals) },
}));
