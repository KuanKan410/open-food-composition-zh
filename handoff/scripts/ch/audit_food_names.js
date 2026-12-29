#!/usr/bin/env node
'use strict';
/**
 * Audit merged CH food-name translations:
 *  - grade distribution, duplicate zh names, punctuation, Latin letters
 *  - locked state-term checks (English trailing state -> required zh term)
 *  - phrase consistency table (English last comma token -> trailing zh segment)
 *  - fixed cross-chunk phrase checks (roasted/salted, iodized salt, filet, loin,
 *    piccata, Nutella, Petit Beurre, braised, prepared (with milk))
 *  - optional: write Q2_REVIEW.csv from current Q2/Q3 rows (--write-q2)
 *    Refuses to overwrite an existing Q2_REVIEW.csv unless --force is given too.
 *
 * Usage: node scripts/ch/audit_food_names.js [--write-q2 [--force]]
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const SRC = path.join(ROOT, 'sources', 'CH', 'translation', 'foods_zh.csv');
const AUDIT = path.join(ROOT, 'repo', 'SwissFoodCompositionDatabase（7.1）', 'translation', 'audit');

const LOCKED_STATES = {
  raw: ['生的'],
  dried: ['干制'],
  cooked: ['熟制'],
  steamed: ['蒸制'],
  roasted: ['烤制'],
  baked: ['烘焙'],
  fried: ['油炸'],
  boiled: ['水煮'],
  frozen: ['冷冻'],
  canned: ['罐头'],
  smoked: ['熏制'],
  pasteurized: ['巴氏杀菌'],
  unsalted: ['无盐添加'],
  salted: ['加盐'],
  prepared: ['预制', '调制'],
  homemade: ['自制'],
  'home-made': ['自制'],
};

const PHRASE_CHECKS = [
  {
    term: 'roasted, salted',
    match: (r) => /roasted,\s*salted/i.test(r.en),
    expected: '加盐',
    ok: (r) => r.zh.includes('加盐') && !r.zh.includes('盐渍'),
  },
  {
    term: 'with iodized salt',
    match: (r) => /with iodized salt/i.test(r.en),
    expected: '加碘盐',
    ok: (r) => r.zh.includes('加碘盐'),
  },
  {
    term: 'Table salt iodized',
    match: (r) => /^Table salt iodized$/i.test(r.en),
    expected: '加碘食盐',
    ok: (r) => r.zh.includes('加碘食盐'),
  },
  {
    term: 'red-meat filet',
    match: (r) => /\bfilet\b/i.test(r.en) && /^(beef|veal|pork|lamb|hare|horse)\b/i.test(r.en),
    expected: '菲力',
    ok: (r) => r.zh.includes('菲力'),
  },
  {
    term: 'fish filet',
    match: (r) => /\bfilet\b/i.test(r.en) && /^(cod|fish|flounder|salmon)\b/i.test(r.en),
    expected: '鱼柳',
    ok: (r) => r.zh.includes('鱼柳'),
  },
  {
    term: 'loin',
    match: (r) => /\bloin\b/i.test(r.en),
    expected: '里脊',
    ok: (r) => r.zh.includes('里脊') && !r.zh.includes('菲力'),
  },
  {
    term: 'piccata',
    match: (r) => /piccata/i.test(r.en),
    expected: '皮卡塔',
    ok: (r) => r.zh.includes('皮卡塔') && !/piccata/i.test(r.zh),
  },
  {
    term: 'Nutella',
    match: (r) => /Nutella/i.test(r.en),
    expected: 'Nutella（品牌名保留，Q2）',
    ok: (r) => r.zh.includes('Nutella') && r.grade === 'Q2',
  },
  {
    term: 'Petit Beurre',
    match: (r) => /Petit\s*beurre|Peiti\s+beurre/i.test(r.en),
    expected: 'Petit Beurre',
    ok: (r) => r.zh.includes('Petit Beurre'),
  },
  {
    term: 'braised',
    match: (r) => /braised/i.test(r.en),
    expected: '炖制',
    ok: (r) => r.zh.includes('炖制') && !r.zh.includes('焖炖'),
  },
  {
    term: 'prepared (with milk)',
    match: (r) => /prepared \(with milk\)/i.test(r.en),
    expected: '加牛奶',
    ok: (r) => r.zh.includes('加牛奶') && !r.zh.includes('用牛奶'),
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

  // Trailing English state token -> required Chinese state term(s)
  const lockedViolations = [];
  for (const r of data) {
    const last = lastEnglishTerm(r.en);
    // Spätzli is pan-fried rather than deep-fried; keep the locked-state rule
    // for generic "fried" but require the context-appropriate term here.
    const accepted = last === 'fried' && /^Spätzli,\s*fried\b/i.test(r.en)
      ? ['煎制']
      : LOCKED_STATES[last];
    if (!accepted) continue;
    const zhCompact = r.zh.replace(/\s/g, '');
    if (!accepted.some((term) => zhCompact.includes(term))) {
      lockedViolations.push({ food_id: r.food_id, en: r.en, zh: r.zh, last, expected: accepted });
    }
  }

  // Phrase consistency: last English comma token -> trailing zh segment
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

  // Fixed cross-chunk phrase checks
  const phraseChecks = [];
  for (const check of PHRASE_CHECKS) {
    const hits = data.filter((r) => check.match(r));
    if (!hits.length) continue;
    const ok = hits.filter((r) => check.ok(r));
    const bad = hits.filter((r) => !check.ok(r));
    phraseChecks.push({
      term: check.term, expected: check.expected, count: hits.length,
      ok: ok.length, bad: bad.length,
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
