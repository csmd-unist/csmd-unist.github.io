import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { afterEach, beforeEach, test } from 'node:test';
import { find_dist_problems } from '../scripts/check_dist.ts';
import { encode_email } from '../src/lib/protected_email.ts';
import { make_picture, make_picture_with_location, make_project, write_project_file } from './helpers/pipeline_content.ts';

const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'">`;
const CANONICAL = '<link rel="canonical" href="https://lab.example.org/">';
let folder = '';

function write_page(html: string, path = 'index.html'): void {
  write_project_file(folder, path, `<!doctype html>${CSP}${CANONICAL}${html}`);
}

const list_messages = () => find_dist_problems(folder).map(({ message }) => message);

beforeEach(() => {
  folder = make_project();
});

afterEach(() => rmSync(folder, { recursive: true }));

const BAD_PAGES: [name: string, html: string, message: RegExp][] = [
  ['video', '<video controls></video>', /<video>/],
  ['http link', '<a href="http://example.org/">x</a>', /https:\/\/ 와 mailto/],
  ['script link', '<a href="java&#115;cript:x()">x</a>', /https:\/\/ 와 mailto/],
  ['phone link', '<a href="tel:0000">x</a>', /https:\/\/ 와 mailto/],
  ['automatic redirect', '<meta http-equiv="refresh" content="0;url=https://example.org">', /자동 이동/],
  ['moving SVG', '<svg><animate attributeName="x"/></svg>', /<animate>/],
  ['external SVG image', '<svg><image xlink:href="https://example.org/a.png"/></svg>', /외부 주소/],
  ['preload from another site', '<link rel="preload" imagesrcset="https://example.org/a.webp 2x" as="image">', /외부 주소/],
  ['tag that cannot be read', '<iframe/src="https://example.org"x>', /읽을 수 없는 태그/],
  ['full address of a missing page', '<a href="https://lab.example.org/missing/">x</a>', /내부 링크가 깨졌습니다/],
  ['email in text', '<p>hong@example.org</p>', /이메일/],
  ['email written with entities', '<a href="mailto:hong&#64;example.org">x</a>', /이메일/],
  ['email with an escaped sign', '<a href="mailto:hong%40example.org">x</a>', /이메일/],
  ['email with [at]', '<p>hong [at] example [dot] org</p>', /이메일.*hong@example\.org/],
  ['mobile number without hyphens', '<p>+821000000000</p>', /휴대전화/],
  ['resident registration number', '<p>900101-1000000</p>', /주민등록번호 모양/],
  ['mobile number', '<p>010-0000-0000</p>', /휴대전화/],
];

for (const [name, html, message] of BAD_PAGES) {
  test(`the build check reports: ${name}`, () => {
    write_page(html);
    const messages = list_messages();
    assert.equal(messages.length, 1, messages.join('\n'));
    assert.match(messages[0] ?? '', message);
  });
}

const BAD_FILES: [path: string, make: () => Promise<Buffer>, message: RegExp][] = [
  ['clip.mp4', async () => Buffer.from('x'), /파일 종류/],
  ['a.gif', async () => Buffer.from('GIF89a'), /파일 종류/],
  ['a.svg', async () => Buffer.from('<svg/>'), /파일 종류/],
  ['notice.xml', async () => Buffer.from('<x:script xmlns:x="http://www.w3.org/1999/xhtml">window.a = 1</x:script>'), /파일 종류/],
  ['content/a.yaml', async () => Buffer.from('x: 1'), /파일 종류/],
  ['photo.jpg', () => make_picture_with_location('jpeg'), /메타데이터/],
  ['fake.png', async () => Buffer.from('GIF89a'), /내용이 다른/],
  ['a.js', async () => Buffer.from('window.fetch("/x")'), /fetch/],
  ['b.js', async () => Buffer.from('import"https://example.org/x.js"'), /외부 import/],
  ['c.js', async () => Buffer.from('e.innerHTML=t'), /innerHTML/],
];

for (const [path, make, message] of BAD_FILES) {
  test(`the build check reports the file ${path}`, async () => {
    write_project_file(folder, path, await make());
    const messages = list_messages();
    assert.equal(messages.length, 1, messages.join('\n'));
    assert.match(messages[0] ?? '', message);
  });
}

test('a policy that names another source is reported', () => {
  write_project_file(folder, 'index.html', `<meta http-equiv="content-security-policy" content="default-src 'self'; script-src 'self' cdn.example.org">`);
  assert.deepEqual(list_messages(), ["CSP 에 cdn.example.org 가 들어 있습니다. 'self' 와 'none' 만 씁니다."]);
});

test('a link with other letter case is broken, as on GitHub Pages', () => {
  write_page('<a href="/News/">x</a>');
  write_page('', 'news/index.html');
  assert.deepEqual(list_messages(), ['내부 링크가 깨졌습니다: /News/']);
});

test('ordinary pages, pictures and scripts pass', async () => {
  write_page('<h2 id="a">A &lt;b> hong at example</h2><a href="https://lab.example.org/#a">x</a><img alt="a < b" src="/a.webp"><p>pages 010-020, 10.5555/010-1234-5678</p>');
  write_project_file(folder, 'a.webp', await make_picture('webp'));
  write_project_file(folder, 'a.js', 't.prefetch(1)');
  write_project_file(folder, '.nojekyll', '');
  assert.deepEqual(list_messages(), []);
});

test('an address is refused on every page, and an encoded one passes', () => {
  write_page('<p>lab@example.org</p>', 'contact/index.html');
  write_page(`<button data-email="${encode_email('jane@example.org')}">Show email</button>`, 'members/index.html');
  assert.deepEqual(find_dist_problems(folder).map(({ file }) => file), ['contact/index.html']);
});
