#!/usr/bin/env node
'use strict';
/**
 * Audit merged CA food-name translations:
 *  - grade distribution, duplicate zh names, punctuation/Latin warnings
 *  - locked state-term checks (English trailing state -> required zh term)
 *  - phrase consistency table (English last comma token -> trailing zh segment)
 *  - optional: write initial Q2_REVIEW.csv from current Q2/Q3 rows (--write-q2)
 *    Refuses to overwrite an existing Q2_REVIEW.csv unless --force is given too.
 *
 * Usage: node scripts/ca/audit_food_names.js [--write-q2 [--force]]
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const SRC = path.join(ROOT, 'sources', 'CA', 'translation', 'foods_zh.csv');
const AUDIT = path.join(ROOT, 'repo', 'CanadianNutrientFile（2026）', 'translation', 'audit');

const LOCKED_STATES = {
  raw: ['生的'],
  cooked: ['熟制'],
  roasted: ['烤制'],
  baked: ['烘焙'],
  broiled: ['炙烤'],
  toasted: ['烤制'],
  fried: ['油炸'],
  'pan-fried': ['煎制'],
  'pan fried': ['煎制'],
  'stir-fried': ['炒制'],
  'stir fried': ['炒制'],
  boiled: ['水煮'],
  steamed: ['蒸制'],
  braised: ['炖制'],
  stewed: ['炖煮'],
  simmered: ['文火炖煮', '慢炖'],
  heated: ['加热'],
  microwaved: ['微波加热'],
  smoked: ['熏制'],
  pickled: ['腌渍'],
  dried: ['干制'],
  dehydrated: ['脱水'],
  frozen: ['冷冻'],
  canned: ['罐头'],
  'ready-to-serve': ['即食'],
  'ready to eat': ['即食'],
  'ready-to-eat': ['即食'],
  'ready-to-drink': ['即饮'],
  unprepared: ['未调制'],
  homemade: ['自制'],
  commercial: ['市售'],
  plain: ['原味'],
  'with salt': ['加盐'],
  'salt added': ['加盐'],
  unsalted: ['无盐添加'],
  'reduced sodium': ['减钠'],
  'low sodium': ['低钠'],
  'reduced fat': ['减脂'],
  'low fat': ['低脂'],
  'fat free': ['无脂'],
  sweetened: ['加糖'],
  unsweetened: ['无糖'],
  'no added sugar': ['无添加糖'],
  'all flavours': ['所有口味'],
  'all stages': ['各阶段'],
  'all classes': ['所有类别'],
};

const PHRASE_CHECKS = [
  {
    term: 'ready to eat cereal',
    match: (r) => /^Cereal,\s*ready to eat/i.test(r.en),
    expected: '即食谷物',
    ok: (r) => r.zh.startsWith('即食谷物'),
  },
  {
    term: 'Indigenous',
    match: (r) => /\bIndigenous\b/i.test(r.en),
    expected: '原住民',
    ok: (r) => r.zh.includes('原住民'),
  },
  {
    term: 'M.F. milk fat notation',
    match: (r) => /\bM\.F\.\b/i.test(r.en),
    expected: '乳脂',
    ok: (r) => r.zh.includes('乳脂') && !r.zh.includes('M.F.'),
  },
  {
    term: 'Yogourt (yogurt)',
    match: (r) => /Yogourt \(yogurt\)/i.test(r.en),
    expected: '酸奶',
    ok: (r) => r.zh.includes('酸奶') && !r.zh.includes('Yogourt'),
  },
  {
    term: 'fat-free',
    match: (r) => /\bfat free\b/i.test(r.en),
    expected: '无脂',
    ok: (r) => r.zh.includes('无脂'),
  },
  {
    term: 'reduced sodium',
    match: (r) => /\breduced sodium\b/i.test(r.en),
    expected: '减钠',
    ok: (r) => r.zh.includes('减钠'),
  },
  {
    term: 'ready-to-drink',
    match: (r) => /\bready-to-drink\b/i.test(r.en),
    expected: '即饮',
    ok: (r) => r.zh.includes('即饮'),
  },
];

function lastEnglishTerm(en) {
  let s = String(en || '').trim();
  while (/\([^()]*\)\s*$/.test(s)) s = s.replace(/\([^()]*\)\s*$/, '').trim();
  const parts = s.split(',').map((t) => t.trim()).filter(Boolean);
  return (parts[parts.length - 1] || '').toLowerCase();
}

function main() {
  const writeQ2 = process.argv.includes('--write-q2');
  const force = process.argv.includes('--force');
  const q2Path = path.join(AUDIT, 'Q2_REVIEW.csv');
  if (writeQ2 && fs.existsSync(q2Path) && !force) {
    console.error(
      `Error: ${q2Path} already exists; refusing to overwrite it. ` +
      'Re-run with --write-q2 --force to overwrite intentionally.'
    );
    process.exitCode = 1;
    return;
  }
  const rows = readCsv(SRC);
  const header = rows[0];
  const idx = Object.fromEntries(header.map((h, i) => [h, i]));
  const data = rows.slice(1).map((r) => ({
    food_id: r[idx.food_id],
    zh: r[idx.food_name_zh],
    en: r[idx.food_name_en],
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
    const last = lastEnglishTerm(r.en);
    const accepted = LOCKED_STATES[last];
    if (!accepted) continue;
    const zhCompact = r.zh.replace(/\s/g, '');
    if (!accepted.some((term) => zhCompact.includes(term))) {
      lockedViolations.push({ food_id: r.food_id, en: r.en, zh: r.zh, last, expected: accepted });
    }
  }

  const tailMap = new Map();
  for (const r of data) {
    const parts = r.en.split(',').map((s) => s.trim());
    const last = parts[parts.length - 1];
    const segs = r.zh.split(/[，,]/);
    const tail = segs[segs.length - 1].trim();
    if (!tailMap.has(last)) tailMap.set(last, { count: 0, tails: new Map() });
    const t = tailMap.get(last);
    t.count++;
    t.tails.set(tail, (t.tails.get(tail) || 0) + 1);
  }

  const phraseRows = [['term', 'en_count', 'zh_main', 'zh_main_count', 'other_zh']];
  for (const [term, v] of [...tailMap.entries()].sort((a, b) => b[1].count - a[1].count)) {
    if (v.count < 2) continue;
    const sorted = [...v.tails.entries()].sort((a, b) => b[1] - a[1]);
    const [main, mainCount] = sorted[0];
    const others = sorted.slice(1).map(([z, c]) => `${z}:${c}`).join('; ');
    phraseRows.push([term, v.count, main, mainCount, others]);
  }

  const phraseChecks = [];
  for (const check of PHRASE_CHECKS) {
    const hits = data.filter((r) => check.match(r));
    if (!hits.length) continue;
    const ok = hits.filter((r) => check.ok(r));
    const bad = hits.filter((r) => !check.ok(r));
    phraseChecks.push({
      term: check.term,
      expected: check.expected,
      count: hits.length,
      ok: ok.length,
      bad: bad.length,
      bad_samples: bad.slice(0, 15).map((r) => `${r.food_id}:${r.zh}`),
    });
    phraseRows.push([
      check.term, hits.length, check.expected, ok.length,
      bad.map((r) => `${r.food_id}:${r.zh}`).slice(0, 10).join('; '),
    ]);
  }

  const punctuationWarnings = data.filter((r) => /[,()]/.test(r.zh)).map((r) => `${r.food_id}:${r.zh}`);
  const latinInZh = data.filter((r) => /[A-Za-z]/.test(r.zh)).map((r) => `${r.food_id}:${r.zh}`);
  const emptyZh = data.filter((r) => !r.zh || !r.zh.trim()).map((r) => r.food_id);

  fs.mkdirSync(AUDIT, { recursive: true });
  writeCsv(path.join(AUDIT, 'phrase_consistency.csv'), phraseRows, { bom: true, eol: '\r\n' });

  let q2Count = null;
  if (writeQ2) {
    const q2 = data.filter((r) => r.grade === 'Q2' || r.grade === 'Q3');
    const rowsOut = [['food_id', 'food_name_en', 'food_name_zh', 'quality_grade', 'note']];
    for (const r of q2) rowsOut.push([r.food_id, r.en, r.zh, r.grade, r.note]);
    writeCsv(q2Path, rowsOut, { bom: true, eol: '\r\n' });
    q2Count = q2.length;
  }

  const summary = {
    rows: data.length,
    grades,
    duplicate_zh_groups: dupGroups.length,
    duplicates: dupGroups.map(([zh, v]) => ({ zh, items: v.map((r) => `${r.food_id}:${r.en}`) })),
    locked_violations: lockedViolations,
    phrase_checks: phraseChecks,
    punctuation_warnings: punctuationWarnings.length,
    punctuation_samples: punctuationWarnings.slice(0, 20),
    latin_in_zh: latinInZh.length,
    latin_samples: latinInZh.slice(0, 30),
    empty_zh: emptyZh.length,
    q2_written: q2Count,
  };
  console.log(JSON.stringify(summary, null, 2));
}

main();
