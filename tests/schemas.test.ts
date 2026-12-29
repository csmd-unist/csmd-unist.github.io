import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse_yaml } from '../src/lib/content_reader.ts';
import { member_schema } from '../src/schemas/members.ts';
import { news_schema } from '../src/schemas/news.ts';
import { list_publication_issues, make_publication } from './helpers/make_publication.ts';

test('blank template lines count as absent', () => {
  const data = make_publication({ volume: null, doi: '', equal: null, abstract: '  ' });
  assert.equal(data.volume, undefined);
  assert.equal(data.doi, undefined);
  assert.deepEqual(data.equal, []);
});

test('numbers are accepted for volume and pages, and DOI addresses are shortened', () => {
  const data = make_publication({ volume: 450, pages: 118000, doi: 'https://doi.org/10.5555/x' });
  assert.deepEqual([data.volume, data.pages, data.doi], ['450', '118000', '10.5555/x']);
});

test('a missing field is reported in Korean with its name', () => {
  assert.deepEqual(list_publication_issues({ title: null }), [
    { field: 'title', message: '필수 항목입니다. 값을 적습니다.' },
  ]);
});

test('names outside the author list are reported', () => {
  const fields = { corresponding: ['Alex Example'], equal: ['gil-dong hong'], not_member: ['Sam Example'] };
  assert.deepEqual(
    list_publication_issues(fields).map(({ field }) => field),
    ['corresponding.0', 'not_member.0'],
  );
});

test('conference fields and unsafe links are refused', () => {
  assert.equal(list_publication_issues({ location: 'Example City' })[0]?.field, 'location');
  assert.equal(list_publication_issues({ links: [{ label: 'x', url: 'http://example.org' }] })[0]?.field, 'links.0.url');
  assert.deepEqual(list_publication_issues({ abstract: 'Text' }), []);
});

test('phone and birth date are not fields of a member', () => {
  for (const field of ['phone', 'birth', 'birthday']) {
    const result = member_schema.safeParse({ id: 'a', name_en: 'Jane Doe', role: 'student', [field]: 'x' });
    assert.equal(result.success, false, field);
  }
});

test('a published address is written with [at] and read as a normal one', () => {
  const read_email = (email: string) => member_schema.safeParse({ id: 'a', name_en: 'Jane Doe', role: 'student', email });
  assert.equal(read_email('jane [at] example.org').data?.email, 'jane@example.org');
  for (const email of ['jane@example.org', 'jane', 'jane [at] example']) assert.equal(read_email(email).success, false, email);
});

test('news needs a known category', () => {
  const is_valid = (fields: object) => news_schema.safeParse({ title: 'x', date: '2026', ...fields }).success;
  assert.equal(is_valid({ categories: ['conference', 'award'] }), true);
  for (const fields of [{}, { categories: [] }, { categories: ['prize'] }]) assert.equal(is_valid(fields), false);
});

test('YAML timestamps, months and years are read as dates', () => {
  for (const [source, expected] of [['2026-01-15', '2026-01-15'], ['2026-01', '2026-01'], ['2026', '2026']]) {
    const data = news_schema.parse(parse_yaml(`title: Example\ndate: ${source}\ncategories: [award]`));
    assert.equal(data.date, expected);
  }
});

test('an SVG image is refused', () => {
  const result = news_schema.safeParse({ title: 'x', date: '2026', categories: ['award'], images: [{ file: 'a.svg', alt: 'x' }] });
  assert.equal(result.success, false);
});

test('family_names must be the end of an author name', () => {
  const authors = ['Seyyed Ali Latifi Rostami', 'Jane Doe'];
  assert.deepEqual(list_publication_issues({ authors, family_names: ['Latifi Rostami'] }), []);
  const issues = list_publication_issues({ authors, family_names: ['Latifi', 'Ali Rostami', 'Jane Doe', 'tami'] });
  assert.deepEqual(
    issues.map(({ field }) => field),
    ['family_names.0', 'family_names.1', 'family_names.2', 'family_names.3'],
  );
  assert.match(issues[0]?.message ?? '', /"Latifi" .*authors 에 없습니다/);
});
