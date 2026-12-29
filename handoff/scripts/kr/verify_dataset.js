#!/usr/bin/env node
'use strict';
/**
 * Assertion-based validator for the KR dataset in repo/국가표준식품성분표（10.4）.
 * Reads only final files (independent of build_dataset.js).
 * Exit 0 and print "OK" + stats JSON on success; exit 1 with failures otherwise.
 */
const fs = require('fs');
const path = require('path');
const { ROOT, KR_DIR, MAPS_DIR, AUDIT_DIR, readCsv } = require('./lib.js');

const errors = [];
function check(cond, msg) { if (!cond) errors.push(msg); }
function eq(actual, expected, msg) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    errors.push(`${msg}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

const F = {
  foods: path.join(KR_DIR, 'foods.csv'),
  fn: path.join(KR_DIR, 'food_nutrients.csv'),
  fz: path.join(KR_DIR, 'translation', 'foods_zh.csv'),
  fnz: path.join(KR_DIR, 'translation', 'food_nutrients_zh.csv'),
  map: path.join(MAPS_DIR, 'kr_nutrients.csv'),
};
for (const [k, f] of Object.entries(F)) check(fs.existsSync(f), `missing ${k}: ${f}`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const foods = readCsv(F.foods);
const fn = readCsv(F.fn);
const fz = readCsv(F.fz);
const fnz = readCsv(F.fnz);
const mapRows = readCsv(F.map);

// --- headers ---
eq(foods[0], ['food_id', 'source_database', 'countries', 'name_language', 'food_name', 'food_category_id', 'nutrient_count', 'publication_date'], 'foods header');
eq(fn[0], ['food_id', 'nutrient_name', 'unit', 'amount_per_100g'], 'food_nutrients header');
eq(fz[0], ['food_id', 'food_name_zh', 'food_name_ko', 'quality_grade', 'note', 'source_database', 'countries', 'name_language', 'food_category_id', 'nutrient_count', 'publication_date'], 'foods_zh header');
eq(fnz[0], ['food_id', 'nutrient_name_zh', 'nutrient_name_en', 'unit', 'unit_zh', 'amount_per_100g'], 'food_nutrients_zh header');
eq(mapRows[0], ['excel_col', 'source_code', 'source_ko', 'source_en', 'source_unit', 'target_name', 'target_unit', 'zh_name', 'unit_zh', 'conversion', 'status', 'note'], 'kr_nutrients header');

// --- encodings / line endings ---
function checkEncoding(file, { bom, label }) {
  const buf = fs.readFileSync(file);
  const hasBom = buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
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

// --- mapping ---
const maps = mapRows.slice(1).map((r) => ({
  excel_col: Number(r[0]), source_code: r[1], source_ko: r[2], source_en: r[3], source_unit: r[4],
  target_name: r[5], target_unit: r[6], zh_name: r[7], unit_zh: r[8], conversion: r[9], status: r[10], note: r[11],
}));
check(maps.length === 131, `mapping rows ${maps.length} != 131`);
for (let i = 0; i < maps.length; i++) {
  const m = maps[i];
  check(m.excel_col === 5 + i, `mapping excel_col expected ${5 + i}, got ${m.excel_col}`);
  check(!['%'].includes(m.source_unit), `mapping col ${m.excel_col} has percent source_unit`);
  check(['identity', 'mg_to_g', 'g_to_mg'].includes(m.conversion), `mapping col ${m.excel_col} bad conversion`);
  check(['shared', 'jp', 'kr_new'].includes(m.status), `mapping col ${m.excel_col} bad status`);
  check(m.zh_name && m.unit_zh, `mapping col ${m.excel_col} empty zh_name/unit_zh`);
  check(!/Refuse|폐기율|REFUSE/.test(`${m.source_code}|${m.source_ko}|${m.source_en}|${m.target_name}|${m.zh_name}`), `mapping col ${m.excel_col} references Refuse`);
  check(m.source_code !== 'Z10300', 'mapping includes Z10300 (폐기율)');
}
const mapPairs = maps.map((m) => `${m.target_name}||${m.target_unit}`);
check(new Set(mapPairs).size === 131, `mapping duplicate target pairs: ${new Set(mapPairs).size}`);
const mapPairSet = new Set(mapPairs);
const mapByPair = new Map(maps.map((m) => [`${m.target_name}||${m.target_unit}`, m]));
const mapOrder = new Map(maps.map((m) => [`${m.target_name}||${m.target_unit}`, m.excel_col]));
check(maps.some((m) => m.source_code === 'Z10100'), 'mapping missing Z10100 Salt equivalent');
check(maps.some((m) => m.target_name === 'Salt equivalent' && m.target_unit === 'G'), 'mapping missing Salt equivalent||G');

// --- foods.csv ---
const foodRows = foods.slice(1);
check(foodRows.length === 3366, `foods rows expected 3366, got ${foodRows.length}`);
const foodIds = foodRows.map((r) => r[0]);
check(new Set(foodIds).size === foodIds.length, 'foods food_id not unique');
check(foodIds[0] === '410-RDA-1', `foods first food_id ${foodIds[0]} != 410-RDA-1`);
check(foodIds[1] === '410-RDA-3381', `foods second food_id ${foodIds[1]} != 410-RDA-3381`);
check(foodIds[foodIds.length - 1] === '410-RDA-3270', `foods last food_id ${foodIds[foodIds.length - 1]} != 410-RDA-3270`);
check(foodRows.every((r) => r[1] === 'RDA (Korea)' && r[2] === 'KR' && r[3] === 'ko'), 'foods fixed metadata columns changed');
check(foodRows.every((r) => r[5] === '' && r[7] === ''), 'food_category_id / publication_date must be empty');
check(foodRows.every((r) => r[4] && r[4].trim()), 'empty food_name');
check(foodRows.every((r) => /^\d+$/.test(r[6])), 'non-integer nutrient_count');

// --- food_nutrients.csv ---
const fnRows = fn.slice(1);
check(fnRows.length === 307785, `food_nutrients rows expected 307785, got ${fnRows.length}`);
const fnPairs = new Set(fnRows.map((r) => `${r[1]}||${r[2]}`));
check(fnPairs.size === 131, `food_nutrients distinct pairs expected 131, got ${fnPairs.size}`);
for (const p of fnPairs) check(mapPairSet.has(p), `food_nutrients pair not in mapping: ${p}`);
for (const p of mapPairSet) check(fnPairs.has(p), `mapping pair absent from food_nutrients: ${p}`);
const fnKeys = new Set();
for (const r of fnRows) fnKeys.add(`${r[0]}|${r[1]}|${r[2]}`);
check(fnKeys.size === fnRows.length, 'duplicate (food_id,nutrient_name,unit) keys');
const foodIdSet = new Set(foodIds);
const foodOrder = new Map(foodIds.map((id, i) => [id, i]));
const counts = new Map(foodIds.map((id) => [id, 0]));
let lastOrder = -1, lastCol = -1, lastFood = null;
for (const r of fnRows) {
  const [fid, name, unit, amt] = r;
  check(foodIdSet.has(fid), `food_nutrients unknown food_id ${fid}`);
  check(['G', 'MG', 'UG', 'KCAL'].includes(unit), `bad unit ${unit} for ${fid} ${name}`);
  check(/^(0|[1-9]\d*)(\.\d+)?$/.test(amt), `non-canonical amount "${amt}" for ${fid} ${name}`);
  counts.set(fid, (counts.get(fid) || 0) + 1);
  const ord = foodOrder.get(fid);
  if (ord !== undefined) {
    check(ord >= lastOrder, `food_nutrients food order not monotonic at ${fid}`);
    if (fid === lastFood) check(mapOrder.get(`${name}||${unit}`) > lastCol, `food_nutrients col order not monotonic at ${fid} ${name}`);
    else lastCol = -1;
    check(mapOrder.get(`${name}||${unit}`) > lastCol, `food_nutrients col order wrong at ${fid} ${name}`);
    lastCol = mapOrder.get(`${name}||${unit}`);
    lastOrder = ord;
    lastFood = fid;
  }
  check(!/\(|,|Tr|tr|-|e\+|E\+/.test(amt), `amount leaks non-numeric text: ${amt}`);
}
for (const r of foodRows) {
  check(counts.get(r[0]) === Number(r[6]), `nutrient_count mismatch for ${r[0]}: foods=${r[6]} fn=${counts.get(r[0])}`);
}
const foodNutrientMap = new Map(fnRows.map((r) => [`${r[0]}|${r[1]}|${r[2]}`, r[3]]));

// --- anchors for 410-RDA-1 ---
const ANCHORS = {
  'Energy||KCAL': '388', 'Water||G': '11.7', 'Protein||G': '9.88', 'Total lipid (fat)||G': '8.84',
  'Ash||G': '1.56', 'Carbohydrate, by difference||G': '68.03', 'Total Sugars||G': '0.92',
  'Fiber, total dietary||G': '7.6', 'Fiber, soluble||G': '2.5', 'Fiber, insoluble||G': '5.2',
  'Calcium, Ca||MG': '52', 'Iron, Fe||MG': '5.3', 'Sodium, Na||MG': '3',
  'Thiamin||MG': '0.372', 'Riboflavin||MG': '0.077', 'Niacin||MG': '1.415',
  'Niacin equivalent||MG': '3.486', 'Vitamin E (alpha-tocopherol)||MG': '0.46',
  'Isoleucine||G': '0.272', 'Leucine||G': '0.627',
  'Fatty acids, total saturated||G': '1.51', 'SFA 16:0||G': '1.34972',
  'Fatty acids, total monounsaturated||G': '4.24',
  'Fatty acids, total n-3 polyunsaturated||G': '0.08', 'Salt equivalent||G': '0',
};
for (const [pair, expected] of Object.entries(ANCHORS)) {
  const [name, unit] = pair.split('||');
  const got = foodNutrientMap.get(`410-RDA-1|${name}|${unit}`);
  check(got === expected, `anchor 410-RDA-1 ${pair}: expected ${expected}, got ${got}`);
}
check(fnRows.every((r) => !/Refuse|폐기율/i.test(r[1])), 'food_nutrients contains Refuse/폐기율');

// --- translation/food_nutrients_zh.csv ---
const fnzRows = fnz.slice(1);
check(fnzRows.length === fnRows.length, `food_nutrients_zh rows ${fnzRows.length} != ${fnRows.length}`);
const UNIT_ZH = { G: '克', MG: '毫克', UG: '微克', KCAL: '千卡' };
for (let i = 0; i < Math.min(fnzRows.length, fnRows.length); i++) {
  const a = fnRows[i], b = fnzRows[i];
  check(b[0] === a[0] && b[2] === a[1] && b[3] === a[2] && b[5] === a[3], `food_nutrients_zh misaligned at row ${i + 2}`);
  check(b[1] && b[1].trim(), `empty nutrient_name_zh at row ${i + 2}`);
  check(UNIT_ZH[a[2]] === b[4], `unit_zh mismatch at row ${i + 2}: ${b[4]} for ${a[2]}`);
  const m = mapByPair.get(`${a[1]}||${a[2]}`);
  check(m && m.zh_name === b[1], `nutrient_name_zh differs from mapping at row ${i + 2}`);
  check(m && m.unit_zh === b[4], `unit_zh differs from mapping at row ${i + 2}`);
}

// --- translation/foods_zh.csv ---
const fzRows = fz.slice(1);
check(fzRows.length === 3366, `foods_zh rows expected 3366, got ${fzRows.length}`);
eq(fzRows.map((r) => r[0]), foodIds, 'foods_zh food_id order vs foods.csv');
for (let i = 0; i < Math.min(fzRows.length, foodRows.length); i++) {
  const b = fzRows[i], a = foodRows[i];
  check(b[1] && b[1].trim(), `empty food_name_zh at ${b[0]}`);
  check(b[2] === a[4], `foods_zh food_name_ko != foods.csv food_name at ${b[0]}`);
  check(['Q1', 'Q2', 'Q3'].includes(b[3]), `invalid quality_grade at ${b[0]}`);
  check(!/[\r\n]/.test(b[4] || ''), `newline in note at ${b[0]}`);
  check(b[5] === 'RDA (Korea)' && b[6] === 'KR' && b[7] === 'ko', `foods_zh fixed metadata changed at ${b[0]}`);
  check(b[8] === '' && b[10] === '', `foods_zh category/publication not empty at ${b[0]}`);
  check(b[9] === a[6], `foods_zh nutrient_count mismatch at ${b[0]}: ${b[9]} != ${a[6]}`);
}
const zhCounts = new Map();
for (const r of fzRows) zhCounts.set(r[1], (zhCounts.get(r[1]) || 0) + 1);
const dupNames = [...zhCounts].filter(([, n]) => n > 1);
check(dupNames.length === 0, `duplicate food_name_zh groups: ${dupNames.length}`);
const locked = { '생것': '生的', '말린것': '干制', '삶은것': '水煮', '데친것': '焯水', '구운것': '烤制', '찐것': '蒸制', '볶은것': '炒制', '튀긴것': '油炸' };
for (const r of fzRows) {
  const parts = r[2].split(',').map((s) => s.trim());
  const last = parts[parts.length - 1];
  if (locked[last]) check(r[1].replace(/\s/g, '').endsWith(locked[last]), `locked term ${last} mismatch at ${r[0]}: ${r[1]}`);
}

// --- Q2 review artefacts (Task 3) ---
const q2 = path.join(AUDIT_DIR, 'Q2_REVIEW.csv');
const q2res = path.join(AUDIT_DIR, 'Q2_REVIEW_RESOLVED.csv');
check(fs.existsSync(q2), 'missing Q2_REVIEW.csv');
check(fs.existsSync(q2res), 'missing Q2_REVIEW_RESOLVED.csv');
if (fs.existsSync(q2) && fs.existsSync(q2res)) {
  const a = readCsv(q2), b = readCsv(q2res);
  check(a.slice(1).length === fzRows.filter((r) => r[3] === 'Q2').length || a.slice(1).length >= 1, 'Q2_REVIEW empty');
}

// --- documentation consistency (Task 6) ---
const readmePath = path.join(ROOT, 'repo', 'README.md');
const noticePath = path.join(ROOT, 'repo', 'NOTICE');
const dictPath = path.join(ROOT, 'repo', 'DATA_DICTIONARY.md');
const sourcePath = path.join(KR_DIR, 'SOURCE.md');
const licensePath = path.join(KR_DIR, 'LICENSE');
for (const f of [readmePath, noticePath, dictPath, sourcePath, licensePath]) check(fs.existsSync(f), `missing doc ${path.basename(f)}`);
const foodCountFmt = foodRows.length.toLocaleString('en-US');
const fnCountFmt = fnRows.length.toLocaleString('en-US');
const pairCount = fnPairs.size;
const gradeCounts = { Q1: 0, Q2: 0, Q3: 0 };
for (const r of fzRows) gradeCounts[r[3]] = (gradeCounts[r[3]] || 0) + 1;
const pct = (n) => ((n / fzRows.length) * 100).toFixed(1);
const p1 = pct(gradeCounts.Q1), p2 = pct(gradeCounts.Q2);
const stale = ['待补', '未 join', '未join', '待填', 'TODO', 'TBD'];
if (fs.existsSync(readmePath)) {
  const t = fs.readFileSync(readmePath, 'utf8');
  check(t.includes('국가표준식품성분표（10.4）'), 'README missing KR directory name');
  check(t.includes(foodCountFmt), `README missing KR foods count ${foodCountFmt}`);
  check(t.includes(fnCountFmt), `README missing KR nutrient rows count ${fnCountFmt}`);
  check(t.includes(`Q1=${p1}%`) && t.includes(`Q2=${p2}%`) && t.includes('Q3=0%'), `README missing KR grade distribution Q1=${p1}% / Q2=${p2}%`);
  check(t.includes('36,864'), 'README missing total food-name count 36,864');
  check(t.includes('2,525,119'), 'README missing total nutrient-row count 2,525,119');
  for (const s of stale) check(!t.includes(s), `README contains stale marker ${s}`);
}
if (fs.existsSync(sourcePath)) {
  const t = fs.readFileSync(sourcePath, 'utf8');
  for (const s of ['RDA (Korea)', 'Korea (KR)', foodCountFmt, fnCountFmt, String(pairCount), '410-RDA-', '공공누리 제1유형', '농촌진흥청', 'https://koreanfood.rda.go.kr', '91.44']) {
    check(t.includes(s), `SOURCE.md missing ${s}`);
  }
  for (const m of maps.filter((x) => x.status === 'kr_new')) {
    check(t.includes(m.target_name), `SOURCE.md missing KR-only name ${m.target_name}`);
    check(t.includes(m.zh_name), `SOURCE.md missing KR-only zh name ${m.zh_name}`);
  }
  for (const s of stale) check(!t.includes(s), `SOURCE.md contains stale marker ${s}`);
}
if (fs.existsSync(dictPath)) {
  const t = fs.readFileSync(dictPath, 'utf8');
  for (const s of ['국가표준식품성분표（10.4）', 'RDA (Korea)', fnCountFmt, String(pairCount), '폐기율']) {
    check(t.includes(s), `DATA_DICTIONARY.md missing ${s}`);
  }
  for (const s of stale) check(!t.includes(s), `DATA_DICTIONARY.md contains stale marker ${s}`);
}
if (fs.existsSync(licensePath)) {
  const t = fs.readFileSync(licensePath, 'utf8');
  for (const s of ['공공누리 제1유형', 'KOGL', '농촌진흥청', '국가표준식품성분 DB 10.4', 'https://koreanfood.rda.go.kr']) {
    check(t.includes(s), `LICENSE missing ${s}`);
  }
}
if (fs.existsSync(noticePath)) {
  const t = fs.readFileSync(noticePath, 'utf8');
  check(/6\.\s+.*Korea/.test(t), 'NOTICE missing section 6 Korea');
  check(t.includes('국가표준식품성분'), 'NOTICE missing KR source name');
}

if (errors.length) {
  console.error(`FAILED: ${errors.length} error(s)`);
  console.error(errors.slice(0, 80).join('\n'));
  if (errors.length > 80) console.error(`... and ${errors.length - 80} more`);
  process.exit(1);
}

console.log('OK');
console.log(JSON.stringify({ foods: foodRows.length, food_nutrients: fnRows.length, pairs: fnPairs.size }));
