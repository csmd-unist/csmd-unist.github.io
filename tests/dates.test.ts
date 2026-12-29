import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compare_dates_descending, format_date_or_range, is_date_or_range, is_partial_date } from '../src/lib/dates.ts';

test('partial dates are checked against the calendar', () => {
  for (const value of ['2026', '2026-07', '2024-02-29']) assert.ok(is_partial_date(value), value);
  for (const value of ['26', '2026-13', '2026-02-30', '2026-7', '2026.07']) assert.equal(is_partial_date(value), false, value);
});

test('a range needs two dates in order', () => {
  assert.ok(is_date_or_range('2026-07-19/2026-07-24'));
  assert.equal(is_date_or_range('2026-07-24/2026-07-19'), false);
  assert.equal(is_date_or_range('2026/2027/2028'), false);
});

test('dates are printed in English', () => {
  assert.equal(format_date_or_range('2026-07'), 'Jul 2026');
  assert.equal(format_date_or_range('2026-07-19/2026-07-24'), 'Jul 19, 2026 to Jul 24, 2026');
});

test('the newest date comes first', () => {
  assert.deepEqual(['2025', '2026-01-15', '2026-07'].sort(compare_dates_descending), ['2026-07', '2026-01-15', '2025']);
});
