#!/usr/bin/env node
'use strict';
/**
 * Deterministically build the KR dataset (RDA DB 10.4) in repo/국가표준식품성분표（10.4）:
 *   foods.csv, food_nutrients.csv, translation/food_nutrients_zh.csv,
 *   translation/foods_zh.csv (nutrient_count backfilled), translation/audit/join_stats.json.
 *
 * Usage: node scripts/kr/build_dataset.js
 */
const fs = require('fs');
const path = require('path');
const { Workbook } = require('../xlsx.js');
const {
  ROOT, KR_DIR, SOURCE_DIR, MAPS_DIR, AUDIT_DIR, UNIT_MAP,
  parseAmount, shiftDecimal, readCsv, writeCsv, loadReferenceVocab,
} = require('./lib.js');

const SHEET = '국가표준식품성분 Database 10.4';
const XLSX = path.join(SOURCE_DIR, 'Korean_Food_Composition_DB_10.4.xlsx');
const MAP_FILE = path.join(MAPS_DIR, 'kr_nutrients.csv');
const EXPECTED_FOODS = 3366;
const EXPECTED_ROWS = 307785;
const SOURCE_DB = 'RDA (Korea)';
const UNIT_ZH = { G: '克', MG: '毫克', UG: '微克', KCAL: '千卡' };

function fail(msg) { throw new Error(msg); }

function loadMapping() {
  const rows = readCsv(MAP_FILE);
  const header = rows[0];
  const expected = ['excel_col', 'source_code', 'source_ko', 'source_en', 'source_unit', 'target_name', 'target_unit', 'zh_name', 'unit_zh', 'conversion', 'status', 'note'];
  if (JSON.stringify(header) !== JSON.stringify(expected)) fail('kr_nutrients.csv header mismatch');
  const maps = rows.slice(1).map((r, i) => {
    const o = {};
    header.forEach((h, j) => { o[h] = r[j]; });
    o.excel_col = Number(o.excel_col);
    if (!Number.isInteger(o.excel_col)) fail(`mapping row ${i + 2}: bad excel_col`);
    return o;
  });
  if (maps.length !== 131) fail(`mapping rows ${maps.length} != 131`);
  maps.sort((a, b) => a.excel_col - b.excel_col);
  for (let i = 0; i < maps.length; i++) {
    const m = maps[i];
    if (m.excel_col !== 5 + i) fail(`mapping excel_col not contiguous at 5..135: got ${m.excel_col} at index ${i}`);
    if (!['identity', 'mg_to_g', 'g_to_mg'].includes(m.conversion)) fail(`bad conversion col ${m.excel_col}`);
    if (!['shared', 'jp', 'kr_new'].includes(m.status)) fail(`bad status col ${m.excel_col}`);
    if (!m.zh_name || !m.unit_zh) fail(`empty zh_name/unit_zh col ${m.excel_col}`);
    if (m.unit_zh !== UNIT_ZH[m.target_unit]) fail(`unit_zh mismatch col ${m.excel_col}`);
    if (!['G', 'MG', 'UG', 'KCAL'].includes(m.target_unit)) fail(`bad target_unit col ${m.excel_col}`);
    if (m.conversion === 'mg_to_g' && !(m.source_unit === 'MG' && m.target_unit === 'G')) fail(`bad mg_to_g units col ${m.excel_col}`);
    if (m.conversion === 'g_to_mg' && !(m.source_unit === 'G' && m.target_unit === 'MG')) fail(`bad g_to_mg units col ${m.excel_col}`);
    if (m.conversion === 'identity' && m.source_unit !== m.target_unit) fail(`bad identity units col ${m.excel_col}`);
  }
  const pairs = new Set(maps.map((m) => `${m.target_name}||${m.target_unit}`));
  if (pairs.size !== 131) fail(`duplicate target pairs in mapping: ${pairs.size}/131`);
  return maps;
}

function readFoodsFromXlsx() {
  const wb = new Workbook(XLSX);
  const sheet = wb.readSheet(SHEET);
  const headerUnits = sheet[2] || [];
  const foods = [];
  for (let i = 3; i < sheet.length; i++) {
    const row = sheet[i];
    if (!row || row[0] == null || String(row[0]).trim() === '') continue;
    const dbIndex = String(row[0]).trim();
    if (!/^\d+$/.test(dbIndex)) fail(`row ${i + 1}: non-numeric DB index ${dbIndex}`);
    const name = String(row[3] || '').replace(/ /g, ' ').trim();
    if (!name) fail(`row ${i + 1}: empty food name`);
    foods.push({
      food_id: `410-RDA-${parseInt(dbIndex, 10)}`,
      db_index: dbIndex,
      source_row: i + 1,
      food_name: name,
      row,
    });
  }
  if (foods.length !== EXPECTED_FOODS) fail(`foods ${foods.length} != ${EXPECTED_FOODS}`);
  if (new Set(foods.map((f) => f.db_index)).size !== EXPECTED_FOODS) fail('DB10.4 index not unique');
  if (new Set(foods.map((f) => f.food_id)).size !== EXPECTED_FOODS) fail('food_id not unique');
  return { foods, headerUnits };
}

function checkExistingIdConflicts(foods) {
  const ids = new Set(foods.map((f) => f.food_id));
  const repoRoot = path.join(ROOT, 'repo');
  const targetDir = path.basename(KR_DIR);
  const conflicts = [];
  for (const ent of fs.readdirSync(repoRoot, { withFileTypes: true })) {
    if (!ent.isDirectory() || ent.name === targetDir) continue;
    const f = path.join(repoRoot, ent.name, 'foods.csv');
    if (!fs.existsSync(f)) continue;
    const rows = readCsv(f);
    const h = rows[0];
    const iId = h.indexOf('food_id');
    if (iId < 0) continue;
    for (const r of rows.slice(1)) if (ids.has(r[iId])) conflicts.push(`${ent.name}:${r[iId]}`);
  }
  if (conflicts.length) fail(`food_id conflicts with existing repo datasets: ${conflicts.slice(0, 10).join(', ')}`);
}

function main() {
  const maps = loadMapping();
  const { foods, headerUnits } = readFoodsFromXlsx();
  checkExistingIdConflicts(foods);

  // Verify the sheet's unit row matches the mapping's source_unit for cols 5..135.
  for (const m of maps) {
    const rawUnit = String(headerUnits[m.excel_col] || '').trim();
    const mapped = UNIT_MAP[rawUnit];
    if (!mapped) fail(`col ${m.excel_col}: unknown main-sheet unit ${JSON.stringify(rawUnit)}`);
    if (mapped !== m.source_unit) fail(`col ${m.excel_col}: main unit ${mapped} != mapping source_unit ${m.source_unit}`);
  }
  const seenSourceCodes = new Map();
  for (const m of maps) {
    if (seenSourceCodes.has(m.source_code)) fail(`duplicate source_code ${m.source_code}`);
    seenSourceCodes.set(m.source_code, m.excel_col);
  }

  const fn = [['food_id', 'nutrient_name', 'unit', 'amount_per_100g']];
  const fnZh = [['food_id', 'nutrient_name_zh', 'nutrient_name_en', 'unit', 'unit_zh', 'amount_per_100g']];
  const counts = [];
  const perColumn = maps.map((m) => ({
    excel_col: m.excel_col, source_code: m.source_code, source_en: m.source_en,
    target_name: m.target_name, target_unit: m.target_unit, mapped: 0, nonmissing: 0,
  }));
  const seenKeys = new Set();
  const seenPairs = new Set();

  for (const food of foods) {
    let count = 0;
    for (let mi = 0; mi < maps.length; mi++) {
      const m = maps[mi];
      let amt;
      try {
        amt = parseAmount(food.row[m.excel_col]);
      } catch (e) {
        fail(`parse error food_id=${food.food_id} col=${m.excel_col} (${m.source_code} ${m.source_en}): ${e.message}`);
      }
      if (amt === null) continue;
      if (m.conversion === 'mg_to_g') amt = shiftDecimal(amt, -3);
      else if (m.conversion === 'g_to_mg') amt = shiftDecimal(amt, 3);
      if (!/^(0|[1-9]\d*)(\.\d+)?$/.test(amt)) fail(`non-canonical amount food_id=${food.food_id} col=${m.excel_col}: ${amt}`);
      const key = `${food.food_id}|${m.target_name}|${m.target_unit}`;
      if (seenKeys.has(key)) fail(`duplicate (food_id,nutrient_name,unit): ${key}`);
      seenKeys.add(key);
      seenPairs.add(`${m.target_name}||${m.target_unit}`);
      fn.push([food.food_id, m.target_name, m.target_unit, amt]);
      fnZh.push([food.food_id, m.zh_name, m.target_name, m.target_unit, m.unit_zh, amt]);
      perColumn[mi].mapped++;
      perColumn[mi].nonmissing++;
      count++;
    }
    counts.push(count);
  }

  if (fn.length - 1 !== EXPECTED_ROWS) fail(`food_nutrients rows ${fn.length - 1} != ${EXPECTED_ROWS}`);
  if (seenPairs.size !== 131) fail(`distinct nutrient pairs ${seenPairs.size} != 131`);

  // foods.csv (no BOM, CRLF)
  const foodRows = [['food_id', 'source_database', 'countries', 'name_language', 'food_name', 'food_category_id', 'nutrient_count', 'publication_date']];
  foods.forEach((f, i) => {
    foodRows.push([f.food_id, SOURCE_DB, 'KR', 'ko', f.food_name, '', String(counts[i]), '']);
  });

  // translation/foods_zh.csv: start from Task-3 repo copy, backfill nutrient_count, sync sources copy.
  const t3Foods = readCsv(path.join(KR_DIR, 'translation', 'foods_zh.csv'));
  const expectedZhHeader = ['food_id', 'food_name_zh', 'food_name_ko', 'quality_grade', 'note', 'source_database', 'countries', 'name_language', 'food_category_id', 'nutrient_count', 'publication_date'];
  if (JSON.stringify(t3Foods[0]) !== JSON.stringify(expectedZhHeader)) fail('translation/foods_zh.csv header mismatch');
  if (t3Foods.length - 1 !== EXPECTED_FOODS) fail(`foods_zh rows ${t3Foods.length - 1} != ${EXPECTED_FOODS}`);
  for (let i = 0; i < foods.length; i++) {
    const r = t3Foods[i + 1];
    if (r[0] !== foods[i].food_id) fail(`foods_zh food_id order mismatch at row ${i + 2}: ${r[0]} != ${foods[i].food_id}`);
    r[9] = String(counts[i]);
  }
  const zhNameCounts = new Map();
  for (let i = 1; i < t3Foods.length; i++) {
    const zh = t3Foods[i][1];
    zhNameCounts.set(zh, (zhNameCounts.get(zh) || 0) + 1);
  }
  const dups = [...zhNameCounts].filter(([, n]) => n > 1);
  if (dups.length) fail(`duplicate food_name_zh groups in foods_zh.csv: ${dups.length}`);

  const minCount = Math.min(...counts);
  const maxCount = Math.max(...counts);
  const meanCount = Number((counts.reduce((a, b) => a + b, 0) / counts.length).toFixed(2));

  fs.mkdirSync(path.join(KR_DIR, 'translation'), { recursive: true });
  writeCsv(path.join(KR_DIR, 'foods.csv'), foodRows, { bom: false, eol: '\r\n' });
  writeCsv(path.join(KR_DIR, 'food_nutrients.csv'), fn, { bom: false, eol: '\r\n' });
  writeCsv(path.join(KR_DIR, 'translation', 'food_nutrients_zh.csv'), fnZh, { bom: true, eol: '\r\n' });
  writeCsv(path.join(KR_DIR, 'translation', 'foods_zh.csv'), t3Foods, { bom: true, eol: '\r\n' });
  writeCsv(path.join(SOURCE_DIR, 'translation', 'foods_zh.csv'), t3Foods, { bom: true, eol: '\r\n' });

  // join_stats.json
  const ref = new Set(loadReferenceVocab());
  const krOnly = maps.filter((m) => !ref.has(`${m.target_name}||${m.target_unit}`));
  const statusCounts = {};
  const conversionCounts = {};
  for (const m of maps) {
    statusCounts[m.status] = (statusCounts[m.status] || 0) + 1;
    conversionCounts[m.conversion] = (conversionCounts[m.conversion] || 0) + 1;
  }
  const stats = {
    generated_at: new Date().toISOString(),
    foods: foods.length,
    food_nutrients_rows: fn.length - 1,
    distinct_pairs: seenPairs.size,
    nutrient_count: { min: minCount, max: maxCount, mean: meanCount },
    status_counts: statusCounts,
    conversion_counts: conversionCounts,
    kr_only_pairs: krOnly.map((m) => ({ pair: `${m.target_name}||${m.target_unit}`, nutrient_name_en: m.target_name, unit: m.target_unit, nutrient_name_zh: m.zh_name, excel_col: m.excel_col, source_code: m.source_code })),
    per_column: perColumn,
  };
  fs.mkdirSync(AUDIT_DIR, { recursive: true });
  fs.writeFileSync(path.join(AUDIT_DIR, 'join_stats.json'), JSON.stringify(stats, null, 2) + '\n', 'utf8');

  console.log(JSON.stringify({
    foods: foods.length,
    food_nutrients: fn.length - 1,
    pairs: seenPairs.size,
    nutrient_count: stats.nutrient_count,
    status_counts: statusCounts,
    kr_only: krOnly.length,
  }));
}

try {
  main();
} catch (e) {
  console.error('BUILD FAILED:', e.message);
  process.exit(1);
}
