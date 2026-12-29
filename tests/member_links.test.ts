import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  build_member_index,
  DuplicateAliasError,
  find_duplicate_aliases,
  link_authors,
  type MemberNames,
} from '../src/lib/member_links.ts';

const GILDONG: MemberNames = { id: 'gildong-hong', name_en: 'Gildong Hong', name_ko: '홍길동', aliases: ['G. D. Hong'] };
const JANE: MemberNames = { id: 'jane-doe', name_en: 'Jane Doe', aliases: [] };
const INDEX = build_member_index([GILDONG, JANE]);

function link(authors: string[], not_member: string[] = []) {
  return link_authors({ authors, not_member }, INDEX);
}

test('an author is linked by English name, Korean name and alias', () => {
  const { authors, warnings } = link(['Gil-Dong Hong', '홍길동', 'G. D. Hong', 'JANE DOE']);
  assert.deepEqual(
    authors.map(({ member_id }) => member_id),
    ['gildong-hong', 'gildong-hong', 'gildong-hong', 'jane-doe'],
  );
  assert.deepEqual(warnings, []);
});

test('the author order and the written names are kept', () => {
  assert.deepEqual(link(['Alex Example', 'Jane Doe']).authors, [
    { name: 'Alex Example', member_id: null },
    { name: 'Jane Doe', member_id: 'jane-doe' },
  ]);
});

test('a similar spelling is not linked but reported with the candidate', () => {
  const { authors, warnings } = link(['Gildong Hongg']);
  assert.equal(authors[0]?.member_id, null);
  assert.deepEqual(warnings, [
    { author: 'Gildong Hongg', candidates: [{ member_id: 'gildong-hong', name: 'Gildong Hong', reason: 'spelling' }] },
  ]);
});

test('a swapped word order and bare initials are reported with their reason', () => {
  assert.equal(link(['Hong Gil Dong']).warnings[0]?.candidates[0]?.reason, 'word_order');
  assert.equal(link(['J. Doe']).warnings[0]?.candidates[0]?.reason, 'initials');
});

test('an unrelated outside author gives no warning', () => {
  assert.deepEqual(link(['Alex Example', 'Sam Hong', '김철수']).warnings, []);
});

test('not_member excludes an author with the same name, without a warning', () => {
  const { authors, warnings } = link(['Jane Doe', 'Gildong Hong'], ['jane doe']);
  assert.deepEqual(
    authors.map(({ member_id }) => member_id),
    [null, 'gildong-hong'],
  );
  assert.deepEqual(warnings, []);
});

test('two members with one alias are an error, also after normalization', () => {
  const members = [GILDONG, { ...JANE, aliases: ['Gil Dong Hong'] }];
  assert.deepEqual(find_duplicate_aliases(members), [
    { name: 'Gildong Hong', member_ids: ['gildong-hong', 'jane-doe'] },
  ]);
  assert.throws(() => build_member_index(members), DuplicateAliasError);
});

test('one member may repeat the same name in the aliases', () => {
  assert.doesNotThrow(() => build_member_index([{ ...JANE, aliases: ['Jane Doe', 'jane-doe'] }]));
});

test('a member with the same Korean name can opt out of linking', () => {
  const namesake: MemberNames = { id: 'other', name_ko: '홍길동', aliases: [], unlinked_names: ['홍길동'] };
  const index = build_member_index([GILDONG, namesake]);
  assert.equal(link_authors({ authors: ['홍길동'], not_member: [] }, index).authors[0]?.member_id, 'gildong-hong');
  assert.throws(() => build_member_index([GILDONG, { ...namesake, unlinked_names: [] }]), DuplicateAliasError);
});
