import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import type { Problem } from '../scripts/checks/problem.ts';
import { format_annotation, format_summary } from '../scripts/checks/report_github.ts';
import { check_content } from '../scripts/checks/run_checks.ts';
import { escape_log_text } from '../scripts/checks/safe_output.ts';
import {
  make_picture,
  make_picture_with_location,
  make_project,
  write_member,
  write_paper,
  write_project_file,
  write_valid_content,
} from './helpers/pipeline_content.ts';

const CHECK_SCRIPT = resolve('scripts/check_content.ts');
const PAPER = 'content/publications/j-2026-hong-topology.yaml';
let project = '';

async function check(): Promise<Problem[]> {
  return (await check_content(join(project, 'content'))).problems;
}

function run_cli(env: Record<string, string> = {}, options: string[] = []): { status: number | null; output: string } {
  const { GITHUB_ACTIONS: _actions, GITHUB_STEP_SUMMARY: _summary, CHECK_BASE: _base, ...own_env } = process.env;
  const result = spawnSync(process.execPath, [CHECK_SCRIPT, ...options], { cwd: project, encoding: 'utf8', env: { ...own_env, ...env } });
  return { status: result.status, output: result.stdout + result.stderr };
}

beforeEach(() => {
  project = make_project();
  write_valid_content(project);
});

afterEach(() => rmSync(project, { recursive: true }));

test('valid content has no problems', async () => {
  assert.deepEqual(await check(), []);
});

/** Each case breaks one thing and names the single problem that must be reported. */
interface BrokenCase {
  name: string;
  break_content: () => void | Promise<void>;
  level?: Problem['level'];
  file?: string;
  field?: string;
  message: RegExp;
}

const write_image = (name: string, bytes: Buffer) => write_project_file(project, `content/publications/${name}`, bytes);
const FIGURE_FIELDS = { figure_alt: 'Two shapes', figure_source: 'self' };

const BROKEN_CASES: BrokenCase[] = [
  { name: 'missing title', break_content: () => write_paper(project, 'j-2026-hong-topology', { title: '' }), field: 'title', message: /필수 항목이 비어/ },
  { name: 'missing authors line', break_content: () => write_paper(project, 'j-2026-hong-topology', { authors: undefined }), field: 'authors', message: /필수 항목이 비어/ },
  { name: 'wrong type', break_content: () => write_paper(project, 'j-2026-hong-topology', { type: 'paper' }), field: 'type', message: /paper.*journal, conference/ },
  { name: 'authors as text', break_content: () => write_paper(project, 'j-2026-hong-topology', { authors: 'Gildong Hong and Jane Doe' }), field: 'authors', message: /목록/ },
  { name: 'misspelled field', break_content: () => write_paper(project, 'j-2026-hong-topology', { volum: '3' }), field: 'volum', message: /쓸 수 없는 항목/ },
  { name: 'broken DOI', break_content: () => write_paper(project, 'j-2026-hong-topology', { doi: 'sample.1' }), field: 'doi', message: /DOI/ },
  { name: 'unquoted colon', break_content: () => write_paper(project, 'j-2026-hong-topology', { title: 'Part 1: Example' }), message: /콜론/ },
  { name: 'open quote', break_content: () => write_paper(project, 'j-2026-hong-topology', { title: '"Example' }), message: /따옴표/ },
  { name: 'empty file', break_content: () => write_project_file(project, PAPER, ''), message: /비어 있거나/ },
  { name: 'wrong encoding', break_content: () => write_project_file(project, PAPER, Buffer.from([0xc8, 0xab, 0xb1, 0xe6])), message: /UTF-8/ },
  { name: 'HTML in text', break_content: () => write_project_file(project, 'content/news/2026-01-a.yaml', 'title: A\ndate: 2026\ncategories: [award]\nbody: <b>x</b>\n'), file: 'content/news/2026-01-a.yaml', field: 'body', message: /HTML/ },
  { name: 'unknown topic', break_content: () => write_paper(project, 'j-2026-hong-topology', { topics: '[other-topic]' }), field: 'topics.0', message: /없는 연구 주제/ },
  { name: 'file prefix', break_content: () => write_paper(project, 'c-2026-hong-topology', { doi: '', title: 'Other' }), file: 'content/publications/c-2026-hong-topology.yaml', field: 'type', message: /c- 로 시작/ },
  { name: 'file name without a year', break_content: () => write_paper(project, 'hong-topology', { doi: '', title: 'Other' }), file: 'content/publications/hong-topology.yaml', message: /정해진 꼴/ },
  { name: 'year in the file name', level: 'warning', break_content: () => write_paper(project, 'j-2026-hong-topology', { year: '2025' }), field: 'year', message: /2026.*2025/ },
  { name: 'similar name', level: 'warning', break_content: () => write_paper(project, 'j-2026-hong-topology', { authors: '[Gildang Hong]' }), field: 'authors.0', message: /Gildong Hong \(gildong-hong, 철자가 비슷함\)/ },
  { name: 'text after #', level: 'warning', break_content: () => write_paper(project, 'j-2026-hong-topology', { title: 'Study of # signs' }), field: 'title', message: /나오지 않습니다: # signs/ },
  { name: 'figure text without a figure', level: 'warning', break_content: () => write_paper(project, 'j-2026-hong-topology', FIGURE_FIELDS), field: 'figure_alt', message: /그림 파일이 없습니다/ },
  { name: 'figure without its text', break_content: async () => { write_paper(project, 'j-2026-hong-topology', { figure_source: 'self' }); write_image('j-2026-hong-topology.png', await make_picture('png')); }, field: 'figure_alt', message: /그림 설명이 없습니다/ },
  { name: 'figure without a credit', break_content: async () => { write_paper(project, 'j-2026-hong-topology', { ...FIGURE_FIELDS, figure_source: 'CC BY' }); write_image('j-2026-hong-topology.png', await make_picture('png')); }, field: 'figure_credit', message: /출처/ },
  { name: 'figure without a paper', break_content: async () => write_image('j-2026-hong-topolgy.png', await make_picture('png')), file: 'content/publications/j-2026-hong-topolgy.png', message: /짝이 되는.*비슷한 파일: j-2026-hong-topology\.yaml/ },
  { name: 'unknown member in news', break_content: () => write_project_file(project, 'content/news/2026-01-a.yaml', 'title: A\ndate: 2026\ncategories: [award]\nmembers: [no-one]\n'), file: 'content/news/2026-01-a.yaml', field: 'members.0', message: /없는 구성원/ },
  { name: 'missing news picture', break_content: () => write_project_file(project, 'content/news/2026-01-a.yaml', 'title: A\ndate: 2026\ncategories: [award]\nimages:\n  - file: a.png\n    alt: x\n'), file: 'content/news/2026-01-a.yaml', field: 'images.0.file', message: /그림 파일이 없습니다/ },
  { name: 'unused news picture', break_content: async () => write_project_file(project, 'content/news/a.png', await make_picture('png')), file: 'content/news/a.png', message: /쓰는 yaml/ },
  { name: 'SVG', break_content: () => write_image('j-2026-hong-topology.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), file: 'content/publications/j-2026-hong-topology.svg', message: /받지 않는 파일 종류/ },
  { name: 'yml extension', break_content: () => write_project_file(project, 'content/publications/j-2026-a-b.yml', 'type: journal'), file: 'content/publications/j-2026-a-b.yml', message: /받지 않는/ },
  { name: 'capital letters', break_content: () => write_project_file(project, 'content/news/News One.yaml', 'title: A\ndate: 2026\ncategories: [award]\n'), file: 'content/news/News One.yaml', message: /쓸 수 없는 글자/ },
  { name: 'folder in a folder', break_content: () => write_project_file(project, 'content/publications/2026/a.yaml', 'x: 1'), file: 'content/publications/2026', message: /다른 폴더/ },
  { name: 'unknown folder', break_content: () => write_project_file(project, 'content/papers/a.yaml', 'x: 1'), file: 'content/papers', message: /정해진 폴더/ },
  { name: 'symbolic link', break_content: () => symlinkSync('/etc/hosts', join(project, 'content/publications/a.yaml')), file: 'content/publications/a.yaml', message: /symbolic link/ },
  { name: 'member id', break_content: () => write_project_file(project, 'content/members/sam-lee.yaml', 'id: sam\nname_en: Sam Lee\nrole: intern\n'), file: 'content/members/sam-lee.yaml', field: 'id', message: /파일 이름과 다릅니다/ },
  { name: 'alumni email', break_content: () => write_member(project, 'jane-doe', { name_en: 'Jane Doe', role: 'alumni', email: 'jane [at] example.org' }), file: 'content/members/jane-doe.yaml', field: 'email', message: /졸업생/ },
  { name: 'email in text', break_content: () => write_paper(project, 'j-2026-hong-topology', { summary: 'Write to hong [at] example.org' }), field: 'summary', message: /이메일 주소가 있습니다: hong@example\.org/ },
  { name: 'mobile number', break_content: () => write_paper(project, 'j-2026-hong-topology', { summary: 'Call 010-0000-0000' }), field: 'summary', message: /휴대전화/ },
  { name: 'mobile number without hyphens', break_content: () => write_paper(project, 'j-2026-hong-topology', { summary: 'Call 01000000000' }), field: 'summary', message: /휴대전화/ },
  { name: 'resident registration number', break_content: () => write_paper(project, 'j-2026-hong-topology', { summary: 'No. 900101-1000000' }), field: 'summary', message: /주민등록번호 모양/ },
  { name: 'email in a comment', break_content: () => write_paper(project, 'j-2026-hong-topology', { volume: '3 # ask hong [at] example.org' }), message: /주석에 이메일/ },
  { name: 'mobile number in a comment', break_content: () => write_paper(project, 'j-2026-hong-topology', { volume: '3 # 010-0000-0000' }), message: /주석이나 따옴표 없는 숫자에 휴대전화/ },
  { name: 'registration number without quotes', break_content: () => write_paper(project, 'j-2026-hong-topology', { volume: '9001011000000' }), message: /주석이나 따옴표 없는 숫자에 주민등록번호/ },
  { name: 'reading direction mark', break_content: () => write_paper(project, 'j-2026-hong-topology', { summary: 'See \u202egro.elpmaxe' }), message: /보이지 않는 글자/ },
  { name: 'misleading link', break_content: () => write_project_file(project, 'content/news/2026-01-a.yaml', 'title: A\ndate: 2026\ncategories: [award]\nbody: "[https://lab.example.org](https://other.example.net/login)"\n'), file: 'content/news/2026-01-a.yaml', field: 'body', message: /실제 주소/ },
  { name: 'template title', break_content: () => write_paper(project, 'j-2026-hong-topology', { title: '"Template: replace this with the title of your paper"' }), field: 'title', message: /예시 파일의 제목/ },
  { name: 'page name', break_content: () => write_project_file(project, 'content/pages/main.yaml', 'kind: home\ntagline: x\n'), file: 'content/pages/main.yaml', field: 'kind', message: /파일 이름과 kind/ },
];

for (const { name, break_content, level = 'error', file = PAPER, field = '', message } of BROKEN_CASES) {
  test(`the content check reports: ${name}`, async () => {
    await break_content();
    const problems = await check();
    assert.deepEqual(problems.map((item) => [item.level, item.file, item.field]), [[level, file, field]], JSON.stringify(problems));
    assert.match(problems[0]?.message ?? '', message);
    assert.match(problems[0]?.fix ?? '', /[가-힣]/);
  });
}

test('a very large data file is reported without being read', async () => {
  write_project_file(project, 'content/news/2026-01-a.yaml', `title: A\ndate: 2026\ncategories: [award]\nbody: "${'['.repeat(400_000)}"\n`);
  const start = performance.now();
  const problems = await check();
  assert.ok(performance.now() - start < 3000);
  assert.equal(problems.length, 1);
  assert.match(problems[0]?.message ?? '', /100 KB/);
});

test('one DOI in different spellings is reported in every file', async () => {
  write_paper(project, 'j-2026-doe-second', { title: 'Second', doi: 'https://doi.org/10.5555/SAMPLE.1' });
  write_paper(project, 'j-2026-doe-third', { title: 'Third', doi: undefined, links: '[{ label: Paper, url: "https://www.doi.org/10.5555/Sample.1" }]' });
  const problems = await check();
  assert.deepEqual(problems.map(({ level, field }) => [level, field]), [['error', 'doi'], ['error', 'links.0.url'], ['error', 'doi']]);
  assert.match(problems[0]?.message ?? '', /10\.5555\/sample\.1.*j-2026-doe-third\.yaml, content\/publications\/j-2026-hong-topology\.yaml/);
});

test('a repeated number is an error and a repeated title is a warning', async () => {
  write_paper(project, 'j-2026-hong-topology', { number: '4' });
  write_paper(project, 'j-2026-doe-second', { doi: '', number: '4', title: 'Topology of the FIRST sample' });
  const problems = await check();
  assert.deepEqual(problems.map(({ level, field }) => [level, field]), [['error', 'number'], ['error', 'number'], ['warning', 'title'], ['warning', 'title']]);
});

test('an alias of two members is reported in both files', async () => {
  write_member(project, 'gildong-hong-b', { name_en: 'Gil-Dong Hong' });
  const problems = await check();
  assert.deepEqual(problems.map(({ level, file }) => [level, file]), [['error', 'content/members/gildong-hong-b.yaml'], ['error', 'content/members/gildong-hong.yaml']]);
});

test('not_member silences the warning about a similar name', async () => {
  write_paper(project, 'j-2026-hong-topology', { authors: '[Gildang Hong]', not_member: '[Gildang Hong]' });
  assert.deepEqual(await check(), []);
});

test('the line of the field is reported', async () => {
  write_paper(project, 'j-2026-hong-topology', { year: 'soon' });
  assert.deepEqual((await check()).map(({ field, line }) => [field, line]), [['year', 6]]);
});

const PICTURE_CASES: [name: string, file: string, make: () => Promise<Buffer>, message: RegExp][] = [
  ['location in JPEG', 'j-2026-hong-topology.jpg', () => make_picture_with_location('jpeg'), /촬영 위치/],
  ['location in PNG', 'j-2026-hong-topology.png', () => make_picture_with_location('png'), /촬영 위치/],
  ['location in WebP', 'j-2026-hong-topology.webp', () => make_picture_with_location('webp'), /촬영 위치/],
  ['other format', 'j-2026-hong-topology.png', () => make_picture('jpeg'), /실제 내용은 jpeg/],
  ['renamed SVG', 'j-2026-hong-topology.png', async () => Buffer.from('<?xml version="1.0"?><svg onload="x()"/>'), /실제 내용은 SVG/],
  ['renamed GIF', 'j-2026-hong-topology.jpg', async () => Buffer.from('GIF89a......'), /실제 내용은 GIF/],
  ['too many pixels', 'j-2026-hong-topology.png', () => make_picture('png', 4100, 10), /4100 x 10/],
  ['too many bytes', 'j-2026-hong-topology.png', async () => Buffer.concat([await make_picture('png'), Buffer.alloc(2 * 1024 * 1024)]), /2\.0 MB/],
  ['cut off', 'j-2026-hong-topology.png', async () => (await make_picture('png')).subarray(0, 60), /끝까지 저장되지/],
  ['something attached', 'j-2026-hong-topology.jpg', async () => Buffer.concat([await make_picture('jpeg'), Buffer.from('zip')]), /뒤에 붙은 자료/],
];

for (const [name, file, make, message] of PICTURE_CASES) {
  test(`the content check reports a picture: ${name}`, async () => {
    write_paper(project, 'j-2026-hong-topology', FIGURE_FIELDS);
    write_image(file, await make());
    const problems = await check();
    assert.deepEqual(problems.map((item) => [item.level, item.file]), [['error', `content/publications/${file}`]], JSON.stringify(problems));
    assert.match(problems[0]?.message ?? '', message);
  });
}

test('files next to the content folder are reported inside a repository', async () => {
  execFileSync('git', ['init', '-q'], { cwd: project });
  write_project_file(project, 'j-2026-hong-other.yaml', 'x: 1');
  const problems = await check();
  assert.deepEqual(problems.map(({ level, file }) => [level, file]), [['error', 'j-2026-hong-other.yaml']]);
});

test('the command fails with a Korean explanation when a required field is missing', () => {
  write_paper(project, 'j-2026-hong-topology', { title: '' });
  const { status, output } = run_cli();
  assert.equal(status, 1);
  assert.match(output, /j-2026-hong-topology\.yaml \(3번째 줄\)\n {2}항목: title\n {2}내용: 필수 항목이 비어 있습니다\.\n {2}고치는 방법: .*논문 제목을 적습니다/);
  assert.match(output, /결과: 실패/);
});

test('warnings do not fail the command', () => {
  write_paper(project, 'j-2026-hong-topology', { authors: '[Gildang Hong]' });
  const { status, output } = run_cli();
  assert.equal(status, 0);
  assert.match(output, /\[경고 1\]/);
});

test('GitHub Actions gets marks and a summary, and data cannot start a command', () => {
  const summary_path = join(project, 'summary.md');
  write_paper(project, 'j-2026-hong-topology', { type: '"x ::error::a ##[error]b <img src=x> %0A"' });
  const { status, output } = run_cli({ GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary_path });
  assert.equal(status, 1);
  const commands = output.split('\n').filter((line) => /^\s*::|##\[/.test(line));
  assert.equal(commands.length, 1);
  assert.match(commands[0] ?? '', new RegExp(`^::error file=${PAPER},line=1,title=type::쓸 수 없는 값입니다: x .*%250A`));
  const summary = readFileSync(summary_path, 'utf8');
  assert.match(summary, /콘텐츠 검사: 실패/);
  assert.match(summary, /&lt;img src=x&gt;/);
  assert.doesNotMatch(summary, /<img/);
});

test('line breaks and commas cannot leave their place', () => {
  const problem: Problem = { level: 'error', file: 'a,line=9::b\n::warning::c', field: '', message: 'x\n::error::y', fix: 'z' };
  assert.equal(format_annotation(problem), '::error file=a%2Cline=9%3A%3Ab%0A%3A%3Awarning%3A%3Ac,line=1,title=파일::x%0A::error::y%0A고치는 방법: z');
  assert.equal(escape_log_text('\u001b[31m::a\n::b'), ' [31m: :a : :b');
  const report = { problems: [problem], links: [], file_count: 1, image_count: 0 };
  assert.match(format_summary(report, new Set()), /<td>x : *:error::y<\/td>|<td>x ::error::y<\/td>/);
});

test('warnings of files that were not changed are only counted', () => {
  write_paper(project, 'j-2026-hong-topology', { authors: '[Gildang Hong]' });
  const git = (...options: string[]) => execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@example.org', '-c', 'commit.gpgsign=false', ...options], { cwd: project });
  git('init', '-q');
  git('add', '-A');
  git('commit', '-q', '-m', 'first');
  write_paper(project, 'j-2026-doe-second', { doi: '', title: 'Second', authors: '[Jane Doe, Sam Lee]' });
  git('add', '-A');
  git('commit', '-q', '-m', 'second');
  const { output } = run_cli({ CHECK_BASE: 'HEAD^1' });
  assert.match(output, /경고 1건은 줄였습니다/);
  assert.match(output, /j-2026-doe-second\.yaml\n {4}Jane Doe: 구성원 jane-doe\n {4}Sam Lee: 외부 저자/);
  assert.match(run_cli({}, ['--all']).output, /\[경고 1\]/);
});

test('the template files match the schema apart from the title that must change', async () => {
  for (const [name, id] of [['journal', 'j-2026-hong-template'], ['conference', 'c-2026-hong-template']]) {
    write_project_file(project, `content/publications/${id}.yaml`, readFileSync(resolve(`scripts/templates/${name}.yaml`)));
  }
  assert.deepEqual((await check()).filter(({ level }) => level === 'error').map(({ field }) => field), ['title', 'title']);
});
