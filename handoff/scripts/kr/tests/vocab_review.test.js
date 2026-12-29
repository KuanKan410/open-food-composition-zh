const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')
const ROOT = path.resolve(__dirname, '../../..')
const KR = path.join(ROOT, 'repo', '국가표준식품성분표（10.4）')
const fn = readCsv(path.join(KR, 'food_nutrients.csv'))
const pairs = [...new Set(fn.slice(1).map((r) => r[1] + '||' + r[2]))]

test('every KR-only nutrient pair has a review row', () => {
  const ref = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/kr/reference_vocab.json'), 'utf8')))
  const krOnly = pairs.filter((p) => !ref.has(p)).sort()
  const vr = readCsv(path.join(KR, 'translation', 'audit', 'VOCAB_REVIEW.csv'))
  assert.deepEqual(vr[0], ['nutrient_name_en', 'unit', 'nutrient_name_zh', 'unit_zh', 'status', 'proposed_name_en', 'proposed_name_zh', 'reason', 'source_urls'])
  assert.deepEqual(vr.slice(1).map((r) => r[0] + '||' + r[1]).sort(), krOnly)
  for (const r of vr.slice(1)) {
    assert.ok(['confirmed', 'provisional', 'renamed'].includes(r[4]), r[0])
    assert.ok(r[2] && r[3] && r[7] && r[8], r[0])
  }
})
