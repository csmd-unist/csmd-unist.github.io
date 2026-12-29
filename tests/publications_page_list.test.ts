import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  build_sections,
  is_expandable,
  list_remarks,
  list_years,
} from '../src/components/publications/publication_list.ts';
import {
  NO_FILTER,
  accepts_group,
  accepts_year,
  format_result_count,
  is_filtering,
} from '../src/components/publications/publication_filter.ts';
import { make_publication } from './helpers/make_publication.ts';

function item(id: string, fields: Record<string, unknown>) {
  return { id, data: make_publication(fields) };
}

const DOMESTIC_TALK = { type: 'conference', scope: 'domestic' };
const ITEMS = [
  item('a', { ...DOMESTIC_TALK, number: 2, year: 2021 }),
  item('b', { ...DOMESTIC_TALK, number: 1, year: 2020 }),
  item('c', { ...DOMESTIC_TALK, number: 2, number_set: 'before-unist', year: 2016 }),
  item('d', { ...DOMESTIC_TALK, number: 1, number_set: 'before-unist', year: 2016 }),
  item('e', { number: 1, year: 2020 }),
];

test('the four groups are always present, in the order of the menu', () => {
  const sections = build_sections(ITEMS);
  assert.deepEqual(
    sections.map(({ group, count }) => [group.id, count]),
    [
      ['international-journals', 1],
      ['international-conferences', 0],
      ['domestic-journals', 0],
      ['domestic-conferences', 4],
    ],
  );
});

test('domestic conferences are divided by numbering, then by year', () => {
  const parts = build_sections(ITEMS)[3]?.parts ?? [];
  assert.deepEqual(
    parts.map(({ set, years }) => [set?.title ?? null, years.map((block) => [block.year, block.items.map(({ id }) => id)])]),
    [
      [null, [[2021, ['a']], [2020, ['b']]]],
      ['Before UNIST', [[2016, ['c', 'd']]]],
    ],
  );
});

test('years are listed once, newest first', () => {
  assert.deepEqual(list_years(ITEMS), [2021, 2020, 2016]);
});

test('only an abstract or a figure makes an entry expandable', () => {
  assert.equal(is_expandable(make_publication({ summary: 'Text', doi: '10.5555/a' }), false), false);
  assert.equal(is_expandable(make_publication(), true), true);
  assert.equal(is_expandable(make_publication({ abstract: 'Text' }), false), true);
});

test('remarks name the award and a presentation other than a talk', () => {
  assert.deepEqual(list_remarks(make_publication({ ...DOMESTIC_TALK, presentation: 'oral' })), []);
  assert.deepEqual(list_remarks(make_publication({ ...DOMESTIC_TALK, presentation: 'poster', award: 'Best Poster' })), [
    'Poster',
    'Best Poster',
  ]);
});

test('the filter combines type, scope and year', () => {
  const choice = { type: 'journal', scope: '', year: '2020' };
  assert.equal(accepts_group(choice, { type: 'journal', scope: 'domestic' }), true);
  assert.equal(accepts_group(choice, { type: 'conference', scope: 'domestic' }), false);
  assert.equal(accepts_year(choice, '2020'), true);
  assert.equal(accepts_year(choice, '2021'), false);
  assert.equal(accepts_year(NO_FILTER, '2021'), true);
  assert.equal(is_filtering(choice), true);
  assert.equal(is_filtering(NO_FILTER), false);
});

test('the result count is a full phrase', () => {
  assert.equal(format_result_count(240, 240), '240 publications');
  assert.equal(format_result_count(3, 240), '3 of 240 publications');
  assert.equal(format_result_count(0, 240), 'No publications match this filter.');
  assert.equal(format_result_count(1, 1), '1 publication');
});
