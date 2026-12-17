import test from 'node:test';
import assert from 'node:assert/strict';
import { demo, grid, header, parseCsv, measurements, defaults, summarize, validate, report, violations } from '../src/core.ts';

const sample = demo();
const row = 'W-1,L1,P1,2026-03-01T14:30Z,440,4.5,55,97';
const parse = str => parseCsv(header + '\n' + str);

test('demo is reproducible and both violations count as one wafer', () => {
  const { failed, passRate } = summarize(sample, defaults);
  assert.deepEqual(failed.map(w => w.id), ['W-008','W-013','W-022','W-036','W-047']);
  assert.deepEqual(violations(sample[35], defaults), ['thickness', 'pressure']);
  assert.equal(passRate.toFixed(1), '89.6');
  assert.equal(summarize([], defaults).passRate, null);
});

test('CSV round trip preserves sites, dates, and measured means', () => {
  assert.equal(grid.length, 137);
  assert.deepEqual(parseCsv('\uFEFF' + measurements(sample)), sample);
  assert.equal(parse(row)[0].sites.length, 1);
});

test('inclusive boundaries and site averaging', () => {
  assert.deepEqual(violations(parse(row)[0], defaults), []);
  const sites = Array(137).fill('97.1').join('|');
  const [w] = parse(row.slice(0,-2) + sites);
  assert.equal(w.thickness, 97.1);
  assert.deepEqual(violations(w, {...defaults, thickness: [97.1, 103]}), []);
  assert.deepEqual(violations(w, {...defaults, thickness: [98, 103]}), ['thickness']);
});

test('sorts runs, preserves IDs and exports just the requested subset', () => {
  const rows = parse(row + '\n' + row.replace('W-1','W-2').replace('03-01','02-28'));
  assert.equal(rows[0].id, 'W-2');
  const output = report([sample[35]], defaults);
  assert.equal(output.split('\r\n').length, 2);
  assert.match(output, /REVIEW,thickness[|]pressure$/);
});

test('limits must be physical and ordered', () => {
  for (const pair of [[0,0],[1,0],[0,Infinity],[-1,6]]) {
    assert.throws(() => validate({...defaults, pressure:pair}));
  }
});

for (const [description, invalid] of [
  ['duplicate ID', row + '\n' + row], ['empty file', ''], ['missing field', row.slice(0,-3)],
  ['invalid date', row.replace('03-01','02-29')], ['invalid hour',row.replace('14:30','24:00')],
  ['bad site count',row+'|10'], ['spreadsheet formula', '=' + row],
  ['missing value',row.replace('440','')], ['negative pressure',row.replace('4.5','-1')],
  ['invalid number', row + 'x'], ['markup','<b>'+row], ['too many wafers', (row+'\n').repeat(2001)]
]) test('rejects ' + description, () => assert.throws(() => parse(invalid)));
