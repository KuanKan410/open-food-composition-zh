const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')
const ROOT = path.resolve(__dirname, '../../..')
const CH = path.join(ROOT, 'repo', 'SwissFoodCompositionDatabase（7.1）')
const F = path.join(CH, 'translation', 'foods_zh.csv')
const SOURCES_ZH = path.join(ROOT, 'sources', 'CH', 'translation', 'foods_zh.csv')
const CHUNKS_OUT = path.join(ROOT, 'sources', 'CH', 'chunks', 'out')
const CHUNK_FILES = ['CH-chunk-01.csv', 'CH-chunk-02.csv', 'CH-chunk-03.csv']

function data() {
  const rows = readCsv(F)
  assert.deepEqual(rows[0], ['food_id','food_name_zh','food_name_en','quality_grade','note','source_database','countries','name_language','food_category_id','nutrient_count','publication_date'])
  return rows.slice(1)
}

test('CH foods_zh has 1246 names with new string IDs and valid grades', () => {
  const rows = data()
  assert.equal(rows.length, 1246)
  assert.equal(new Set(rows.map((r) => r[0])).size, 1246)
  assert.ok(rows.every((r) => /^756-FSVO-(G|B)[0-9]+$/.test(r[0]) && r[1] && r[1].trim() && /^Q[123]$/.test(r[3]) && !/[\r\n]/.test(r[4])))
  const dup = new Map(); for (const r of rows) dup.set(r[1], (dup.get(r[1]) || 0) + 1)
  assert.equal([...dup.values()].filter((n) => n > 1).length, 0)
})

test('CH foods_zh metadata is backfilled from foods.csv', () => {
  const rows = data()
  const foods = readCsv(path.join(CH, 'foods.csv')).slice(1)
  assert.equal(rows.length, foods.length)
  for (let i = 0; i < rows.length; i++) {
    assert.equal(rows[i][0], foods[i][0])
    assert.equal(rows[i][2], foods[i][4])
    assert.equal(rows[i][9], foods[i][6])
    assert.equal(rows[i][10], foods[i][7])
    assert.equal(rows[i][10], '2026-07-01')
  }
})

test('chunks/out, sources/CH and repo foods_zh stay synchronized', () => {
  const repoRows = data()
  const byteEqual = fs.readFileSync(F).equals(fs.readFileSync(SOURCES_ZH))
  assert.ok(byteEqual, 'sources/CH/translation/foods_zh.csv differs byte-for-byte from repo copy')
  const byId = new Map(repoRows.map((r) => [r[0], r]))
  const seen = new Set()
  for (const file of CHUNK_FILES) {
    const rows = readCsv(path.join(CHUNKS_OUT, file))
    for (const c of rows.slice(1)) {
      const id = c[1]
      const r = byId.get(id)
      assert.ok(r, `${file}: extra food_id ${id}`)
      assert.ok(!seen.has(id), `${file}: duplicate food_id ${id}`)
      seen.add(id)
      assert.equal(r[1], c[8], `${id}: food_name_zh differs between chunk and merged translation`)
      assert.equal(r[2], c[5], `${id}: food_name_en differs between chunk and merged translation`)
      assert.equal(r[3], c[9], `${id}: quality_grade differs between chunk and merged translation`)
      assert.equal(r[4], c[10], `${id}: note differs between chunk and merged translation`)
    }
  }
  assert.equal(seen.size, repoRows.length)
})

test('all final Q2/Q3 entries are covered by the review ledger', () => {
  const rows = data()
  assert.ok(rows.filter((r) => r[3] !== 'Q1').every((r) => r[4].trim().length > 0))
  const audit = path.join(CH, 'translation', 'audit')
  const input = readCsv(path.join(audit, 'Q2_REVIEW.csv'))
  const res = readCsv(path.join(audit, 'Q2_REVIEW_RESOLVED.csv'))
  assert.deepEqual(input[0], ['food_id','food_name_en','food_name_zh','quality_grade','note'])
  assert.deepEqual(res[0], ['food_id','decision','final_zh','final_grade','reason','source_urls'])
  const initialIds = new Set(input.slice(1).map((r) => r[0]))
  const resRows = res.slice(1)
  const resById = new Map(resRows.map((r) => [r[0], r]))
  assert.equal(resById.size, resRows.length, 'duplicate food_id in Q2_REVIEW_RESOLVED.csv')
  for (const id of initialIds) assert.ok(resById.has(id), `initial Q2/Q3 entry missing from resolved ledger: ${id}`)

  const finalReview = rows.filter((r) => r[3] === 'Q2' || r[3] === 'Q3')
  for (const r of finalReview) assert.ok(resById.has(r[0]), `final ${r[3]} entry missing from resolved ledger: ${r[0]}`)
  const expectedIds = new Set([...initialIds, ...finalReview.map((r) => r[0])])
  assert.deepEqual([...resById.keys()].sort(), [...expectedIds].sort())

  const byId = new Map(rows.map((r) => [r[0], r]))
  const allowed = ['keep_Q2','promote_Q1','fix_translation','fix_translation_promote_Q1','reclassify_Q2']
  for (const r of resRows) {
    assert.ok(allowed.includes(r[1]), r[0])
    assert.ok(r[2] && /^Q[12]$/.test(r[3]) && r[4] && r[5], r[0])
    assert.equal(byId.get(r[0])[1], r[2]); assert.equal(byId.get(r[0])[3], r[3])
  }
})

test('CH review fixes pin corrected names and non-contradictory phrasing', () => {
  const byId = new Map(data().map((r) => [r[0], r]))
  const expected = {
    '756-FSVO-G10561': '萨莫萨饺，烘焙',
    '756-FSVO-G13418': '施特鲁德尔面团，生的',
    '756-FSVO-G14198': '德式面疙瘩，煎制（无脂肪和盐添加）',
    '756-FSVO-G14184': '德式面疙瘩，用黄油煎制',
    '756-FSVO-G802': '全谷米饼',
    '756-FSVO-G14278': '全谷米饼，加蜂蜜或水果',
    '756-FSVO-G14277': '全谷米饼，甜味涂层',
    '756-FSVO-G938': '全谷小米片',
    '756-FSVO-G14161': '芦笋，生的',
    '756-FSVO-G13395': '法式鲜奶酪，原味，低脂',
    '756-FSVO-G13438': '嫩豆腐（绢豆腐），原味',
    '756-FSVO-G14044': '酥面皮（含黄油），甜，烘焙',
    '756-FSVO-G14043': '酥面皮（含黄油），甜，生的',
    '756-FSVO-G14045': '酥面皮（含植物脂肪），甜，烘焙',
    '756-FSVO-G909': '酥面皮（含植物脂肪），甜，生的',
    '756-FSVO-G14273': '沙拉调味汁，以酸奶调制，自制',
    '756-FSVO-G1684': '塔塔酱，以菜籽油蛋黄酱调制，自制',
    '756-FSVO-G846': '黑麦面包，以黑麦粗粒调制',
    '756-FSVO-G830': '黑麦面包，以酸面团调制',
    '756-FSVO-G475': '西梅，干制',
    '756-FSVO-G477': '葡萄干（葡萄）/无核葡萄干（苏丹娜）'
  }
  for (const [id, zh] of Object.entries(expected)) assert.equal(byId.get(id)[1], zh, id)
  assert.equal(byId.get('756-FSVO-G1695')[3], 'Q2')
})
