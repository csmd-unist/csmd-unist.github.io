import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  assign_numbers,
  compare_newest_first,
  find_duplicate_numbers,
  NUMBER_SETS,
  split_by_number_set,
} from '../src/lib/publications.ts';
import { NUMBER_SET_IDS } from '../src/schemas/publications.ts';
import { list_publication_issues, make_publication } from './helpers/make_publication.ts';

function make_record(id: string, fields: Record<string, unknown>) {
  return { id, data: make_publication(fields) };
}

test('original numbers are kept and new entries continue after them', () => {
  const numbers = assign_numbers([
    make_record('new-late', { year: 2027 }),
    make_record('old', { number: 65 }),
    make_record('new-early', { year: 2026 }),
    make_record('unnumbered', { number: 'none' }),
    make_record('talk', { type: 'conference' }),
  ]);
  assert.deepEqual(Object.fromEntries(numbers), {
    old: 65,
    unnumbered: null,
    'new-early': 66,
    'new-late': 67,
    talk: 1,
  });
});

test('a number may repeat in another group but not in the same one', () => {
  const records = [
    make_record('a', { number: 3 }),
    make_record('b', { number: 3 }),
    make_record('c', { number: 3, scope: 'domestic' }),
  ];
  assert.deepEqual(find_duplicate_numbers(records), [{ number: 3, ids: ['a', 'b'] }]);
});

test('the newest year comes first, then the largest number', () => {
  const records = [
    { ...make_record('a', { year: 2025 }), number: 9 },
    { ...make_record('b', { year: 2026 }), number: null },
    { ...make_record('c', { year: 2026 }), number: 10 },
  ];
  assert.deepEqual(
    records.sort(compare_newest_first).map(({ id }) => id),
    ['c', 'b', 'a'],
  );
});

const DOMESTIC_TALK = { type: 'conference', scope: 'domestic' };
const TWO_NUMBERINGS = [
  make_record('new', { ...DOMESTIC_TALK, year: 2027 }),
  make_record('main-2', { ...DOMESTIC_TALK, number: 2 }),
  make_record('before-32', { ...DOMESTIC_TALK, number: 32, number_set: 'before-unist', year: 2017 }),
  make_record('before-2', { ...DOMESTIC_TALK, number: 2, number_set: 'before-unist', year: 2011 }),
];

test('each number set counts separately, and new entries continue the main one', () => {
  assert.deepEqual(find_duplicate_numbers(TWO_NUMBERINGS), []);
  assert.deepEqual(Object.fromEntries(assign_numbers(TWO_NUMBERINGS)), {
    new: 3,
    'main-2': 2,
    'before-32': 32,
    'before-2': 2,
  });
});

test('a number repeated within a number set is reported', () => {
  const repeated = make_record('again', { ...DOMESTIC_TALK, number: 32, number_set: 'before-unist' });
  assert.deepEqual(find_duplicate_numbers([...TWO_NUMBERINGS, repeated]), [
    { number: 32, ids: ['before-32', 'again'] },
  ]);
});

test('a group is split into the main numbering and the titled extra ones', () => {
  const parts = split_by_number_set(TWO_NUMBERINGS);
  assert.deepEqual(
    parts.map(({ set, items }) => [set?.title ?? null, items.map(({ id }) => id)]),
    [[null, ['new', 'main-2']], ['Before UNIST', ['before-32', 'before-2']]],
  );
  assert.deepEqual(split_by_number_set([]), []);
});

test('every number set has a title, and its entries need a number', () => {
  assert.deepEqual(NUMBER_SETS.map(({ id }) => id), [...NUMBER_SET_IDS]);
  assert.equal(list_publication_issues({ number_set: 'before-unist' })[0]?.field, 'number');
  assert.deepEqual(list_publication_issues({ number_set: 'before-unist', number: 'none' }), []);
});
