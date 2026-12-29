#!/usr/bin/env node
'use strict';
/**
 * Apply the KR audit translation fixes to sources/KR/chunks/out/*.csv.
 * Only food_name_zh / quality_grade / note are changed; protected columns are
 * checked against the input chunks. After running this script, regenerate the
 * merged translation and dataset:
 *   node scripts/kr/patch_audit_fixes.js
 *   node scripts/merge_food_chunks.js KR
 *   cp sources/KR/translation/foods_zh.csv repo/국가표준식품성분표（10.4）/translation/foods_zh.csv
 *   node scripts/kr/build_dataset.js
 */
const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const CHUNKS = path.join(ROOT, 'sources', 'KR', 'chunks');
const OUT = path.join(CHUNKS, 'out');

const FIXES = {
  '410-RDA-741': {
    zh: '抱茎苦荬菜，이고들빼기，生的',
    grade: 'Q2',
    note: '고들빼기即抱茎苦荬菜；이고들빼기（Crepidiastrum denticulatum）无通行中文名，保留原文',
  },
  '410-RDA-3104': {
    zh: '彩椒粉',
    grade: 'Q1',
    note: '파프리카即Paprika（彩椒）；가루即粉',
  },
  '410-RDA-163': {
    zh: '炒谷粉（미숫가루），混合谷物',
    grade: 'Q2',
    note: '미숫가루为韩国传统炒谷粉，保留原文',
  },
  '410-RDA-2342': {
    zh: '鲉鱼（살살치），生的',
    grade: 'Q2',
    note: '살살치（Izu scorpionfish，Scorpaena neglecta）为鲉类鱼，种名保留原文',
  },
  '410-RDA-2368': {
    zh: '鲂鮄（棘绿鳍鱼），生的',
    grade: 'Q1',
    note: '성대即棘绿鳍鱼（Chelidonichthys spinosus），鲂鮄为类群名',
  },
};
for (const id of ['410-RDA-1010', '410-RDA-1192', '410-RDA-1193', '410-RDA-1194', '410-RDA-1195']) {
  FIXES[id] = { note: '英文名含Leaf，韩文原名省略叶，按英文补足' };
}
for (const id of ['410-RDA-838', '410-RDA-839', '410-RDA-840', '410-RDA-841', '410-RDA-842', '410-RDA-843']) {
  FIXES[id] = { note: '두릅, 땅두릅合并译土当归（땅두릅）' };
}
for (const id of ['410-RDA-844', '410-RDA-845', '410-RDA-846', '410-RDA-847', '410-RDA-848', '410-RDA-849']) {
  FIXES[id] = { note: '두릅, 참두릅合并译刺嫩芽（참두릅）' };
}

function main() {
  const files = fs.readdirSync(OUT).filter((f) => /^KR-chunk-\d\d\.csv$/.test(f)).sort();
  const seen = new Set();
  let protectedRows = 0;
  for (const f of files) {
    const inRows = readCsv(path.join(CHUNKS, f));
    const outRows = readCsv(path.join(OUT, f));
    const header = outRows[0];
    if (JSON.stringify(header) !== JSON.stringify(inRows[0])) throw new Error(`${f}: header mismatch`);
    const iId = header.indexOf('food_id');
    const iZh = header.indexOf('food_name_zh');
    const iGrade = header.indexOf('quality_grade');
    const iNote = header.indexOf('note');
    let changed = 0;
    for (let r = 1; r < outRows.length; r++) {
      const id = outRows[r][iId];
      const fix = FIXES[id];
      if (!fix) continue;
      // Protected columns must still be identical to the input chunk.
      for (let c = 0; c < header.length; c++) {
        if (c === iZh || c === iGrade || c === iNote) continue;
        if ((inRows[r][c] || '') !== (outRows[r][c] || '')) {
          throw new Error(`${f} row ${r} food_id=${id}: protected column ${header[c]} changed`);
        }
      }
      if (fix.zh !== undefined) outRows[r][iZh] = fix.zh;
      if (fix.grade !== undefined) outRows[r][iGrade] = fix.grade;
      if (fix.note !== undefined) outRows[r][iNote] = fix.note;
      seen.add(id);
      changed++;
    }
    if (changed) {
      writeCsv(path.join(OUT, f), outRows, { bom: true, eol: '\r\n' });
      console.log(`${f}: patched ${changed}`);
    }
    protectedRows += outRows.length - 1;
  }
  const missing = Object.keys(FIXES).filter((id) => !seen.has(id));
  if (missing.length) throw new Error(`missing food_ids: ${missing.join(', ')}`);
  console.log(JSON.stringify({ patched: seen.size, scanned: protectedRows }));
}

main();
