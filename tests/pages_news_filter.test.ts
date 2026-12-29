import assert from 'node:assert/strict';
import { test } from 'node:test';
import { format_news_count, matches_news } from '../src/components/pages/news_filter.ts';
import { decode_email, encode_email } from '../src/lib/protected_email.ts';

const POST = { categories: 'conference award', text: 'WCSMO\u2060-16 참석, Semin Lee 이세민' };

test('category and search words must all match', () => {
  assert.equal(matches_news({ category: '', query: '' }, POST), true);
  assert.equal(matches_news({ category: 'award', query: ' lee  wcsmo-16 ' }, POST), true);
  assert.equal(matches_news({ category: 'conference', query: '이세민'.normalize('NFD') }, POST), true);
  assert.equal(matches_news({ category: 'seminar', query: '' }, POST), false);
  assert.equal(matches_news({ category: '', query: 'lee 2020' }, POST), false);
});

test('the count is a full phrase', () => {
  assert.equal(format_news_count(62, 62), '62 news');
  assert.equal(format_news_count(3, 62), '3 of 62 news');
});

test('an encoded address does not contain the address and can be read back', () => {
  const code = encode_email('jane@example.org');
  assert.doesNotMatch(code, /jane|example|@/);
  assert.equal(decode_email(code), 'jane@example.org');
});
