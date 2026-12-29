import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build_doi_link, is_safe_link } from '../src/lib/links.ts';
import { find_rich_text_problems, parse_rich_text } from '../src/lib/rich_text.ts';

test('only https and mailto links are safe', () => {
  assert.ok(is_safe_link('https://example.org/a?b=c#d'));
  assert.ok(is_safe_link('mailto:someone@example.org'));
  const unsafe = [
    'http://example.org',
    'javascript:alert(1)',
    'data:text/html,x',
    '//example.org',
    '/members/',
    'https://user:pass@example.org',
    'https://example.org/a b',
    'java\nscript:alert(1)',
  ];
  for (const link of unsafe) assert.equal(is_safe_link(link), false, link);
});

test('characters with a meaning in addresses are escaped in a DOI link', () => {
  assert.equal(build_doi_link('10.5555/a<b>#c'), 'https://doi.org/10.5555/a%3Cb%3E%23c');
});

test('paragraphs, headings and lists become blocks', () => {
  const blocks = parse_rich_text('First line\nsame paragraph\n\n## Heading\n- one\n- two\n  wrapped\n\n1. first');
  assert.deepEqual(blocks, [
    { kind: 'paragraph', pieces: [{ kind: 'text', text: 'First line same paragraph' }] },
    { kind: 'heading', pieces: [{ kind: 'text', text: 'Heading' }] },
    { kind: 'bullet_list', items: [[{ kind: 'text', text: 'one' }], [{ kind: 'text', text: 'two wrapped' }]] },
    { kind: 'numbered_list', items: [[{ kind: 'text', text: 'first' }]] },
  ]);
});

test('strong text and links become pieces', () => {
  assert.deepEqual(parse_rich_text('See **this** [page](https://example.org/a_(b)).'), [
    {
      kind: 'paragraph',
      pieces: [
        { kind: 'text', text: 'See ' },
        { kind: 'strong', text: 'this' },
        { kind: 'text', text: ' ' },
        { kind: 'link', text: 'page', href: 'https://example.org/a_(b)' },
        { kind: 'text', text: '.' },
      ],
    },
  ]);
});

test('an unsafe link is printed as plain text and reported', () => {
  const source = '[x](javascript:alert)';
  assert.deepEqual(parse_rich_text(source), [{ kind: 'paragraph', pieces: [{ kind: 'text', text: source }] }]);
  assert.equal(find_rich_text_problems(source).length, 1);
});

test('HTML is reported, a comparison sign is not', () => {
  assert.equal(find_rich_text_problems('<script>alert(1)</script>').length, 1);
  assert.equal(find_rich_text_problems('text <img src=x onerror=y>').length, 1);
  assert.deepEqual(find_rich_text_problems('a < b and c > d'), []);
});

test('a link text that looks like an address must match the address', () => {
  assert.equal(find_rich_text_problems('[https://lab.example.org/apply](https://other.example.net/login)').length, 1);
  assert.equal(find_rich_text_problems('[www.example.org](https://example.net/)').length, 1);
  assert.deepEqual(find_rich_text_problems('[https://www.example.org/a](https://example.org/a) and [Paper v1.2](https://example.net/)'), []);
});
