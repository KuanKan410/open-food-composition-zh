#!/usr/bin/env node
'use strict';
/**
 * Export all Q2/Q3 food-name translation rows of every repository library to
 * <library>/translation/Q2_Q3_REVIEW.csv with a common schema:
 *   food_id, source_database, name_language, food_name_original, food_name_zh, quality_grade, note
 *
 * Usage: node scripts/export_q2_q3_review.js
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('./jp/lib.js');

const ROOT = path.resolve(__dirname, '..');
const REPO = path.join(ROOT, 'repo');
const HEADER = ['food_id', 'source_database', 'name_language', 'food_name_original', 'food_name_zh', 'quality_grade', 'note'];

function main() {
  const summary = [];
  for (const ent of fs.readdirSync(REPO, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!ent.isDirectory()) continue;
    const tPath = path.join(REPO, ent.name, 'translation', 'foods_zh.csv');
    if (!fs.existsSync(tPath)) continue;
    const rows = readCsv(tPath);
    const h = rows[0];
    const iId = h.indexOf('food_id');
    const iSrc = h.indexOf('source_database');
    const iLang = h.indexOf('name_language');
    const iZh = h.indexOf('food_name_zh');
    const iGrade = h.indexOf('quality_grade');
    const iNote = h.indexOf('note');
    const iOrig = h.findIndex((x) => x.startsWith('food_name_') && x !== 'food_name_zh');
    if ([iId, iSrc, iLang, iZh, iGrade, iNote, iOrig].some((i) => i < 0)) {
      throw new Error(`${ent.name}: unexpected foods_zh header: ${h.join(',')}`);
    }
    const out = [HEADER];
    const counts = { Q1: 0, Q2: 0, Q3: 0 };
    for (const r of rows.slice(1)) {
      const grade = String(r[iGrade] || '').trim();
      counts[grade] = (counts[grade] || 0) + 1;
      if (grade === 'Q2' || grade === 'Q3') {
        out.push([r[iId], r[iSrc], r[iLang], r[iOrig], r[iZh], grade, r[iNote]]);
      }
    }
    const outPath = path.join(REPO, ent.name, 'translation', 'Q2_Q3_REVIEW.csv');
    writeCsv(outPath, out, { bom: true, eol: '\r\n' });
    summary.push({ library: ent.name, total: rows.length - 1, Q1: counts.Q1 || 0, Q2: counts.Q2 || 0, Q3: counts.Q3 || 0, exported: out.length - 1 });
  }
  console.log(JSON.stringify(summary, null, 2));
}

main();
