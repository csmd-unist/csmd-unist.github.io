/** A small valid content folder in a temporary project, for the pipeline tests. */
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

export const VALID_PAPER = {
  type: 'journal',
  scope: 'international',
  title: 'Topology of the first sample',
  authors: '[Gildong Hong, Jane Doe]',
  venue: 'Example Journal of Mechanics',
  year: '2026',
  doi: '10.5555/sample.1',
  topics: '[sample-topic]',
};

export function make_project(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), 'csmd-pipeline-')));
}

export function write_project_file(project_dir: string, file: string, content: string | Buffer): void {
  const path = join(project_dir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

/** YAML with one line per field. An undefined field is left out, an empty one stays blank. */
export function format_fields(fields: Record<string, string | undefined>): string {
  return Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}: ${value}\n`)
    .join('');
}

export function write_paper(project_dir: string, id: string, fields: Record<string, string | undefined> = {}): void {
  write_project_file(project_dir, `content/publications/${id}.yaml`, format_fields({ ...VALID_PAPER, ...fields }));
}

export function write_member(project_dir: string, id: string, fields: Record<string, string | undefined>): void {
  write_project_file(project_dir, `content/members/${id}.yaml`, format_fields({ id, role: 'student', ...fields }));
}

export function write_valid_content(project_dir: string): void {
  write_project_file(project_dir, 'content/research/sample-topic.yaml', 'title: Sample topic\n');
  write_member(project_dir, 'gildong-hong', { name_en: 'Gildong Hong', name_ko: '홍길동' });
  write_member(project_dir, 'jane-doe', { name_en: 'Jane Doe', role: 'alumni' });
  write_paper(project_dir, 'j-2026-hong-topology');
}

/** A plain picture without metadata. */
export async function make_picture(format: 'png' | 'jpeg' | 'webp', width = 40, height = 30): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: '#2f4a9e' } }).toFormat(format).toBuffer();
}

/** The same picture with a camera model and the place where it was taken. */
export async function make_picture_with_location(format: 'png' | 'jpeg' | 'webp'): Promise<Buffer> {
  return sharp(await make_picture(format))
    .withExif({ IFD0: { Model: 'Example camera' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '35/1 34/1 0/1' } })
    .toFormat(format)
    .toBuffer();
}
