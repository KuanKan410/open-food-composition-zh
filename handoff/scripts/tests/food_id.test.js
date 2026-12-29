const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { readCsv } = require('../jp/lib.js')

const ROOT = path.resolve(__dirname, '../..')
const REPO = path.join(ROOT, 'repo')
const LIBS = [
  ['USDA', '840', 'USDA', 'USDA FoodData Central'],
  ['AUSNUT', '036', 'AUSNUT', 'AUSNUT (Australia)'],
  ['Ciqual', '250', 'CIQUAL', 'Ciqual (France)'],
  ['CoFID', '826', 'COFID', 'CoFID (UK)'],
  ['日本食品標準成分表（八訂）', '392', 'MEXT', 'MEXT (Japan)'],
  ['국가표준식품성분표（10.4）', '410', 'RDA', 'RDA (Korea)'],
  ['SwissFoodCompositionDatabase（7.1）', '756', 'FSVO', 'FSVO (Switzerland)'],
  ['CanadianNutrientFile（2026）', '124', 'CNF', 'CNF (Canada)'],
]
const LEGACY_LIBS = LIBS.slice(0, 6)

test('dataset_registry.csv registers all dataset codes and ISO numeric codes', () => {
  const rows = readCsv(path.join(REPO, 'dataset_registry.csv'))
  assert.deepEqual(rows[0], ['dataset_code', 'iso_numeric', 'source_database', 'official_name', 'official_url', 'code_basis', 'status'])
  assert.equal(rows.length - 1, 8)
  const codes = new Set(rows.slice(1).map((r) => r[0]))
  assert.equal(codes.size, 8)
  const expected = { USDA: '840', AUSNUT: '036', CIQUAL: '250', COFID: '826', MEXT: '392', RDA: '410', FSVO: '756', CNF: '124' }
  for (const r of rows.slice(1)) {
    assert.equal(r[1], expected[r[0]], r[0])
    assert.ok(r[3] && r[4] && r[5] && ['active', 'planned'].includes(r[6]), r[0])
  }
  assert.equal(rows.find((r) => r[0] === 'FSVO')[6], 'active')
  assert.equal(rows.find((r) => r[0] === 'CNF')[6], 'active')
})

test('food_id_map.csv maps every legacy ID to the new string ID exactly', () => {
  const rows = readCsv(path.join(REPO, 'food_id_map.csv'))
  assert.deepEqual(rows[0], ['source_database', 'old_food_id', 'new_food_id', 'source_food_id'])
  const data = rows.slice(1)
  assert.equal(data.length, 29625)
  const oldIds = new Set(), newIds = new Set()
  const allFoodIds = new Set()
  for (const [lib, iso, code, srcDb] of LEGACY_LIBS) {
    const foods = readCsv(path.join(REPO, lib, 'foods.csv')).slice(1)
    for (const r of foods) allFoodIds.add(r[0])
  }
  const meta = new Map(LEGACY_LIBS.map(([lib, iso, code, srcDb]) => [srcDb, { iso, code }]))
  for (const r of data) {
    const [srcDb, oldId, newId, sourceId] = r
    assert.ok(/^\d+$/.test(oldId), oldId)
    assert.ok(!oldIds.has(oldId), `duplicate old ID ${oldId}`)
    oldIds.add(oldId)
    assert.ok(!newIds.has(newId), `duplicate new ID ${newId}`)
    newIds.add(newId)
    assert.ok(allFoodIds.has(newId), `map new ID missing in foods: ${newId}`)
    assert.ok(!newId.startsWith('756-FSVO-'), `Swiss food ID listed in map: ${newId}`)
    assert.ok(!newId.startsWith('124-CNF-'), `CNF food ID listed in map: ${newId}`)
    const m = meta.get(srcDb)
    assert.ok(m, srcDb)
    assert.equal(newId, `${m.iso}-${m.code}-${sourceId}`)
    if (m.code === 'MEXT') assert.equal(Number(oldId) - 7000000, Number(sourceId))
    else if (m.code === 'RDA') assert.equal(Number(oldId) - 8000000, Number(sourceId))
    else assert.equal(sourceId, oldId)
  }
  assert.equal(newIds.size, allFoodIds.size)
  for (const id of allFoodIds) assert.ok(newIds.has(id), `food ID missing in map: ${id}`)
  const swiss = readCsv(path.join(REPO, 'SwissFoodCompositionDatabase（7.1）', 'foods.csv')).slice(1)
  assert.equal(swiss.length, 1246)
  for (const r of swiss) {
    assert.match(r[0], /^756-FSVO-(G|B)\d+$/, r[0])
    assert.ok(!newIds.has(r[0]), `Swiss food ID missing from map expectation: ${r[0]}`)
  }
  const cnf = readCsv(path.join(REPO, 'CanadianNutrientFile（2026）', 'foods.csv')).slice(1)
  assert.equal(cnf.length, 5993)
  for (const r of cnf) {
    assert.match(r[0], /^124-CNF-\d+$/, r[0])
    assert.ok(!newIds.has(r[0]), `CNF food ID missing from map expectation: ${r[0]}`)
  }
})

test('all eight libraries use consistent new food_id format and referential integrity', () => {
  for (const [lib, iso, code] of LIBS) {
    const prefix = `${iso}-${code}-`
    const files = ['foods.csv', 'food_nutrients.csv', 'translation/foods_zh.csv', 'translation/food_nutrients_zh.csv', 'translation/Q2_Q3_REVIEW.csv']
    const tables = files.map((f) => readCsv(path.join(REPO, lib, f)))
    const ids = tables.map((rows) => {
      const hi = rows[0].indexOf('food_id')
      assert.ok(hi >= 0, `${lib}: missing food_id in header`)
      const values = rows.slice(1).map((r) => r[hi])
      for (const v of values) {
        assert.match(v, /^\d{3}-[A-Z0-9]+-[A-Za-z0-9._]+$/, `${lib}: bad food_id ${v}`)
        assert.ok(v.startsWith(prefix), `${lib}: wrong prefix ${v}`)
      }
      return values
    })
    const foodSet = new Set(ids[0])
    assert.equal(foodSet.size, ids[0].length, `${lib}: duplicate foods.csv food_id`)
    assert.deepEqual(ids[2], ids[0], `${lib}: foods_zh order differs`)
    assert.deepEqual(ids[3], ids[1], `${lib}: food_nutrients_zh order differs`)
    for (let ti = 1; ti < files.length; ti++) {
      for (const id of ids[ti]) assert.ok(foodSet.has(id), `${lib}/${files[ti]}: unknown food_id ${id}`)
    }
  }
})
