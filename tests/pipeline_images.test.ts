import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import sharp from 'sharp';
import { inspect_image } from '../scripts/checks/image_format.ts';
import { MAX_IMAGE_BYTES, find_image_problems } from '../scripts/checks/image_rules.ts';
import { clean_image } from '../scripts/clean_images.ts';
import { make_picture, make_picture_with_location, make_project, write_project_file } from './helpers/pipeline_content.ts';

const CLEAN_SCRIPT = resolve('scripts/clean_images.ts');
const FORMATS = ['png', 'jpeg', 'webp'] as const;
let project = '';

function run_cli(options: string[] = []): { status: number | null; output: string } {
  const { status, stdout, stderr } = spawnSync(process.execPath, [CLEAN_SCRIPT, ...options], { cwd: project, encoding: 'utf8' });
  return { status, output: stdout + stderr };
}

beforeEach(() => {
  project = make_project();
});

afterEach(() => rmSync(project, { recursive: true }));

/** A chunk of a PNG file. The checksum is not needed, because nothing decodes it. */
function make_png_chunk(type: string, data: string): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(Buffer.byteLength(data, 'latin1'));
  return Buffer.concat([length, Buffer.from(type + data, 'latin1'), Buffer.alloc(4)]);
}

/** Puts chunks right after the header chunk of a PNG file. */
function insert_png_chunks(png: Buffer, chunks: Buffer[]): Buffer {
  return Buffer.concat([png.subarray(0, 33), ...chunks, png.subarray(33)]);
}

for (const format of FORMATS) {
  test(`metadata of a ${format} picture is found and removed`, async () => {
    const original = await make_picture_with_location(format);
    const before = inspect_image(original);
    assert.deepEqual([before?.format, before?.metadata, before?.has_location], [format, ['EXIF'], true]);
    const cleaned = await clean_image(original, format);
    const after = inspect_image(cleaned);
    assert.deepEqual([after?.format, after?.metadata, after?.has_location, after?.is_damaged], [format, [], false, false]);
    const { exif, xmp, iptc, width, height } = await sharp(cleaned).metadata();
    assert.deepEqual([exif, xmp, iptc, width, height], [undefined, undefined, undefined, 40, 30]);
  });

  test(`XMP in a ${format} picture is found`, async () => {
    const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/></x:xmpmeta>';
    const bytes = await sharp(await make_picture(format)).withXmp(xmp).toFormat(format).toBuffer();
    assert.deepEqual(inspect_image(bytes)?.metadata, ['XMP']);
  });
}

test('text in a PNG is metadata, except the name of the program that drew the plot', async () => {
  const png = await make_picture('png');
  const plot = insert_png_chunks(png, [make_png_chunk('tEXt', 'Software\0Matplotlib version3.10, https://matplotlib.org/')]);
  assert.deepEqual(inspect_image(plot)?.metadata, []);
  const signed = insert_png_chunks(png, [make_png_chunk('tEXt', 'Author\0Gildong Hong')]);
  assert.deepEqual(inspect_image(signed)?.metadata, ['글 정보']);
});

test('an animated picture is found', async () => {
  const png = insert_png_chunks(await make_picture('png'), [make_png_chunk('acTL', '\0\0\0\u0002\0\0\0\0')]);
  assert.equal(inspect_image(png)?.is_animated, true);
  const frames = await Promise.all(['#132257', '#f2d54a'].map((background) => sharp({ create: { width: 8, height: 8, channels: 3, background } }).png().toBuffer()));
  const webp = await sharp(frames, { join: { animated: true } }).webp().toBuffer();
  assert.equal(inspect_image(webp)?.is_animated, true);
});

test('a rotated photo keeps its upright look', async () => {
  const rotated = await sharp(await make_picture('jpeg')).withMetadata({ orientation: 6 }).toBuffer();
  const { width, height } = await sharp(await clean_image(rotated, 'jpeg')).metadata();
  assert.deepEqual([width, height], [30, 40]);
});

test('a large noisy PNG gets below the limit', async () => {
  const noise = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#888', noise: { type: 'gaussian', mean: 128, sigma: 40 } } }).png().toBuffer();
  assert.ok(noise.length > MAX_IMAGE_BYTES);
  assert.ok((await clean_image(noise, 'png')).length <= MAX_IMAGE_BYTES);
});

test('the command changes only the pictures that need it', async () => {
  const good = await make_picture('png');
  write_project_file(project, 'content/publications/good.png', good);
  write_project_file(project, 'content/publications/photo.jpg', await make_picture_with_location('jpeg'));
  write_project_file(project, 'content/publications/wrong.png', await make_picture('webp'));
  const { status, output } = run_cli();
  assert.equal(status, 0, output);
  assert.match(output, /정리함: content\/publications\/photo\.jpg/);
  assert.match(output, /2개 중 2개/);
  assert.deepEqual(readFileSync(join(project, 'content/publications/good.png')), good);
  for (const name of ['photo.jpg', 'wrong.png']) {
    assert.deepEqual(await find_image_problems(join(project, 'content/publications', name), name), []);
  }
});

test('the copy for GitHub leaves the originals alone', async () => {
  const original = await make_picture_with_location('webp');
  write_project_file(project, 'content/publications/photo.webp', original);
  assert.equal(run_cli(['--output', 'cleaned']).status, 0);
  assert.deepEqual(readFileSync(join(project, 'content/publications/photo.webp')), original);
  assert.deepEqual(inspect_image(readFileSync(join(project, 'cleaned/publications/photo.webp')))?.metadata, []);
});

test('an SVG with another extension and a file outside content are refused', async () => {
  write_project_file(project, 'content/publications/a.png', '<svg xmlns="http://www.w3.org/2000/svg"/>');
  const svg_result = run_cli();
  assert.equal(svg_result.status, 1);
  assert.match(svg_result.output, /정리하지 못함: content\/publications\/a\.png/);
  write_project_file(project, 'b.png', await make_picture('png'));
  const outside_result = run_cli(['b.png']);
  assert.equal(outside_result.status, 1);
  assert.match(outside_result.output, /content 폴더의/);
  assert.equal(existsSync(join(project, 'content/publications/a.png.tmp')), false);
});
