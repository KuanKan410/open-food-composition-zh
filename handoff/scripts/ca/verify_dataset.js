#!/usr/bin/env node
'use strict';
/**
 * Assertion-based validator for the CA dataset (Health Canada Canadian Nutrient File 2026)
 * in repo/CanadianNutrientFile（2026）.
 * Reads final files plus the immutable source snapshot for identity/anchors;
 * independent of build_dataset.js.
 * Exit 0 and print "OK" + stats JSON on success; exit 1 with failures otherwise.
 */
const fs = require('fs');
const path = require('path');
const {
  REPO, CA_DIR, SOURCE_DIR, SNAPSHOT_DIR, MAPS_DIR,
  readCsv,
} = require('./lib.js');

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
  foods: path.join(CA_DIR, 'foods.csv'),
  fn: path.join(CA_DIR, 'food_nutrients.csv'),
  fz: path.join(CA_DIR, 'translation', 'foods_zh.csv'),
  fnz: path.join(CA_DIR, 'translation', 'food_nutrients_zh.csv'),
  fzSources: path.join(SOURCE_DIR, 'translation', 'foods_zh.csv'),
  map: path.join(MAPS_DIR, 'ca_nutrients.csv'),
  registry: path.join(REPO, 'dataset_registry.csv'),
  snapshotFood: path.join(SNAPSHOT_DIR, 'Food_Name.csv'),
  snapshotNutrient: path.join(SNAPSHOT_DIR, 'Nutrient_Name.csv'),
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
const snapFood = readCsv(F.snapshotFood);
const snapNutrient = readCsv(F.snapshotNutrient);

// --- headers ---
eq(foods[0], ['food_id', 'source_database', 'countries', 'name_language', 'food_name', 'food_category_id', 'nutrient_count', 'publication_date'], 'foods header');
eq(fn[0], ['food_id', 'nutrient_name', 'unit', 'amount_per_100g'], 'food_nutrients header');
eq(fz[0], ['food_id', 'food_name_zh', 'food_name_en', 'quality_grade', 'note', 'source_database', 'countries', 'name_language', 'food_category_id', 'nutrient_count', 'publication_date'], 'foods_zh header');
eq(fnz[0], ['food_id', 'nutrient_name_zh', 'nutrient_name_en', 'unit', 'unit_zh', 'amount_per_100g'], 'food_nutrients_zh header');
eq(mapRows[0], ['source_col_or_key', 'source_name', 'source_unit', 'target_name', 'target_unit', 'zh_name', 'unit_zh', 'conversion', 'status', 'note'], 'ca_nutrients header');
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
checkEncoding(F.fzSources, { bom: true, label: 'sources/translation/foods_zh.csv' });
check(fs.readFileSync(F.fz).equals(fs.readFileSync(F.fzSources)), 'repo and sources foods_zh.csv differ byte-for-byte');

// --- source nutrient definitions + mapping ---
const sourceNutrients = new Map();
for (const r of snapNutrient.slice(1)) sourceNutrients.set(r[0], { unit: r[2], name: r[3] });
check(sourceNutrients.size === 173, `source Nutrient_Name definitions ${sourceNutrients.size} != 173`);
const EXPECTED_SOURCE_TO_TARGET = {
  Gram: 'G', kilocalorie: 'KCAL', kilojoule: 'kJ', Milligram: 'MG', Microgram: 'UG',
  'International Unit': 'IU', 'Niacin Equivalents': 'MG',
};
const UNIT_ZH = { kJ: '千焦', KCAL: '千卡', G: '克', MG: '毫克', UG: '微克', IU: '国际单位' };
const maps = mapRows.slice(1).map((r) => ({
  source_col_or_key: r[0], source_name: r[1], source_unit: r[2], target_name: r[3],
  target_unit: r[4], zh_name: r[5], unit_zh: r[6], conversion: r[7], status: r[8], note: r[9], width: r.length,
}));
check(maps.length === 172, `mapping rows ${maps.length} != 172`);
const mapStatusCounts = {};
const mapKeys = new Set();
const mapPairs = [];
for (let i = 0; i < maps.length; i++) {
  const m = maps[i];
  const where = `mapping row ${i + 2} (${m.source_col_or_key})`;
  check(m.width === 10, `${where}: expected 10 columns, got ${m.width}`);
  check(/^\d+$/.test(m.source_col_or_key) && !mapKeys.has(m.source_col_or_key), `${where}: invalid or duplicate nutrient code`);
  mapKeys.add(m.source_col_or_key);
  const def = sourceNutrients.get(m.source_col_or_key);
  check(!!def, `${where}: code missing from Nutrient_Name.csv`);
  if (def) {
    check(def.name === m.source_name, `${where}: source_name mismatch`);
    check(def.unit === m.source_unit, `${where}: source_unit mismatch`);
  }
  check(Object.prototype.hasOwnProperty.call(EXPECTED_SOURCE_TO_TARGET, m.source_unit), `${where}: bad source_unit ${JSON.stringify(m.source_unit)}`);
  check(Object.prototype.hasOwnProperty.call(UNIT_ZH, m.target_unit), `${where}: bad target_unit ${JSON.stringify(m.target_unit)}`);
  check(EXPECTED_SOURCE_TO_TARGET[m.source_unit] === m.target_unit, `${where}: source_unit -> target_unit mismatch ${m.source_unit} -> ${m.target_unit}`);
  check(m.conversion === 'identity', `${where}: bad conversion ${JSON.stringify(m.conversion)}`);
  check(['shared', 'cnf_new'].includes(m.status), `${where}: bad status ${JSON.stringify(m.status)}`);
  if (['shared', 'cnf_new'].includes(m.status)) mapStatusCounts[m.status] = (mapStatusCounts[m.status] || 0) + 1;
  check(!!m.target_name && !!m.zh_name && !!m.unit_zh, `${where}: empty target/zh/unit_zh`);
  check(m.unit_zh === UNIT_ZH[m.target_unit], `${where}: unit_zh ${JSON.stringify(m.unit_zh)} != ${JSON.stringify(UNIT_ZH[m.target_unit])}`);
  if (m.status === 'cnf_new') check(!!m.note.trim(), `${where}: cnf_new requires non-empty note`);
  mapPairs.push(`${m.target_name}||${m.target_unit}`);
}
check(mapStatusCounts.shared === 150, `mapping status shared ${mapStatusCounts.shared} != 150`);
check(mapStatusCounts.cnf_new === 22, `mapping status cnf_new ${mapStatusCounts.cnf_new} != 22`);
check(new Set(mapPairs).size === 172, `mapping duplicate target pairs: ${new Set(mapPairs).size}/172`);
const mapPairSet = new Set(mapPairs);
const mapByPair = new Map(maps.map((m) => [`${m.target_name}||${m.target_unit}`, m]));
const mapOrder = new Map(maps.map((m, i) => [`${m.target_name}||${m.target_unit}`, i]));
check(mapKeys.has('329') === false, 'excluded zero-row code 329 must not be in mapping');
const activeSourceCodes = [...sourceNutrients.keys()].filter((c) => c !== '329');
check(activeSourceCodes.length === 172 && activeSourceCodes.every((c) => mapKeys.has(c)), 'mapping does not cover every active Nutrient_Name code');

// --- foods.csv ---
const foodRows = foods.slice(1);
check(foodRows.length === 5993, `foods rows expected 5993, got ${foodRows.length}`);
check(foodRows.every((r) => r.length === 8), 'foods rows must have 8 columns');
const foodIds = foodRows.map((r) => r[0]);
check(new Set(foodIds).size === foodIds.length, 'foods food_id not unique');
for (const id of foodIds) check(/^124-CNF-\d+$/.test(id), `bad food_id ${JSON.stringify(id)}`);
check(foodIds[0] === '124-CNF-2', `foods first food_id ${foodIds[0]} != 124-CNF-2`);
check(foodIds[5992] === '124-CNF-8011', `foods last food_id ${foodIds[5992]} != 124-CNF-8011`);
check(foodRows.every((r) => r[1] === 'CNF (Canada)' && r[2] === 'CA' && r[3] === 'en'), 'foods fixed metadata columns changed');
check(foodRows.every((r) => r[5] === ''), 'foods food_category_id must be empty');
check(foodRows.every((r) => r[7] === '2026-05-14'), 'foods publication_date must be 2026-05-14 (Open Canada date_published)');
check(foodRows.every((r) => typeof r[4] === 'string' && r[4].trim().length > 0), 'foods empty food_name');
check(foodRows.every((r) => /^\d+$/.test(r[6])), 'foods non-integer nutrient_count');
// source identity/order sanity against immutable snapshot
const snapFoodData = snapFood.slice(1).filter((r) => r[0] !== '');
check(snapFoodData.length === foodRows.length, `snapshot Food_Name rows ${snapFoodData.length} != foods rows`);
for (let i = 0; i < Math.min(snapFoodData.length, foodRows.length); i++) {
  const code = snapFoodData[i][0].trim();
  check(foodRows[i][0] === `124-CNF-${code}`, `foods row ${i + 2}: food_id does not follow snapshot Food_Code ${code}`);
  check(foodRows[i][4] === snapFoodData[i][1].trim(), `foods row ${i + 2}: food_name differs from snapshot`);
  if (i > 5 && errors.length > 50) break;
}

// --- registry and cross-library conflicts ---
const cnfRows = regRows.slice(1).filter((r) => r[0] === 'CNF');
check(cnfRows.length === 1, `dataset_registry CNF rows ${cnfRows.length} != 1`);
if (cnfRows.length === 1) {
  const r = cnfRows[0];
  check(r[1] === '124', `dataset_registry CNF iso_numeric expected 124, got ${JSON.stringify(r[1])}`);
  check(r[2] === 'CNF (Canada)', `dataset_registry CNF source_database expected CNF (Canada), got ${JSON.stringify(r[2])}`);
  check(r[3] === 'Canadian Nutrient File 2026', `dataset_registry CNF official_name expected Canadian Nutrient File 2026, got ${JSON.stringify(r[3])}`);
  check(r[4] === 'https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109', `dataset_registry CNF official_url unexpected: ${JSON.stringify(r[4])}`);
  check(r[6] === 'active', `dataset_registry CNF status expected active, got ${JSON.stringify(r[6])}`);
}
check(regRows.slice(1).filter((r) => r[1] === '124').length === 1, 'dataset_registry iso_numeric 124 must appear in exactly one row');
const ourIds = new Set(foodIds);
const targetDir = path.basename(CA_DIR);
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
check(fnRows.length === 565409, `food_nutrients rows expected 565409, got ${fnRows.length}`);
check(fnRows.every((r) => r.length === 4), 'food_nutrients rows must have 4 columns');
const fnPairs = new Set(fnRows.map((r) => `${r[1]}||${r[2]}`));
check(fnPairs.size === 172, `food_nutrients distinct pairs expected 172, got ${fnPairs.size}`);
for (const p of fnPairs) check(mapPairSet.has(p), `food_nutrients pair not in mapping: ${p}`);
for (const p of mapPairSet) check(fnPairs.has(p), `mapping pair absent from food_nutrients: ${p}`);
const ALLOWED_UNITS = new Set(['kJ', 'KCAL', 'G', 'MG', 'UG', 'IU']);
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
  check(!/^(?:n\.d\.|tr\.|\.)$/i.test(amt) && !amt.includes('<') && !amt.includes(','), `food_nutrients marker leakage at ${where}`);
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
  if (errors.length >= MAX_RECORDED_ERRORS && idx > 10000) break;
}
const perFoodCounts = [];
for (const r of foodRows) {
  const c = counts.get(r[0]);
  check(c === Number(r[6]), `nutrient_count mismatch for ${r[0]}: foods=${r[6]} fn=${c}`);
  perFoodCounts.push(c);
}
const sumCounts = [...counts.values()].reduce((a, b) => a + b, 0);
check(sumCounts === fnRows.length, `sum nutrient_count ${sumCounts} != food_nutrients rows ${fnRows.length}`);
const minCount = Math.min(...perFoodCounts);
const maxCount = Math.max(...perFoodCounts);
const meanCount = Number((sumCounts / perFoodCounts.length).toFixed(2));
check(minCount === 14, `min nutrient_count expected 14, got ${minCount}`);
check(maxCount === 162, `max nutrient_count expected 162, got ${maxCount}`);
check(meanCount === 94.34, `mean nutrient_count expected 94.34, got ${meanCount}`);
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
  if (errors.length >= MAX_RECORDED_ERRORS && i > 10000) break;
}

// --- translation/foods_zh.csv ---
const fzRows = fz.slice(1);
check(fzRows.length === 5993, `foods_zh rows expected 5993, got ${fzRows.length}`);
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
  check(b[5] === 'CNF (Canada)' && b[6] === 'CA' && b[7] === 'en', `foods_zh fixed metadata changed at ${id}`);
  check(b[8] === '', `foods_zh food_category_id must be empty at ${id}`);
  check(b[10] === a[7], `foods_zh publication_date mismatch at ${id}: ${b[10]} != ${a[7]}`);
  check(b[9] === a[6], `foods_zh nutrient_count mismatch at ${id}: ${b[9]} != ${a[6]}`);
  check(b[10] === '2026-05-14', `foods_zh publication_date expected 2026-05-14 at ${id}`);
}
const zhCounts = new Map();
for (const r of fzRows) zhCounts.set(r[1], (zhCounts.get(r[1]) || 0) + 1);
const dupNames = [...zhCounts].filter(([, n]) => n > 1);
check(dupNames.length === 0, `duplicate food_name_zh groups: ${dupNames.length}`);

// --- anchors (values read from raw Nutrient_Amount.csv and fixed here) ---
const ANCHORS = [
  {
    food_id: '124-CNF-2',
    food_name: 'Cheese souffle',
    values: {
      'Protein||G': '9.54415',
      'Total lipid (fat)||G': '15.7047',
      'Carbohydrate, by difference||G': '5.911',
      'Ash||G': '1.674',
      'Energy||KCAL': '204',
      'Energy||kJ': '853',
      'Fiber, total dietary||G': '0.117',
      'Calcium, Ca||MG': '184.314',
      'Iron, Fe||MG': '0.743',
      'Sodium, Na||MG': '317.752',
      'Selenium, Se||UG': '15.7977',
      'Vitamin C, total ascorbic acid||MG': '0.04933',
      'Vitamin A, RAE||UG': '193.758',
      'Vitamin D (D2 + D3)||UG': '1.973',
      'Cholesterol||MG': '129.182',
      'SFA 16:0||G': '2.968',
      'PUFA 22:6 n-3 (DHA)||G': '0.0216',
    },
  },
  {
    food_id: '124-CNF-5',
    food_name: 'Chinese dish, chow mein, chicken',
    values: {
      'Protein||G': '6.76',
      'Total lipid (fat)||G': '2.8',
      'Carbohydrate, by difference||G': '8.29',
      'Energy||KCAL': '85',
      'Energy||kJ': '355',
      'Folate, DFE||UG': '32.0984',
      'Niacin equivalent||MG': '2.85133',
      'Fatty acids, total saturated||G': '0.49',
      'TFA 18:1 t||G': '0.009',
      'PUFA 18:2 n-6 c,c||G': '1.057',
      'Choline, total||MG': '24',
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
console.log(JSON.stringify({
  foods: foodRows.length,
  food_nutrients: fnRows.length,
  pairs: fnPairs.size,
  nutrient_count: { min: minCount, max: maxCount, mean: meanCount },
  status_counts: mapStatusCounts,
}));
