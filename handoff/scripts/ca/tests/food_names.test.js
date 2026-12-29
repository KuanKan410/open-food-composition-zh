const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')

const ROOT = path.resolve(__dirname, '../../..')
const CA = path.join(ROOT, 'repo', 'CanadianNutrientFile（2026）')
const F = path.join(CA, 'translation', 'foods_zh.csv')
const SOURCES_ZH = path.join(ROOT, 'sources', 'CA', 'translation', 'foods_zh.csv')
const CHUNKS_OUT = path.join(ROOT, 'sources', 'CA', 'chunks', 'out')
const CHUNK_FILES = Array.from({ length: 12 }, (_, i) => `CA-chunk-${String(i + 1).padStart(2, '0')}.csv`)

function data() {
  const rows = readCsv(F)
  assert.deepEqual(rows[0], ['food_id','food_name_zh','food_name_en','quality_grade','note','source_database','countries','name_language','food_category_id','nutrient_count','publication_date'])
  return rows.slice(1)
}

test('CA foods_zh has 5993 unique names with 124-CNF IDs and valid grades', () => {
  const rows = data()
  assert.equal(rows.length, 5993)
  assert.equal(new Set(rows.map((r) => r[0])).size, 5993)
  assert.ok(rows.every((r) => /^124-CNF-\d+$/.test(r[0]) && r[1] && r[1].trim() && /^Q[123]$/.test(r[3]) && !/[\r\n]/.test(r[4])))
  assert.ok(rows.every((r) => r[5] === 'CNF (Canada)' && r[6] === 'CA' && r[7] === 'en' && r[8] === ''))
  const dup = new Map(); for (const r of rows) dup.set(r[1], (dup.get(r[1]) || 0) + 1)
  assert.equal([...dup.values()].filter((n) => n > 1).length, 0)
})

test('chunks/out, sources/CA and repo foods_zh stay synchronized', () => {
  const repoRows = data()
  const byteEqual = fs.readFileSync(F).equals(fs.readFileSync(SOURCES_ZH))
  assert.ok(byteEqual, 'sources/CA/translation/foods_zh.csv differs byte-for-byte from repo copy')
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
      assert.equal(r[1], c[12], `${id}: food_name_zh differs between chunk and merged translation`)
      assert.equal(r[2], c[4], `${id}: food_name_en differs between chunk and merged translation`)
      assert.equal(r[3], c[13], `${id}: quality_grade differs between chunk and merged translation`)
      assert.equal(r[4], c[14], `${id}: note differs between chunk and merged translation`)
    }
  }
  assert.equal(seen.size, repoRows.length)
})

test('all final Q2/Q3 entries are covered by the review ledger', () => {
  const rows = data()
  assert.ok(rows.filter((r) => r[3] !== 'Q1').every((r) => r[4].trim().length > 0))
  const audit = path.join(CA, 'translation', 'audit')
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

test('CA pinned examples follow terminology and stay in final data', () => {
  const byId = new Map(data().map((r) => [r[0], r]))
  const expected = {
    '124-CNF-2': '奶酪舒芙蕾',
    '124-CNF-4': '炒杂碎，含肉，罐头',
    '124-CNF-5': '中式菜肴，炒面，鸡肉',
    '124-CNF-6': '玉米油炸饼',
    '124-CNF-7': '冷冻主菜，土豆蔬菜炖牛肉，加热',
    '124-CNF-115': '牛奶，脱脂，干粉，速溶',
    '124-CNF-603': '鸡肉，肉鸡，胸肉，油炸',
    '124-CNF-1748': '大黄，生的',
    '124-CNF-3049': '鱼，三文鱼，大西洋，野生，生的',
    '124-CNF-3697': '面包，法式或维也纳式（亦可用酸面团），烤制',
    '124-CNF-3845': '曲奇，黄油酥饼，原味，市售',
    '124-CNF-6510': '马铃薯，薯肉和薯皮，烘焙，加盐',
    '124-CNF-7085': '豆类，红腰豆，罐头，沥干并冲洗',
    '124-CNF-5550': '茄子，腌渍',
    '124-CNF-6280': '西兰花，叶片，生的',
    '124-CNF-7731': '可丽饼，原味，自制',
    '124-CNF-1853': '猪肉，胃，生的',
    '124-CNF-2909': '茶，冲泡',
  }
  for (const [id, zh] of Object.entries(expected)) assert.equal(byId.get(id)[1], zh, id)
})

test('audit artifacts exist and have expected headers', () => {
  const audit = path.join(CA, 'translation', 'audit')
  const phrase = readCsv(path.join(audit, 'phrase_consistency.csv'))
  assert.deepEqual(phrase[0], ['term', 'en_count', 'zh_main', 'zh_main_count', 'other_zh'])
  assert.ok(fs.existsSync(path.join(audit, 'qa_report.md')))
  assert.ok(fs.existsSync(path.join(audit, 'join_stats.json')))
  assert.ok(fs.existsSync(path.join(audit, 'VOCAB_REVIEW.csv')))
})

test('Q2_Q3_REVIEW.csv matches final Q2/Q3 rows exactly', () => {
  const rows = data()
  const exp = readCsv(path.join(CA, 'translation', 'Q2_Q3_REVIEW.csv'))
  assert.deepEqual(exp[0], ['food_id', 'source_database', 'name_language', 'food_name_original', 'food_name_zh', 'quality_grade', 'note'])
  const expected = rows.filter((r) => r[3] === 'Q2' || r[3] === 'Q3')
    .map((r) => [r[0], 'CNF (Canada)', 'en', r[2], r[1], r[3], r[4]])
  assert.deepEqual(exp.slice(1), expected)
})
