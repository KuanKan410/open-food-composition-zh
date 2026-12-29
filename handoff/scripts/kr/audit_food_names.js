#!/usr/bin/env node
'use strict';
/**
 * Audit merged KR food-name translations:
 *  - grade distribution, duplicate zh names, locked trailing state terms
 *  - phrase consistency table (last Korean comma token -> zh tail)
 *  - locked cut terms (등심/안심/...)
 *  - optional: write Q2_REVIEW.csv from current Q2 rows (--write-q2)
 *
 * Usage: node scripts/kr/audit_food_names.js [--write-q2]
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const SRC = path.join(ROOT, 'sources', 'KR', 'translation', 'foods_zh.csv');
const AUDIT = path.join(ROOT, 'repo', '국가표준식품성분표（10.4）', 'translation', 'audit');

const LOCKED = {
  '생것': '生的', '말린것': '干制', '삶은것': '水煮', '데친것': '焯水',
  '구운것': '烤制', '찐것': '蒸制', '볶은것': '炒制', '튀긴것': '油炸',
};
const PART_TERMS = {
  '등심': '外脊', '안심': '里脊', '삼겹살': '五花肉', '갈비': '排骨',
  '앞다리': '前腿', '뒷다리': '后腿', '사태': '腱子肉', '우둔': '臀肉',
  '목심': '肩胛肉', '채끝': '西冷',
};

function main() {
  const writeQ2 = process.argv.includes('--write-q2');
  const rows = readCsv(SRC);
  const header = rows[0];
  const idx = Object.fromEntries(header.map((h, i) => [h, i]));
  const data = rows.slice(1).map((r) => ({
    food_id: r[idx.food_id],
    zh: r[idx.food_name_zh],
    ko: r[idx.food_name_ko],
    grade: r[idx.quality_grade],
    note: r[idx.note],
  }));

  const grades = {};
  for (const r of data) grades[r.grade] = (grades[r.grade] || 0) + 1;

  const dupMap = new Map();
  for (const r of data) {
    if (!dupMap.has(r.zh)) dupMap.set(r.zh, []);
    dupMap.get(r.zh).push(r);
  }
  const dupGroups = [...dupMap.entries()].filter(([, v]) => v.length > 1);

  const lockedViolations = [];
  for (const r of data) {
    const parts = r.ko.split(',').map((s) => s.trim());
    const last = parts[parts.length - 1];
    if (LOCKED[last] && !r.zh.replace(/\s/g, '').endsWith(LOCKED[last])) {
      lockedViolations.push({ food_id: r.food_id, ko: r.ko, zh: r.zh });
    }
  }

  // phrase consistency: last Korean comma token -> trailing zh segment
  const tailMap = new Map();
  for (const r of data) {
    const parts = r.ko.split(',').map((s) => s.trim());
    const last = parts[parts.length - 1];
    const segs = r.zh.split(/[，,]/);
    const tail = segs[segs.length - 1].trim();
    if (!tailMap.has(last)) tailMap.set(last, { count: 0, tails: new Map() });
    const t = tailMap.get(last);
    t.count++;
    t.tails.set(tail, (t.tails.get(tail) || 0) + 1);
  }

  const phraseRows = [['term', 'ko_count', 'zh_main', 'zh_main_count', 'other_zh']];
  const phraseSummary = [];
  for (const [term, v] of [...tailMap.entries()].sort((a, b) => b[1].count - a[1].count)) {
    if (v.count < 2) continue;
    const sorted = [...v.tails.entries()].sort((a, b) => b[1] - a[1]);
    const [main, mainCount] = sorted[0];
    const others = sorted.slice(1).map(([z, c]) => `${z}:${c}`).join('; ');
    phraseRows.push([term, v.count, main, mainCount, others]);
    phraseSummary.push({ term, ko_count: v.count, zh_main: main, zh_main_count: mainCount, other_zh: others });
  }

  // locked cut/part terms: check Chinese contains expected mapping
  const partSummary = [];
  for (const [term, expected] of Object.entries(PART_TERMS)) {
    const hits = data.filter((r) => r.ko.split(',').map((s) => s.trim()).includes(term));
    if (!hits.length) continue;
    const ok = hits.filter((r) => r.zh.includes(expected));
    const bad = hits.filter((r) => !r.zh.includes(expected));
    partSummary.push({
      term, expected, count: hits.length, ok: ok.length, bad: bad.length,
      bad_samples: bad.slice(0, 15).map((r) => `${r.food_id}:${r.zh}`),
    });
    phraseRows.push([term, hits.length, expected, ok.length, bad.map((r) => r.zh).slice(0, 10).join('; ')]);
  }

  const punctuationWarnings = data.filter((r) => /[,()]/.test(r.zh)).map((r) => `${r.food_id}:${r.zh}`);
  const hangulInZh = data.filter((r) => /[가-힣]/.test(r.zh)).map((r) => `${r.food_id}:${r.zh}`);
  const emptyZh = data.filter((r) => !r.zh || !r.zh.trim()).map((r) => r.food_id);

  fs.mkdirSync(AUDIT, { recursive: true });
  writeCsv(path.join(AUDIT, 'phrase_consistency.csv'), phraseRows, { bom: true, eol: '\r\n' });

  let q2Count = null;
  if (writeQ2) {
    const q2 = data.filter((r) => r.grade === 'Q2');
    const rowsOut = [['food_id', 'food_name_ko', 'food_name_zh', 'quality_grade', 'note']];
    for (const r of q2) rowsOut.push([r.food_id, r.ko, r.zh, r.grade, r.note]);
    writeCsv(path.join(AUDIT, 'Q2_REVIEW.csv'), rowsOut, { bom: true, eol: '\r\n' });
    q2Count = q2.length;
  }

  const summary = {
    rows: data.length,
    grades,
    duplicate_zh_groups: dupGroups.length,
    duplicates: dupGroups.map(([zh, v]) => ({ zh, items: v.map((r) => `${r.food_id}:${r.ko}`) })),
    locked_violations: lockedViolations,
    locked_cuts: partSummary,
    punctuation_warnings: punctuationWarnings.length,
    punctuation_samples: punctuationWarnings.slice(0, 20),
    hangul_in_zh: hangulInZh.length,
    hangul_samples: hangulInZh.slice(0, 20),
    empty_zh: emptyZh.length,
    q2_written: q2Count,
  };
  console.log(JSON.stringify(summary, null, 2));
}

main();
