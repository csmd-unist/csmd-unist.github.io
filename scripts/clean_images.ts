/**
 * Removes the metadata of the pictures in content/ and makes large ones smaller.
 *
 * Usage:
 *   npm run clean-images                                 every picture that needs it
 *   npm run clean-images -- content/publications/a.png   only these files
 *   node scripts/clean_images.ts --output <folder>       writes copies, for GitHub Actions
 *
 * The file name and format stay the same. Pictures without a problem are not touched.
 */
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp, { type Sharp } from 'sharp';
import { list_content_files } from './checks/file_rules.ts';
import { detect_format, inspect_image, type ImageFormat } from './checks/image_format.ts';
import { FORMAT_BY_EXTENSION, MAX_IMAGE_BYTES, find_image_problems } from './checks/image_rules.ts';
import { escape_log_text } from './checks/safe_output.ts';

/** Longer side in pixels. The next size is tried while the file is still too large. */
const TARGET_SIDES = [2000, 1600, 1200, 800];
const MAX_INPUT_PIXELS = 200_000_000;
const QUALITY = 88;

function encode(image: Sharp, format: ImageFormat): Sharp {
  if (format === 'png') return image.png({ compressionLevel: 9 });
  return format === 'jpeg' ? image.jpeg({ quality: QUALITY }) : image.webp({ quality: QUALITY });
}

/** New bytes in the given format. sharp writes no metadata unless it is asked to. */
export async function clean_image(bytes: Buffer, format: ImageFormat): Promise<Buffer> {
  if (!detect_format(bytes)) throw new Error('jpg, png, webp 그림이 아닙니다.');
  let result = Buffer.alloc(0);
  for (const side of TARGET_SIDES) {
    const upright = sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS }).autoOrient();
    result = await encode(upright.resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true }), format).toBuffer();
    if (result.length <= MAX_IMAGE_BYTES) break;
  }
  const report = inspect_image(result);
  if (!report || report.metadata.length > 0 || result.length > MAX_IMAGE_BYTES) throw new Error('그림을 정리하지 못했습니다.');
  return result;
}

/** Writes through a temporary file, so a failure cannot leave half a picture. */
function replace_file(path: string, bytes: Buffer): void {
  const temporary = `${path}.tmp`;
  try {
    writeFileSync(temporary, bytes, { flag: 'wx' });
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function format_kilobytes(bytes: number): string {
  return `${Math.ceil(bytes / 1024)} KB`;
}

/** Pictures with a problem, limited to the named files when there are any. */
async function select_images(content_dir: string, names: readonly string[]): Promise<{ path: string; file: string }[]> {
  const wanted = new Set(names.map((name) => resolve(name)));
  const { images } = list_content_files(content_dir);
  const unknown = [...wanted].filter((path) => !images.some((image) => image.path === path));
  if (unknown.length > 0) {
    throw new Error(`content 폴더의 jpg, png, webp 파일이 아닙니다: ${unknown.map((path) => relative(process.cwd(), path)).join(', ')}`);
  }
  const candidates = images.filter(({ path }) => wanted.size === 0 || wanted.has(path));
  const checked = await Promise.all(
    candidates.map(async (image) => ({ image, problems: await find_image_problems(image.path, image.file) })),
  );
  return checked.filter(({ problems }) => problems.length > 0).map(({ image }) => image);
}

async function clean_one(path: string, file: string, target: string): Promise<boolean> {
  const bytes = readFileSync(path);
  try {
    const cleaned = await clean_image(bytes, FORMAT_BY_EXTENSION[extname(path)] ?? 'png');
    mkdirSync(dirname(target), { recursive: true });
    replace_file(target, cleaned);
    console.log(escape_log_text(`정리함: ${file} (${format_kilobytes(bytes.length)} 에서 ${format_kilobytes(cleaned.length)})`));
    return true;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(escape_log_text(`정리하지 못함: ${file}. ${reason} 그림을 만든 프로그램에서 PNG 나 JPG 로 다시 저장합니다.`));
    return false;
  }
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { output: { type: 'string' }, content: { type: 'string', default: 'content' } },
  });
  const content_dir = resolve(values.content);
  const targets = await select_images(content_dir, positionals);
  if (targets.length === 0) {
    console.log('정리할 그림이 없습니다.');
    return;
  }
  const output_dir = values.output ? resolve(values.output) : content_dir;
  let failure_count = 0;
  for (const { path, file } of targets) {
    if (!(await clean_one(path, file, join(output_dir, relative(content_dir, path))))) failure_count += 1;
  }
  console.log(`그림 ${targets.length}개 중 ${targets.length - failure_count}개를 정리했습니다. 화면에서 확인한 뒤 커밋합니다.`);
  if (failure_count > 0) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(escape_log_text(error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
  });
}
