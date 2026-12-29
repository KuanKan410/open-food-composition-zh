const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '../../..')
const CH = path.join(ROOT, 'repo', 'SwissFoodCompositionDatabase（7.1）')
test('CH LICENSE records FSVO terms_by, version and attribution', () => {
  const t = fs.readFileSync(path.join(CH, 'LICENSE'), 'utf8')
  for (const s of ['FSVO', 'terms_by', 'Open use', '7.1', '01.07.2026', 'naehrwertdaten.ch', 'Swiss Food Composition Database'])
    assert.ok(t.includes(s), `missing ${s}`)
})
test('CH SOURCE and root docs mention Swiss', () => {
  const t = fs.readFileSync(path.join(CH, 'SOURCE.md'), 'utf8')
  for (const s of ['FSVO (Switzerland)', 'CH', '1,246', '54,603', '45', '756-FSVO-G', 'Estimation', 'Automated calculation'])
    assert.ok(t.includes(s), `missing ${s}`)
  const notice = fs.readFileSync(path.join(ROOT, 'repo', 'NOTICE'), 'utf8')
  assert.ok(/7\.\s+.*Switz/i.test(notice) || notice.includes('Swiss Food Composition Database'))
  const readme = fs.readFileSync(path.join(ROOT, 'repo', 'README.md'), 'utf8')
  assert.ok(readme.includes('SwissFoodCompositionDatabase（7.1）'))
  assert.ok(readme.includes('36,864') && readme.includes('2,525,119'))
  const dict = fs.readFileSync(path.join(ROOT, 'repo', 'DATA_DICTIONARY.md'), 'utf8')
  assert.ok(dict.includes('SwissFoodCompositionDatabase（7.1）'))
})
test('CH attribution and terminology examples stay aligned with final decisions', () => {
  const attribution = 'Swiss Food Composition Database, Federal Food Safety and Veterinary Office (FSVO), naehrwertdaten.ch, Version 7.1 (01.07.2026)'
  for (const file of [
    path.join(ROOT, 'repo', 'NOTICE'),
    path.join(CH, 'LICENSE'),
    path.join(CH, 'SOURCE.md'),
  ]) {
    assert.ok(fs.readFileSync(file, 'utf8').includes(attribution), `missing exact attribution in ${file}`)
  }
  const terminology = fs.readFileSync(path.join(ROOT, 'sources', 'CH', 'TERMINOLOGY.md'), 'utf8')
  for (const s of ['牛肉，菲力，生的', '猪肉，菲力，生的', '杏仁，烤制，加盐', '施特鲁德尔面团', '法式鲜奶酪', '酥面皮', '嫩豆腐（绢豆腐）', '全麦/全谷（按谷物）'])
    assert.ok(terminology.includes(s), `terminology missing reviewed rule/example: ${s}`)
  for (const s of ['牛肉，里脊，生的', '猪肉，里脊，生的', '苹果卷面团', '法式脱脂鲜酪', '内酯豆腐', '杏仁，烤制，盐渍'])
    assert.ok(!terminology.includes(s), `terminology still contains stale example: ${s}`)
})
