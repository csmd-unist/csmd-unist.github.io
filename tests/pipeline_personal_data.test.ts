import assert from 'node:assert/strict';
import { test } from 'node:test';
import { find_emails, find_private_numbers } from '../scripts/checks/personal_data.ts';

const MOBILE = '휴대전화 번호';
const RESIDENT = '주민등록번호 모양의 숫자';

/** Made-up numbers. */
const FOUND: [kind: string, texts: string[]][] = [
  [MOBILE, [
    '010-1234-5678', '010.1234.5678', '010 1234 5678', '010-12345678', '0101234-5678', '011-123-4567',
    '01012345678', '전화01012345678로 연락', 'Tel.01012345678', 'Tel:010-1234-5678', '010\u20131234\u20135678',
    '(010) 1234-5678', '(010)12345678', '(010)-1234-5678',
    '+821012345678', '+82 10 1234 5678', '+82-10-1234-5678', '+82-(0)10-1234-5678', '+8201012345678', '00821012345678',
    '010 - 1234 - 5678', '010/1234/5678', '010 / 1234 / 5678', '82-10-1234-5678', '82 10 1234 5678', '82-010-1234-5678',
    '(+82)10-1234-5678', '(+82) 10 1234 5678', '(82)-10-1234-5678', '+82 - 10 - 1234 - 5678', '010-1234-5678/010-2345-6789',
    '\uff10\uff11\uff10-1234-5678', '010\u200b-1234\u200b-5678', '010%2D1234%2D5678',
    'https://example.org/01012345678', 'doi 10.5555/a.1 010-1234-5678',
  ]],
  [RESIDENT, ['900101-1234567', '900101 - 1234567', '9001011234567', '000229-3000000', '900101-1******', '번호 900101\u20132234567.']],
];

for (const [kind, texts] of FOUND) {
  for (const text of texts) {
    test(`a private number is found: ${text}`, () => assert.deepEqual(find_private_numbers(text), [kind]));
  }
}

const ORDINARY_TEXTS: [name: string, text: string][] = [
  ['DOI with a mobile-like number', 'https://doi.org/10.5555/j.x.01012345678'],
  ['DOI with separators', '10.5555/010-1234-5678'],
  ['DOI with thirteen digits', '10.5555/9001011234567'],
  ['DOI in HTML', '<a href="https://doi.org/10.5555/x-010.1234.5678">10.5555/x-010.1234.5678</a>'],
  ['PII of an article', 'S0045782526010123, S01012345678'],
  ['article number', '012345, 118000, 0101234567'],
  ['page range', '1012-1034, 010-020, 0101-0123, 123101-123145'],
  ['project number', '2019R1A2C1234567, 2010-0101-2345, RS-2024-00212345, RS-01012345678, NRF-2021-9001011234567'],
  ['office number', '052-217-1234, +82-52-217-1234, (+82)52-217-1234, 82-52-217-1234, 052 - 217 - 1234, 052/217/1234'],
  ['ISBN', '9780128012345, 978-0-12-801234-5, 9791190101123'],
  ['dates', '2026-07-19/2026-07-24, 20260719-20260724, 260719-260724, 2026/01/0123, 10/11/2026, 01/10/2026'],
  ['volume, issue and pages', '82(10), 1234-5678; 82, 10, 1234-5678; 82 (10) 1234-5678; 182-10-1234-5678; 010 - 1234; 0101234 / 2026'],
  ['long number', '01012345678901234, 0.01012345678, 1-010-1234-5678901'],
];

for (const [name, text] of ORDINARY_TEXTS) {
  test(`an ordinary number is left alone: ${name}`, () => assert.deepEqual(find_private_numbers(text), []));
}

test('a very long text is searched quickly', () => {
  const start = performance.now();
  for (const part of ['010', '9001011', '010-', '+82 ', '10.5555/', '(010)', '82-10-', '010 / ', '(+82)']) find_private_numbers(part.repeat(100_000));
  assert.ok(performance.now() - start < 3000);
});

const EMAIL_SPELLINGS = [
  'hong@example.org', 'hong%40example.org', 'hong\ufe6bexample.org', 'hong\uff20example.org', 'hong\u200b@\u200bexample.org',
  'hong%40example%2Eorg', 'hong [at] example [dot] org',
];

for (const text of EMAIL_SPELLINGS) {
  test(`an email address is found: ${JSON.stringify(text)}`, () => assert.deepEqual(find_emails(text), ['hong@example.org']));
}
