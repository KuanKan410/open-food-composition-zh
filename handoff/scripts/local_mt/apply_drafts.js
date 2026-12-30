#!/usr/bin/env node
'use strict';
/**
 * Merge local-MT draft results into a copy of a chunk for agent post-editing,
 * and report draft quality metrics (not a final out file; grade/note stay blank).
 *
 * Usage:
 *   node scripts/local_mt/apply_drafts.js <chunk.csv> <drafts.jsonl> <draft.csv> [stats.json]
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const [chunkArg, draftsArg, outArg, statsArg] = process.argv.slice(2);
if (!chunkArg || !draftsArg || !outArg) {
  console.error('usage: node scripts/local_mt/apply_drafts.js <chunk.csv> <drafts.jsonl> <draft.csv> [stats.json]');
  process.exit(2);
}
const locked = {
  raw: ['生的'], cooked: ['熟制'], roasted: ['烤制'], baked: ['烘焙'], broiled: ['炙烤'], toasted: ['烤制'],
  fried: ['油炸'], 'pan-fried': ['煎制'], 'pan fried': ['煎制'], 'stir-fried': ['炒制'], 'stir fried': ['炒制'],
  boiled: ['水煮'], steamed: ['蒸制'], braised: ['炖制'], stewed: ['炖煮'], simmered: ['文火炖煮', '慢炖'],
  heated: ['加热'], microwaved: ['微波加热'], smoked: ['熏制'], pickled: ['腌渍'], dried: ['干制'],
  dehydrated: ['脱水'], frozen: ['冷冻'], canned: ['罐头'], 'ready-to-serve': ['即食'], 'ready to eat': ['即食'],
  'ready-to-eat': ['即食'], 'ready-to-drink': ['即饮'], unprepared: ['未调制'], homemade: ['自制'],
  commercial: ['市售'], plain: ['原味'], 'with salt': ['加盐'], 'salt added': ['加盐'], unsalted: ['无盐添加'],
  'reduced sodium': ['减钠'], 'low sodium': ['低钠'], 'reduced fat': ['减脂'], 'low fat': ['低脂'], 'fat free': ['无脂'],
  sweetened: ['加糖'], unsweetened: ['无糖'], 'no added sugar': ['无添加糖'],
  'all flavours': ['所有口味'], 'all stages': ['各阶段'], 'all classes': ['所有类别'],
};
function lastEnglishTerm(en) {
  let s = String(en || '').trim();
  while (/\([^()]*\)\s*$/.test(s)) s = s.replace(/\([^()]*\)\s*$/, '').trim();
  const parts = s.split(',').map((t) => t.trim()).filter(Boolean);
  return (parts[parts.length - 1] || '').toLowerCase();
}
const rows = readCsv(path.resolve(chunkArg));
const header = rows[0];
const idx = Object.fromEntries(header.map((h, i) => [h, i]));
for (const c of ['seq', 'food_id', 'food_name_en', 'food_name_zh', 'quality_grade', 'note']) {
  if (!(c in idx)) throw new Error(`chunk missing column ${c}`);
}
const draftRows = new Map();
for (const line of fs.readFileSync(path.resolve(draftsArg), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  const o = JSON.parse(line);
  if (draftRows.has(o.seq)) throw new Error(`duplicate draft seq ${o.seq}`);
  draftRows.set(o.seq, o);
}
const outRows = [header];
let missing = 0, errors = 0;
const seen = new Map();
const termViolations = [];
const punctuation = [];
const latinOutsideParens = [];
const diffs = [];
for (let i = 1; i < rows.length; i++) {
  const r = rows[i];
  const seq = Number(r[idx.seq]);
  const d = draftRows.get(seq);
  if (!d) { missing++; continue; }
  if (d.error || !String(d.draft_zh || '').trim()) {
    errors++;
    outRows.push(r.slice());
    continue;
  }
  const zh = String(d.draft_zh).trim();
  const row = r.slice();
  row[idx.food_name_zh] = zh;
  outRows.push(row);
  if (seen.has(zh)) diffs.push({ zh, seqs: [seen.get(zh), seq] });
  else seen.set(zh, seq);
  if (/[,()]/.test(zh)) punctuation.push(`${seq}: ${zh}`);
  const outside = zh.replace(/（[^）]*）/g, '');
  if (/[A-Za-z]{3,}/.test(outside)) latinOutsideParens.push(`${seq}: ${zh}`);
  const enTerm = lastEnglishTerm(r[idx.food_name_en]);
  const accepted = locked[enTerm];
  if (accepted && !accepted.some((t) => zh.replace(/\s/g, '').includes(t))) {
    termViolations.push({ seq, food_id: r[idx.food_id], en: r[idx.food_name_en], zh, last: enTerm, expected: accepted });
  }
}
if (missing) { console.error(`missing drafts: ${missing}`); process.exit(1); }
if (errors) { console.error(`failed drafts: ${errors}`); process.exit(1); }
fs.mkdirSync(path.dirname(path.resolve(outArg)), { recursive: true });
writeCsv(path.resolve(outArg), outRows, { bom: true, eol: '\r\n' });
const stats = {
  chunk: path.basename(chunkArg),
  rows: rows.length - 1,
  drafts: draftRows.size,
  coverage: draftRows.size / (rows.length - 1),
  unique_drafts: seen.size,
  duplicate_draft_groups: diffs.length,
  duplicate_samples: diffs.slice(0, 20),
  term_violations: termViolations.length,
  term_violation_rate: Number((termViolations.length / (rows.length - 1)).toFixed(3)),
  term_violation_samples: termViolations.slice(0, 30),
  punctuation_warnings: punctuation.length,
  punctuation_samples: punctuation.slice(0, 20),
  latin_outside_parens: latinOutsideParens.length,
  latin_samples: latinOutsideParens.slice(0, 20),
};
if (statsArg) {
  fs.mkdirSync(path.dirname(path.resolve(statsArg)), { recursive: true });
  fs.writeFileSync(path.resolve(statsArg), JSON.stringify(stats, null, 2) + '\n');
}
console.log(JSON.stringify(stats, null, 2));
