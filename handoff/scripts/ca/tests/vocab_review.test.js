const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')

const ROOT = path.resolve(__dirname, '../../..')
const CA = path.join(ROOT, 'repo', 'CanadianNutrientFile（2026）')
const ref = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/kr/reference_vocab.json'), 'utf8')))

test('every CNF-only nutrient pair has a complete vocabulary review row', () => {
  const fnRows = readCsv(path.join(CA, 'food_nutrients.csv')).slice(1)
  const pairs = [...new Set(fnRows.map((r) => r[1] + '||' + r[2]))].sort()
  const cnfOnly = pairs.filter((p) => !ref.has(p)).sort()
  assert.equal(pairs.length, 172)
  assert.equal(cnfOnly.length, 22)
  const vr = readCsv(path.join(CA, 'translation', 'audit', 'VOCAB_REVIEW.csv'))
  assert.deepEqual(vr[0], ['nutrient_name_en', 'unit', 'nutrient_name_zh', 'unit_zh', 'status', 'proposed_name_en', 'proposed_name_zh', 'reason', 'source_urls'])
  assert.deepEqual(vr.slice(1).map((r) => r[0] + '||' + r[1]).sort(), cnfOnly)

  // Verify displayed zh names/units match the final translation file for each new pair.
  const fnzRows = readCsv(path.join(CA, 'translation', 'food_nutrients_zh.csv')).slice(1)
  const zhByPair = new Map()
  for (const r of fnzRows) if (!zhByPair.has(r[2] + '||' + r[3])) zhByPair.set(r[2] + '||' + r[3], r)
  const statusCounts = {}
  for (const r of vr.slice(1)) {
    assert.ok(['confirmed', 'provisional', 'renamed'].includes(r[4]), r[0])
    statusCounts[r[4]] = (statusCounts[r[4]] || 0) + 1
    assert.ok(r[2] && r[3] && r[5] && r[6] && r[7] && r[8], r[0])
    assert.equal(r[5], r[0], r[0])
    assert.equal(r[6], r[2], r[0])
    assert.match(r[8], /^https?:\/\//, r[0])
    const finalRow = zhByPair.get(r[0] + '||' + r[1])
    assert.ok(finalRow, `mapping pair missing in food_nutrients_zh.csv: ${r[0]}`)
    assert.equal(finalRow[1], r[2], r[0])
    assert.equal(finalRow[3], r[1], r[0])
    assert.equal(finalRow[4], r[3], r[0])
  }
  assert.equal(statusCounts.confirmed, 3)
  assert.equal(statusCounts.provisional, 19)
})
