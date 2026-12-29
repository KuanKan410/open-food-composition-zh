const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '../../..')
const CA = path.join(ROOT, 'repo', 'CanadianNutrientFile（2026）')
const ATTRIBUTION = 'Health Canada, Canadian Nutrient File 2026. Contains information licensed under the Open Government Licence – Canada.'
const URL = 'https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109'

test('CA LICENSE records OGL-Canada, version, attribution and non-endorsement', () => {
  const t = fs.readFileSync(path.join(CA, 'LICENSE'), 'utf8')
  for (const s of ['Open Government Licence – Canada', 'OGL-Canada', '2026', 'Canadian Nutrient File', URL, ATTRIBUTION, 'endorse', 'third party', '2026-05-14', 'CC-BY 4.0'])
    assert.ok(t.includes(s), `LICENSE missing ${s}`)
})

test('CA SOURCE, NOTICE, README and DATA_DICTIONARY cover source, counts and schema', () => {
  const source = fs.readFileSync(path.join(CA, 'SOURCE.md'), 'utf8')
  for (const s of ['CNF (Canada)', 'CA', '5,993', '565,409', '172', '124-CNF-', '2026-05-14', '150', '22', 'Indigenous', 'Dairy and Egg Products', 'Breakfast cereals', 'Snacks', ATTRIBUTION, URL])
    assert.ok(source.includes(s), `SOURCE missing ${s}`)
  const notice = fs.readFileSync(path.join(ROOT, 'repo', 'NOTICE'), 'utf8')
  assert.ok(/8\.\s+.*Canadian Nutrient File/i.test(notice), 'NOTICE missing section 8 CNF')
  assert.ok(notice.includes(ATTRIBUTION), 'NOTICE missing exact CNF attribution')
  assert.ok(notice.includes(URL), 'NOTICE missing CNF official URL')
  const readme = fs.readFileSync(path.join(ROOT, 'repo', 'README.md'), 'utf8')
  for (const s of ['CanadianNutrientFile（2026）', 'CNF (Canada)', '5,993', '565,409', '36,864', '2,525,119'])
    assert.ok(readme.includes(s), `README missing ${s}`)
  const dict = fs.readFileSync(path.join(ROOT, 'repo', 'DATA_DICTIONARY.md'), 'utf8')
  for (const s of ['CanadianNutrientFile（2026）', 'CNF (Canada)', '124-CNF-', '5,993', '565,409', '172'])
    assert.ok(dict.includes(s), `DATA_DICTIONARY missing ${s}`)
})

test('CA terminology examples stay aligned with final QA decisions', () => {
  const terminology = fs.readFileSync(path.join(ROOT, 'sources', 'CA', 'TERMINOLOGY.md'), 'utf8')
  for (const s of ['奶酪舒芙蕾', '炒杂碎，含肉，罐头', '大黄，生的', '鱼，三文鱼，大西洋，野生，生的', '马铃薯，薯肉和薯皮，烘焙，加盐', '茶，冲泡', '原住民'])
    assert.ok(terminology.includes(s), `TERMINOLOGY missing reviewed example/rule: ${s}`)
})
