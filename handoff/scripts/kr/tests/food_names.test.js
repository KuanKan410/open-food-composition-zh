const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')
const ROOT = path.resolve(__dirname, '../../..')
const F = path.join(ROOT, 'sources', 'KR', 'translation', 'foods_zh.csv')

function data() {
  const rows = readCsv(F)
  assert.deepEqual(rows[0], ['food_id', 'food_name_zh', 'food_name_ko', 'quality_grade', 'note', 'source_database', 'countries', 'name_language', 'food_category_id', 'nutrient_count', 'publication_date'])
  return rows.slice(1)
}

test('KR foods_zh has 3366 rows, unique zh names, valid grades', () => {
  const rows = data()
  assert.equal(rows.length, 3366)
  assert.equal(new Set(rows.map((r) => r[0])).size, 3366)
  assert.ok(rows.every((r) => r[1] && r[1].trim() && /^Q[123]$/.test(r[3]) && !/[\r\n]/.test(r[4])))
  const g = {}; for (const r of rows) g[r[3]] = (g[r[3]] || 0) + 1
  assert.equal(Object.values(g).reduce((a, b) => a + b, 0), 3366)
  const dup = {}; for (const r of rows) dup[r[1]] = (dup[r[1]] || 0) + 1
  assert.equal(Object.values(dup).filter((n) => n > 1).length, 0, 'food_name_zh 同名组必须为 0')
})

test('locked Korean state terms are translated consistently', () => {
  const rows = data()
  const locked = { '생것': '生的', '말린것': '干制', '삶은것': '水煮', '데친것': '焯水', '구운것': '烤制', '찐것': '蒸制', '볶은것': '炒制', '튀긴것': '油炸' }
  for (const r of rows) {
    const parts = r[2].split(',').map((s) => s.trim())
    const last = parts[parts.length - 1]
    if (locked[last]) assert.ok(r[1].replace(/\s/g, '').endsWith(locked[last]), `${r[0]} ${r[2]} -> ${r[1]}`)
  }
})

test('every Q2 review entry is resolved and applied', () => {
  const rows = data()
  const audit = path.join(ROOT, 'repo', '국가표준식품성분표（10.4）', 'translation', 'audit')
  const input = readCsv(path.join(audit, 'Q2_REVIEW.csv'))
  assert.deepEqual(input[0], ['food_id', 'food_name_ko', 'food_name_zh', 'quality_grade', 'note'])
  const res = readCsv(path.join(audit, 'Q2_REVIEW_RESOLVED.csv'))
  assert.deepEqual(res[0], ['food_id', 'decision', 'final_zh', 'final_grade', 'reason', 'source_urls'])
  assert.deepEqual(res.slice(1).map((r) => r[0]).sort(), input.slice(1).map((r) => r[0]).sort())
  const byId = new Map(rows.map((r) => [r[0], r]))
  for (const r of res.slice(1)) {
    assert.ok(['keep_Q2', 'promote_Q1', 'fix_translation', 'fix_translation_promote_Q1'].includes(r[1]), r[0])
    assert.ok(r[2] && /^Q[12]$/.test(r[3]) && r[4] && r[5], r[0])
    assert.equal(byId.get(r[0])[1], r[2])
    assert.equal(byId.get(r[0])[3], r[3])
  }
})
