const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')

const ROOT = path.resolve(__dirname, '../../..')
const DIR = path.join(ROOT, 'sources', 'CA', 'chunks')
const HEADER = ['seq','food_id','source_row','source_id','food_name_en','food_name_fr','alternate_name_en','food_group_code','food_group_en','food_source_code','food_source_en','scientific_name','food_name_zh','quality_grade','note']
const SIZES = [500, 500, 500, 500, 500, 499, 499, 499, 499, 499, 499, 499]

test('CA chunks have the 15 columns, use BOM+CRLF and cover 5993 unique foods', () => {
  const files = fs.readdirSync(DIR).filter((f) => /^CA-chunk-\d\d\.csv$/.test(f)).sort()
  assert.equal(files.length, 12)
  assert.deepEqual(files, SIZES.map((_, i) => `CA-chunk-${String(i + 1).padStart(2, '0')}.csv`))
  const all = []
  for (let i = 0; i < files.length; i++) {
    const f = files[i]
    const buf = fs.readFileSync(path.join(DIR, f))
    assert.ok(buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf, `${f}: missing UTF-8 BOM`)
    const text = buf.toString('utf8')
    assert.ok(text.includes('\r\n'), `${f}: no CRLF`)
    assert.ok(!text.replace(/\r\n/g, '').includes('\n'), `${f}: lone LF found`)
    assert.ok(!/\r(?!\n)/.test(text), `${f}: lone CR found`)
    const rows = readCsv(path.join(DIR, f))
    assert.deepEqual(rows[0], HEADER, `${f}: unexpected header`)
    assert.equal(rows.length - 1, SIZES[i], `${f}: unexpected row count`)
    for (const r of rows.slice(1)) {
      assert.equal(r.length, HEADER.length, `${f}: data row length mismatch`)
      assert.equal(r[12], '', `${f}: food_name_zh must be empty in input`)
      assert.equal(r[13], '', `${f}: quality_grade must be empty in input`)
      assert.equal(r[14], '', `${f}: note must be empty in input`)
      all.push(r)
    }
  }
  assert.equal(all.length, 5993)
  assert.equal(new Set(all.map((r) => r[1])).size, 5993)
  assert.ok(all.every((r) => /^124-CNF-\d+$/.test(r[1])))
  assert.deepEqual(all.map((r) => Number(r[0])), Array.from({ length: 5993 }, (_, i) => i + 1))
  assert.equal(all[0][1], '124-CNF-2')
  assert.equal(all[0][4], 'Cheese souffle')
  assert.equal(all[5992][1], '124-CNF-8011')
})
