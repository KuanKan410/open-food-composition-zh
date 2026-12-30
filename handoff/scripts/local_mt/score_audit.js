#!/usr/bin/env node
'use strict';
/**
 * Score Hy-MT forward/back-translation audit results and rank risk candidates.
 *
 * Usage:
 *   node scripts/local_mt/score_audit.js <audit_dir>
 *
 * Reads audit-meta.json, forward.drafts.jsonl, back.drafts.jsonl from audit_dir,
 * writes audit-candidates.csv (UTF-8 BOM + CRLF) and audit-stats.json.
 * This is advisory triage only: low scores do NOT prove an error; Agent must
 * review candidates against the source language, English name and references.
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const [dirArg] = process.argv.slice(2);
if (!dirArg) { console.error('usage: node scripts/local_mt/score_audit.js <audit_dir>'); process.exit(2); }
const dir = path.resolve(dirArg);
const meta = JSON.parse(fs.readFileSync(path.join(dir, 'audit-meta.json'), 'utf8'));
const readDrafts = (p) => new Map(fs.readFileSync(p, 'utf8').trim().split(/\r?\n/).filter(Boolean).map((l) => {
  const o = JSON.parse(l); return [String(o.seq), o.draft_zh || ''];
}));
const fwd = readDrafts(path.join(dir, 'forward.drafts.jsonl'));
const back = readDrafts(path.join(dir, 'back.drafts.jsonl'));

const zhNorm = (s) => String(s || '').replace(/[，,。、；;：:（）()\s]/g, '');
function grams(s) {
  if (!s) return [];
  const arr = [...s];
  if (arr.length <= 1) return arr;
  const out = [...arr];
  for (let i = 0; i < arr.length - 1; i++) out.push(s.slice(i, i + 2));
  return out;
}
function dice(a, b) {
  const A = grams(zhNorm(a)), B = grams(zhNorm(b));
  if (!A.length || !B.length) return 0;
  const m = new Map(); for (const x of A) m.set(x, (m.get(x) || 0) + 1);
  let inter = 0; for (const x of B) if (m.get(x)) { inter++; m.set(x, m.get(x) - 1); }
  return (2 * inter) / (A.length + B.length);
}
const enNorm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
function jaccard(a, b) {
  const A = new Set(enNorm(a).split(/\s+/).filter(Boolean));
  const B = new Set(enNorm(b).split(/\s+/).filter(Boolean));
  if (!A.size || !B.size) return 0;
  let inter = 0; for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

const rows = meta.map((m) => {
  const f = fwd.get(String(m.food_id)) || '';
  const b = back.get(String(m.food_id)) || '';
  const fsim = m.food_name_zh === f ? 1 : dice(m.food_name_zh, f);
  const bsim = enNorm(m.food_name_en) === enNorm(b) ? 1 : jaccard(m.food_name_en, b);
  const score = (fsim + bsim) / 2;
  const hints = [];
  if (fsim < 0.4) hints.push('正向译文与现有中文差异');
  if (bsim < 0.5) hints.push('回译与英文名差异');
  if (!f) hints.push('缺少正向结果');
  if (!b) hints.push('缺少回译结果');
  let priority = 'low';
  if ((fsim < 0.4 && bsim < 0.5) || bsim < 0.3) priority = 'high';
  else if (fsim < 0.4 || bsim < 0.5) priority = 'medium';
  return {
    priority, food_id: m.food_id, food_name_en: m.food_name_en, food_name_zh: m.food_name_zh,
    quality_grade: m.quality_grade, forward_zh: f, back_en: b,
    fwd_sim: Number(fsim.toFixed(3)), back_sim: Number(bsim.toFixed(3)), score: Number(score.toFixed(3)),
    issue_hint: hints.join('；'),
  };
});
const rank = { high: 0, medium: 1, low: 2 };
rows.sort((a, b) => rank[a.priority] - rank[b.priority] || a.score - b.score);
const header = ['priority', 'food_id', 'food_name_en', 'food_name_zh', 'quality_grade', 'forward_zh', 'back_en', 'fwd_sim', 'back_sim', 'score', 'issue_hint'];
writeCsv(path.join(dir, 'audit-candidates.csv'), [header, ...rows.map((r) => header.map((h) => r[h]))], { bom: true, eol: '\r\n' });
const counts = { high: 0, medium: 0, low: 0 };
for (const r of rows) counts[r.priority]++;
const stats = {
  rows: rows.length,
  priority_counts: counts,
  average_score: Number((rows.reduce((s, r) => s + r.score, 0) / (rows.length || 1)).toFixed(3)),
  average_fwd_sim: Number((rows.reduce((s, r) => s + r.fwd_sim, 0) / (rows.length || 1)).toFixed(3)),
  average_back_sim: Number((rows.reduce((s, r) => s + r.back_sim, 0) / (rows.length || 1)).toFixed(3)),
  candidates_csv: path.join(dirArg, 'audit-candidates.csv'),
  note: 'Advisory triage only; review high-priority rows (and a sample of medium rows) against the source language/English name before changing data.',
};
fs.writeFileSync(path.join(dir, 'audit-stats.json'), JSON.stringify(stats, null, 2) + '\n');
console.log(JSON.stringify(stats));
