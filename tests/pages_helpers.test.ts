import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  VISIBLE_PAPER_COUNT,
  format_count,
  format_period,
  get_text_lang,
  group_by_label,
  group_by_year,
  is_short_text,
  keep_hyphenated_words,
  split_related_publications,
  split_trailing_parenthesis,
} from '../src/components/pages/page_helpers.ts';
import { make_publication } from './helpers/make_publication.ts';

function make_records(count: number, fields: Record<string, unknown>) {
  return Array.from({ length: count }, (_, index) => ({ id: `item-${index}`, data: make_publication(fields) }));
}

test('groups keep the input order and put unnamed items last', () => {
  const items = [{ name: 'a' }, { name: 'b', label: 'UNIST' }, { name: 'c', label: 'Other places' }, { name: 'd', label: 'UNIST' }];
  const groups = group_by_label(items, ({ label }) => label);
  assert.deepEqual(groups.map(({ label }) => label), ['UNIST', 'Other places', 'Other']);
  assert.deepEqual(groups[0]?.items.map(({ name }) => name), ['b', 'd']);
});

test('every news entry appears once under its year', () => {
  const entries = ['2026-07-28', '2026-01', '2024', '2019-09-18'].map((date) => ({ data: { date } }));
  const years = group_by_year(entries);
  assert.deepEqual(years.map(({ label, items }) => [label, items.length]), [['2026', 2], ['2024', 1], ['2019', 1]]);
});

test('a project period works with one or both dates', () => {
  assert.equal(format_period('2023-10', '2027-12'), 'Oct 2023 to Dec 2027');
  assert.equal(format_period('2023-10', undefined), 'From Oct 2023');
  assert.equal(format_period(undefined, '2027'), 'Until 2027');
  assert.equal(format_period(undefined, undefined), null);
});

test('related papers: journals are listed, presentations are counted', () => {
  const journals = make_records(8, { type: 'journal' });
  const conferences = make_records(30, { type: 'conference' });
  const result = split_related_publications([...conferences, ...journals]);
  assert.equal(result.visible.length, VISIBLE_PAPER_COUNT);
  assert.equal(result.visible.length + result.folded.length, 8);
  assert.equal(result.unlisted_count, 30);
});

test('related papers: presentations are listed when there is no paper', () => {
  const result = split_related_publications(make_records(7, { type: 'conference' }));
  assert.equal(result.visible.length + result.folded.length, 7);
  assert.equal(result.unlisted_count, 0);
  assert.deepEqual(split_related_publications([]), { visible: [], folded: [], unlisted_count: 0 });
});

test('Korean text is marked and short text is not folded', () => {
  assert.equal(get_text_lang('PHM Korea 2026 참석'), 'ko');
  assert.equal(get_text_lang('Lab photo'), undefined);
  assert.equal(is_short_text('One sentence.'), true);
  assert.equal(is_short_text('x'.repeat(500)), false);
  assert.equal(format_count(1, 'paper'), '1 paper');
  assert.equal(format_count(3, 'paper'), '3 papers');
});

test('a word joiner follows hyphens inside words only', () => {
  assert.equal(keep_hyphenated_words('Multi-physics (WCCM-ECCOMAS)'), 'Multi-\u2060physics (WCCM-\u2060ECCOMAS)');
  assert.equal(keep_hyphenated_words('A - B, data-'), 'A - B, data-');
});

test('a heading is split before its last parenthesis', () => {
  assert.deepEqual(split_trailing_parenthesis('UC San Diego (2017 \u2013 2019)'), ['UC San Diego', '(2017 \u2013 2019)']);
  assert.deepEqual(split_trailing_parenthesis('MISC.'), ['MISC.']);
  assert.deepEqual(split_trailing_parenthesis('(2017) UNIST'), ['(2017) UNIST']);
});
