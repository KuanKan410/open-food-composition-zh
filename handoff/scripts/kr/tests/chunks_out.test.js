const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')
const ROOT = path.resolve(__dirname, '../../..')

for (let i = 1; i <= 7; i++) {
  const id = `KR-chunk-0${i}`
  test(`${id} output preserves structure and fills translation columns`, () => {
    const inp = readCsv(path.join(ROOT, 'sources', 'KR', 'chunks', `${id}.csv`))
    const out = readCsv(path.join(ROOT, 'sources', 'KR', 'chunks', 'out', `${id}.csv`))
    assert.deepEqual(out[0], inp[0])
    assert.equal(out.length, inp.length)
    for (let r = 1; r < inp.length; r++) {
      assert.deepEqual(out[r].slice(0, 11), inp[r].slice(0, 11)) // seq..scientific_name 不改
      assert.match(out[r][12], /^Q[123]$/)
      assert.ok(out[r][11] && out[r][11].trim().length > 0 && !/[\r\n]/.test(out[r][12] + out[r][13]))
      assert.ok(!/[\r\n]/.test(out[r][13]))
    }
  })
}
