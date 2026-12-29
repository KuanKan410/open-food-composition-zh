#!/usr/bin/env node
'use strict';
/**
 * Deterministically build the CA dataset (Health Canada Canadian Nutrient File 2026)
 * in repo/CanadianNutrientFile（2026）:
 *   foods.csv, food_nutrients.csv, translation/food_nutrients_zh.csv,
 *   translation/foods_zh.csv (nutrient_count/publication_date backfilled),
 *   translation/audit/join_stats.json (local).
 *
 * Source snapshot: sources/CA/cnf_2026/ (Food_Name.csv, Nutrient_Name.csv,
 * Nutrient_Amount.csv, CNF_Food_Group.csv, Food_Source.csv).
 *
 * Usage: node scripts/ca/build_dataset.js
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  ROOT, REPO, CA_DIR, SOURCE_DIR, SNAPSHOT_DIR, AUDIT_DIR,
  SOURCE_DB, DATASET_CODE, ISO, PRIMARY_NAME, PUBLICATION_DATE,
  TOTAL_FOODS, EXPECTED_NUTRIENT_ROWS, EXPECTED_PAIRS, EXCLUDED_ZERO_ROW_CODES,
  parseAmount, readCsv, writeCsv, loadCaNutrients,
  fail, inc, sortKeys, countStats,
} = require('./lib.js');

const FOODS_HEADER = ['food_id', 'source_database', 'countries', 'name_language', 'food_name', 'food_category_id', 'nutrient_count', 'publication_date'];
const FN_HEADER = ['food_id', 'nutrient_name', 'unit', 'amount_per_100g'];
const ENZ_HEADER = ['food_id', 'nutrient_name_zh', 'nutrient_name_en', 'unit', 'unit_zh', 'amount_per_100g'];
const ZH_HEADER = ['food_id', 'food_name_zh', 'food_name_en', 'quality_grade', 'note', 'source_database', 'countries', 'name_language', 'food_category_id', 'nutrient_count', 'publication_date'];
const REGISTRY_HEADER = ['dataset_code', 'iso_numeric', 'source_database', 'official_name', 'official_url', 'code_basis', 'status'];
const FOOD_NAME_HEADER = [
  'Food_Code', 'Food_Description_EN', 'Food_Description_FR', 'Alternate_Description_EN',
  'Alternate_Description_FR', 'Food_Source_Code', 'USDA_NDB_Code', 'CNF_Food_Group_Code',
  'Comment_EN', 'Comment_FR', 'ScientificName', 'Food_Last_Updated_Date',
];
const AMOUNT_HEADER = [
  'Food_Code', 'Nutrient_Code', 'Nutrient_Amount', 'STD_Error', 'Observations',
  'Nutrient_Source_Code', 'Nutrient_Last_Updated_Date',
];

function text(v) { return v == null ? '' : String(v).trim(); }

function readSourceFoods() {
  const rows = readCsv(path.join(SNAPSHOT_DIR, 'Food_Name.csv'));
  if (JSON.stringify(rows[0]) !== JSON.stringify(FOOD_NAME_HEADER)) fail('Food_Name.csv header mismatch');
  const foods = [];
  const seen = new Set();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.every((x) => text(x) === '')) continue;
    const code = text(r[0]);
    if (!/^\d+$/.test(code)) fail(`Food_Name.csv row ${i + 1}: non-numeric Food_Code ${JSON.stringify(r[0])}`);
    if (seen.has(code)) fail(`Food_Name.csv duplicate Food_Code ${code}`);
    seen.add(code);
    const name = text(r[1]);
    if (!name) fail(`Food_Name.csv row ${i + 1}: empty Food_Description_EN for ${code}`);
    foods.push({
      source_row: i + 1,
      source_id: code,
      food_id: `${ISO}-${DATASET_CODE}-${code}`,
      food_name: name,
      food_group_code: text(r[7]),
      food_source_code: text(r[5]),
      scientific_name: text(r[10]),
      source_name_fr: text(r[2]),
      alternate_name_en: text(r[3]),
      last_updated: text(r[11]),
    });
  }
  if (foods.length !== TOTAL_FOODS) fail(`Food_Name.csv foods ${foods.length} != ${TOTAL_FOODS}`);
  return foods;
}

function readAmounts(foodSet, nutrientDefs, activeCodes) {
  const rows = readCsv(path.join(SNAPSHOT_DIR, 'Nutrient_Amount.csv'));
  if (JSON.stringify(rows[0]) !== JSON.stringify(AMOUNT_HEADER)) fail('Nutrient_Amount.csv header mismatch');
  const byFood = new Map();
  const rawCounts = new Map();
  const missingRaw = new Map();
  const seenKeys = new Set();
  let missingCells = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.every((x) => text(x) === '')) continue;
    const foodCode = text(r[0]);
    const nutCode = text(r[1]);
    const key = `${foodCode}|${nutCode}`;
    if (!foodSet.has(foodCode)) fail(`Nutrient_Amount.csv row ${i + 1}: unknown Food_Code ${foodCode}`);
    if (!nutrientDefs.has(nutCode)) fail(`Nutrient_Amount.csv row ${i + 1}: unknown Nutrient_Code ${nutCode}`);
    if (EXCLUDED_ZERO_ROW_CODES.includes(nutCode)) fail(`Nutrient_Amount.csv row ${i + 1}: excluded zero-row nutrient ${nutCode} has a value`);
    if (!activeCodes.has(nutCode)) fail(`Nutrient_Amount.csv row ${i + 1}: unmapped active nutrient ${nutCode}`);
    if (seenKeys.has(key)) fail(`Nutrient_Amount.csv duplicate (Food_Code, Nutrient_Code) ${key}`);
    seenKeys.add(key);
    rawCounts.set(nutCode, (rawCounts.get(nutCode) || 0) + 1);
    let amt;
    try {
      amt = parseAmount(r[2]);
    } catch (e) {
      fail(`Nutrient_Amount.csv row ${i + 1} (${key}): ${e.message}`);
    }
    if (amt === null) {
      missingCells++;
      missingRaw.set(nutCode, (missingRaw.get(nutCode) || 0) + 1);
      continue;
    }
    if (!/^(0|[1-9]\d*)(\.\d+)?$/.test(amt)) {
      fail(`Nutrient_Amount.csv row ${i + 1} (${key}): non-canonical amount ${amt}`);
    }
    let foodMap = byFood.get(foodCode);
    if (!foodMap) { foodMap = new Map(); byFood.set(foodCode, foodMap); }
    foodMap.set(nutCode, amt);
  }
  const activeRows = rows.length - 1;
  if (activeRows !== EXPECTED_NUTRIENT_ROWS) fail(`Nutrient_Amount.csv rows ${activeRows} != ${EXPECTED_NUTRIENT_ROWS}`);
  return { byFood, rawCounts, missingRaw, missingCells, sourceRows: activeRows, seenKeys };
}

function checkCrossLibraryIds(foods) {
  const ids = new Set(foods.map((f) => f.food_id));
  const targetDir = path.basename(CA_DIR);
  const conflicts = [];
  for (const ent of fs.readdirSync(REPO, { withFileTypes: true })) {
    if (!ent.isDirectory() || ent.name === targetDir) continue;
    const f = path.join(REPO, ent.name, 'foods.csv');
    if (!fs.existsSync(f)) continue;
    const rows = readCsv(f);
    const iId = rows[0] ? rows[0].indexOf('food_id') : -1;
    if (iId < 0) continue;
    for (const r of rows.slice(1)) if (ids.has(r[iId])) conflicts.push(`${ent.name}:${r[iId]}`);
  }
  if (conflicts.length) fail(`food_id conflicts with existing repo datasets: ${conflicts.slice(0, 10).join(', ')}`);
}

function checkRegistryIfPresent() {
  const registryPath = path.join(REPO, 'dataset_registry.csv');
  if (!fs.existsSync(registryPath)) return;
  const rows = readCsv(registryPath);
  if (JSON.stringify(rows[0]) !== JSON.stringify(REGISTRY_HEADER)) fail('dataset_registry.csv header mismatch');
  const ours = rows.slice(1).filter((r) => r[0] === DATASET_CODE);
  if (!ours.length) return;
  if (ours.length !== 1) fail(`dataset_registry.csv ${DATASET_CODE} rows ${ours.length} != 1`);
  const r = ours[0];
  if (r[1] !== ISO) fail(`registry ${DATASET_CODE} iso_numeric ${JSON.stringify(r[1])} != ${ISO}`);
  if (r[2] !== SOURCE_DB) fail(`registry ${DATASET_CODE} source_database ${JSON.stringify(r[2])} != ${JSON.stringify(SOURCE_DB)}`);
  if (!['planned', 'active'].includes(r[6])) fail(`registry ${DATASET_CODE} status ${JSON.stringify(r[6])} must be planned/active`);
}

function fileSha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function main() {
  const maps = loadCaNutrients();
  const foods = readSourceFoods();
  const foodSet = new Set(foods.map((f) => f.source_id));
  if (foodSet.size !== foods.length) fail('Food_Code is not unique');
  checkCrossLibraryIds(foods);
  checkRegistryIfPresent();

  const nnRows = readCsv(path.join(SNAPSHOT_DIR, 'Nutrient_Name.csv'));
  if (nnRows[0][0] !== 'Nutrient_Code' || nnRows[0][2] !== 'Nutrient_Unit' || nnRows[0][3] !== 'Nutrient_Name_EN') {
    fail('Nutrient_Name.csv unexpected header');
  }
  const nutrientDefs = new Map();
  for (const r of nnRows.slice(1)) nutrientDefs.set(r[0], { unit: r[2], name: r[3] });
  if (nutrientDefs.size !== 173) fail(`Nutrient_Name.csv definitions ${nutrientDefs.size} != 173`);
  const activeCodes = new Set(maps.map((m) => m.source_col_or_key));
  for (const c of EXCLUDED_ZERO_ROW_CODES) {
    if (!nutrientDefs.has(c)) fail(`excluded code ${c} missing from Nutrient_Name.csv`);
    if (activeCodes.has(c)) fail(`excluded code ${c} present in mapping`);
  }

  const amountData = readAmounts(foodSet, nutrientDefs, activeCodes);
  if (amountData.missingCells !== 0) fail(`Nutrient_Amount.csv missing cells ${amountData.missingCells} != 0 (all 2026 values are numeric)`);

  const fn = [FN_HEADER];
  const fnZh = [ENZ_HEADER];
  const counts = [];
  const perNutrient = new Map(maps.map((m) => [m.source_col_or_key, {
    source_code: m.source_col_or_key,
    source_name: m.source_name,
    target_name: m.target_name,
    target_unit: m.target_unit,
    status: m.status,
    source_rows: amountData.rawCounts.get(m.source_col_or_key) || 0,
    emitted_rows: 0,
  }]));
  const seenPairs = new Set();
  const seenTriples = new Set();
  const foodSourceCounts = {};
  const foodGroupCounts = {};
  for (const f of foods) {
    const map = amountData.byFood.get(f.source_id) || new Map();
    let count = 0;
    for (const m of maps) {
      const amt = map.get(m.source_col_or_key);
      if (amt === undefined) continue;
      const pair = `${m.target_name}||${m.target_unit}`;
      const triple = `${f.food_id}|${m.target_name}|${m.target_unit}`;
      if (seenTriples.has(triple)) fail(`duplicate (food_id,nutrient_name,unit): ${triple}`);
      seenTriples.add(triple);
      seenPairs.add(pair);
      fn.push([f.food_id, m.target_name, m.target_unit, amt]);
      fnZh.push([f.food_id, m.zh_name, m.target_name, m.target_unit, m.unit_zh, amt]);
      perNutrient.get(m.source_col_or_key).emitted_rows++;
      count++;
    }
    counts.push(count);
    inc(foodSourceCounts, f.food_source_code || '(blank)');
    inc(foodGroupCounts, f.food_group_code || '(blank)');
  }

  if (fn.length - 1 !== EXPECTED_NUTRIENT_ROWS) fail(`emitted food_nutrients rows ${fn.length - 1} != ${EXPECTED_NUTRIENT_ROWS}`);
  if (seenPairs.size !== EXPECTED_PAIRS) fail(`emitted distinct pairs ${seenPairs.size} != ${EXPECTED_PAIRS}`);
  const mapPairs = new Set(maps.map((m) => `${m.target_name}||${m.target_unit}`));
  for (const p of mapPairs) if (!seenPairs.has(p)) fail(`mapping pair absent from output: ${p}`);
  for (const p of seenPairs) if (!mapPairs.has(p)) fail(`output pair not in mapping: ${p}`);
  const minFoodCount = Math.min(...counts);
  if (minFoodCount < 1) fail(`some food has zero nutrients (min ${minFoodCount})`);
  const foodsWithoutNutrients = [];
  for (const f of foods) {
    const map = amountData.byFood.get(f.source_id);
    if (!map || map.size === 0) foodsWithoutNutrients.push(f.food_id);
  }
  if (foodsWithoutNutrients.length) fail(`foods without nutrient rows: ${foodsWithoutNutrients.slice(0, 5).join(', ')}`);

  // foods.csv
  const foodRows = [FOODS_HEADER];
  foods.forEach((f, i) => {
    foodRows.push([
      f.food_id, SOURCE_DB, 'CA', 'en', f.food_name, '', String(counts[i]), PUBLICATION_DATE,
    ]);
  });

  // translation/foods_zh.csv: verify alignment with source, backfill nutrient_count/date, sync sources copy.
  const zhRepoPath = path.join(CA_DIR, 'translation', 'foods_zh.csv');
  const zhSourcesPath = path.join(SOURCE_DIR, 'translation', 'foods_zh.csv');
  if (!fs.existsSync(zhRepoPath)) fail(`missing translation/foods_zh.csv: ${zhRepoPath}`);
  if (!fs.existsSync(zhSourcesPath)) fail(`missing sources/CA/translation/foods_zh.csv: ${zhSourcesPath}`);
  const zhRows = readCsv(zhRepoPath);
  const zhSourceRows = readCsv(zhSourcesPath);
  if (JSON.stringify(zhRows) !== JSON.stringify(zhSourceRows)) {
    fail('sources/CA/translation/foods_zh.csv differs from repo translation/foods_zh.csv before backfill');
  }
  if (JSON.stringify(zhRows[0]) !== JSON.stringify(ZH_HEADER)) fail('translation/foods_zh.csv header mismatch');
  if (zhRows.length - 1 !== TOTAL_FOODS) fail(`foods_zh rows ${zhRows.length - 1} != ${TOTAL_FOODS}`);
  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    const r = zhRows[i + 1];
    if (!r || r.length !== ZH_HEADER.length) fail(`foods_zh row ${i + 2}: expected ${ZH_HEADER.length} columns`);
    if (r[0] !== f.food_id) fail(`foods_zh food_id order mismatch at row ${i + 2}: ${r[0]} != ${f.food_id}`);
    if (r[2] !== f.food_name) fail(`foods_zh food_name_en mismatch at ${r[0]}: ${JSON.stringify(r[2])} != ${JSON.stringify(f.food_name)}`);
    if (!r[1] || !r[1].trim()) fail(`empty food_name_zh at ${r[0]}`);
    if (!['Q1', 'Q2', 'Q3'].includes(r[3])) fail(`invalid quality_grade at ${r[0]}: ${r[3]}`);
    if (/[\r\n]/.test(r[4] || '')) fail(`newline in note at ${r[0]}`);
    if ((r[3] === 'Q2' || r[3] === 'Q3') && !r[4].trim()) fail(`${r[3]} entry without note at ${r[0]}`);
    if (r[5] !== SOURCE_DB || r[6] !== 'CA' || r[7] !== 'en' || r[8] !== '') {
      fail(`foods_zh fixed metadata changed at ${r[0]}`);
    }
    if (r[9] !== '' && r[9] !== String(counts[i])) fail(`foods_zh unexpected nutrient_count at ${r[0]}: ${JSON.stringify(r[9])}`);
    if (r[10] !== '' && r[10] !== PUBLICATION_DATE) fail(`foods_zh unexpected publication_date at ${r[0]}: ${JSON.stringify(r[10])}`);
    r[9] = String(counts[i]);
    r[10] = PUBLICATION_DATE;
  }
  const zhNameCounts = new Map();
  for (let i = 1; i < zhRows.length; i++) zhNameCounts.set(zhRows[i][1], (zhNameCounts.get(zhRows[i][1]) || 0) + 1);
  const dupZh = [...zhNameCounts].filter(([, n]) => n > 1);
  if (dupZh.length) fail(`duplicate food_name_zh groups in foods_zh.csv: ${dupZh.length}`);

  // Encoding: data CSVs UTF-8 no BOM + CRLF; translation CSVs UTF-8 BOM + CRLF.
  fs.mkdirSync(path.join(CA_DIR, 'translation'), { recursive: true });
  fs.mkdirSync(path.dirname(zhSourcesPath), { recursive: true });
  writeCsv(path.join(CA_DIR, 'foods.csv'), foodRows, { bom: false, eol: '\r\n' });
  writeCsv(path.join(CA_DIR, 'food_nutrients.csv'), fn, { bom: false, eol: '\r\n' });
  writeCsv(path.join(CA_DIR, 'translation', 'food_nutrients_zh.csv'), fnZh, { bom: true, eol: '\r\n' });
  writeCsv(zhRepoPath, zhRows, { bom: true, eol: '\r\n' });
  writeCsv(zhSourcesPath, zhRows, { bom: true, eol: '\r\n' });

  // join_stats.json (local audit artefact, ignored by git).
  const statusCounts = {};
  const conversionCounts = {};
  for (const m of maps) { inc(statusCounts, m.status); inc(conversionCounts, m.conversion); }
  const dist = {};
  for (const c of counts) inc(dist, String(c));
  const snapshotFiles = ['Food_Name.csv', 'Nutrient_Name.csv', 'Nutrient_Amount.csv', 'CNF_Food_Group.csv', 'Food_Source.csv'];
  const snapshotSha = {};
  for (const f of snapshotFiles) snapshotSha[f] = fileSha256(path.join(SNAPSHOT_DIR, f));
  const stats = {
    source: 'Canadian Nutrient File 2026',
    snapshot_dir: 'sources/CA/cnf_2026',
    snapshot_sha256: snapshotSha,
    foods: foods.length,
    food_nutrients_rows: fn.length - 1,
    distinct_pairs: seenPairs.size,
    nutrient_count: countStats(counts),
    nutrient_count_distribution: sortKeys(dist),
    excluded_zero_row_codes: EXCLUDED_ZERO_ROW_CODES,
    nutrient_source_rows: amountData.sourceRows,
    missing_values_skipped: amountData.missingCells,
    missing_by_code: sortKeys(Object.fromEntries(amountData.missingRaw)),
    status_counts: sortKeys(statusCounts),
    conversion_counts: sortKeys(conversionCounts),
    food_source_counts: sortKeys(foodSourceCounts),
    food_group_counts: sortKeys(foodGroupCounts),
    per_nutrient: maps.map((m) => perNutrient.get(m.source_col_or_key)),
    mapping: 'scripts/ca/maps/ca_nutrients.csv',
    publication_date: PUBLICATION_DATE,
    publication_date_basis: 'Open Canada dataset metadata date_published (sources/CA/_open_canada_dataset.json)',
  };
  fs.mkdirSync(AUDIT_DIR, { recursive: true });
  fs.writeFileSync(path.join(AUDIT_DIR, 'join_stats.json'), JSON.stringify(stats, null, 2) + '\n', 'utf8');

  console.log(JSON.stringify({
    foods: foods.length,
    food_nutrients: fn.length - 1,
    pairs: seenPairs.size,
    nutrient_count: stats.nutrient_count,
    status_counts: stats.status_counts,
    missing_values_skipped: stats.missing_values_skipped,
    publication_date: PUBLICATION_DATE,
  }));
}

try {
  main();
} catch (e) {
  console.error('BUILD FAILED:', e.message);
  process.exit(1);
}
