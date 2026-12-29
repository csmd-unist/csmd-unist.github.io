import assert from 'node:assert/strict';
import { test } from 'node:test';
import { get_display_name, list_former_interns, list_section_members } from '../src/lib/member_sections.ts';
import { member_schema } from '../src/schemas/members.ts';

function make_member(id: string, fields: Record<string, unknown>) {
  return { id, data: member_schema.parse({ id, name_en: 'Jane Doe', ...fields }) };
}

const MEMBERS = [
  make_member('student', { role: 'student', program: 'phd', internship: [{ start: '2025-07', end: '2025-08' }] }),
  make_member('intern', { role: 'intern', program: 'undergraduate' }),
  make_member('graduate', { role: 'alumni', program: 'ms' }),
  make_member('former-intern', { role: 'alumni', program: 'undergraduate' }),
];

test('changing only the role to alumni moves a member to the alumni section', () => {
  assert.deepEqual(list_section_members(MEMBERS, 'students').map(({ id }) => id), ['student', 'intern']);
  assert.deepEqual(list_section_members(MEMBERS, 'alumni').map(({ id }) => id), ['graduate', 'former-intern']);
});

test('former interns include graduate students who were interns before', () => {
  assert.deepEqual(list_former_interns(MEMBERS).map(({ id }) => id), ['student', 'former-intern']);
});

test('a Korean name alone is enough, no name at all is an error', () => {
  assert.equal(get_display_name(member_schema.parse({ id: 'a', name_ko: '홍길동', role: 'alumni' })), '홍길동');
  assert.equal(member_schema.safeParse({ id: 'a', role: 'alumni' }).success, false);
});

test('undergraduate interns are shown with their Korean name', () => {
  const names = { id: 'a', name_en: 'Gildong Hong', name_ko: '홍길동' };
  assert.equal(get_display_name(member_schema.parse({ ...names, role: 'alumni', program: 'undergraduate' })), '홍길동');
  assert.equal(get_display_name(member_schema.parse({ ...names, role: 'student', program: 'ms' })), 'Gildong Hong');
});
