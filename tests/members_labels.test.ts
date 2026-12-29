import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  describe_counts,
  describe_education,
  describe_degree_and_advising,
  describe_graduation_year,
  describe_period,
  describe_status,
  get_initials,
  get_second_name,
} from '../src/components/members/member_labels.ts';
import { member_schema } from '../src/schemas/members.ts';

function make_data(fields: Record<string, unknown>) {
  return member_schema.parse({ id: 'jane-doe', name_en: 'Jane Doe', role: 'student', ...fields });
}

test('initials use the first and the last word, or the first Korean syllable', () => {
  assert.equal(get_initials({ name_en: 'Ju Heon Kim' }), 'JK');
  assert.equal(get_initials({ name_en: 'Madonna' }), 'M');
  assert.equal(get_initials({ name_ko: '홍길동' }), '홍');
});

test('the Korean name is a second name only next to an English one', () => {
  assert.equal(get_second_name({ name_en: 'Gildong Hong', name_ko: '홍길동' }), '홍길동');
  assert.equal(get_second_name({ name_ko: '홍길동' }), undefined);
});

test('periods with missing ends', () => {
  assert.equal(describe_period({ start: '2020-03', end: '2026-02' }), 'Mar 2020 to Feb 2026');
  assert.equal(describe_period({ start: '2020-03' }), 'Since Mar 2020');
  assert.equal(describe_period({}), undefined);
});

test('a degree is stated only after graduation', () => {
  const graduate = make_data({ role: 'alumni', program: 'combined', start: '2020-03', end: '2026-02' });
  assert.equal(describe_degree_and_advising(graduate), 'Ph.D.');
  assert.equal(describe_graduation_year(graduate), '2026');
  const co_advised = make_data({ role: 'alumni', start: '2022-03', affiliation: 'Example University' });
  assert.equal(describe_degree_and_advising(co_advised), 'Co-advised');
  assert.equal(describe_graduation_year(co_advised), 'Since Mar 2022');
  assert.equal(describe_status(make_data({ program: 'combined' })), 'Integrated Ph.D. program');
});

test('counts are left out without publications', () => {
  assert.equal(describe_counts(1, 0)?.replaceAll('\u00a0', ' '), '1 journal paper, 0 conference papers');
  assert.equal(describe_counts(0, 0), undefined);
});

test('a degree is printed on one line, and an entry without a degree is not', () => {
  const school = { title: 'School of Mechanical Engineering', institution: 'UNIST' };
  assert.equal(describe_education({ degree: 'MSc', year: 2026, ...school }), 'MSc (2026) - School of Mechanical Engineering, UNIST');
  assert.equal(describe_education(school), undefined);
});
