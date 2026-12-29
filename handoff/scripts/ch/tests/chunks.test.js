const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')
const ROOT = path.resolve(__dirname, '../../..')
const DIR = path.join(ROOT, 'sources', 'CH', 'chunks')

test('CH chunks have the 11 columns and cover 1246 unique foods', () => {
  const all = []
  const files = fs.readdirSync(DIR).filter((f) => /^CH-chunk-\d\d\.csv$/.test(f)).sort()
  assert.equal(files.length, 3)
  for (const f of files) {
    const rows = readCsv(path.join(DIR, f))
    assert.deepEqual(rows[0], ['seq','food_id','source_row','sheet','source_id','food_name_en','synonyms_en','category','food_name_zh','quality_grade','note'])
    for (const r of rows.slice(1)) { all.push(r); assert.equal(r[10], ''); assert.equal(r[9], ''); assert.equal(r[8], '') }
  }
  assert.equal(all.length, 1246)
  assert.equal(new Set(all.map((r) => r[1])).size, 1246)
  assert.equal(all[0][1], '756-FSVO-G10533'); assert.equal(all[0][5], 'Agar Agar')
  assert.equal(all[1][1], '756-FSVO-G10536'); assert.equal(all[1][5], 'Agave syrup')
  assert.equal(all[1216][1], '756-FSVO-B1253'); assert.equal(all[1216][5], 'Amaro Ramazzotti (30 vol%)')
  assert.equal(all[1216][3], 'Branded foods')
})
