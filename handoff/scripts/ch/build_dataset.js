#!/usr/bin/env node
'use strict';
/**
 * Deterministically build the CH dataset (FSVO Swiss Food Composition Database 7.1)
 * in repo/SwissFoodCompositionDatabase（7.1）:
 *   foods.csv, food_nutrients.csv, translation/food_nutrients_zh.csv,
 *   translation/foods_zh.csv (nutrient_count backfilled), translation/audit/join_stats.json.
 *
 * Usage: node scripts/ch/build_dataset.js
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Workbook } = require('../xlsx.js');
const {
  REPO, CH_DIR, SOURCE_DIR, XLSX, AUDIT_DIR, SOURCE_DB, PUBLICATION_DATE,
  EXPECTED_FOODS, EXPECTED_PAIRS, parseAmount, readCsv, writeCsv, loadChNutrients,
} = require('./lib.js');

const SHEETS = [
  { sheet: 'Generic Foods', kind: 'G', expected: 1216, expectedNutrientRows: 53575 },
  { sheet: 'Branded foods', kind: 'B', expected: 30, expectedNutrientRows: 1028 },
];
const EXPECTED_ROWS = 54603;
const EXPECTED_MARKERS = { numeric: 53664, tr: 486, less_than: 453, missing: 1467 };
const HEADER_ROW = 2; // Excel row 3 (0-based index 2)
const FIRST_DATA_ROW = 3; // Excel row 4
const REQUIRED_COLUMNS = 144;
const BLANK_MATRIX_FOOD = { sheet: 'Generic Foods', id: '1539' };
const DERIVATION_BLANK = '(blank)';
const FOODS_HEADER = ['food_id', 'source_database', 'countries', 'name_language', 'food_name', 'food_category_id', 'nutrient_count', 'publication_date'];
const FN_HEADER = ['food_id', 'nutrient_name', 'unit', 'amount_per_100g'];
const ENZ_HEADER = ['food_id', 'nutrient_name_zh', 'nutrient_name_en', 'unit', 'unit_zh', 'amount_per_100g'];
const ZH_HEADER = ['food_id', 'food_name_zh', 'food_name_en', 'quality_grade', 'note', 'source_database', 'countries', 'name_language', 'food_category_id', 'nutrient_count', 'publication_date'];
const REGISTRY_HEADER = ['dataset_code', 'iso_numeric', 'source_database', 'official_name', 'official_url', 'code_basis', 'status'];

function fail(msg) { throw new Error(msg); }
function inc(obj, key) { obj[key] = (obj[key] || 0) + 1; }
function sortKeys(obj) {
  const out = {};
  for (const k of Object.keys(obj).sort()) out[k] = obj[k];
  return out;
}
function countStats(counts) {
  const min = Math.min(...counts);
  const max = Math.max(...counts);
  const mean = Number((counts.reduce((a, b) => a + b, 0) / counts.length).toFixed(2));
  return { min, max, mean };
}

function readSheetFoods(wb, spec, maps, referenceHeader) {
  const rows = wb.readSheet(spec.sheet);
  const header = rows[HEADER_ROW] || [];
  if (header.length !== REQUIRED_COLUMNS) {
    fail(`${spec.sheet}: header has ${header.length} columns != ${REQUIRED_COLUMNS}`);
  }
  for (let j = 0; j < REQUIRED_COLUMNS; j++) {
    if (typeof header[j] !== 'string' || !header[j].trim()) fail(`${spec.sheet}: empty header at col ${j}`);
  }
  if (referenceHeader && JSON.stringify(header) !== JSON.stringify(referenceHeader)) {
    fail(`${spec.sheet}: header differs from the first sheet header`);
  }
  for (const m of maps) {
    if (header[m.source_col] !== m.source_header) {
      fail(`${spec.sheet}: header col ${m.source_col} ${JSON.stringify(header[m.source_col])} != mapping source_header ${JSON.stringify(m.source_header)}`);
    }
    if (header[m.source_col + 1] !== 'Derivation of value') {
      fail(`${spec.sheet}: header col ${m.source_col + 1} is ${JSON.stringify(header[m.source_col + 1])}, expected 'Derivation of value'`);
    }
  }
  const foods = [];
  for (let i = FIRST_DATA_ROW; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row[0] == null || String(row[0]).trim() === '') continue;
    const id = String(row[0]).trim();
    if (!/^\d+$/.test(id)) fail(`${spec.sheet} row ${i + 1}: non-numeric ID ${JSON.stringify(row[0])}`);
    const name = String(row[3] == null ? '' : row[3]).trim();
    if (!name) fail(`${spec.sheet} row ${i + 1}: empty Name for ID ${id}`);
    const matrixUnit = String(row[7] == null ? '' : row[7]).trim();
    if (matrixUnit) {
      if (matrixUnit !== 'per 100g edible portion') {
        fail(`${spec.sheet} row ${i + 1} ID ${id}: unexpected Matrix unit ${JSON.stringify(matrixUnit)}`);
      }
    } else if (!(spec.sheet === BLANK_MATRIX_FOOD.sheet && id === BLANK_MATRIX_FOOD.id)) {
      fail(`${spec.sheet} row ${i + 1} ID ${id}: empty Matrix unit`);
    }
    foods.push({
      food_id: `756-FSVO-${spec.kind}${id}`,
      kind: spec.kind,
      sheet: spec.sheet,
      source_row: i + 1,
      source_id: id,
      food_name: name,
      matrix_unit: matrixUnit,
      row,
    });
  }
  if (foods.length !== spec.expected) {
    fail(`${spec.sheet}: foods ${foods.length} != ${spec.expected}`);
  }
  return { header, foods };
}

function checkRegistryAndConflicts(foods) {
  const registryPath = path.join(REPO, 'dataset_registry.csv');
  if (!fs.existsSync(registryPath)) fail(`missing registry: ${registryPath}`);
  const regRows = readCsv(registryPath);
  if (JSON.stringify(regRows[0]) !== JSON.stringify(REGISTRY_HEADER)) fail('dataset_registry.csv header mismatch');
  const fsvoRows = regRows.slice(1).filter((r) => r[0] === 'FSVO');
  if (fsvoRows.length !== 1) fail(`dataset_registry.csv FSVO rows ${fsvoRows.length} != 1`);
  const fsvo = fsvoRows[0];
  if (fsvo[1] !== '756') fail(`registry FSVO iso_numeric ${JSON.stringify(fsvo[1])} != '756'`);
  if (fsvo[2] !== SOURCE_DB) fail(`registry FSVO source_database ${JSON.stringify(fsvo[2])} != ${JSON.stringify(SOURCE_DB)}`);
  if (!['planned', 'active'].includes(fsvo[6])) fail(`registry FSVO status ${JSON.stringify(fsvo[6])} not planned/active`);
  const isoRows = regRows.slice(1).filter((r) => r[1] === '756');
  if (isoRows.length !== 1) fail(`dataset_registry.csv iso_numeric 756 appears in ${isoRows.length} rows != 1`);

  const ids = new Set(foods.map((f) => f.food_id));
  const targetDir = path.basename(CH_DIR);
  const conflicts = [];
  for (const ent of fs.readdirSync(REPO, { withFileTypes: true })) {
    if (!ent.isDirectory() || ent.name === targetDir) continue;
    const f = path.join(REPO, ent.name, 'foods.csv');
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
  const maps = loadChNutrients();
  const wb = new Workbook(XLSX);
  const read = SHEETS.map((spec) => readSheetFoods(wb, spec, maps, undefined));
  // Both sheets must carry the same 144-column header.
  if (JSON.stringify(read[0].header) !== JSON.stringify(read[1].header)) {
    fail('Generic Foods and Branded foods headers differ');
  }
  const foods = [];
  for (const r of read) foods.push(...r.foods);
  if (foods.length !== EXPECTED_FOODS) fail(`foods ${foods.length} != ${EXPECTED_FOODS}`);

  // Cross-sheet source ID uniqueness and food_id uniqueness.
  const seenSourceIds = new Map();
  const seenFoodIds = new Set();
  for (const f of foods) {
    if (seenSourceIds.has(f.source_id)) {
      fail(`source ID ${f.source_id} is not unique across sheets (${seenSourceIds.get(f.source_id)} and ${f.sheet})`);
    }
    seenSourceIds.set(f.source_id, f.sheet);
    if (seenFoodIds.has(f.food_id)) fail(`duplicate food_id ${f.food_id}`);
    seenFoodIds.add(f.food_id);
  }
  checkRegistryAndConflicts(foods);

  const fn = [FN_HEADER];
  const fnZh = [ENZ_HEADER];
  const counts = [];
  const kindRows = { G: 0, B: 0 };
  const kindFoodCounts = { G: 0, B: 0 };
  const perColumn = maps.map((m) => ({
    source_col: m.source_col,
    source_header: m.source_header,
    source_unit: m.source_unit,
    target_name: m.target_name,
    target_unit: m.target_unit,
    status: m.status,
    mapped: 0,
    numeric: 0,
    tr: 0,
    less_than: 0,
    missing: 0,
    derivation: {},
    derivation_mapped: {},
  }));
  const brandedPerColumn = maps.map((m) => ({
    source_col: m.source_col,
    target_name: m.target_name,
    target_unit: m.target_unit,
    mapped: 0,
    numeric: 0,
    tr: 0,
    less_than: 0,
    missing: 0,
  }));
  const markerCounts = { numeric: 0, tr: 0, less_than: 0, missing: 0 };
  const brandedMarkerCounts = { numeric: 0, tr: 0, less_than: 0, missing: 0 };
  const derivationCounts = {};
  const derivationMappedCounts = {};
  const seenKeys = new Set();
  const seenPairs = new Set();
  const kindCounts = { G: [], B: [] };
  const matrixUnitCounts = {};
  const matrixUnitBlankFoods = [];
  const mapPairs = new Set(maps.map((m) => `${m.target_name}||${m.target_unit}`));

  for (const food of foods) {
    kindFoodCounts[food.kind]++;
    const muKey = food.matrix_unit || DERIVATION_BLANK;
    inc(matrixUnitCounts, muKey);
    if (!food.matrix_unit) matrixUnitBlankFoods.push(food.food_id);
    let count = 0;
    for (let mi = 0; mi < maps.length; mi++) {
      const m = maps[mi];
      const raw = food.row[m.source_col];
      const rawStr = raw == null ? '' : String(raw).trim();
      const derivRaw = food.row[m.source_col + 1];
      const derivKey = derivRaw == null || String(derivRaw).trim() === '' ? DERIVATION_BLANK : String(derivRaw).trim();
      inc(perColumn[mi].derivation, derivKey);
      inc(derivationCounts, derivKey);

      let amt;
      try {
        amt = parseAmount(raw);
      } catch (e) {
        fail(`parse error food_id=${food.food_id} col=${m.source_col} (${m.source_header}): ${e.message}`);
      }
      let marker;
      if (amt === null) marker = 'missing';
      else if (/^tr\.?$/i.test(rawStr)) marker = 'tr';
      else if (rawStr.startsWith('<')) marker = 'less_than';
      else marker = 'numeric';

      perColumn[mi][marker]++;
      markerCounts[marker]++;
      if (food.kind === 'B') {
        brandedPerColumn[mi][marker]++;
        brandedMarkerCounts[marker]++;
      }
      if (marker === 'missing') continue;

      if (!/^(0|[1-9]\d*)(\.\d+)?$/.test(amt)) {
        fail(`non-canonical amount food_id=${food.food_id} col=${m.source_col}: ${amt}`);
      }
      const pair = `${m.target_name}||${m.target_unit}`;
      const key = `${food.food_id}|${m.target_name}|${m.target_unit}`;
      if (seenKeys.has(key)) fail(`duplicate (food_id,nutrient_name,unit): ${key}`);
      seenKeys.add(key);
      seenPairs.add(pair);
      fn.push([food.food_id, m.target_name, m.target_unit, amt]);
      fnZh.push([food.food_id, m.zh_name, m.target_name, m.target_unit, m.unit_zh, amt]);
      perColumn[mi].mapped++;
      if (food.kind === 'B') brandedPerColumn[mi].mapped++;
      inc(perColumn[mi].derivation_mapped, derivKey);
      inc(derivationMappedCounts, derivKey);
      kindRows[food.kind]++;
      count++;
    }
    counts.push(count);
    kindCounts[food.kind].push(count);
  }

  // Deterministic build assertions.
  const totalCells = foods.length * maps.length;
  if (fn.length - 1 !== EXPECTED_ROWS) fail(`food_nutrients rows ${fn.length - 1} != ${EXPECTED_ROWS}`);
  for (const spec of SHEETS) {
    if (kindRows[spec.kind] !== spec.expectedNutrientRows) {
      fail(`${spec.sheet}: food_nutrients rows ${kindRows[spec.kind]} != ${spec.expectedNutrientRows}`);
    }
  }
  for (const [k, expected] of Object.entries(EXPECTED_MARKERS)) {
    if (markerCounts[k] !== expected) fail(`marker count ${k}: ${markerCounts[k]} != ${expected}`);
  }
  if (Object.values(markerCounts).reduce((a, b) => a + b, 0) !== totalCells) {
    fail(`marker counts do not sum to total cells ${totalCells}`);
  }
  if (seenPairs.size !== EXPECTED_PAIRS) fail(`distinct nutrient pairs ${seenPairs.size} != ${EXPECTED_PAIRS}`);
  for (const p of mapPairs) if (!seenPairs.has(p)) fail(`mapping pair absent from output: ${p}`);
  for (const p of seenPairs) if (!mapPairs.has(p)) fail(`output pair not in mapping: ${p}`);

  // foods.csv
  const foodRows = [FOODS_HEADER];
  foods.forEach((f, i) => {
    foodRows.push([
      f.food_id, SOURCE_DB, 'CH', 'en', f.food_name, '', String(counts[i]), PUBLICATION_DATE,
    ]);
  });

  // translation/foods_zh.csv: start from the Task-3 repo copy, backfill nutrient_count,
  // and sync the sources copy.
  const t3Path = path.join(CH_DIR, 'translation', 'foods_zh.csv');
  const sourcesZhPath = path.join(SOURCE_DIR, 'translation', 'foods_zh.csv');
  if (!fs.existsSync(t3Path)) fail(`missing translation/foods_zh.csv: ${t3Path}`);
  if (!fs.existsSync(sourcesZhPath)) fail(`missing sources translation/foods_zh.csv: ${sourcesZhPath}`);
  const t3Rows = readCsv(t3Path);
  const sourcesRows = readCsv(sourcesZhPath);
  if (JSON.stringify(t3Rows) !== JSON.stringify(sourcesRows)) {
    fail('sources/CH/translation/foods_zh.csv differs from repo translation/foods_zh.csv before backfill');
  }
  if (JSON.stringify(t3Rows[0]) !== JSON.stringify(ZH_HEADER)) fail('translation/foods_zh.csv header mismatch');
  if (t3Rows.length - 1 !== EXPECTED_FOODS) fail(`foods_zh rows ${t3Rows.length - 1} != ${EXPECTED_FOODS}`);
  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    const r = t3Rows[i + 1];
    if (!r || r.length !== ZH_HEADER.length) fail(`foods_zh row ${i + 2}: expected ${ZH_HEADER.length} columns`);
    if (r[0] !== f.food_id) fail(`foods_zh food_id order mismatch at row ${i + 2}: ${r[0]} != ${f.food_id}`);
    if (r[2] !== f.food_name) fail(`foods_zh food_name_en mismatch at ${r[0]}: ${JSON.stringify(r[2])} != ${JSON.stringify(f.food_name)}`);
    if (!r[1] || !r[1].trim()) fail(`empty food_name_zh at ${r[0]}`);
    if (!['Q1', 'Q2', 'Q3'].includes(r[3])) fail(`invalid quality_grade at ${r[0]}: ${r[3]}`);
    if (/[\r\n]/.test(r[4] || '')) fail(`newline in note at ${r[0]}`);
    if ((r[3] === 'Q2' || r[3] === 'Q3') && !r[4].trim()) fail(`${r[3]} entry without note at ${r[0]}`);
    if (r[5] !== SOURCE_DB || r[6] !== 'CH' || r[7] !== 'en' || r[8] !== '') {
      fail(`foods_zh fixed metadata changed at ${r[0]}`);
    }
    if (r[10] !== '' && r[10] !== PUBLICATION_DATE) {
      fail(`foods_zh unexpected publication_date at ${r[0]}: ${JSON.stringify(r[10])}`);
    }
    r[9] = String(counts[i]);
    r[10] = PUBLICATION_DATE;
  }
  const zhNameCounts = new Map();
  for (let i = 1; i < t3Rows.length; i++) {
    const zh = t3Rows[i][1];
    zhNameCounts.set(zh, (zhNameCounts.get(zh) || 0) + 1);
  }
  const dupZh = [...zhNameCounts].filter(([, n]) => n > 1);
  if (dupZh.length) fail(`duplicate food_name_zh groups in foods_zh.csv: ${dupZh.length}`);

  // Encoding: data CSVs UTF-8 no BOM + CRLF; translation CSVs UTF-8 BOM + CRLF.
  fs.mkdirSync(path.join(CH_DIR, 'translation'), { recursive: true });
  fs.mkdirSync(path.dirname(sourcesZhPath), { recursive: true });
  writeCsv(path.join(CH_DIR, 'foods.csv'), foodRows, { bom: false, eol: '\r\n' });
  writeCsv(path.join(CH_DIR, 'food_nutrients.csv'), fn, { bom: false, eol: '\r\n' });
  writeCsv(path.join(CH_DIR, 'translation', 'food_nutrients_zh.csv'), fnZh, { bom: true, eol: '\r\n' });
  writeCsv(t3Path, t3Rows, { bom: true, eol: '\r\n' });
  writeCsv(sourcesZhPath, t3Rows, { bom: true, eol: '\r\n' });

  // join_stats.json (local audit artefact; ignored by git).
  const statusCounts = {};
  const conversionCounts = {};
  for (const m of maps) {
    inc(statusCounts, m.status);
    inc(conversionCounts, m.conversion);
  }
  markerCounts.total_cells = totalCells;
  brandedMarkerCounts.total_cells = kindFoodCounts.B * maps.length;
  const workbookSha256 = crypto.createHash('sha256').update(fs.readFileSync(XLSX)).digest('hex');
  const stats = {
    workbook: 'sources/CH/Swiss_food_composition_database.xlsx',
    workbook_sha256: workbookSha256,
    foods: foods.length,
    generic_foods: kindFoodCounts.G,
    branded_foods: kindFoodCounts.B,
    food_nutrients_rows: fn.length - 1,
    generic_food_nutrients_rows: kindRows.G,
    branded_food_nutrients_rows: kindRows.B,
    distinct_pairs: seenPairs.size,
    nutrient_count: countStats(counts),
    generic_nutrient_count: countStats(kindCounts.G),
    branded_nutrient_count: countStats(kindCounts.B),
    status_counts: sortKeys(statusCounts),
    conversion_counts: sortKeys(conversionCounts),
    matrix_unit_counts: sortKeys(matrixUnitCounts),
    matrix_unit_blank_food_ids: matrixUnitBlankFoods,
    marker_counts: markerCounts,
    branded_marker_counts: brandedMarkerCounts,
    derivation_counts: sortKeys(derivationCounts),
    derivation_counts_mapped: sortKeys(derivationMappedCounts),
    per_column: perColumn.map((c) => ({
      ...c,
      derivation: sortKeys(c.derivation),
      derivation_mapped: sortKeys(c.derivation_mapped),
    })),
    branded_stats: {
      foods: kindFoodCounts.B,
      food_nutrients_rows: kindRows.B,
      nutrient_count: countStats(kindCounts.B),
      marker_counts: brandedMarkerCounts,
      per_column: brandedPerColumn,
    },
  };
  fs.mkdirSync(AUDIT_DIR, { recursive: true });
  fs.writeFileSync(path.join(AUDIT_DIR, 'join_stats.json'), JSON.stringify(stats, null, 2) + '\n', 'utf8');

  console.log(JSON.stringify({
    foods: foods.length,
    food_nutrients: fn.length - 1,
    pairs: seenPairs.size,
    nutrient_count: stats.nutrient_count,
    status_counts: stats.status_counts,
    marker_counts: markerCounts,
    branded: { foods: kindFoodCounts.B, food_nutrients: kindRows.B, marker_counts: brandedMarkerCounts },
  }));
}

try {
  main();
} catch (e) {
  console.error('BUILD FAILED:', e.message);
  process.exit(1);
}
