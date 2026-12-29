#!/usr/bin/env node
'use strict';
/**
 * Generate Q2_REVIEW_RESOLVED.csv from Q2_REVIEW.csv.
 * Default decision is keep_Q2 (retain original / no standard zh name).
 * Optional overrides TSV (food_id, decision, final_zh, final_grade, reason, source_urls)
 * can promote/fix specific entries after manual verification.
 *
 * Source URLs are resolved from GBIF (scientific_name), Korean Wikipedia
 * (traditional food/plant articles with food/plant keywords in the intro),
 * and the official RDA/NICS food composition DB page as fallback.
 *
 * Usage: node scripts/kr/build_q2_resolved.js [--offline]
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const AUDIT = path.join(ROOT, 'repo', '국가표준식품성분표（10.4）', 'translation', 'audit');
const WORK = path.join(ROOT, 'repo', '.superpowers', 'sdd', '2026-12-17-kr-translation');
const OVERRIDES = path.join(__dirname, 'q2_overrides.tsv');
const RDA_URL = 'https://www.nics.go.kr/food/kfi/fct/fctIntro/list?menuId=PS03562';
const OFFLINE = process.argv.includes('--offline');

const FOOD_WORDS = ['음식', '떡', '과자', '요리', '빵', '김치', '나물', '채소', '식물', '버섯', '과일', '생선', '어류', '해조', '콩', '보리', '옥수수', '감자', '고구마', '약과', '국수', '라면', '만두', '소스', '양념', '기름', '우유', '치즈', '고기', '닭고기', '돼지고기', '소고기', '달걀', '엿', '죽', '음료', '잼', '젓갈', '된장', '고추장', '간장'];

function isFoodIntro(text) {
  return FOOD_WORDS.some((w) => new RegExp(w + '(?=[\\s,.;:()\\[\\]\\d]|$|은|는|이|가|을|를|의|에|로|으로|와|과|도|만|부터|까지)').test(text));
}
const WIKI_BLACKLIST = new Set(['맛', '통치', '로우민', '양태']);
function isAcceptableWiki(title, sample) {
  if (!title || WIKI_BLACKLIST.has(title)) return false;
  const s = String(sample || '');
  if (/가리킨다|동음이의|동명이인/.test(s)) return false;
  return true;
}

function loadCache(name) {
  const p = path.join(WORK, name);
  if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'));
  return {};
}
function saveCache(name, obj) {
  fs.writeFileSync(path.join(WORK, name), JSON.stringify(obj, null, 1));
}
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function resolveGbif(names, cache) {
  if (OFFLINE) return;
  const todo = [...new Set(names)].filter((n) => n && cache[n] === undefined);
  for (let i = 0; i < todo.length; i++) {
    const n = todo[i];
    try {
      const url = 'https://api.gbif.org/v1/species/match?name=' + encodeURIComponent(n);
      const res = await fetch(url, { headers: { 'User-Agent': 'food-comp-db-kr-audit/1.0' } });
      if (res.ok) {
        const j = await res.json();
        if (j.usageKey && (j.matchType === 'EXACT' || (j.confidence || 0) >= 90)) {
          cache[n] = { key: j.usageKey, scientificName: j.scientificName, rank: j.rank };
        } else {
          cache[n] = null;
        }
      } else cache[n] = null;
    } catch (e) { cache[n] = null; }
    if ((i + 1) % 20 === 0) { saveCache('cache_gbif.json', cache); await sleep(100); }
  }
  saveCache('cache_gbif.json', cache);
}

async function resolveWiki(titles, cache) {
  if (OFFLINE) return;
  const todo = [...new Set(titles)].filter((t) => t && cache[t] === undefined);
  for (let i = 0; i < todo.length; i += 20) {
    const batch = todo.slice(i, i + 20);
    const url = 'https://ko.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=extracts&exintro=1&explaintext=1&titles=' + encodeURIComponent(batch.join('|'));
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'food-comp-db-kr-audit/1.0' } });
      if (res.ok) {
        const j = await res.json();
        const pages = (j.query && j.query.pages) || {};
        const found = {};
        for (const p of Object.values(pages)) {
          if (p.missing !== undefined || !p.title) continue;
          const text = String(p.extract || '');
          const relevant = isFoodIntro(text);
          found[p.title] = { relevant, sample: text.slice(0, 180) };
        }
        // Map normalized/redirected titles back
        const norm = {};
        for (const n of (j.query && j.query.normalized) || []) norm[n.from] = n.to;
        const redir = {};
        for (const r of (j.query && j.query.redirects) || []) redir[r.from] = r.to;
        for (const t of batch) {
          const t1 = norm[t] || t;
          const t2 = redir[t1] || t1;
          const hit = found[t2];
          cache[t] = hit && hit.relevant ? { title: t2, sample: hit.sample } : null;
        }
      } else {
        for (const t of batch) cache[t] = null;
      }
    } catch (e) {
      for (const t of batch) cache[t] = null;
    }
    saveCache('cache_wiki.json', cache);
    await sleep(120);
  }
}

function encodeTitle(title) {
  return encodeURIComponent(title.replace(/ /g, '_'));
}

async function main() {
  const rows = readCsv(path.join(AUDIT, 'Q2_REVIEW.csv'));
  const head = rows[0];
  const idx = Object.fromEntries(head.map((h, i) => [h, i]));
  const q2 = rows.slice(1).map((r) => ({
    food_id: r[idx.food_id], ko: r[idx.food_name_ko], zh: r[idx.food_name_zh],
    grade: r[idx.quality_grade], note: r[idx.note],
  }));

  // Map food_id -> scientific_name / food_name_en from chunk inputs + outputs.
  const meta = new Map();
  const chunkDir = path.join(ROOT, 'sources', 'KR', 'chunks');
  for (const f of fs.readdirSync(chunkDir)) {
    if (!/^KR-chunk-\d\d\.csv$/.test(f)) continue;
    const cr = readCsv(path.join(chunkDir, f));
    const ch = cr[0];
    const ci = Object.fromEntries(ch.map((h, i) => [h, i]));
    for (const r of cr.slice(1)) {
      meta.set(r[ci.food_id], { en: r[ci.food_name_en], sci: r[ci.scientific_name], group: r[ci.food_group], ko: r[ci.food_name_ko] });
    }
  }

  // Candidate Korean wiki titles from notes (Hangul tokens in parentheses/notes) and single-word names.
  function wikiCandidates(row) {
    const c = new Set();
    const m = meta.get(row.food_id) || {};
    for (const s of [row.note, row.zh]) {
      for (const x of String(s || '').match(/[가-힣]{2,}/g) || []) c.add(x);
    }
    const parts = row.ko.split(',').map((s) => s.trim());
    if (parts.length === 1 && /^[가-힣]+$/.test(parts[0])) c.add(parts[0]);
    const first = parts[0];
    if (/^[가-힣]+$/.test(first)) c.add(first);
    return [...c];
  }

  const sciNames = [];
  for (const row of q2) {
    const m = meta.get(row.food_id) || {};
    if (m.sci) sciNames.push(m.sci);
    for (const x of String(row.note || '').match(/[A-Z][a-z]+(?: [a-z]+){1,2}/g) || []) sciNames.push(x);
  }
  const gbifCache = loadCache('cache_gbif.json');
  await resolveGbif(sciNames, gbifCache);

  const allWiki = [];
  for (const row of q2) allWiki.push(...wikiCandidates(row));
  const wikiCache = loadCache('cache_wiki.json');
  await resolveWiki(allWiki, wikiCache);

  // Optional overrides
  const overrides = new Map();
  const ovPath = OVERRIDES;
  if (fs.existsSync(ovPath)) {
    const lines = fs.readFileSync(ovPath, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
    const oh = lines[0].split('\t').map((s) => s.trim());
    const oi = Object.fromEntries(oh.map((h, i) => [h, i]));
    for (const line of lines.slice(1)) {
      const c = line.split('\t');
      overrides.set(c[oi.food_id].trim(), {
        decision: c[oi.decision] ? c[oi.decision].trim() : '',
        final_zh: c[oi.final_zh] ? c[oi.final_zh].trim() : '',
        final_grade: c[oi.final_grade] ? c[oi.final_grade].trim() : '',
        reason: c[oi.reason] ? c[oi.reason].trim() : '',
        source_urls: c[oi.source_urls] ? c[oi.source_urls].trim() : '',
      });
    }
  }

  const outRows = [['food_id', 'decision', 'final_zh', 'final_grade', 'reason', 'source_urls']];
  const stats = { total: q2.length, decisions: {}, promoted: [], no_source_fallback: 0 };
  for (const row of q2) {
    const m = meta.get(row.food_id) || {};
    const urls = [];
    // 1) Korean Wikipedia title from candidates (prefer note-internal tokens)
    const cands = wikiCandidates(row);
    for (const c of cands) {
      const hit = wikiCache[c];
      if (hit && isAcceptableWiki(hit.title, hit.sample)) {
        const u = 'https://ko.wikipedia.org/wiki/' + encodeTitle(hit.title);
        if (!urls.includes(u)) urls.push(u);
      }
      if (urls.length >= 2) break;
    }
    // 2) GBIF species page from scientific_name / note
    const sciList = [];
    if (m.sci) sciList.push(m.sci);
    for (const x of String(row.note || '').match(/[A-Z][a-z]+(?: [a-z]+){1,2}/g) || []) sciList.push(x);
    for (const s of sciList) {
      const g = gbifCache[s];
      if (g && g.key) {
        const u = `https://www.gbif.org/species/${g.key}`;
        if (!urls.includes(u)) urls.push(u);
      }
      if (urls.length >= 3) break;
    }
    // 3) Official RDA/NICS DB page as fallback / provenance
    if (urls.length === 0) { urls.push(RDA_URL); stats.no_source_fallback++; }

    let decision = 'keep_Q2';
    let finalZh = row.zh;
    let finalGrade = 'Q2';
    let sourceUrls = urls.join('; ');
    const ov = overrides.get(row.food_id);
    if (ov) {
      if (ov.decision) decision = ov.decision;
      if (ov.final_zh) finalZh = ov.final_zh;
      if (ov.final_grade) finalGrade = ov.final_grade;
      if (ov.source_urls) sourceUrls = ov.source_urls;
    }
    const hasHangul = /[가-힣]/.test(finalZh);
    const tail = hasHangul
      ? '复核结论：维持 Q2（保留韩文原文/描述性译名，未确认更通行的规范中文名）'
      : '复核结论：维持 Q2（译名为描述性/音译/汉字名或原表有疑点，暂不升 Q1）';
    let reason = row.note ? `${row.note}；${tail}` : `${hasHangul ? '保留原文' : '已译中文'}；${tail}`;
    if (ov && ov.reason) reason = ov.reason;
    stats.decisions[decision] = (stats.decisions[decision] || 0) + 1;
    outRows.push([row.food_id, decision, finalZh, finalGrade, reason, sourceUrls]);
  }
  writeCsv(path.join(AUDIT, 'Q2_REVIEW_RESOLVED.csv'), outRows, { bom: true, eol: '\r\n' });
  console.log(JSON.stringify(stats, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
