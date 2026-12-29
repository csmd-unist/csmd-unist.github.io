import assert from 'node:assert/strict';
import { readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { add_paper } from '../scripts/add_paper.ts';
import { check_content } from '../scripts/checks/run_checks.ts';
import { parse_crossref_response, type CrossrefWork } from '../scripts/papers/crossref.ts';
import { get_doi_key, parse_doi } from '../scripts/papers/doi.ts';
import { build_draft, format_draft, list_file_ids, strip_markup } from '../scripts/papers/draft.ts';
import { parse_yaml } from '../src/lib/content_reader.ts';
import { make_project, write_paper, write_valid_content } from './helpers/pipeline_content.ts';

/** Shortened answers of api.crossref.org, saved on 2026-12-24. */
const SAVED_JOURNAL = {
  DOI: '10.1016/j.cma.2019.112621',
  type: 'journal-article',
  title: ['A nonlocal operator method for solving partial differential equations'],
  author: [{ given: 'Huilong', family: 'Ren' }, { given: 'Xiaoying', family: 'Zhuang' }, { given: 'Timon', family: 'Rabczuk' }],
  'container-title': ['Computer Methods in Applied Mechanics and Engineering'],
  'short-container-title': ['Computer Methods in Applied Mechanics and Engineering'],
  volume: '358',
  page: '112621',
  'published-print': { 'date-parts': [[2020, 1]] },
  issued: { 'date-parts': [[2020, 1]] },
};
const SAVED_PROCEEDINGS = {
  DOI: '10.1109/cvpr.2016.90',
  type: 'proceedings-article',
  title: ['Deep Residual Learning for Image Recognition'],
  author: [{ given: 'Kaiming', family: 'He' }, { given: 'Xiangyu', family: 'Zhang' }, { given: 'Shaoqing', family: 'Ren' }, { given: 'Jian', family: 'Sun' }],
  'container-title': ['2016 IEEE Conference on Computer Vision and Pattern Recognition (CVPR)'],
  'short-container-title': [],
  page: '770-778',
  event: {
    name: '2016 IEEE Conference on Computer Vision and Pattern Recognition (CVPR)',
    location: 'Las Vegas, NV, USA',
    start: { 'date-parts': [[2016, 6, 27]] },
    end: { 'date-parts': [[2016, 6, 30]] },
  },
  'published-print': { 'date-parts': [[2016, 6]] },
  issued: { 'date-parts': [[2016, 6]] },
};

let project = '';
let content_dir = '';

function make_work(fields: Record<string, unknown> = {}): CrossrefWork {
  return parse_crossref_response({ message: { ...SAVED_JOURNAL, ...fields } });
}

const answer_with = (work: CrossrefWork) => async () => work;

async function refuse_request(): Promise<CrossrefWork> {
  throw new Error('no request expected');
}

function read_fields(file: string): Record<string, unknown> {
  return parse_yaml(readFileSync(join(project, file), 'utf8')) as Record<string, unknown>;
}

beforeEach(() => {
  project = make_project();
  content_dir = join(project, 'content');
  write_valid_content(project);
});

afterEach(() => rmSync(project, { recursive: true }));

test('a journal record becomes a file that passes the check', async () => {
  const { file, notes } = await add_paper('https://doi.org/10.1016/j.cma.2019.112621', content_dir, answer_with(make_work()));
  assert.equal(file, 'content/publications/j-2020-ren-nonlocal.yaml');
  const fields = read_fields(file);
  assert.deepEqual(
    [fields.type, fields.title, fields.authors, fields.year, fields.volume, fields.pages, fields.doi, fields.venue_abbr],
    ['journal', SAVED_JOURNAL.title[0], ['Huilong Ren', 'Xiaoying Zhuang', 'Timon Rabczuk'], 2020, '358', '112621', SAVED_JOURNAL.DOI, null],
  );
  assert.deepEqual((await check_content(content_dir)).problems, []);
  assert.ok(notes.some((note) => note.includes('Huilong Ren: 외부 저자')));
});

test('a proceedings record becomes a conference file', async () => {
  const work = parse_crossref_response({ message: SAVED_PROCEEDINGS });
  const { file } = await add_paper('10.1109/CVPR.2016.90', content_dir, answer_with(work));
  assert.equal(file, 'content/publications/c-2016-he-deep.yaml');
  const { type, venue, location, date, year } = read_fields(file);
  assert.deepEqual([type, venue, location, date, year], ['conference', SAVED_PROCEEDINGS.event.name, 'Las Vegas, NV, USA', '2016-06-27/2016-06-30', 2016]);
  assert.deepEqual((await check_content(content_dir)).problems, []);
});

test('values that are special in YAML come back unchanged', () => {
  const title = 'Part 1: "quotes" #hash \\ [a, b] {c} & *star !tag %25 \u2028 - end:';
  const names = [{ given: 'No', family: 'null' }, { given: "D'", family: 'true: x' }];
  const work = make_work({ title: [title], author: names, volume: '012', page: '1e5', 'short-container-title': ['yes'], abstract: '- a\n  b: c\n# d' });
  const fields = parse_yaml(format_draft(build_draft(work, '10.5555/x'))) as Record<string, unknown>;
  assert.deepEqual(
    [fields.title, fields.authors, fields.volume, fields.pages, fields.venue_abbr, fields.abstract],
    [title.replace('\u2028 ', ''), ['No null', "D' true: x"], '012', '1e5', 'yes', '- a b: c # d'],
  );
});

test('tags, entities and repeated formulas are removed from texts', () => {
  assert.equal(strip_markup('<jats:title>Abstract</jats:title><jats:p>One &amp; two</jats:p>\n<jats:p>H<jats:sub>2</jats:sub>O</jats:p>'), 'Abstract One & two H2O');
  assert.equal(strip_markup('a <mml:math><mml:mi>x</mml:mi></mml:math><jats:tex-math>$x$</jats:tex-math> &lt;b&gt;c&lt;/b&gt;'), 'a x c');
  const work = make_work({ abstract: '<jats:title>Abstract</jats:title><jats:p>Text.</jats:p>' });
  assert.deepEqual([build_draft(work, '10.5555/x').fields.abstract, build_draft(work, '10.5555/x').fields.abstract_source], ['Text.', 'Crossref']);
});

test('initials, capitals and a different online year are pointed out', () => {
  const work = make_work({ author: [{ given: 'G.', family: 'Hong' }, { given: 'JANE', family: 'DOE' }], 'published-online': { 'date-parts': [[2019, 9]] } });
  const notes = build_draft(work, '10.5555/x').notes.join('\n');
  assert.match(notes, /머리글자로 적힌 저자.*G\. Hong/);
  assert.match(notes, /대문자로만.*JANE DOE/);
  assert.match(notes, /온라인 공개는 2019년/);
});

test('a family name of two words is written to family_names', async () => {
  const author = [{ given: 'Seyyed Ali', family: 'Latifi Rostami' }, { given: 'Fred', family: 'van Keulen' }, { family: 'Young Sun Kim' }];
  const { file, notes } = await add_paper(SAVED_JOURNAL.DOI, content_dir, answer_with(make_work({ author })));
  const { authors, family_names } = read_fields(file);
  assert.deepEqual([authors, family_names], [['Seyyed Ali Latifi Rostami', 'Fred van Keulen', 'Young Sun Kim'], ['Latifi Rostami']]);
  assert.ok(notes.some((note) => note.includes('Latifi Rostami') && note.includes('family_names')));
  assert.deepEqual((await check_content(content_dir)).problems, []);
  assert.equal('family_names' in build_draft(make_work(), '10.5555/x').fields, false);
});

test('a file name never contains path characters and never reuses a file', async () => {
  const work = make_work({ DOI: '10.5555/evil', title: ['../../etc/passwd ..\\x'], author: [{ given: 'A', family: '../../../Müller' }] });
  for (const id of list_file_ids(build_draft(work, '10.5555/evil'))) assert.match(id, /^j-2020-muller(-[a-z0-9]+)+$/);
  const korean = make_work({ title: ['국문 제목'], author: [{ given: '길동', family: '홍' }] });
  assert.equal(list_file_ids(build_draft(korean, '10.5555/x'))[0], 'j-2020-author-paper');
  write_paper(project, 'j-2020-ren-nonlocal', { doi: '', title: 'Other', year: '2020' });
  const before = readFileSync(join(content_dir, 'publications/j-2020-ren-nonlocal.yaml'), 'utf8');
  const { file } = await add_paper(SAVED_JOURNAL.DOI, content_dir, answer_with(make_work()));
  assert.equal(file, 'content/publications/j-2020-ren-nonlocal-operator.yaml');
  assert.equal(readFileSync(join(content_dir, 'publications/j-2020-ren-nonlocal.yaml'), 'utf8'), before);
});

const REFUSED: [name: string, value: string, work: () => CrossrefWork | null, message: RegExp][] = [
  ['text that is not a DOI', 'topology', () => null, /DOI 가 아닙니다/],
  ['a path', '../../x', () => null, /DOI 가 아닙니다/],
  ['a DOI with a space', '10.5555/a b', () => null, /DOI 가 아닙니다/],
  ['a DOI that is registered', 'https://dx.doi.org/10.5555/SAMPLE.1', () => null, /이미 등록된 DOI.*j-2026-hong-topology/],
  ['another name of a registered DOI', '10.5555/alias', () => make_work({ DOI: '10.5555/Sample.1' }), /이미 등록된 DOI/],
  ['a registered title', '10.5555/new', () => make_work({ DOI: '10.5555/new', title: ['Topology of the first sample.'] }), /제목이 같은 파일.*doi 에 10\.5555\/new/],
  ['a book', '10.5555/book', () => make_work({ DOI: '10.5555/book', type: 'book' }), /저널 논문이나 학회 논문이 아닙니다/],
];

for (const [name, value, make, message] of REFUSED) {
  test(`add-paper refuses ${name}`, async () => {
    const work = make();
    const files = readdirSync(join(content_dir, 'publications'));
    await assert.rejects(add_paper(value, content_dir, work ? answer_with(work) : refuse_request), message);
    assert.deepEqual(readdirSync(join(content_dir, 'publications')), files);
  });
}

test('an unexpected answer is refused', () => {
  for (const value of [null, {}, { message: { DOI: 5 } }, { message: { ...SAVED_JOURNAL, author: 'x' } }]) {
    assert.throws(() => parse_crossref_response(value), /Crossref 의 응답/);
  }
});

test('spellings of one DOI share a key', () => {
  for (const value of ['10.5555/A.1', 'doi:10.5555/a.1', 'DOI: 10.5555/a.1', 'http://dx.doi.org/10.5555/a.1', 'https://www.doi.org/10.5555%2FA.1?x=1', ' 10.5555/a.1. ']) {
    assert.equal(get_doi_key(value), '10.5555/a.1', value);
  }
  for (const value of ['', '11.5555/a', '10.5555/', 'https://example.org/10.5555/a']) assert.equal(parse_doi(value), null, value);
});
