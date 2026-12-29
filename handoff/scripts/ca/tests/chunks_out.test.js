const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')

const ROOT = path.resolve(__dirname, '../../..')
const SIZES = [500, 500, 500, 500, 500, 499, 499, 499, 499, 499, 499, 499]
const HEADER = ['seq','food_id','source_row','source_id','food_name_en','food_name_fr','alternate_name_en','food_group_code','food_group_en','food_source_code','food_source_en','scientific_name','food_name_zh','quality_grade','note']

for (let n = 1; n <= 12; n++) {
  const id = `CA-chunk-${String(n).padStart(2, '0')}`
  test(`${id} output preserves structure and fills translation columns`, () => {
    const inpPath = path.join(ROOT, 'sources', 'CA', 'chunks', `${id}.csv`)
    const outPath = path.join(ROOT, 'sources', 'CA', 'chunks', 'out', `${id}.csv`)
    assert.ok(fs.existsSync(outPath), `${id}: missing output ${outPath}`)
    const buf = fs.readFileSync(outPath)
    assert.ok(buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf, `${id}: missing UTF-8 BOM`)
    const text = buf.toString('utf8')
    assert.ok(text.includes('\r\n'), `${id}: no CRLF`)
    assert.ok(!text.replace(/\r\n/g, '').includes('\n'), `${id}: lone LF found`)
    assert.ok(!/\r(?!\n)/.test(text), `${id}: lone CR found`)
    const inp = readCsv(inpPath)
    const out = readCsv(outPath)
    assert.deepEqual(out[0], HEADER, `${id}: header mismatch`)
    assert.deepEqual(out[0], inp[0], `${id}: header differs from input`)
    assert.equal(out.length, inp.length, `${id}: row count differs from input`)
    assert.equal(out.length - 1, SIZES[n - 1], `${id}: unexpected row count`)
    const zhSeen = new Set()
    for (let r = 1; r < inp.length; r++) {
      const row = out[r]
      assert.equal(row.length, 15, `${id} row ${r}: expected 15 columns`)
      assert.deepEqual(row.slice(0, 12), inp[r].slice(0, 12), `${id} row ${r}: protected columns modified`)
      const zh = row[12].trim()
      assert.ok(zh.length > 0, `${id} row ${r}: empty food_name_zh`)
      assert.match(row[13], /^Q[123]$/, `${id} row ${r}: bad quality_grade ${JSON.stringify(row[13])}`)
      assert.ok(!/[\r\n]/.test(row[14]), `${id} row ${r}: newline in note`)
      if (row[13] === 'Q2' || row[13] === 'Q3') assert.ok(row[14].trim().length > 0, `${id} row ${r}: ${row[13]} requires note`)
      assert.ok(!zhSeen.has(zh), `${id} row ${r}: duplicate food_name_zh in chunk: ${zh}`)
      zhSeen.add(zh)
    }
  })
}
