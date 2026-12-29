#!/usr/bin/env node
'use strict';
/**
 * Migrate all existing non-FIHD and FIHD food_id values to the ISO/dataset-source
 * string scheme:
 *   <ISO3>-<DATASET_CODE>-<source_food_id>
 *
 * Existing six libraries only (Swiss is added later). Also updates source chunks,
 * translations, audit CSV/TSV references, manifests and generates:
 *   repo/dataset_registry.csv
 *   repo/food_id_map.csv
 *
 * Usage: node scripts/migrate_food_ids.js [--dry-run]
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { readCsv, writeCsv } = require('./jp/lib.js');

const ROOT = path.resolve(__dirname, '..');
const REPO = path.join(ROOT, 'repo');
const DRY = process.argv.includes('--dry-run');

const REGISTRY = [
  { dir: 'USDA', dataset_code: 'USDA', iso_numeric: '840', source_database: 'USDA FoodData Central', official_name: 'USDA FoodData Central', official_url: 'https://fdc.nal.usda.gov', code_basis: 'official abbreviation', status: 'active' },
  { dir: 'AUSNUT', dataset_code: 'AUSNUT', iso_numeric: '036', source_database: 'AUSNUT (Australia)', official_name: 'AUSNUT 2011-13', official_url: 'https://www.foodstandards.gov.au/science/monitoringnutrients/ausnut/Pages/default.aspx', code_basis: 'official dataset name', status: 'active' },
  { dir: 'Ciqual', dataset_code: 'CIQUAL', iso_numeric: '250', source_database: 'Ciqual (France)', official_name: 'Ciqual French food composition table', official_url: 'https://ciqual.anses.fr', code_basis: 'official name normalized to uppercase', status: 'active' },
  { dir: 'CoFID', dataset_code: 'COFID', iso_numeric: '826', source_database: 'CoFID (UK)', official_name: "McCance & Widdowson's Composition of Foods Integrated Dataset (CoFID) 2021", official_url: 'https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid', code_basis: 'official stylization normalized to uppercase', status: 'active' },
  { dir: '日本食品標準成分表（八訂）', dataset_code: 'MEXT', iso_numeric: '392', source_database: 'MEXT (Japan)', official_name: 'Standard Tables of Food Composition in Japan 2020 (8th revised ed., 2023 supplement)', official_url: 'https://www.mext.go.jp/a_menu/syokuhinseibun/mext_00001.html', code_basis: 'publisher official English abbreviation', status: 'active', offset: 7000000 },
  { dir: '국가표준식품성분표（10.4）', dataset_code: 'RDA', iso_numeric: '410', source_database: 'RDA (Korea)', official_name: 'Korean Food Composition Database 10.4', official_url: 'https://koreanfood.rda.go.kr', code_basis: 'publisher official English abbreviation', status: 'active', offset: 8000000 },
  { dir: 'SwissFoodCompositionDatabase（7.1）', dataset_code: 'FSVO', iso_numeric: '756', source_database: 'FSVO (Switzerland)', official_name: 'Swiss Food Composition Database 7.1', official_url: 'https://naehrwertdaten.ch/en/', code_basis: 'publisher official English abbreviation', status: 'planned' },
];
const ACTIVE = REGISTRY.filter((x) => x.status === 'active');

function isCsvData(buf) {
  return buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
}
function readCsvRaw(file) {
  const buf = fs.readFileSync(file);
  return { rows: readCsv(file), bom: isCsvData(buf) };
}
function writeCsvRaw(file, rows, bom) {
  if (DRY) return;
  writeCsv(file, rows, { bom, eol: '\r\n' });
}

function mapLibId(oldId, lib) {
  const old = String(oldId).trim();
  let source;
  if (lib.offset !== undefined) {
    if (!/^\d+$/.test(old)) throw new Error(`${lib.dir}: non-numeric legacy id ${old}`);
    source = String(Number(old) - lib.offset);
    if (!/^\d+$/.test(source) || Number(source) < 0) throw new Error(`${lib.dir}: bad offset id ${old}`);
  } else {
    if (!/^[A-Za-z0-9._]+$/.test(old)) throw new Error(`${lib.dir}: invalid source id ${old}`);
    source = old;
  }
  return { newId: `${lib.iso_numeric}-${lib.dataset_code}-${source}`, sourceId: source };
}

function transformCsv(file, lib, mapping) {
  const { rows, bom } = readCsvRaw(file);
  if (!rows.length) return 0;
  const hi = rows[0].indexOf('food_id');
  if (hi < 0) return 0;
  let changed = 0;
  for (let i = 1; i < rows.length; i++) {
    const old = rows[i][hi];
    if (!old) continue;
    let m = mapping.get(String(old).trim());
    if (!m) {
      m = mapLibId(old, lib);
      mapping.set(String(old).trim(), m.newId);
    }
    if (rows[i][hi] !== m) { rows[i][hi] = m; changed++; }
  }
  writeCsvRaw(file, rows, bom);
  return changed;
}

function transformTsv(file, lib, mapping) {
  if (!fs.existsSync(file)) return 0;
  const buf = fs.readFileSync(file, 'utf8');
  const bom = buf.charCodeAt(0) === 0xfeff;
  const lines = buf.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (!lines[0]) return 0;
  const head = lines[0].split('\t');
  const hi = head.indexOf('food_id');
  if (hi < 0) return 0;
  let changed = 0;
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const parts = lines[i].split('\t');
    const old = parts[hi] && parts[hi].trim();
    if (!old) continue;
    const m = mapping.get(old) || mapLibId(old, lib).newId;
    if (parts[hi] !== m) { parts[hi] = m; lines[i] = parts.join('\t'); changed++; }
  }
  if (!DRY) fs.writeFileSync(file, (bom ? '\uFEFF' : '') + lines.join('\n'), 'utf8');
  return changed;
}

function walkCsv(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkCsv(p, out);
    else if (ent.name.endsWith('.csv')) out.push(p);
  }
  return out;
}

function updateManifestIds(file, lib, mapping) {
  if (!fs.existsSync(file)) return;
  const txt = fs.readFileSync(file, 'utf8');
  const bom = txt.charCodeAt(0) === 0xfeff;
  const j = JSON.parse(txt.replace(/^\uFEFF/, ''));
  let changed = 0;
  const walk = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    for (const [k, v] of Object.entries(obj)) {
      if ((k === 'food_id_from' || k === 'food_id_to') && v != null && String(v) !== '') {
        const old = String(v).trim();
        const m = mapping.get(old) || mapLibId(old, lib).newId;
        if (obj[k] !== m) { obj[k] = m; changed++; }
      } else if (typeof v === 'object') walk(v);
    }
  };
  walk(j);
  if (changed && !DRY) fs.writeFileSync(file, (bom ? '\uFEFF' : '') + JSON.stringify(j, null, 2) + '\n', 'utf8');
}

function updateManifestObject(obj, mapping) {
  let changed = 0;
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if ((k === 'food_id_from' || k === 'food_id_to') && v != null && String(v) !== '') {
        const old = String(v).trim();
        const m = mapping.get(old);
        if (m && o[k] !== m) { o[k] = m; changed++; }
      } else if (typeof v === 'object') walk(v);
    }
  };
  walk(obj);
  return changed;
}

function updateAuditChecksums(dir) {
  const file = path.join(dir, 'CHECKSUMS.sha256');
  if (!fs.existsSync(file)) return 0;
  const lines = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  let changed = 0;
  const out = lines.map((line) => {
    const m = line.match(/^([0-9a-f]{64}) \*(.+)$/);
    if (!m) throw new Error('bad checksum line: ' + line);
    const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, m[2]))).digest('hex');
    if (h !== m[1]) changed++;
    return h + ' *' + m[2];
  });
  if (!DRY && changed) fs.writeFileSync(file, out.join('\n') + '\n', 'utf8');
  return changed;
}

function replaceMappedInText(file, mapping) {
  if (!fs.existsSync(file)) return 0;
  const buf = fs.readFileSync(file, 'utf8');
  const bom = buf.charCodeAt(0) === 0xfeff;
  let text = buf.replace(/^\uFEFF/, '');
  let count = 0;
  for (const [old, neu] of mapping) {
    const re = new RegExp(`(?<![0-9A-Za-z-])${old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![0-9A-Za-z-])`, 'g');
    text = text.replace(re, () => { count++; return neu; });
  }
  if (count && !DRY) fs.writeFileSync(file, (bom ? '\uFEFF' : '') + text, 'utf8');
  return count;
}

function main() {
  const mappings = new Map(); // lib.dir -> Map(old -> new)
  const oldFoodsByLib = new Map();
  const report = { csvFiles: 0, rows: 0, tsv: 0, manifests: 0, docs: 0, byLib: {} };

  for (const lib of ACTIVE) {
    const map = new Map();
    mappings.set(lib.dir, map);
    const libDir = path.join(REPO, lib.dir);
    const foodsFile = path.join(libDir, 'foods.csv');
    const foods = readCsv(foodsFile);
    const hi = foods[0].indexOf('food_id');
    if (foods.slice(1).some((row) => String(row[hi]).startsWith(`${lib.iso_numeric}-${lib.dataset_code}-`))) {
      throw new Error(`already migrated ${lib.dir}; refusing to run migration twice`);
    }
    oldFoodsByLib.set(lib.dir, foods);
    for (const row of foods.slice(1)) {
      const old = String(row[hi]).trim();
      if (!map.has(old)) map.set(old, mapLibId(old, lib).newId);
    }
    report.byLib[lib.dir] = { foods: foods.length - 1, ids: map.size };
    for (const file of walkCsv(libDir)) {
      const n = transformCsv(file, lib, map);
      if (n) { report.csvFiles++; report.rows += n; }
    }
  }

  // JP/KR source workspace artifacts and legacy baselines
  const sourceLibs = [
    { dir: 'JP', lib: ACTIVE.find((x) => x.dataset_code === 'MEXT') },
    { dir: 'KR', lib: ACTIVE.find((x) => x.dataset_code === 'RDA') },
  ];
  for (const { dir, lib } of sourceLibs) {
    const map = mappings.get(lib.dir);
    for (const file of walkCsv(path.join(ROOT, 'sources', dir))) {
      const n = transformCsv(file, lib, map);
      if (n) { report.csvFiles++; report.rows += n; }
    }
    updateManifestIds(path.join(ROOT, 'sources', dir, 'chunks', 'MANIFEST.json'), lib, map);
    report.manifests++;
    if (dir === 'KR') {
      // q2 overrides source is scripts/kr/q2_overrides.tsv (legacy cell IDs in first column)
      const q2 = path.join(ROOT, 'scripts', 'kr', 'q2_overrides.tsv');
      if (fs.existsSync(q2)) {
        const txt = fs.readFileSync(q2, 'utf8');
        const out = txt.split(/\r?\n/).map((line) => {
          if (!line.trim()) return line;
          const parts = line.split('\t');
          const m = map.get(parts[0]);
          if (m) { parts[0] = m; report.tsv++; }
          return parts.join('\t');
        }).join('\n');
        if (!DRY) fs.writeFileSync(q2, out, 'utf8');
      }
    }
  }
  // Aggregate chunks manifest (has independent JP/KR sections; use each library's own map).
  const aggPath = path.join(ROOT, 'sources', 'CHUNKS_MANIFEST.json');
  if (fs.existsSync(aggPath)) {
    const txt = fs.readFileSync(aggPath, 'utf8');
    const bom = txt.charCodeAt(0) === 0xfeff;
    const agg = JSON.parse(txt.replace(/^\uFEFF/, ''));
    const jpMap = mappings.get(ACTIVE.find((x) => x.dataset_code === 'MEXT').dir);
    const krMap = mappings.get(ACTIVE.find((x) => x.dataset_code === 'RDA').dir);
    let n = 0;
    if (agg.JP) n += updateManifestObject(agg.JP, jpMap);
    if (agg.KR) n += updateManifestObject(agg.KR, krMap);
    if (n && !DRY) fs.writeFileSync(aggPath, (bom ? '\uFEFF' : '') + JSON.stringify(agg, null, 2) + '\n', 'utf8');
    if (n) report.manifests++;
  }

  // JP baseline CSV files are used by join_extra; migrate as JP
  const jpLib = ACTIVE.find((x) => x.dataset_code === 'MEXT');
  const jpMap = mappings.get(jpLib.dir);
  for (const file of walkCsv(path.join(ROOT, 'scripts', 'jp', 'baseline'))) {
    const n = transformCsv(file, jpLib, jpMap);
    if (n) { report.csvFiles++; report.rows += n; }
  }

  // Replace legacy IDs in audit/QA markdown docs (exact token occurrences)
  const mdFiles = [];
  for (const lib of ACTIVE) {
    const d = path.join(REPO, lib.dir);
    const walk = (dir) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(p);
        else if (ent.name.endsWith('.md') && p.includes(`${path.sep}translation${path.sep}`)) mdFiles.push(p);
      }
    };
    walk(d);
  }
  for (const f of mdFiles) {
    for (const map of mappings.values()) {
      if (replaceMappedInText(f, map)) report.docs++;
    }
  }

  // Write registry and mapping files (only once, deterministic)
  if (!DRY) {
    writeCsv(path.join(REPO, 'dataset_registry.csv'), [
      ['dataset_code', 'iso_numeric', 'source_database', 'official_name', 'official_url', 'code_basis', 'status'],
      ...REGISTRY.map((x) => [x.dataset_code, x.iso_numeric, x.source_database, x.official_name, x.official_url, x.code_basis, x.status]),
    ], { bom: false, eol: '\r\n' });
    const mapRows = [['source_database', 'old_food_id', 'new_food_id', 'source_food_id']];
    for (const lib of ACTIVE) {
      const foods = oldFoodsByLib.get(lib.dir);
      const hi = foods[0].indexOf('food_id');
      const map = mappings.get(lib.dir);
      for (const row of foods.slice(1)) {
        const old = String(row[hi]).trim();
        const newId = map.get(old);
        const m = newId.match(/^([0-9]{3})-([A-Z0-9]+)-(.+)$/);
        if (!m) throw new Error(`bad new food_id ${newId}`);
        mapRows.push([lib.source_database, old, newId, m[3]]);
      }
    }
    writeCsv(path.join(REPO, 'food_id_map.csv'), mapRows, { bom: false, eol: '\r\n' });
  }

  for (const dir of [
    path.join(REPO, '日本食品標準成分表（八訂）', 'translation', 'audit'),
    path.join(REPO, '국가표준식품성분표（10.4）', 'translation', 'audit'),
  ]) {
    const n = updateAuditChecksums(dir);
    if (n) report.checksums = (report.checksums || 0) + n;
  }

  console.log(JSON.stringify(report, null, 2));
}

main();
