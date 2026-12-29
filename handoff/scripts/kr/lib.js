#!/usr/bin/env node
'use strict';
/**
 * Shared helpers for the KR (RDA DB 10.4) dataset build/verify pipeline.
 * Dependency-free (Node >= 20).
 */
const fs = require('fs');
const path = require('path');
const jp = require('../jp/lib.js');

const ROOT = path.resolve(__dirname, '../..');
const KR_DIR = path.join(ROOT, 'repo', '국가표준식품성분표（10.4）');
const SOURCE_DIR = path.join(ROOT, 'sources', 'KR');
const MAPS_DIR = path.join(__dirname, 'maps');
const AUDIT_DIR = path.join(KR_DIR, 'translation', 'audit');
const UNIT_MAP = { kcal: 'KCAL', g: 'G', mg: 'MG', 'μg': 'UG' };

function expandExponent(str) {
  if (!/[eE]/.test(str)) return trimCanonicalDecimal(str);
  const m = str.match(/^([+-]?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
  if (!m) throw new Error(`bad numeric string: ${str}`);
  const sign = m[1] === '-' ? '-' : '';
  const digits = m[2] + (m[3] || '');
  const pointPos = m[2].length + parseInt(m[4], 10);
  return sign + formatDigits(digits, pointPos);
}

function trimCanonicalDecimal(str) {
  let s = str.trim();
  if (!/^[+-]?\d+(\.\d+)?$/.test(s)) throw new Error(`bad decimal: ${str}`);
  const neg = s.startsWith('-');
  if (neg || s.startsWith('+')) s = s.slice(1);
  const [ip, fp = ''] = s.split('.');
  const raw = ip + fp;
  const digits = raw.replace(/^0+(?=\d)/, '');
  const pointPos = ip.length - (raw.length - digits.length);
  const out = formatDigits(digits, pointPos);
  return (neg && out !== '0' ? '-' : '') + out;
}

function formatDigits(digits, pointPos) {
  let d = digits.replace(/^0+(?=\d)/, '');
  let pos = pointPos;
  if (d === '0') return '0';
  let ip, fp;
  if (pos <= 0) {
    ip = '0';
    fp = '0'.repeat(-pos) + d;
  } else if (pos >= d.length) {
    ip = d + '0'.repeat(pos - d.length);
    fp = '';
  } else {
    ip = d.slice(0, pos);
    fp = d.slice(pos);
  }
  ip = ip.replace(/^0+(?=\d)/, '');
  fp = fp.replace(/0+$/, '');
  return fp ? `${ip}.${fp}` : ip;
}

/**
 * Normalise a KR source cell to a canonical decimal string.
 * Returns null for missing markers ('-', blank).
 * Rules: parenthesised values keep the number (parentheses = imputed/calculated);
 * '(6,229)' / '(1,100)' drop the thousands comma; Tr/(Tr)/tr/(tr) -> '0';
 * Excel float noise canonicalised; any other text throws.
 */
function parseAmount(raw) {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).replace(/[ 　]/g, ' ').trim();
  if (!s) return null;
  if (s === '-') return null;
  if (/^\(.*\)$/.test(s)) {
    s = s.slice(1, -1).trim();
    if (!s) return null;
    if (s === '-') return null;
  }
  if (/^tr$/i.test(s)) return '0';
  if (s.includes(',')) {
    if (!/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) throw new Error(`unparseable amount: ${JSON.stringify(raw)}`);
    s = s.replace(/,/g, '');
  }
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) {
    throw new Error(`unparseable amount: ${JSON.stringify(raw)}`);
  }
  const n = Number(s);
  if (!Number.isFinite(n)) throw new Error(`unparseable amount: ${JSON.stringify(raw)}`);
  return expandExponent(String(n));
}

let _refVocab = null;
function loadReferenceVocab() {
  if (!_refVocab) _refVocab = JSON.parse(fs.readFileSync(path.join(__dirname, 'reference_vocab.json'), 'utf8'));
  return _refVocab;
}

module.exports = {
  ROOT, KR_DIR, SOURCE_DIR, MAPS_DIR, AUDIT_DIR, UNIT_MAP,
  parseAmount, shiftDecimal: jp.shiftDecimal,
  parseCsvText: jp.parseCsvText, readCsv: jp.readCsv, writeCsv: jp.writeCsv, csvCell: jp.csvCell,
  loadReferenceVocab,
};
