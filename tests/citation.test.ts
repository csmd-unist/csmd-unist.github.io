import assert from 'node:assert/strict';
import { test } from 'node:test';
import { abbreviate_name, build_citation, format_citation_text, format_pages } from '../src/lib/citation.ts';
import { build_member_index, link_authors } from '../src/lib/member_links.ts';
import { make_publication } from './helpers/make_publication.ts';

const INDEX = build_member_index([{ id: 'gildong-hong', name_en: 'Gildong Hong', aliases: [] }]);

function cite(fields: Record<string, unknown>) {
  const data = make_publication(fields);
  return build_citation(data, link_authors(data, INDEX).authors);
}

const NAME_CASES: [string, string][] = [
  ['Ju Heon Kim', 'J.H. Kim'],
  ['Myung-Sung Kim', 'M.-S. Kim'],
  ['Juheon Kim', 'J. Kim'],
  ['H. Alicia Kim', 'H.A. Kim'],
  ['J.H. Kim', 'J.H. Kim'],
  ['J.-H. Kim', 'J.-H. Kim'],
  ['Fred van Keulen', 'F. van Keulen'],
  ['John Smith Jr.', 'J. Smith Jr.'],
  ['Émile Exemple', 'É. Exemple'],
  ['홍길동', '홍길동'],
  ['Madonna', 'Madonna'],
];

for (const [full_name, expected] of NAME_CASES) {
  test(`"${full_name}" is printed as "${expected}"`, () => {
    assert.equal(abbreviate_name(full_name), expected);
  });
}

const FAMILY_CASES: [string, string[], string][] = [
  ['Seyyed Ali Latifi Rostami', ['Latifi Rostami'], 'S.A. Latifi Rostami'],
  ['Seyyed Ali Latifi Rostami', [], 'S.A.L. Rostami'],
  ['Seyyed Ali Latifi Rostami Jr.', ['Latifi Rostami'], 'S.A. Latifi Rostami Jr.'],
  ['Hayoung Chung', ['Latifi Rostami'], 'H. Chung'],
  ['Fred van Keulen', ['van Keulen'], 'F. van Keulen'],
  ['Latifi Rostami', ['Latifi Rostami'], 'L. Rostami'],
];

for (const [full_name, family_names, expected] of FAMILY_CASES) {
  test(`"${full_name}" with the family names [${family_names.join()}] is printed as "${expected}"`, () => {
    assert.equal(abbreviate_name(full_name, family_names), expected);
  });
}

test('family_names of a publication reach its reference', () => {
  const pieces = cite({ authors: ['Seyyed Ali Latifi Rostami', 'Gildong Hong'], family_names: ['Latifi Rostami'] });
  assert.match(format_citation_text(pieces), /^S\.A\. Latifi Rostami, G\. Hong, /);
});

test('a journal article follows the format in chapter 7.3', () => {
  const pieces = cite({
    title: 'Title of the article',
    corresponding: ['Jane Doe'],
    equal: ['Gildong Hong', 'Jane Doe'],
    venue_abbr: 'Example J. Mech.',
    volume: 450,
    pages: 118000,
    doi: 'https://doi.org/10.5555/example.1',
  });
  assert.equal(
    format_citation_text(pieces),
    'G. Hong\u2020, J. Doe\u2020*, Title of the article, Example J. Mech. 450 (2026) 118000. https://doi.org/10.5555/example.1',
  );
});

test('missing volume, pages, abbreviation and DOI leave no gap', () => {
  assert.equal(
    format_citation_text(cite({})),
    'G. Hong, J. Doe, Example title, Example Journal of Mechanics (2026).',
  );
});

test('a conference talk shows the conference, the place and the year', () => {
  const pieces = cite({ type: 'conference', venue: 'Example Conference', location: 'Example City' });
  assert.equal(
    format_citation_text(pieces),
    'G. Hong, J. Doe, Example title, in: Example Conference, Example City, 2026.',
  );
});

test('a Korean conference name goes without "in:"', () => {
  const pieces = cite({ type: 'conference', authors: ['홍길동', 'Jane Doe'], title: '예시 제목', venue: '예시 학술대회', location: '울산' });
  assert.equal(format_citation_text(pieces), '홍길동, J. Doe, 예시 제목, 예시 학술대회, 울산, 2026.');
});

const PAGE_CASES: [string, string][] = [
  ['686-707', '686\u2013707'],
  ['686 -- 707', '686\u2013707'],
  ['A3887-A3912', 'A3887\u2013A3912'],
  ['118000', '118000'],
  ['e3678', 'e3678'],
  ['2100-12-3', '2100-12-3'],
];

for (const [pages, expected] of PAGE_CASES) {
  test(`pages "${pages}" are printed as "${expected}"`, () => {
    assert.equal(format_pages(pages), expected);
  });
}

test('only members carry a member id, and marks stay separate from the name', () => {
  const authors = cite({ corresponding: ['Gildong Hong'] }).filter((piece) => piece.kind === 'author');
  assert.deepEqual(authors, [
    { kind: 'author', text: 'G. Hong', marks: '*', member_id: 'gildong-hong' },
    { kind: 'author', text: 'J. Doe', marks: '', member_id: null },
  ]);
});

test('markup in a title stays plain text', () => {
  const pieces = cite({ title: '<b>Bold</b> & more' });
  assert.ok(pieces.some((piece) => piece.kind === 'text' && piece.text.startsWith('<b>Bold</b> & more')));
});
