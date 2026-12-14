import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseViInt, parseCounter, parseHistoryCount, pacingDelayMs } from '../src/parse.mjs';

test('parseViInt handles Vietnamese thousand separators', () => {
  assert.equal(parseViInt('13.589.911'), 13589911);
  assert.equal(parseViInt('31'), 31);
  assert.equal(parseViInt(''), null);
  assert.equal(parseViInt(null), null);
});

test('parseCounter reads characters, duration and cost', () => {
  assert.deepEqual(parseCounter('31/100.000 ký tự → 00:00:02 · 31 điểm'), {
    characters: 31,
    estimatedDuration: '00:00:02',
    costPoints: 31,
  });
  assert.equal(parseCounter('không có bộ đếm'), null);
});

test('parseHistoryCount reads the history heading', () => {
  assert.equal(parseHistoryCount('Lịch sử · 9 audio'), 9);
  assert.equal(parseHistoryCount('Lịch sử'), null);
});

test('pacingDelayMs stays within bounds', () => {
  assert.equal(pacingDelayMs(3000, 7000, () => 0), 3000);
  assert.equal(pacingDelayMs(3000, 7000, () => 1), 7000);
  assert.equal(pacingDelayMs(7000, 3000, () => 0.5), 5000);
});
