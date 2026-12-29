const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')
const ROOT = path.resolve(__dirname, '../../..')
const CH = path.join(ROOT, 'sources', 'KR', 'chunks', 'KR-chunk-01.csv')

test('KR chunks carry English and scientific names for translation context', () => {
  const rows = readCsv(CH)
  assert.deepEqual(rows[0], ['seq','food_id','source_row','db_index','book_index','food_group','food_source','food_name_ko','food_code','food_name_en','scientific_name','food_name_zh','quality_grade','note'])
  const first = rows[1]
  assert.equal(first[1], '410-RDA-1')
  assert.equal(first[7], '귀리, 겉귀리, 도정, 생것')
  assert.equal(first[8], 'A001001A010a')
  assert.equal(first[9], 'Oat(Gwiri), Covered, Polished, Raw')
  assert.equal(first[10], 'Avena sativa L.')
  assert.deepEqual(first.slice(11), ['', '', ''])
})

test('KR chunks cover 3366 unique foods in 7 balanced chunks', () => {
  const all = []
  for (let i = 1; i <= 7; i++) {
    const rows = readCsv(path.join(ROOT, 'sources', 'KR', 'chunks', `KR-chunk-0${i}.csv`))
    assert.equal(rows[0].length, 14)
    for (const r of rows.slice(1)) all.push(r)
  }
  assert.equal(all.length, 3366)
  assert.equal(new Set(all.map((r) => r[1])).size, 3366)
  assert.ok(all.every((r) => r[9] && r[9].trim().length > 0)) // food_name_en 全部非空
  assert.equal(all.find((r) => r[7] === '귀리, 겉귀리, 도정, 밥')[1], '410-RDA-3381') // DB 10.4 색인 3381
})
