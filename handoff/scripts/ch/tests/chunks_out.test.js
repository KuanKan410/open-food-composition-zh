const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')
const ROOT = path.resolve(__dirname, '../../..')

const CHUNKS = [
  { id: 'CH-chunk-01', rows: 416 },
  { id: 'CH-chunk-02', rows: 415 },
  { id: 'CH-chunk-03', rows: 415 },
]

for (const { id, rows: expectedRows } of CHUNKS) {
  test(`${id} output preserves structure and fills translation columns`, () => {
    const inp = readCsv(path.join(ROOT, 'sources', 'CH', 'chunks', `${id}.csv`))
    const out = readCsv(path.join(ROOT, 'sources', 'CH', 'chunks', 'out', `${id}.csv`))
    assert.deepEqual(out[0], inp[0]) // header matches input
    assert.equal(out.length, inp.length)
    assert.equal(out.length - 1, expectedRows)
    assert.equal(new Set(out.slice(1).map((r) => r[8])).size, out.length - 1, `${id}: duplicate food_name_zh within chunk`)
    for (let r = 1; r < inp.length; r++) {
      const row = out[r]
      assert.equal(row.length, 11, `${id} data row ${r}: expected 11 columns`)
      // seq..category (first 8 columns) must stay character-for-character identical
      assert.deepEqual(row.slice(0, 8), inp[r].slice(0, 8), `${id} data row ${r}: seq..category modified`)
      // food_name_zh / quality_grade / note
      assert.ok(row[8].trim().length > 0, `${id} data row ${r}: empty food_name_zh`)
      assert.match(row[9], /^Q[123]$/, `${id} data row ${r}: bad quality_grade ${JSON.stringify(row[9])}`)
      assert.ok(!/[\r\n]/.test(row[10]), `${id} data row ${r}: newline in note`)
      if (row[9] === 'Q2' || row[9] === 'Q3') {
        assert.ok(row[10].trim().length > 0, `${id} data row ${r}: ${row[9]} requires non-empty note`)
      }
    }
  })
}
