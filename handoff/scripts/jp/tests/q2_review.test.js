const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { readCsv } = require('../lib.js')
const ROOT = path.resolve(__dirname, '../../..')
const AUDIT = path.join(ROOT, 'repo', '日本食品標準成分表（八訂）', 'translation', 'audit')

test('every Q2 entry has a recorded resolution', () => {
  const src = readCsv(path.join(AUDIT, 'Q2_REVIEW.csv'))
  const res = readCsv(path.join(AUDIT, 'Q2_REVIEW_RESOLVED.csv'))
  const ids = src.slice(1).map((r) => r[2]).sort() // food_id 列
  assert.deepEqual(res[0], ['food_id', 'decision', 'final_zh', 'final_grade', 'reason', 'source_urls'])
  assert.deepEqual(res.slice(1).map((r) => r[0]).sort(), ids)
  for (const row of res.slice(1)) {
    const [, decision, zh, grade, reason, urls] = row
    assert.ok(['keep_Q2', 'promote_Q1', 'fix_translation', 'fix_translation_promote_Q1'].includes(decision))
    assert.ok(['Q1', 'Q2'].includes(grade))
    assert.ok(zh.trim() && reason.trim() && urls.trim(), row[0])
  }
})
