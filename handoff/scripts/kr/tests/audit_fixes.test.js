const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { readCsv } = require('../../jp/lib.js')
const ROOT = path.resolve(__dirname, '../../..')
const KR = path.join(ROOT, 'repo', '국가표준식품성분표（10.4）')
const AUDIT = path.join(KR, 'translation', 'audit')

function zhRows() { return readCsv(path.join(KR, 'translation', 'foods_zh.csv')).slice(1) }
function find(rows, id) { return rows.find((r) => r[0] === id) }

test('translation fixes applied consistently in repo, sources and chunk outputs', () => {
  const expected = {
    '410-RDA-741': ['抱茎苦荬菜，이고들빼기，生的', 'Q2', '고들빼기即抱茎苦荬菜；이고들빼기（Crepidiastrum denticulatum）无通行中文名，保留原文'],
    '410-RDA-3104': ['彩椒粉', 'Q1', '파프리카即Paprika（彩椒）；가루即粉'],
    '410-RDA-163': ['炒谷粉（미숫가루），混合谷物', 'Q2', '미숫가루为韩国传统炒谷粉，保留原文'],
    '410-RDA-2342': ['鲉鱼（살살치），生的', 'Q2', '살살치（Izu scorpionfish，Scorpaena neglecta）为鲉类鱼，种名保留原文'],
    '410-RDA-2368': ['鲂鮄（棘绿鳍鱼），生的', 'Q1', '성대即棘绿鳍鱼（Chelidonichthys spinosus），鲂鮄为类群名'],
  }
  const repo = zhRows()
  for (const [id, [zh, grade, note]] of Object.entries(expected)) {
    const r = find(repo, id)
    assert.equal(r[1], zh, `repo zh ${id}`)
    assert.equal(r[3], grade, `repo grade ${id}`)
    assert.equal(r[4], note, `repo note ${id}`)
  }
  const sRows = readCsv(path.join(ROOT, 'sources', 'KR', 'translation', 'foods_zh.csv')).slice(1)
  for (const [id, [zh, grade, note]] of Object.entries(expected)) {
    const r = find(sRows, id)
    assert.equal(r[1], zh, `sources zh ${id}`)
    assert.equal(r[3], grade, `sources grade ${id}`)
    assert.equal(r[4], note, `sources note ${id}`)
  }
  const chunkDir = path.join(ROOT, 'sources', 'KR', 'chunks')
  const chunkRows = new Map()
  for (const f of fs.readdirSync(chunkDir).filter((x) => /^KR-chunk-\d\d\.csv$/.test(x))) {
    const rows = readCsv(path.join(chunkDir, 'out', f))
    const h = rows[0], iId = h.indexOf('food_id'), iZh = h.indexOf('food_name_zh'), iG = h.indexOf('quality_grade'), iN = h.indexOf('note')
    for (const r of rows.slice(1)) if (expected[r[iId]]) chunkRows.set(r[iId], [r[iZh], r[iG], r[iN]])
  }
  for (const [id, v] of Object.entries(expected)) assert.deepEqual(chunkRows.get(id), v, `chunk ${id}`)
})

test('translation notes explain English-supplied leaf and Korean synonym merge', () => {
  const repo = zhRows()
  for (const id of ['410-RDA-1010','410-RDA-1192','410-RDA-1193','410-RDA-1194','410-RDA-1195']) assert.equal(find(repo, id)[4], '英文名含Leaf，韩文原名省略叶，按英文补足', id)
  for (const id of ['410-RDA-838','410-RDA-839','410-RDA-840','410-RDA-841','410-RDA-842','410-RDA-843']) assert.equal(find(repo, id)[4], '두릅, 땅두릅合并译土当归（땅두릅）', id)
  for (const id of ['410-RDA-844','410-RDA-845','410-RDA-846','410-RDA-847','410-RDA-848','410-RDA-849']) assert.equal(find(repo, id)[4], '두릅, 참두릅合并译刺嫩芽（참두릅）', id)
})

test('Q2 review evidence and reasons are corrected', () => {
  const res = readCsv(path.join(AUDIT, 'Q2_REVIEW_RESOLVED.csv')).slice(1)
  const byId = new Map(res.map((r) => [r[0], r]))
  assert.equal(byId.get('410-RDA-2304')[5], 'https://www.gbif.org/species/2400253')
  assert.equal(byId.get('410-RDA-2350')[5], 'https://www.gbif.org/species/5216368')
  assert.ok(byId.get('410-RDA-3005')[5].includes('%EB%A8%B8%EC%8A%A4%EC%BA%A3'))
  assert.ok(!byId.get('410-RDA-3005')[5].includes('%EC%96%91%EC%A1%B0%EC%A3%BC'))
  for (const r of res) {
    assert.ok(r[4] && r[5], `empty reason/url ${r[0]}`)
    assert.ok(!r[4].includes('复核后维持 Q2（保留原文，无更通行中文规范名）'), `stale template ${r[0]}`)
  }
  assert.equal(byId.get('410-RDA-741')[2], '抱茎苦荬菜，이고들빼기，生的')
  assert.equal(byId.get('410-RDA-163')[2], '炒谷粉（미숫가루），混合谷物')
  assert.equal(byId.get('410-RDA-2342')[2], '鲉鱼（살살치），生的')
})
