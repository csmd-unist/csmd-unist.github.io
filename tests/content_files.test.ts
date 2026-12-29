import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { find_dist_problems } from '../scripts/check_dist.ts';
import { read_collection } from '../src/lib/content_reader.ts';
import {
  find_private_image_url,
  list_private_image_urls,
  list_private_images,
  read_private_email,
} from '../src/lib/private_media.ts';

const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'">`;
let folder = '';

function write_file(path: string, text: string): void {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), text);
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'csmd-test-'));
  delete process.env.CSMD_PRIVATE_DIR;
});

afterEach(() => {
  rmSync(folder, { recursive: true });
  delete process.env.CSMD_PRIVATE_DIR;
});

test('the reader returns valid files and lists the problems of the others', () => {
  write_file('news/good.yaml', 'title: Example\ndate: 2026-01-15\ncategories: [award]');
  write_file('news/bad.yaml', 'title: Example\ncategories: [award]\nplace: x');
  write_file('news/broken.yaml', 'title: [');
  const { records, issues } = read_collection('news', folder);
  assert.deepEqual(records.map(({ id }) => id), ['good']);
  assert.deepEqual(
    issues.map(({ file, field }) => [file, field]),
    [['news/bad.yaml', 'date'], ['news/bad.yaml', ''], ['news/broken.yaml', '']],
  );
});

test('a missing collection folder is an empty collection', () => {
  assert.deepEqual(read_collection('lectures', folder), { records: [], issues: [] });
});

test('private data is read only when CSMD_PRIVATE_DIR is set', () => {
  write_file('members/jane-doe.jpg', 'x');
  write_file('members/jane-doe.yaml', 'email: jane@example.org');
  assert.deepEqual(list_private_images(), []);
  assert.equal(read_private_email('members', 'jane-doe'), null);
  process.env.CSMD_PRIVATE_DIR = folder;
  assert.equal(find_private_image_url('members', 'jane-doe'), '/local-private/members/jane-doe.webp');
  assert.equal(read_private_email('members', 'jane-doe'), 'jane@example.org');
  process.env.CSMD_PRIVATE_DIR = join(folder, 'missing');
  assert.deepEqual(list_private_images(), []);
});

test('all private photos of one post are listed in order, without those of a post with a similar id', () => {
  const ids = ['2026-01-visit', '2026-01-visit-2', '2026-01-visit-long'];
  for (const name of ['visit', 'visit-10', 'visit-3', 'visit-2', 'visit-2-2', 'visit-long', 'visit-01']) {
    write_file(`news/2026-01-${name}.jpg`, 'x');
  }
  assert.deepEqual(list_private_image_urls('news', '2026-01-visit', ids), []);
  process.env.CSMD_PRIVATE_DIR = folder;
  const list_names = (id: string, all_ids: string[]) =>
    list_private_image_urls('news', id, all_ids).map((url) => url.replace('/local-private/news/2026-01-', ''));
  assert.deepEqual(list_names('2026-01-visit', ids), ['visit.webp', 'visit-3.webp', 'visit-10.webp']);
  assert.deepEqual(list_names('2026-01-visit-2', ids), ['visit-2.webp', 'visit-2-2.webp']);
  assert.deepEqual(list_names('2026-01-visit', ['2026-01-visit']), [
    'visit.webp',
    'visit-2.webp',
    'visit-3.webp',
    'visit-10.webp',
  ]);
});

test('a clean page has no problems', () => {
  write_file('index.html', `${CSP}<link rel="canonical" href="https://example.org/"><a href="/a/#x">a</a><a href="https://example.org">b</a>`);
  write_file('a/index.html', `${CSP}<h2 id="x">x</h2><script type="module" src="/a.js"></script>`);
  write_file('a.js', '');
  assert.deepEqual(find_dist_problems(folder), []);
});

const BAD_PAGES: [string, string][] = [
  ['external script', `${CSP}<script src="https://cdn.example.org/a.js"></script>`],
  ['external image set', `${CSP}<img srcset="https://example.org/a.webp 2x">`],
  ['external style sheet', `${CSP}<link rel="stylesheet" href="//example.org/a.css">`],
  ['inline script', `${CSP}<script>x()</script>`],
  ['inline style element', `${CSP}<style>a{}</style>`],
  ['inline style attribute', `${CSP}<p style="color:red">x</p>`],
  ['event attribute', `${CSP}<p onclick="x()">x</p>`],
  ['iframe', `${CSP}<iframe></iframe>`],
  ['missing CSP', '<p>x</p>'],
  ['broken link', `${CSP}<a href="/missing/">x</a>`],
  ['broken fragment', `${CSP}<a href="#missing">x</a>`],
];

for (const [name, html] of BAD_PAGES) {
  test(`the build check reports: ${name}`, () => {
    write_file('index.html', html);
    assert.equal(find_dist_problems(folder).length, 1);
  });
}

test('the build check reports external CSS addresses and local-only files', () => {
  write_file('a.css', '@import "https://example.org/a.css"; a { background: url(data:image/png;base64,x) }');
  write_file('local-private/members/jane-doe.webp', 'x');
  assert.equal(find_dist_problems(folder).length, 3);
});
