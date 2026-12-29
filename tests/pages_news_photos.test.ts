import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { list_news_photos } from '../src/components/pages/news_photos.ts';
import { news_schema } from '../src/schemas/news.ts';

const ID = '2026-01-visit';
let folder = '';

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'csmd-test-'));
  mkdirSync(join(folder, 'news'));
  for (const name of [ID, `${ID}-2`]) writeFileSync(join(folder, 'news', `${name}.jpg`), 'x');
  process.env.CSMD_PRIVATE_DIR = folder;
});

afterEach(() => {
  rmSync(folder, { recursive: true });
  delete process.env.CSMD_PRIVATE_DIR;
});

test('a local photo that is also committed is shown once', () => {
  const image = { file: `${ID}.jpg`, alt: 'Visit' };
  const photos = list_news_photos(ID, news_schema.parse({ title: 'Visit', date: '2026-01', categories: ['people'], images: [image] }), [ID]);
  assert.deepEqual(photos, [
    { kind: 'committed', image },
    { kind: 'local', url: `/local-private/news/${ID}-2.webp`, alt: 'Photo: Visit' },
  ]);
});
