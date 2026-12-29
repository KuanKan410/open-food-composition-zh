const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { readCsv } = require('../lib.js')
const ROOT = path.resolve(__dirname, '../../..')
const JP = path.join(ROOT, 'repo', '日本食品標準成分表（八訂）')
const fn = readCsv(path.join(JP, 'food_nutrients.csv'))
const pairs = [...new Set(fn.slice(1).map((r) => r[1] + '||' + r[2]))]

test('every JP-only nutrient pair has a review row', () => {
  const shared = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/jp/shared_vocab.json'), 'utf8')))
  const jpOnly = pairs.filter((p) => !shared.has(p)).sort()
  const vr = readCsv(path.join(JP, 'translation', 'audit', 'VOCAB_REVIEW.csv'))
  assert.deepEqual(vr[0], ['nutrient_name_en', 'unit', 'nutrient_name_zh', 'unit_zh', 'status', 'proposed_name_en', 'proposed_name_zh', 'reason', 'source_urls'])
  const rows = vr.slice(1)
  assert.deepEqual(rows.map((r) => r[0] + '||' + r[1]).sort(), jpOnly)
  for (const r of rows) {
    assert.ok(['confirmed', 'provisional', 'renamed'].includes(r[4]), r[0])
    assert.ok(r[2] && r[3] && r[7] && r[8], r[0])
  }
})
