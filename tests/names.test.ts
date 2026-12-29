import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edit_distance, normalize_name } from '../src/lib/names.ts';

test('case, spacing and hyphens inside a given name are ignored', () => {
  const variants = ['Ju Heon Kim', 'Juheon Kim', 'JU-HEON KIM', ' ju\u2010heon  kim ', 'Ju\u00a0Heon Kim'];
  assert.deepEqual([...new Set(variants.map(normalize_name))], ['juheon kim']);
});

test('letters never move between the given name and the family name', () => {
  assert.notEqual(normalize_name('Jun Gan'), normalize_name('Jung An'));
});

test('a different spelling or word order gives a different key', () => {
  assert.notEqual(normalize_name('Byeonghyeon Go'), normalize_name('Byeonghyeon Goh'));
  assert.notEqual(normalize_name('Hong Gildong'), normalize_name('Gildong Hong'));
});

test('spaces in a Korean name are ignored', () => {
  assert.equal(normalize_name('홍 길동'), normalize_name('홍길동'));
});

test('edit distance counts inserted, deleted and replaced letters', () => {
  assert.equal(edit_distance('kitten', 'sitting'), 3);
  assert.equal(edit_distance('', 'abc'), 3);
  assert.equal(edit_distance('abc', 'abc'), 0);
});
