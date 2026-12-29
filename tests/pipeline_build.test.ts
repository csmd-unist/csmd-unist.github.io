/**
 * Chapter 9 of the requirements: one added publication file changes the list,
 * the page of every linked member and the counts.
 *
 * Works on a temporary copy of the site with its own content. Looks at texts and
 * links only, not at class names or the order of elements.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { find_dist_problems } from '../scripts/check_dist.ts';
import { make_project, write_member, write_paper, write_project_file } from './helpers/pipeline_content.ts';

const COPIED = ['src', 'config', 'public', 'package.json', 'astro.config.ts', 'tsconfig.json'];
const NEW_TITLE = 'Unmistakable title of the added paper';
const NEW_DOI = '10.5555/added.paper';
/** Words instead of numbers, so that a count can be found in the text of a page. */
const WORDS = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliett', 'kilo', 'lima', 'mike', 'november', 'oscar', 'papa', 'quebec'];
const REQUIRED_CSP = ["default-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"];

interface Site {
  read_html: (path: string) => string;
  read_text: (path: string) => string;
}

let project = '';
let site_before: Site;
let site_after: Site;

/** Links the packages one by one, so that Astro keeps its cache inside the copy. */
function link_packages(): void {
  mkdirSync(join(project, 'node_modules'));
  for (const name of readdirSync('node_modules').filter((item) => !item.startsWith('.'))) {
    symlinkSync(resolve('node_modules', name), join(project, 'node_modules', name));
  }
}

/** 17 papers of outside authors, then 13 of Gildong, of which Jane shares 11, and 2 talks: 32 in total. */
function write_content(): void {
  write_project_file(project, 'content/research/sample-topic.yaml', 'title: Sample topic\nfeatured: true\n');
  write_member(project, 'gildong-hong', { name_en: 'Gildong Hong', program: 'phd' });
  write_member(project, 'jane-doe', { name_en: 'Jane Doe', aliases: '[Janet Doe]', role: 'alumni', program: 'ms' });
  write_member(project, 'sam-lee', { name_en: 'Sam Lee', program: 'ms' });
  write_project_file(project, 'content/news/2026-01-prize.yaml', 'title: Prize\ndate: 2026-01\ncategories: [award]\nmembers: [gildong-hong]\n');
  WORDS.forEach((word) =>
    write_paper(project, `j-2024-outside-${word}`, { title: `Outside ${word}`, authors: '[Alex Outside]', year: '2024', doi: '' }),
  );
  WORDS.slice(0, 13).forEach((word, position) => {
    const authors = position < 11 ? '[Gildong Hong, Jane Doe]' : '[Gildong Hong]';
    write_paper(project, `j-2025-hong-${word}`, { title: `Known ${word}`, authors, year: '2025', doi: '' });
  });
  for (const word of ['talk', 'poster']) {
    write_paper(project, `c-2025-lee-${word}`, { type: 'conference', title: `Known ${word}`, authors: '[Sam Lee]', year: '2025', doi: '' });
  }
}

function build_site(name: string): Site {
  const { CSMD_PRIVATE_DIR: _private_dir, ...env } = process.env;
  const command = ['--env-file=config/public.env', 'node_modules/astro/bin/astro.mjs', 'build', '--outDir', name];
  execFileSync(process.execPath, command, { cwd: project, env, stdio: ['ignore', 'ignore', 'pipe'] });
  const read_html = (path: string) => readFileSync(join(project, name, path, 'index.html'), 'utf8');
  const read_text = (path: string) => read_html(path).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  return { read_html, read_text };
}

before(() => {
  project = make_project();
  for (const name of COPIED) cpSync(name, join(project, name), { recursive: true });
  link_packages();
  write_content();
  site_before = build_site('dist-before');
  write_paper(project, 'j-2026-hong-added', {
    title: NEW_TITLE,
    authors: '[GIL-DONG HONG, Janet Doe, Alex Outside]',
    year: '2026',
    doi: NEW_DOI,
  });
  site_after = build_site('dist-after');
});

after(() => rmSync(project, { recursive: true, force: true }));

test('the publication list shows the new paper with the next number', () => {
  assert.ok(!site_before.read_text('publications').includes(NEW_TITLE));
  assert.ok(site_after.read_text('publications').includes(NEW_TITLE));
  assert.ok(site_after.read_html('publications').includes(`https://doi.org/${NEW_DOI}`));
  assert.doesNotMatch(site_before.read_text('publications'), /\b31\b/);
  assert.match(site_after.read_text('publications'), /\b31\b/);
});

test('the total on the publication list grows by one', () => {
  assert.match(site_before.read_text('publications'), /\b32\b/);
  assert.doesNotMatch(site_before.read_text('publications'), /\b33\b/);
  assert.match(site_after.read_text('publications'), /\b33\b/);
});

test('the paper appears on the page of every linked member, also under an alias', () => {
  for (const id of ['gildong-hong', 'jane-doe']) {
    assert.ok(!site_before.read_text(`members/${id}`).includes(NEW_TITLE), id);
    assert.ok(site_after.read_text(`members/${id}`).includes(NEW_TITLE), id);
  }
});

test('the page of another member does not change', () => {
  assert.ok(site_before.read_text('members/sam-lee').includes('Known talk'));
  assert.equal(site_after.read_text('members/sam-lee'), site_before.read_text('members/sam-lee'));
});

test('the paper list of the linked members grows by one, without a total under the name', () => {
  const count_papers = (site: Site, id: string) => site.read_text(`members/${id}`).split('Example Journal of Mechanics').length - 1;
  for (const [id, count] of [['gildong-hong', 13], ['jane-doe', 11]] as const) {
    assert.equal(count_papers(site_before, id), count, id);
    assert.equal(count_papers(site_after, id), count + 1, id);
    assert.doesNotMatch(site_after.read_text(`members/${id}`), /\d+ journal papers/, id);
  }
});

test('news appears on the page and in the panel of the tagged member only', () => {
  assert.ok(site_after.read_html('members/gildong-hong').includes('href="/news/#2026-01-prize"'));
  assert.ok(site_after.read_html('members').includes('href="/news/#2026-01-prize"'));
  assert.ok(!site_after.read_html('members/sam-lee').includes('2026-01-prize'));
});

test('the count on the member list grows by one', () => {
  assert.match(site_before.read_text('members'), /\b13\b/);
  assert.match(site_after.read_text('members'), /\b14\b/);
  assert.doesNotMatch(site_after.read_text('members'), /\b13\b/);
});

for (const path of ['', 'research/topics']) {
  test(`the paper appears on /${path}`, () => {
    assert.ok(!site_before.read_text(path).includes(NEW_TITLE));
    assert.ok(site_after.read_text(path).includes(NEW_TITLE));
  });
}

test('the built site passes the build check and has the full policy', () => {
  assert.deepEqual(find_dist_problems(join(project, 'dist-after')), []);
  for (const directive of REQUIRED_CSP) assert.ok(site_after.read_html('').includes(directive), directive);
});
