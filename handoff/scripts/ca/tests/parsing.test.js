const test = require('node:test')
const assert = require('node:assert/strict')
const { parseAmount, canonicalDecimal } = require('../lib.js')

test('parseAmount canonicalises CNF decimal strings', () => {
  assert.equal(parseAmount('0'), '0')
  assert.equal(parseAmount('0.0000'), '0')
  assert.equal(parseAmount('-0.0'), '0')
  assert.equal(parseAmount('9.544150000'), '9.54415')
  assert.equal(parseAmount('204.000000000'), '204')
  assert.equal(parseAmount('0001.2000'), '1.2')
  assert.equal(parseAmount('0.000550000'), '0.00055')
  assert.equal(parseAmount('1E-3'), '0.001')
  assert.equal(parseAmount('1.25e2'), '125')
  assert.equal(parseAmount(' 74.100000 '), '74.1')
  assert.equal(parseAmount('.5'), '0.5')
  assert.equal(parseAmount('5.'), '5')
  assert.equal(parseAmount('+5.'), '5')
  assert.equal(parseAmount('1.e3'), '1000')
  assert.equal(parseAmount('.5e1'), '5')
})

test('parseAmount skips missing markers explicitly', () => {
  assert.equal(parseAmount(''), null)
  assert.equal(parseAmount('   '), null)
  assert.equal(parseAmount('-'), null)
  assert.equal(parseAmount('.'), null)
  assert.equal(parseAmount('n.d.'), null)
  assert.equal(parseAmount('N/A'), null)
  assert.equal(parseAmount(null), null)
  assert.equal(parseAmount(undefined), null)
})

test('parseAmount rejects invalid markers and text', () => {
  for (const bad of ['abc', '1,234', '<0.5', 'tr.', '12 mg', '1.2.3', '--']) {
    assert.throws(() => parseAmount(bad), /unparseable amount/, bad)
  }
  assert.throws(() => canonicalDecimal('not-a-number'), /bad numeric string/)
})
