#!/usr/bin/env node
'use strict';
/**
 * Assertion-based validator for the CH dataset (FSVO Swiss Food Composition Database 7.1)
 * in repo/SwissFoodCompositionDatabase（7.1）.
 * Reads only final files (independent of build_dataset.js).
 * Exit 0 and print "OK" + stats JSON on success; exit 1 with failures otherwise.
 */
const fs = require('fs');
const path = require('path');
const { REPO, CH_DIR, MAPS_DIR, readCsv } = require('./lib.js');

const errors = [];
let errorCount = 0;
const MAX_RECORDED_ERRORS = 200;
function check(cond, msg) {
  if (!cond) {
    errorCount++;
    if (errors.length < MAX_RECORDED_ERRORS) errors.push(msg);
  }
}
function eq(actual, expected, msg) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    check(false, `${msg}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

const F = {
  foods: path.join(CH_DIR, 'foods.csv'),
  fn: path.join(CH_DIR, 'food_nutrients.csv'),
  fz: path.join(CH_DIR, 'translation', 'foods_zh.csv'),
  fnz: path.join(CH_DIR, 'translation', 'food_nutrients_zh.csv'),
  map: path.join(MAPS_DIR, 'ch_nutrients.csv'),
  registry: path.join(REPO, 'dataset_registry.csv'),
};
for (const [k, f] of Object.entries(F)) check(fs.existsSync(f), `missing ${k}: ${f}`);
if (errorCount) {
  console.error(`FAILED: ${errorCount} error(s)`);
  console.error(errors.join('\n'));
  process.exit(1);
}

const foods = readCsv(F.foods);
const fn = readCsv(F.fn);
const fz = readCsv(F.fz);
const fnz = readCsv(F.fnz);
const mapRows = readCsv(F.map);
const regRows = readCsv(F.registry);

// --- headers ---
eq(foods[0], ['food_id', 'source_database', 'countries', 'name_language', 'food_name', 'food_category_id', 'nutrient_count', 'publication_date'], 'foods header');
eq(fn[0], ['food_id', 'nutrient_name', 'unit', 'amount_per_100g'], 'food_nutrients header');
eq(fz[0], ['food_id', 'food_name_zh', 'food_name_en', 'quality_grade', 'note', 'source_database', 'countries', 'name_language', 'food_category_id', 'nutrient_count', 'publication_date'], 'foods_zh header');
eq(fnz[0], ['food_id', 'nutrient_name_zh', 'nutrient_name_en', 'unit', 'unit_zh', 'amount_per_100g'], 'food_nutrients_zh header');
eq(mapRows[0], ['source_col', 'source_header', 'source_unit', 'target_name', 'target_unit', 'zh_name', 'unit_zh', 'conversion', 'status', 'note'], 'ch_nutrients header');
eq(regRows[0], ['dataset_code', 'iso_numeric', 'source_database', 'official_name', 'official_url', 'code_basis', 'status'], 'dataset_registry header');

// --- encodings / line endings ---
function checkEncoding(file, { bom, label }) {
  const buf = fs.readFileSync(file);
  const hasBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
  const text = buf.toString('utf8');
  check(hasBom === bom, `${label}: BOM expected ${bom}, got ${hasBom}`);
  check(text.includes('\r\n'), `${label}: no CRLF`);
  check(!text.replace(/\r\n/g, '').includes('\n'), `${label}: lone LF found`);
  check(!/\r(?!\n)/.test(text), `${label}: lone CR found`);
}
checkEncoding(F.foods, { bom: false, label: 'foods.csv' });
checkEncoding(F.fn, { bom: false, label: 'food_nutrients.csv' });
checkEncoding(F.fz, { bom: true, label: 'foods_zh.csv' });
checkEncoding(F.fnz, { bom: true, label: 'food_nutrients_zh.csv' });

// --- mapping (ch_nutrients.csv) ---
const EXPECTED_SOURCE_TO_TARGET = { kJ: 'kJ', kcal: 'KCAL', g: 'G', mg: 'MG', 'µg': 'UG' };
const UNIT_ZH = { kJ: '千焦', KCAL: '千卡', G: '克', MG: '毫克', UG: '微克' };
const maps = mapRows.slice(1).map((r) => ({
  source_col: Number(r[0]),
  source_header: r[1],
  source_unit: r[2],
  target_name: r[3],
  target_unit: r[4],
  zh_name: r[5],
  unit_zh: r[6],
  conversion: r[7],
  status: r[8],
  note: r[9],
  width: r.length,
}));
check(maps.length === 45, `mapping rows ${maps.length} != 45`);
const mapStatusCounts = { shared: 0, jp: 0, ch_new: 0 };
for (let i = 0; i < maps.length; i++) {
  const m = maps[i];
  check(m.width === 10, `mapping row ${i + 2}: expected 10 columns, got ${m.width}`);
  check(m.source_col === 8 + 3 * i, `mapping source_col expected ${8 + 3 * i}, got ${m.source_col}`);
  check(!!m.source_header && m.source_header.trim().length > 0, `mapping col ${m.source_col}: empty source_header`);
  check(Object.prototype.hasOwnProperty.call(EXPECTED_SOURCE_TO_TARGET, m.source_unit), `mapping col ${m.source_col}: bad source_unit ${JSON.stringify(m.source_unit)}`);
  check(Object.prototype.hasOwnProperty.call(UNIT_ZH, m.target_unit), `mapping col ${m.source_col}: bad target_unit ${JSON.stringify(m.target_unit)}`);
  check(EXPECTED_SOURCE_TO_TARGET[m.source_unit] === m.target_unit, `mapping col ${m.source_col}: ${m.source_unit} -> ${m.target_unit}`);
  check(typeof m.source_header === 'string' && m.source_header.endsWith(`(${m.source_unit})`), `mapping col ${m.source_col}: source_header unit suffix mismatch`);
  check(m.conversion === 'identity', `mapping col ${m.source_col}: bad conversion ${JSON.stringify(m.conversion)}`);
  check(Object.prototype.hasOwnProperty.call(mapStatusCounts, m.status), `mapping col ${m.source_col}: bad status ${JSON.stringify(m.status)}`);
  if (Object.prototype.hasOwnProperty.call(mapStatusCounts, m.status)) mapStatusCounts[m.status]++;
  check(!!m.target_name && m.target_name.trim().length > 0, `mapping col ${m.source_col}: empty target_name`);
  check(!!m.zh_name && m.zh_name.trim().length > 0, `mapping col ${m.source_col}: empty zh_name`);
  check(!!m.unit_zh && m.unit_zh.trim().length > 0, `mapping col ${m.source_col}: empty unit_zh`);
  check(m.unit_zh === UNIT_ZH[m.target_unit], `mapping col ${m.source_col}: unit_zh ${JSON.stringify(m.unit_zh)} != ${JSON.stringify(UNIT_ZH[m.target_unit])}`);
}
check(mapStatusCounts.shared === 39, `mapping status shared ${mapStatusCounts.shared} != 39`);
check(mapStatusCounts.jp === 4, `mapping status jp ${mapStatusCounts.jp} != 4`);
check(mapStatusCounts.ch_new === 2, `mapping status ch_new ${mapStatusCounts.ch_new} != 2`);
const mapPairs = maps.map((m) => `${m.target_name}||${m.target_unit}`);
check(new Set(mapPairs).size === 45, `mapping duplicate target pairs: ${new Set(mapPairs).size}`);
check(new Set(maps.map((m) => m.source_header)).size === 45, 'mapping duplicate source_header values');
const mapPairSet = new Set(mapPairs);
const mapByPair = new Map(maps.map((m) => [`${m.target_name}||${m.target_unit}`, m]));
const mapOrder = new Map(maps.map((m) => [`${m.target_name}||${m.target_unit}`, m.source_col]));
const chNewPairs = maps.filter((m) => m.status === 'ch_new').map((m) => `${m.target_name}||${m.target_unit}`).sort();
eq(chNewPairs, ['Chloride||MG', 'Vitamin A, RE||UG'], 'mapping ch_new pairs');

// --- foods.csv ---
const foodRows = foods.slice(1);
check(foodRows.length === 1246, `foods rows expected 1246, got ${foodRows.length}`);
check(foodRows.every((r) => r.length === 8), 'foods rows must have 8 columns');
const foodIds = foodRows.map((r) => r[0]);
check(new Set(foodIds).size === foodIds.length, 'foods food_id not unique');
for (const id of foodIds) check(/^756-FSVO-(G|B)\d+$/.test(id), `bad food_id ${JSON.stringify(id)}`);
check(foodIds[0] === '756-FSVO-G10533', `foods first food_id ${foodIds[0]} != 756-FSVO-G10533`);
check(foodIds[1] === '756-FSVO-G10536', `foods second food_id ${foodIds[1]} != 756-FSVO-G10536`);
check(foodIds[1216] === '756-FSVO-B1253', `foods Branded first food_id ${foodIds[1216]} != 756-FSVO-B1253`);
check(foodIds.slice(0, 1216).every((id) => /^756-FSVO-G\d+$/.test(id)), 'foods first 1216 rows must be Generic G IDs');
check(foodIds.slice(1216).every((id) => /^756-FSVO-B\d+$/.test(id)), 'foods last 30 rows must be Branded B IDs');
check(foodRows.every((r) => r[1] === 'FSVO (Switzerland)' && r[2] === 'CH' && r[3] === 'en'), 'foods fixed metadata columns changed');
check(foodRows.every((r) => r[5] === ''), 'foods food_category_id must be empty');
check(foodRows.every((r) => r[7] === '2026-07-01'), 'foods publication_date must be 2026-07-01');
check(foodRows.every((r) => typeof r[4] === 'string' && r[4].trim().length > 0), 'foods empty food_name');
check(foodRows.every((r) => /^\d+$/.test(r[6])), 'foods non-integer nutrient_count');

// --- registry consistency and cross-library conflicts ---
const fsvoRows = regRows.slice(1).filter((r) => r[0] === 'FSVO');
check(fsvoRows.length === 1, `dataset_registry FSVO rows ${fsvoRows.length} != 1`);
if (fsvoRows.length === 1) {
  const r = fsvoRows[0];
  check(r[1] === '756', `dataset_registry FSVO iso_numeric expected 756, got ${JSON.stringify(r[1])}`);
  check(r[2] === 'FSVO (Switzerland)', `dataset_registry FSVO source_database expected FSVO (Switzerland), got ${JSON.stringify(r[2])}`);
  check(r[6] === 'active', `dataset_registry FSVO status expected active, got ${JSON.stringify(r[6])}`);
}
check(regRows.slice(1).filter((r) => r[1] === '756').length === 1, 'dataset_registry iso_numeric 756 must appear in exactly one row');
check(foodIds.every((id) => id.startsWith('756-FSVO-')), 'food_id prefix inconsistent with registry iso_numeric/dataset_code 756/FSVO');
const ourIds = new Set(foodIds);
const targetDir = path.basename(CH_DIR);
const conflicts = [];
for (const ent of fs.readdirSync(REPO, { withFileTypes: true })) {
  if (!ent.isDirectory() || ent.name === targetDir) continue;
  const f = path.join(REPO, ent.name, 'foods.csv');
  if (!fs.existsSync(f)) continue;
  const rows = readCsv(f);
  const iId = rows[0] ? rows[0].indexOf('food_id') : -1;
  if (iId < 0) continue;
  for (const r of rows.slice(1)) if (ourIds.has(r[iId])) conflicts.push(`${ent.name}:${r[iId]}`);
}
check(conflicts.length === 0, `food_id conflicts with existing libraries: ${conflicts.slice(0, 10).join(', ')}`);

// --- food_nutrients.csv ---
const fnRows = fn.slice(1);
check(fnRows.length === 54603, `food_nutrients rows expected 54603, got ${fnRows.length}`);
check(fnRows.every((r) => r.length === 4), 'food_nutrients rows must have 4 columns');
const fnPairs = new Set(fnRows.map((r) => `${r[1]}||${r[2]}`));
check(fnPairs.size === 45, `food_nutrients distinct pairs expected 45, got ${fnPairs.size}`);
for (const p of fnPairs) check(mapPairSet.has(p), `food_nutrients pair not in mapping: ${p}`);
for (const p of mapPairSet) check(fnPairs.has(p), `mapping pair absent from food_nutrients: ${p}`);
const ALLOWED_UNITS = new Set(['kJ', 'KCAL', 'G', 'MG', 'UG']);
const fnKeys = new Set();
const foodIdSet = new Set(foodIds);
const foodOrder = new Map(foodIds.map((id, i) => [id, i]));
const counts = new Map(foodIds.map((id) => [id, 0]));
let lastOrder = -1;
let lastCol = -1;
let lastFood = null;
for (let idx = 0; idx < fnRows.length; idx++) {
  const r = fnRows[idx];
  const [fid, name, unit, amt] = r;
  const where = `row ${idx + 2} (${fid} ${name} ${unit})`;
  check(foodIdSet.has(fid), `food_nutrients unknown food_id ${fid}`);
  check(ALLOWED_UNITS.has(unit), `bad unit ${JSON.stringify(unit)} for ${fid} ${name}`);
  const pair = `${name}||${unit}`;
  check(mapPairSet.has(pair), `food_nutrients pair not in mapping: ${pair}`);
  check(typeof amt === 'string' && /^(0|[1-9]\d*)(\.\d+)?$/.test(amt), `non-canonical amount ${JSON.stringify(amt)} for ${fid} ${name}`);
  check(!r.some((v) => /^(n\.d\.|tr\.)$/i.test(v) || v.includes('<')), `food_nutrients marker leakage at ${where}`);
  const key = `${fid}|${name}|${unit}`;
  check(!fnKeys.has(key), `duplicate (food_id,nutrient_name,unit): ${key}`);
  fnKeys.add(key);
  counts.set(fid, (counts.get(fid) || 0) + 1);
  const ord = foodOrder.get(fid);
  const col = mapOrder.get(pair);
  if (ord !== undefined && col !== undefined) {
    check(ord >= lastOrder, `food_nutrients food order not monotonic at ${fid}`);
    if (fid === lastFood) check(col > lastCol, `food_nutrients col order not monotonic at ${fid} ${name}`);
    else lastCol = -1;
    check(col > lastCol, `food_nutrients col order wrong at ${fid} ${name}`);
    lastCol = col;
    lastOrder = ord;
    lastFood = fid;
  }
}
for (const r of foodRows) {
  check(counts.get(r[0]) === Number(r[6]), `nutrient_count mismatch for ${r[0]}: foods=${r[6]} fn=${counts.get(r[0])}`);
}
let genericFnRows = 0;
let brandedFnRows = 0;
for (const r of fnRows) {
  if (/^756-FSVO-G\d+$/.test(r[0])) genericFnRows++;
  else if (/^756-FSVO-B\d+$/.test(r[0])) brandedFnRows++;
}
check(genericFnRows === 53575, `Generic food_nutrients rows expected 53575, got ${genericFnRows}`);
check(brandedFnRows === 1028, `Branded food_nutrients rows expected 1028, got ${brandedFnRows}`);
const foodNutrientMap = new Map(fnRows.map((r) => [`${r[0]}|${r[1]}|${r[2]}`, r[3]]));

// --- translation/food_nutrients_zh.csv ---
const fnzRows = fnz.slice(1);
check(fnzRows.length === fnRows.length, `food_nutrients_zh rows ${fnzRows.length} != ${fnRows.length}`);
check(fnzRows.every((r) => r.length === 6), 'food_nutrients_zh rows must have 6 columns');
for (let i = 0; i < Math.min(fnzRows.length, fnRows.length); i++) {
  const a = fnRows[i];
  const b = fnzRows[i];
  const where = `row ${i + 2}`;
  check(b[0] === a[0] && b[2] === a[1] && b[3] === a[2] && b[5] === a[3], `food_nutrients_zh misaligned at ${where}`);
  check(typeof b[1] === 'string' && b[1].trim().length > 0, `empty nutrient_name_zh at ${where}`);
  const m = mapByPair.get(`${a[1]}||${a[2]}`);
  check(m && m.zh_name === b[1], `nutrient_name_zh differs from mapping at ${where}`);
  check(UNIT_ZH[a[2]] === b[4], `unit_zh mismatch at ${where}: ${b[4]} for ${a[2]}`);
  check(m && m.unit_zh === b[4], `unit_zh differs from mapping at ${where}`);
}

// --- translation/foods_zh.csv ---
const fzRows = fz.slice(1);
check(fzRows.length === 1246, `foods_zh rows expected 1246, got ${fzRows.length}`);
check(fzRows.every((r) => r.length === 11), 'foods_zh rows must have 11 columns');
eq(fzRows.map((r) => r[0]), foodIds, 'foods_zh food_id order vs foods.csv');
for (let i = 0; i < Math.min(fzRows.length, foodRows.length); i++) {
  const b = fzRows[i];
  const a = foodRows[i];
  const id = b[0];
  check(typeof b[1] === 'string' && b[1].trim().length > 0, `empty food_name_zh at ${id}`);
  check(b[2] === a[4], `foods_zh food_name_en != foods.csv food_name at ${id}`);
  check(['Q1', 'Q2', 'Q3'].includes(b[3]), `invalid quality_grade at ${id}`);
  check(!/[\r\n]/.test(b[4] || ''), `newline in note at ${id}`);
  if (b[3] === 'Q2' || b[3] === 'Q3') check(typeof b[4] === 'string' && b[4].trim().length > 0, `${b[3]} entry without note at ${id}`);
  check(b[5] === 'FSVO (Switzerland)' && b[6] === 'CH' && b[7] === 'en', `foods_zh fixed metadata changed at ${id}`);
  check(b[8] === '', `foods_zh food_category_id must be empty at ${id}`);
  check(b[10] === a[7], `foods_zh publication_date mismatch at ${id}: ${b[10]} != ${a[7]}`);
  check(b[9] === a[6], `foods_zh nutrient_count mismatch at ${id}: ${b[9]} != ${a[6]}`);
  check(b[10] === '2026-07-01', `foods_zh publication_date expected 2026-07-01 at ${id}`);
}
const zhCounts = new Map();
for (const r of fzRows) zhCounts.set(r[1], (zhCounts.get(r[1]) || 0) + 1);
const dupNames = [...zhCounts].filter(([, n]) => n > 1);
check(dupNames.length === 0, `duplicate food_name_zh groups: ${dupNames.length}`);

// --- anchors ---
const ANCHORS = [
  {
    food_id: '756-FSVO-G10533',
    food_name: 'Agar Agar',
    values: {
      'Energy||kJ': '641',
      'Energy||KCAL': '160',
      'Total lipid (fat)||G': '0.2',
      'Carbohydrate, available, by difference||G': '0',
      'Salt equivalent||G': '0.3',
      'Fiber, total dietary||G': '74.1',
      'Protein||G': '2.4',
      'Water||G': '20.5',
      'Potassium, K||MG': '52',
      'Sodium, Na||MG': '130',
      'Calcium, Ca||MG': '660',
      'Iron, Fe||MG': '4.5',
      'Zinc, Zn||MG': '1.5',
    },
  },
  {
    food_id: '756-FSVO-B1253',
    food_name: 'Amaro Ramazzotti (30 vol%)',
    values: {
      'Energy||kJ': '953',
      'Energy||KCAL': '228',
      'Carbohydrate, available, by difference||G': '17.9',
      'Water||G': '59.7',
    },
  },
  {
    food_id: '756-FSVO-G14113',
    food_name: 'Almond drink, plain',
    values: {
      'Carotene, beta||UG': '0',
    },
  },
  {
    food_id: '756-FSVO-G273',
    food_name: 'Almond',
    values: {
      'Vitamin C, total ascorbic acid||MG': '0',
    },
  },
];
const foodById = new Map(foodRows.map((r) => [r[0], r]));
const fzById = new Map(fzRows.map((r) => [r[0], r]));
for (const anchor of ANCHORS) {
  const food = foodById.get(anchor.food_id);
  check(food && food[4] === anchor.food_name, `anchor ${anchor.food_id}: foods.csv food_name expected ${JSON.stringify(anchor.food_name)}, got ${JSON.stringify(food && food[4])}`);
  const zh = fzById.get(anchor.food_id);
  check(zh && zh[2] === anchor.food_name, `anchor ${anchor.food_id}: foods_zh food_name_en expected ${JSON.stringify(anchor.food_name)}, got ${JSON.stringify(zh && zh[2])}`);
  for (const [pair, expected] of Object.entries(anchor.values)) {
    const [name, unit] = pair.split('||');
    const got = foodNutrientMap.get(`${anchor.food_id}|${name}|${unit}`);
    check(got === expected, `anchor ${anchor.food_id} ${pair}: expected ${expected}, got ${got}`);
  }
}

if (errorCount) {
  console.error(`FAILED: ${errorCount} error(s)`);
  console.error(errors.slice(0, 80).join('\n'));
  if (errorCount > 80) console.error(`... and ${errorCount - 80} more`);
  process.exit(1);
}

console.log('OK');
console.log(JSON.stringify({ foods: foodRows.length, food_nutrients: fnRows.length, pairs: fnPairs.size }));
