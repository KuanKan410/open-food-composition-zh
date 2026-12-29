#!/usr/bin/env node
'use strict';
/**
 * Minimal dependency-free XLSX reader (ZIP + XML) for the food composition workbooks.
 * Not a general spreadsheet engine: handles sharedStrings, inlineStr, numeric/bool cells.
 *
 * Usage as CLI:
 *   node scripts/xlsx.js <file.xlsx> list
 *   node scripts/xlsx.js <file.xlsx> peek <sheetName> [nRows]
 *
 * Usage as module:
 *   const { listSheets, readSheet } = require('./scripts/xlsx.js');
 */
const fs = require('fs');
const zlib = require('zlib');

function parseZip(buf) {
  // locate End of Central Directory
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error('bad central directory');
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.toString('utf8', off + 46, off + 46 + nameLen);
    entries.set(name, { method, compSize, localOff });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return {
    names: () => [...entries.keys()],
    read(name) {
      const e = entries.get(name);
      if (!e) return null;
      const lo = e.localOff;
      if (buf.readUInt32LE(lo) !== 0x04034b50) throw new Error('bad local header: ' + name);
      const nl = buf.readUInt16LE(lo + 26), el = buf.readUInt16LE(lo + 28);
      const start = lo + 30 + nl + el;
      const data = buf.subarray(start, start + e.compSize);
      if (e.method === 0) return data;
      if (e.method === 8) return zlib.inflateRawSync(data);
      throw new Error('unsupported zip method ' + e.method + ' for ' + name);
    },
  };
}

function unescapeXml(s) {
  return s.replace(/&(lt|gt|amp|quot|apos|#x?[0-9a-fA-F]+);/g, (m, g) => {
    if (g === 'lt') return '<';
    if (g === 'gt') return '>';
    if (g === 'amp') return '&';
    if (g === 'quot') return '"';
    if (g === 'apos') return "'";
    const code = g[1] === 'x' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10);
    return String.fromCodePoint(code);
  });
}

class Workbook {
  constructor(path) {
    this.path = path;
    this.zip = parseZip(fs.readFileSync(path));
    const wb = this.zip.read('xl/workbook.xml').toString('utf8');
    const rels = this.zip.read('xl/_rels/workbook.xml.rels').toString('utf8');
    const relMap = new Map();
    for (const m of rels.matchAll(/<Relationship[^>]*>/g)) {
      const id = (m[0].match(/Id="([^"]+)"/) || [])[1];
      const target = (m[0].match(/Target="([^"]+)"/) || [])[1];
      if (id && target) relMap.set(id, target);
    }
    this.sheets = [];
    for (const m of wb.matchAll(/<sheet\s[^>]*>/g)) {
      const name = unescapeXml((m[0].match(/name="([^"]*)"/) || [])[1] || '');
      const rid = (m[0].match(/r:id="([^"]+)"/) || [])[1];
      let target = relMap.get(rid) || '';
      if (target.startsWith('/')) target = target.slice(1);
      else if (!target.startsWith('xl/')) target = 'xl/' + target;
      this.sheets.push({ name, target });
    }
    this._strings = null;
  }
  get strings() {
    if (this._strings) return this._strings;
    const xml = this.zip.read('xl/sharedStrings.xml');
    this._strings = [];
    if (!xml) return this._strings;
    const s = xml.toString('utf8');
    for (const m of s.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      let txt = '';
      for (const t of m[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) txt += unescapeXml(t[1]);
      this._strings.push(txt);
    }
    return this._strings;
  }
  listSheets() { return this.sheets.map((s) => s.name); }
  readSheet(sheetName) {
    const sh = this.sheets.find((s) => s.name === sheetName) || this.sheets.find((s) => s.name.trim() === sheetName.trim());
    if (!sh) throw new Error('sheet not found: ' + sheetName);
    const xml = this.zip.read(sh.target).toString('utf8');
    const strings = this.strings;
    const rows = [];
    const rowRe = /<row[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g;
    for (let m; (m = rowRe.exec(xml));) {
      const rnum = parseInt(m[1], 10);
      const cells = [];
      const cellRe = /<c\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      for (let c; (c = cellRe.exec(m[2]));) {
        const attrs = c[1];
        const inner = c[2] || '';
        const ref = (attrs.match(/r="([A-Z]+)\d+"/) || [])[1] || '';
        let col = 0;
        for (const ch of ref) col = col * 26 + (ch.charCodeAt(0) - 64);
        col -= 1;
        const type = (attrs.match(/t="([^"]+)"/) || [])[1] || '';
        let val = '';
        if (type === 's') {
          const v = inner.match(/<v>([\s\S]*?)<\/v>/);
          val = v ? strings[parseInt(v[1], 10)] : '';
        } else if (type === 'inlineStr') {
          for (const t of inner.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) val += unescapeXml(t[1]);
        } else if (type === 'str') {
          const v = inner.match(/<v>([\s\S]*?)<\/v>/);
          val = v ? unescapeXml(v[1]) : '';
        } else if (type === 'b') {
          const v = inner.match(/<v>([\s\S]*?)<\/v>/);
          val = v ? v[1] === '1' : '';
        } else if (type === 'e') {
          const v = inner.match(/<v>([\s\S]*?)<\/v>/);
          val = v ? v[1] : '';
        } else {
          const v = inner.match(/<v>([\s\S]*?)<\/v>/);
          val = v ? unescapeXml(v[1]) : '';
        }
        cells[col] = val;
      }
      rows[rnum - 1] = cells;
    }
    for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
    return rows;
  }
}

module.exports = { Workbook, parseZip };

if (require.main === module) {
  const [file, cmd, arg, arg2] = process.argv.slice(2);
  const wb = new Workbook(file);
  if (cmd === 'list') {
    for (const s of wb.listSheets()) console.log(s);
  } else if (cmd === 'peek') {
    const rows = wb.readSheet(arg);
    const n = parseInt(arg2 || '10', 10);
    console.log('rows:', rows.length);
    for (let i = 0; i < Math.min(n, rows.length); i++) console.log(i + 1, JSON.stringify(rows[i]));
  } else {
    console.log('usage: list | peek <sheet> [n]');
  }
}
