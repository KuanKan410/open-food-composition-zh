#!/usr/bin/env node
'use strict';
/**
 * Deterministically rebuild the JP dataset from the main-table-only baseline
 * plus any component-table mappings present in scripts/jp/maps/.
 *
 * Usage: node scripts/jp/join_extra.js
 */
const fs = require('fs');
const path = require('path');
const { Workbook } = require('../xlsx.js');
const {
  ROOT, REPO, JP_DIR, SOURCE_DIR, BASE_DIR, MAPS_DIR, AUDIT_DIR,
  EXTRA_TABLES, EXCLUDED_TABLES, parseAmount, shiftDecimal,
  readCsv, writeCsv, loadZhVocab,
} = require('./lib.js');

const BASELINE = {
  foods: path.join(BASE_DIR, 'foods.csv'),
  nutrients: path.join(BASE_DIR, 'food_nutrients.csv'),
  foodsZh: path.join(BASE_DIR, 'translation_foods_zh.csv'),
  nutrientsZh: path.join(BASE_DIR, 'translation_food_nutrients_zh.csv'),
};

const OUT = {
  foods: path.join(JP_DIR, 'foods.csv'),
  nutrients: path.join(JP_DIR, 'food_nutrients.csv'),
  foodsZh: path.join(JP_DIR, 'translation', 'foods_zh.csv'),
  nutrientsZh: path.join(JP_DIR, 'translation', 'food_nutrients_zh.csv'),
};

// Skip columns that duplicate a main-table nutrient: record how their values
// compare with the main-table value (never override the main table).
const SKIP_COMPARE = {
  '04_amino': { WATER: ['Water', 'G'], PROTCAA: ['Protein, from amino acid composition', 'G'], 'PROT-': ['Protein', 'G'] },
  '09_fatty': { WATER: ['Water', 'G'], FATNLEA: ['Total fat (NLEA)', 'G'], 'FAT-': ['Total lipid (fat)', 'G'] },
  '13_carb': {
    WATER: ['Water', 'G'],
    CHOAVLM: ['Carbohydrate, available, monosaccharide equivalents', 'G'],
    CHOAVL: ['Carbohydrate, available, by mass', 'G'],
  },
  '14_fiber': { WATER: ['Water', 'G'], FIBTG: ['Fiber, total dietary', 'G'] },
  '15_organic_acid': { WATER: ['Water', 'G'], OA: ['Organic acids', 'G'] },
};

function ensureBaseline() {
  if (fs.existsSync(BASELINE.foods)) return;
  fs.mkdirSync(BASE_DIR, { recursive: true });
  fs.copyFileSync(OUT.foods, BASELINE.foods);
  fs.copyFileSync(OUT.nutrients, BASELINE.nutrients);
  fs.copyFileSync(OUT.foodsZh, BASELINE.foodsZh);
  fs.copyFileSync(OUT.nutrientsZh, BASELINE.nutrientsZh);
  console.log('baseline created from current repo files');
}

function keyOf(foodId, name, unit) { return `${foodId}|${name}|${unit}`; }

function readMap(file) {
  const rows = readCsv(file);
  const header = rows[0];
  const expected = ['table_id', 'source_id', 'source_unit', 'target_name', 'target_unit', 'zh_name', 'unit_zh', 'conversion', 'note'];
  if (header.join(',') !== expected.join(',')) throw new Error(`bad map header in ${file}: ${header.join(',')}`);
  return rows.slice(1).filter((r) => r.length > 1 && r.some((c) => c.trim() !== '')).map((r) => ({
    table_id: r[0].trim(),
    source_id: r[1].trim(),
    source_unit: r[2].trim(),
    target_name: r[3],
    target_unit: r[4].trim(),
    zh_name: r[5],
    unit_zh: r[6],
    conversion: r[7].trim(),
    note: r[8] || '',
  }));
}

function validateMap(map, table, wb) {
  const rows = wb.readSheet(table.sheet);
  const idCells = rows[table.idRow] || [];
  const unitCells = rows[table.unitRow] || [];
  const cols = [];
  for (let c = 4; c < idCells.length; c++) {
    const id = String(idCells[c] ?? '').trim();
    if (!id) continue;
    cols.push({ col: c, id, unit: String(unitCells[c] ?? '').trim() });
  }
  const colIds = new Set(cols.map((x) => x.id));
  const mapIds = new Set(map.map((m) => m.source_id));
  if (mapIds.size !== map.length) throw new Error(`${table.id}: duplicate source_id in map`);
  if (mapIds.size !== colIds.size || [...colIds].some((id) => !mapIds.has(id))) {
    const missing = [...colIds].filter((x) => !mapIds.has(x));
    const extra = [...mapIds].filter((x) => !colIds.has(x));
    throw new Error(`${table.id}: map source_id mismatch; missing=${missing.join('|')} extra=${extra.join('|')}`);
  }
  const byId = new Map(map.map((m) => [m.source_id, m]));
  for (const c of cols) {
    const m = byId.get(c.id);
    if (m.source_unit !== c.unit) throw new Error(`${table.id}: unit mismatch for ${c.id}: map=${m.source_unit} wb=${c.unit}`);
    if (m.table_id !== table.id) throw new Error(`${table.id}: table_id mismatch for ${c.id}: ${m.table_id}`);
    if (!['skip', 'identity', 'mg_to_g', 'g_to_mg'].includes(m.conversion)) {
      throw new Error(`${table.id}: bad conversion for ${c.id}: ${m.conversion}`);
    }
    if (m.conversion === 'skip') {
      if (m.target_name || m.target_unit || m.zh_name || m.unit_zh) throw new Error(`${table.id}: skip row ${c.id} must not carry target fields`);
    } else {
      if (!m.target_name || !m.target_unit || !m.zh_name || !m.unit_zh) throw new Error(`${table.id}: non-skip row ${c.id} missing target fields`);
    }
  }
  return cols;
}

function convert(amount, conversion) {
  if (conversion === 'identity') return amount;
  if (conversion === 'mg_to_g') return shiftDecimal(amount, -3);
  if (conversion === 'g_to_mg') return shiftDecimal(amount, 3);
  throw new Error('bad conversion ' + conversion);
}

function main() {
  ensureBaseline();

  // --- load baseline ---
  const foodsRows = readCsv(BASELINE.foods);
  if (foodsRows.length < 2) throw new Error('baseline foods empty');
  const foodsHeader = foodsRows[0];
  if (foodsHeader.join(',') !== 'food_id,source_database,countries,name_language,food_name,food_category_id,nutrient_count,publication_date') {
    throw new Error('unexpected baseline foods header: ' + foodsHeader.join(','));
  }
  const foodRows = foodsRows.slice(1);
  const foodByNo = new Map();
  const foodOrder = [];
  for (let i = 0; i < foodRows.length; i++) {
    const fid = foodRows[i][0];
    const m = String(fid).match(/^392-MEXT-(\d+)$/);
    if (!m) throw new Error(`unexpected JP food_id: ${fid}`);
    const no = String(Number(m[1])).padStart(5, '0');
    if (foodByNo.has(no)) throw new Error('duplicate food_no in baseline: ' + no);
    foodByNo.set(no, fid);
    foodOrder.push(fid);
  }

  const nutRowsRaw = readCsv(BASELINE.nutrients);
  if (nutRowsRaw[0].join(',') !== 'food_id,nutrient_name,unit,amount_per_100g') throw new Error('bad baseline food_nutrients header');
  const baseNutRows = nutRowsRaw.slice(1);
  const existingVal = new Map();
  const baseByFood = new Map();
  for (const r of baseNutRows) {
    const k = keyOf(r[0], r[1], r[2]);
    if (existingVal.has(k)) throw new Error('duplicate key in baseline: ' + k);
    existingVal.set(k, r[3]);
    if (!baseByFood.has(r[0])) baseByFood.set(r[0], []);
    baseByFood.get(r[0]).push(r);
  }

  const zhRowsRaw = readCsv(BASELINE.nutrientsZh);
  if (zhRowsRaw[0].join(',') !== 'food_id,nutrient_name_zh,nutrient_name_en,unit,unit_zh,amount_per_100g') {
    throw new Error('bad baseline translation_food_nutrients_zh header');
  }
  const baseZhRows = zhRowsRaw.slice(1);
  if (baseZhRows.length !== baseNutRows.length) throw new Error('baseline zh rows length mismatch');
  const baseZhByFood = new Map();
  for (let i = 0; i < baseZhRows.length; i++) {
    const z = baseZhRows[i];
    const n = baseNutRows[i];
    if (z[0] !== n[0] || z[2] !== n[1] || z[3] !== n[2] || z[5] !== n[3]) {
      throw new Error(`baseline zh/nutrient misalignment at row ${i + 2}`);
    }
    if (!baseZhByFood.has(z[0])) baseZhByFood.set(z[0], []);
    baseZhByFood.get(z[0]).push(z);
  }

  const foodsZhRaw = readCsv(BASELINE.foodsZh);
  if (foodsZhRaw[0].join(',') !== 'food_id,food_name_zh,food_name_ja,quality_grade,note,source_database,countries,name_language,food_category_id,nutrient_count,publication_date') {
    throw new Error('bad baseline translation foods_zh header');
  }
  const foodsZhRows = foodsZhRaw.slice(1);
  const foodsZhById = new Map(foodsZhRows.map((r) => [r[0], r]));
  if (foodsZhRows.length !== foodRows.length) throw new Error('baseline foods_zh length mismatch');

  // --- load mappings / add rows ---
  const zhVocab = loadZhVocab();
  const additionsByFood = new Map();
  const tableStats = {};
  const allTableOrder = [];

  for (const table of EXTRA_TABLES) {
    const mapFile = path.join(MAPS_DIR, table.map);
    if (!fs.existsSync(mapFile)) continue;
    allTableOrder.push(table.id);
    const map = readMap(mapFile);
    const wb = new Workbook(path.join(SOURCE_DIR, table.file));
    const cols = validateMap(map, table, wb);
    const byId = new Map(map.map((m) => [m.source_id, m]));
    const rows = wb.readSheet(table.sheet);
    const skippedColumns = cols.filter((c) => byId.get(c.id).conversion === 'skip').map((c) => c.id);
    const skipCompare = {};
    for (const c of skippedColumns) {
      const pair = (SKIP_COMPARE[table.id] || {})[c];
      if (pair) skipCompare[c] = { main_nutrient_name: pair[0], main_unit: pair[1], compared: 0, same: 0, different: 0, aux_missing: 0, missing_in_main: 0 };
    }
    const stats = {
      mapped_columns: cols.filter((c) => byId.get(c.id).conversion !== 'skip').map((c) => c.id),
      skipped_columns: skippedColumns,
      skipped_columns_nonempty_cells: {},
      skip_comparisons: skipCompare,
      orphans: [],
      added_rows: 0,
      duplicates: 0,
      conflicts: [],
      rows_read: 0,
    };
    for (const c of stats.skipped_columns) stats.skipped_columns_nonempty_cells[c] = 0;
    const orphanSet = new Set();
    const addedKeys = new Set();

    for (let i = table.dataStartRow; i < rows.length; i++) {
      const row = rows[i] || [];
      const no = String(row[1] ?? '').trim();
      if (!/^\d{5}$/.test(no)) continue;
      const foodId = foodByNo.get(no);
      if (!foodId) {
        if (!orphanSet.has(no)) { orphanSet.add(no); stats.orphans.push(no); }
        continue;
      }
      stats.rows_read++;
      for (const c of cols) {
        const m = byId.get(c.id);
        const amountRaw = parseAmount(row[c.col]);
        if (m.conversion === 'skip') {
          if (amountRaw !== null) stats.skipped_columns_nonempty_cells[c.id]++;
          const cmp = skipCompare[c.id];
          if (cmp) {
            const mainKey = keyOf(foodId, cmp.main_nutrient_name, cmp.main_unit);
            if (!existingVal.has(mainKey)) cmp.missing_in_main++;
            else if (amountRaw === null) { cmp.compared++; cmp.different++; cmp.aux_missing++; }
            else {
              cmp.compared++;
              if (existingVal.get(mainKey) === amountRaw) cmp.same++;
              else cmp.different++;
            }
          }
          continue;
        }
        if (amountRaw === null) continue;
        const amount = convert(amountRaw, m.conversion);
        const key = keyOf(foodId, m.target_name, m.target_unit);
        if (existingVal.has(key) || addedKeys.has(key)) {
          stats.duplicates++;
          const existing = existingVal.has(key) ? existingVal.get(key) : undefined;
          if (existing !== amount && existing !== undefined) {
            stats.conflicts.push({ food_id: foodId, nutrient_name: m.target_name, unit: m.target_unit, existing, incoming: amount, source_id: c.id });
          }
          continue;
        }
        addedKeys.add(key);
        existingVal.set(key, amount);
        let zh = m.zh_name;
        let unitZh = m.unit_zh;
        if (!zh || !unitZh) {
          const v = zhVocab.get(`${m.target_name}||${m.target_unit}`);
          if (!v) throw new Error(`no zh name for ${m.target_name}||${m.target_unit}`);
          zh = zh || v.zh;
          unitZh = unitZh || v.unitZh;
        }
        const nutRow = [foodId, m.target_name, m.target_unit, amount];
        const zhRow = [foodId, zh, m.target_name, m.target_unit, unitZh, amount];
        if (!additionsByFood.has(foodId)) additionsByFood.set(foodId, []);
        additionsByFood.get(foodId).push({
          tableOrder: allTableOrder.length - 1,
          colIndex: c.col,
          table_id: table.id,
          source_id: c.id,
          nutRow,
          zhRow,
        });
        stats.added_rows++;
      }
    }
    stats.orphans.sort();
    tableStats[table.id] = stats;
  }

  // --- assemble output in baseline food order ---
  const outNut = [['food_id', 'nutrient_name', 'unit', 'amount_per_100g']];
  const outZh = [['food_id', 'nutrient_name_zh', 'nutrient_name_en', 'unit', 'unit_zh', 'amount_per_100g']];
  const counts = new Map();
  const outFoodRows = [];
  const outFoodsZhRows = [];

  for (const fid of foodOrder) {
    const base = baseByFood.get(fid) || [];
    const baseZh = baseZhByFood.get(fid) || [];
    for (const r of base) outNut.push(r);
    for (const r of baseZh) outZh.push(r);
    const adds = (additionsByFood.get(fid) || []).slice().sort((a, b) =>
      a.tableOrder - b.tableOrder || a.colIndex - b.colIndex);
    for (const a of adds) { outNut.push(a.nutRow); outZh.push(a.zhRow); }
    counts.set(fid, base.length + adds.length);
  }

  for (const r of foodRows) {
    const copy = r.slice();
    while (copy.length < 8) copy.push('');
    copy[6] = String(counts.get(r[0]));
    outFoodRows.push(copy);
  }
  for (const r of foodsZhRows) {
    const copy = r.slice();
    while (copy.length < 11) copy.push('');
    copy[9] = String(counts.get(r[0]));
    outFoodsZhRows.push(copy);
  }

  fs.mkdirSync(path.dirname(OUT.nutrientsZh), { recursive: true });
  writeCsv(OUT.foods, [foodsHeader, ...outFoodRows], { bom: false });
  writeCsv(OUT.nutrients, outNut, { bom: false });
  writeCsv(OUT.foodsZh, [foodsZhRaw[0], ...outFoodsZhRows], { bom: true });
  writeCsv(OUT.nutrientsZh, outZh, { bom: true });

  // --- stats ---
  const pairs = new Set(outNut.slice(1).map((r) => `${r[1]}||${r[2]}`));
  const countVals = [...counts.values()];
  const hist = {};
  for (const v of countVals) hist[v] = (hist[v] || 0) + 1;
  const stats = {
    tables: tableStats,
    excluded_tables: EXCLUDED_TABLES.map((t) => ({ id: t.id, reason: t.reason })),
    final_foods: foodOrder.length,
    final_rows: outNut.length - 1,
    distinct_nutrient_pairs: pairs.size,
    nutrient_count: {
      min: Math.min(...countVals),
      max: Math.max(...countVals),
      mean: Number((countVals.reduce((a, b) => a + b, 0) / countVals.length).toFixed(2)),
      histogram: hist,
    },
  };
  fs.mkdirSync(AUDIT_DIR, { recursive: true });
  fs.writeFileSync(path.join(AUDIT_DIR, 'join_stats.json'), JSON.stringify(stats, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({
    final_foods: stats.final_foods,
    final_rows: stats.final_rows,
    pairs: stats.distinct_nutrient_pairs,
    nutrient_count: { min: stats.nutrient_count.min, max: stats.nutrient_count.max },
    tables: Object.fromEntries(Object.entries(tableStats).map(([k, v]) => [k, {
      added_rows: v.added_rows, orphans: v.orphans, duplicates: v.duplicates, skipped_columns: v.skipped_columns,
    }])),
  }, null, 2));
}

main();
