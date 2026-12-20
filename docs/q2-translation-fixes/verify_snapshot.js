#!/usr/bin/env node
'use strict';
// Read-only verification for the Q2 translation fixes branch.
// Run from anywhere: node docs/q2-translation-fixes/verify_snapshot.js
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const MAP = {
  'USDA': { dir: 'USDA', rows: 13658, Q1: 12301, Q2: 1357, Q3: 0, dupGroups: 260, dupRows: 568 },
  'AUSNUT': { dir: 'AUSNUT', rows: 3735, Q1: 3551, Q2: 184, Q3: 0, dupGroups: 0, dupRows: 0 },
  'Ciqual': { dir: 'Ciqual', rows: 3442, Q1: 2326, Q2: 1116, Q3: 0, dupGroups: 7, dupRows: 14 },
  'CoFID': { dir: 'CoFID', rows: 2886, Q1: 2750, Q2: 136, Q3: 0, dupGroups: 2, dupRows: 4 },
  'MEXT': { dir: '日本食品標準成分表（八訂）', rows: 2538, Q1: 2500, Q2: 38, Q3: 0, dupGroups: 0, dupRows: 0 },
  'RDA': { dir: '국가표준식품성분표（10.4）', rows: 3366, Q1: 2678, Q2: 688, Q3: 0, dupGroups: 0, dupRows: 0 },
  'FSVO': { dir: 'SwissFoodCompositionDatabase（7.1）', rows: 1246, Q1: 1131, Q2: 115, Q3: 0, dupGroups: 0, dupRows: 0 },
};
function parseCsv(buf) {
  let s = buf.toString('utf8');
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  const rows = []; let row = [], field = '', inQ = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQ) {
      if (c === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = ''; rows.push(row); row = [];
    } else field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  while (rows.length && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') rows.pop();
  return rows;
}
function fail(msg) { console.error('FAIL: ' + msg); process.exitCode = 1; }
function assert(cond, msg) { if (!cond) fail(msg); }
function load(rel) { return parseCsv(fs.readFileSync(path.join(ROOT, rel))); }
const foods = {};
for (const [db, exp] of Object.entries(MAP)) {
  const rows = load(`${exp.dir}/translation/foods_zh.csv`);
  const h = rows[0], iId = h.indexOf('food_id'), iZh = h.indexOf('food_name_zh'), iG = h.indexOf('quality_grade'), iN = h.indexOf('note');
  assert(iId >= 0 && iZh >= 0 && iG >= 0 && iN >= 0, `${db}: header missing columns`);
  const data = rows.slice(1);
  assert(data.length === exp.rows, `${db}: row count ${data.length} != ${exp.rows}`);
  assert(new Set(data.map(r => r[iId])).size === data.length, `${db}: duplicate food_id`);
  const c = { Q1: 0, Q2: 0, Q3: 0 }; const names = new Map();
  for (const r of data) { c[r[iG]] = (c[r[iG]] || 0) + 1; const k = r[iZh]; if (!names.has(k)) names.set(k, 0); names.set(k, names.get(k) + 1); }
  assert(c.Q1 === exp.Q1 && c.Q2 === exp.Q2 && c.Q3 === exp.Q3, `${db}: grades ${JSON.stringify(c)} != expected`);
  const dg = [...names.values()].filter(v => v > 1);
  assert(dg.length === exp.dupGroups && dg.reduce((a, b) => a + b, 0) === exp.dupRows, `${db}: duplicate groups ${dg.length}/${dg.reduce((a,b)=>a+b,0)} != ${exp.dupGroups}/${exp.dupRows}`);
  // Q2/Q3 review consistency
  const review = load(`${exp.dir}/translation/Q2_Q3_REVIEW.csv`);
  assert(JSON.stringify(review[0]) === JSON.stringify(['food_id','source_database','name_language','food_name_original','food_name_zh','quality_grade','note']), `${db}: Q2_Q3_REVIEW header mismatch`);
  const origCol = h.findIndex(x => x.startsWith('food_name_') && x !== 'food_name_zh');
  const iSrc = h.indexOf('source_database'), iLang = h.indexOf('name_language');
  const expected = data.filter(r => r[iG] === 'Q2' || r[iG] === 'Q3');
  assert(review.length - 1 === expected.length, `${db}: review rows ${review.length - 1} != ${expected.length}`);
  for (let i = 0; i < expected.length; i++) {
    const r = expected[i], q = review[i + 1];
    const want = [r[iId], r[iSrc], r[iLang], r[origCol], r[iZh], r[iG], r[iN]];
    assert(q && JSON.stringify(q) === JSON.stringify(want), `${db}: review row mismatch at ${i}: ${q && q[0]}`);
    if (process.exitCode) break;
  }
  foods[db] = new Map(data.map(r => [r[iId], { row: r, iZh, iG, iN, zh: r[iZh], grade: r[iG], note: r[iN] }]));
}
// FIX_LOG checks
const log = load('docs/q2-translation-fixes/FIX_LOG.csv');
assert(JSON.stringify(log[0]) === JSON.stringify(['database','food_id','old_zh','new_zh','decision','fix_basis','old_grade','new_grade']), 'FIX_LOG header mismatch');
const lh = log[0], li = Object.fromEntries(lh.map((x, i) => [x, i]));
let fix = 0, keep = 0; const dec = {};
const UNC = /待核定|未确认|无统一中文名|无通行中文名|无通用中文名|描述性|按字面|字面译|含义不明确|未指明具体|不明确/;
for (const r of log.slice(1)) {
  const db = r[li.database], id = r[li.food_id], d = r[li.decision];
  dec[d] = (dec[d] || 0) + 1;
  const f = foods[db] && foods[db].get(id);
  assert(!!f, `FIX_LOG unknown food ${db} ${id}`);
  if (!f) continue;
  if (d === 'fix_untranslated' || d === 'fix_mistranslation') {
    fix++;
    assert(f.grade === 'Q1' && f.zh === r[li.new_zh], `fix row mismatch ${id}`);
    assert(!UNC.test(f.note), `fix row has unresolved note ${id}: ${f.note}`);
  } else if (d === 'keep_q2') {
    keep++;
    assert(f.grade === 'Q2' && f.zh === r[li.new_zh], `keep row mismatch ${id}`);
  } else fail(`unexpected decision ${d} for ${id}`);
}
assert(log.length - 1 === 3729, `FIX_LOG rows ${log.length - 1} != 3729`);
assert(fix === 95 && keep === 3634, `FIX_LOG fix/keep ${fix}/${keep} != 95/3634`);
assert(dec.verify_ok === undefined, 'FIX_LOG still has verify_ok decisions');
// README counts
const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
assert(readme.includes('当前所有库的 Q3 均为 0，因此清单实际只包含 Q2 条目；Q2 合计 3,634 条。'), 'README Q2 total stale');
assert(readme.includes('| USDA | 12,301 | 1,357 | 0 |'), 'README USDA row stale');
assert(readme.includes('| Ciqual | 2,326 | 1,116 | 0 |'), 'README Ciqual row stale');
assert(readme.includes('| **合计** | **27,237** | **3,634** | **0** | — |'), 'README total row stale');
if (!process.exitCode) {
  console.log('OK: 7 libraries, 30,871 foods; Q1 27,237 / Q2 3,634 / Q3 0; FIX_LOG fix=', fix, 'keep=', keep);
}
