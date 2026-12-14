import assert from 'node:assert/strict';
import test from 'node:test';
import { togetherDays, dateAt, wrap } from '../src/logic.js';
import { classify, createGate } from '../src/gestures.js';

test('inclusive days and Shanghai midnight', () => {
  assert.equal(togetherDays('2026-12-20', '2026-12-25'), 6);
  assert.equal(togetherDays('2026-12-20', '2026-12-20'), 1);
  assert.equal(dateAt('Asia/Shanghai', new Date('2026-12-24T16:01:00Z')), '2026-12-25');
  assert.equal(wrap(-1, 12), 11);
});

test('stable frames, release and cooldown', () => {
  const gate = createGate(3, 900);
  [0, 1].forEach(frame => assert.equal(gate('open', frame), ''));
  assert.equal(gate('open', 2), 'open');
  assert.equal(gate('open', 1200), '');
  [1201, 1202, 1203].forEach(frame => assert.equal(gate('', frame), ''));
  [1204, 1205].forEach(frame => assert.equal(gate('pinch', frame), ''));
  assert.equal(gate('pinch', 1206), 'pinch');
  assert.equal(classify([]), '');
});

test('two-hand heart, expanded palm, fist and pinch from representative landmarks', () => {
  const baseline = Array.from({ length: 21 }, () => ({ x: .4, y: .5 }));
  baseline[0] = { x: .4, y: .8 };
  const fist = baseline.map(point => ({ ...point }));
  assert.equal(classify([fist]), 'fist');
  const open = baseline.map(point => ({ ...point }));
  for (const [index, tip] of [8, 12, 16, 20].entries()) open[tip] = { x: .3 + index * .1, y: .2 };
  assert.equal(classify([open]), 'open');
  const pinch = open.map(point => ({ ...point }));
  pinch[4] = pinch[8];
  assert.equal(classify([pinch]), 'pinch');
  const a = open.map(point => ({ ...point })), b = open.map(point => ({ ...point }));
  a[5] = { x: .2, y: .5 }; b[5] = { x: .8, y: .5 };
  a[0] = { x: .17, y: .72 }; b[0] = { x: .83, y: .72 };
  a[4] = b[4] = { x: .5, y: .58 };
  a[8] = b[8] = { x: .5, y: .36 };
  assert.equal(classify([a, b]), 'heart');
});
