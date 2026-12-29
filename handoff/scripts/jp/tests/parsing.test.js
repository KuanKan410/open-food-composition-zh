const test = require('node:test')
const assert = require('node:assert/strict')
const { parseAmount, shiftDecimal } = require('../lib.js')

test('parseAmount normalises JP source values', () => {
  assert.equal(parseAmount('(550)'), '550')
  assert.equal(parseAmount('Tr'), '0')
  assert.equal(parseAmount('(Tr)'), '0')
  assert.equal(parseAmount('Tr†'), '0')
  assert.equal(parseAmount('20.3†'), '20.3')
  assert.equal(parseAmount('1.1000000000000001'), '1.1')
  assert.equal(parseAmount('7.0000000000000007E-2'), '0.07')
  assert.equal(parseAmount('12.5'), '12.5')
  assert.equal(parseAmount('-'), null)
  assert.equal(parseAmount('*'), null)
  assert.equal(parseAmount(''), null)
})

test('shiftDecimal moves the decimal point exactly', () => {
  assert.equal(shiftDecimal('550', -3), '0.55')
  assert.equal(shiftDecimal('1349.72', -3), '1.34972')
  assert.equal(shiftDecimal('0.1', 3), '100')
  assert.equal(shiftDecimal('0', -3), '0')
})
