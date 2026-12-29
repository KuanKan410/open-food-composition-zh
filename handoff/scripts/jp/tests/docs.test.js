const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '../../..')
const JP = path.join(ROOT, 'repo', '日本食品標準成分表（八訂）')

test('JP LICENSE names source, licence and attribution', () => {
  const t = fs.readFileSync(path.join(JP, 'LICENSE'), 'utf8')
  for (const s of ['政府標準利用規約（第2.0版）', '文部科学省', '日本食品標準成分表2020年版（八訂）増補2023年',
    'https://www.mext.go.jp/a_menu/syokuhinseibun/mext_00001.html']) assert.ok(t.includes(s), `missing ${s}`)
})

test('JP SOURCE.md has the required attribution metadata', () => {
  const t = fs.readFileSync(path.join(JP, 'SOURCE.md'), 'utf8')
  for (const s of ['MEXT (Japan)', 'Japan (JP)', '2,538', '253,360', '政府標準利用規約', '392-MEXT-'])
    assert.ok(t.includes(s), `missing ${s}`)
})

test('NOTICE no longer marks the JP licence as pending', () => {
  const t = fs.readFileSync(path.join(ROOT, 'repo', 'NOTICE'), 'utf8')
  assert.ok(!t.includes('日本食品標準成分表（八訂）/LICENSE (to be added)'))
})
