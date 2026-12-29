import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  describe_internship_periods,
  list_internship_topics,
  list_interns_newest_first,
} from '../src/components/members/internships.ts';
import {
  find_postdoc_period_text,
  group_students,
  list_former_postdocs,
  list_former_students,
} from '../src/components/members/member_groups.ts';
import { member_schema } from '../src/schemas/members.ts';

function make_member(id: string, fields: Record<string, unknown>) {
  return { id, data: member_schema.parse({ id, name_en: 'Jane Doe', ...fields }) };
}

function list_ids(members: readonly { id: string }[]): string[] {
  return members.map(({ id }) => id);
}

const OWN_POSTDOC = { period: 'Mar 2026 to Jul 2026', title: 'Postdoctoral Researcher', institution: 'CSMD Lab, UNIST' };

const MEMBERS = [
  make_member('combined', {
    role: 'student',
    program: 'combined',
    internship: [
      { start: '2021-01', end: '2021-02', topics: ['C'] },
      { start: '2021-07', end: '2022-08', topics: ['D'] },
    ],
  }),
  make_member('phd', { role: 'student', program: 'phd' }),
  make_member('co-advised', { role: 'student', affiliation: 'Example University' }),
  make_member('no-program', { role: 'student' }),
  make_member('intern', { role: 'intern', program: 'undergraduate' }),
  make_member('old-master', { role: 'alumni', program: 'ms', end: '2022-02' }),
  make_member('no-end', { role: 'alumni', affiliation: 'Example University', start: '2022-03' }),
  make_member('stayed', { role: 'alumni', program: 'combined', end: '2026-02', employment: [OWN_POSTDOC] }),
  make_member('left', {
    role: 'alumni',
    program: 'phd',
    end: '2024-02',
    employment: [{ title: 'Postdoctoral Researcher', institution: 'Example University' }],
  }),
  make_member('co-advised-stayed', { role: 'alumni', start: '2021-08', employment: [{ ...OWN_POSTDOC, period: '2020.09 to 2021.02' }] }),
  make_member('postdoc', { role: 'alumni', program: 'postdoc', start: '2022-08', end: '2022-12' }),
  make_member('former-intern', { role: 'alumni', program: 'undergraduate', end: '2025-08', topics: ['A', 'B'] }),
];

test('students are grouped by program and nobody is left out', () => {
  assert.deepEqual(
    group_students(MEMBERS).map(({ id, members }) => [id, ...list_ids(members)]),
    [
      ['students-phd', 'phd'],
      ['students-combined', 'combined'],
      ['students-other', 'no-program'],
      ['students-co-advised', 'co-advised'],
      ['students-interns', 'intern'],
    ],
  );
});

test('former students are sorted by graduation, those without an end date last', () => {
  assert.deepEqual(list_ids(list_former_students(MEMBERS)), ['stayed', 'left', 'old-master', 'no-end', 'co-advised-stayed']);
});

test('former post-docs include graduates who stayed here, not those who went elsewhere', () => {
  assert.deepEqual(list_ids(list_former_postdocs(MEMBERS)), ['stayed', 'postdoc', 'co-advised-stayed']);
  assert.deepEqual(MEMBERS.filter(({ id }) => ['stayed', 'postdoc'].includes(id)).map(({ data }) => find_postdoc_period_text(data)), [
    OWN_POSTDOC.period,
    undefined,
  ]);
});

test('every alumni entry appears in at least one table', () => {
  const listed = new Set(
    [list_former_students(MEMBERS), list_former_postdocs(MEMBERS), list_interns_newest_first(MEMBERS)].flatMap(list_ids),
  );
  for (const { id, data } of MEMBERS) assert.ok(data.role !== 'alumni' || listed.has(id), id);
});

test('interns take the dates from "internship" when they stayed', () => {
  const [former, stayed] = list_interns_newest_first(MEMBERS);
  assert.ok(former && stayed);
  assert.deepEqual([former.id, stayed.id], ['former-intern', 'combined']);
  assert.equal(describe_internship_periods(stayed.data).replaceAll('\u00a0', ' '), 'Jan 2021 to Feb 2021, Jul 2021 to Aug 2022');
  assert.deepEqual(list_internship_topics(former.data), ['A', 'B']);
  assert.deepEqual(list_internship_topics(stayed.data), ['C', 'D']);
});
