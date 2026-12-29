/** Rules for the pictures in content/: format, metadata, size. */
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import sharp from 'sharp';
import { inspect_image, name_other_format, type ImageFormat, type ImageReport } from './image_format.ts';
import { make_error, type Problem } from './problem.ts';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_IMAGE_SIDE = 4000;
export const FORMAT_BY_EXTENSION: Record<string, ImageFormat> = {
  '.jpg': 'jpeg',
  '.jpeg': 'jpeg',
  '.png': 'png',
  '.webp': 'webp',
};

export const CLEAN_ADVICE = [
  '내 컴퓨터에 저장소가 있으면 "npm run clean-images" 를 실행하고 바뀐 그림을 커밋합니다.',
  'GitHub 웹 화면만 쓰면 이 검사의 Summary 화면 아래쪽 Artifacts 에서 cleaned-images 를 내려받아 압축을 풀고, 그 안의 그림을 같은 폴더에 같은 이름으로 다시 올립니다.',
].join(' ');
const EXPORT_ADVICE = '그림을 만든 프로그램에서 PNG 나 JPG 로 다시 저장해 올립니다. 파일 이름의 확장자만 바꾸면 안 됩니다.';
const LOCATION_ADVICE = '이미 GitHub 에 올렸다면 위치 정보가 PR 기록에 남으므로 관리자에게도 알립니다.';

function format_megabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function find_format_problems(file: string, bytes: Buffer): Problem[] {
  const other = name_other_format(bytes);
  const message = other
    ? `확장자는 ${extname(file)} 이지만 실제 내용은 ${other} 파일입니다. jpg, png, webp 만 올릴 수 있습니다.`
    : '그림으로 읽을 수 없는 파일입니다.';
  return [make_error({ file, message, fix: EXPORT_ADVICE })];
}

function find_report_problems(file: string, report: ImageReport): Problem[] {
  const problems: Problem[] = [];
  const add = (message: string, fix: string) => problems.push(make_error({ file, message, fix }));
  if (FORMAT_BY_EXTENSION[extname(file)] !== report.format) {
    add(`확장자는 ${extname(file)} 이지만 실제 내용은 ${report.format} 입니다.`, CLEAN_ADVICE);
  }
  if (report.is_animated) add('움직이는 그림은 쓸 수 없습니다.', '한 장면만 PNG 나 JPG 로 저장해 올립니다.');
  if (report.has_location) {
    add('그림에 촬영 위치 (GPS) 가 들어 있습니다.', `${CLEAN_ADVICE} ${LOCATION_ADVICE}`);
  } else if (report.metadata.length > 0) {
    add(`그림에 촬영 정보나 작성자 정보가 들어 있습니다 (${report.metadata.join(', ')}).`, CLEAN_ADVICE);
  }
  if (report.is_damaged) add('그림 파일이 끝까지 저장되지 않았습니다.', EXPORT_ADVICE);
  return problems;
}

async function find_size_problems(file: string, bytes: Buffer): Promise<Problem[]> {
  const problems: Problem[] = [];
  if (bytes.length > MAX_IMAGE_BYTES) {
    const message = `그림 용량이 ${format_megabytes(bytes.length)} 입니다. ${format_megabytes(MAX_IMAGE_BYTES)} 이하여야 합니다.`;
    problems.push(make_error({ file, message, fix: CLEAN_ADVICE }));
  }
  try {
    const { width, height } = await sharp(bytes, { limitInputPixels: false }).metadata();
    if (Math.max(width, height) > MAX_IMAGE_SIDE) {
      const message = `그림 크기가 ${width} x ${height} 화소입니다. 긴 쪽이 ${MAX_IMAGE_SIDE} 화소 이하여야 합니다.`;
      problems.push(make_error({ file, message, fix: CLEAN_ADVICE }));
    }
  } catch {
    problems.push(make_error({ file, message: '그림 파일이 손상되어 열 수 없습니다.', fix: EXPORT_ADVICE }));
  }
  return problems;
}

/** All problems of one picture. "file" is the path to show. */
export async function find_image_problems(path: string, file: string): Promise<Problem[]> {
  const bytes = readFileSync(path);
  const report = inspect_image(bytes);
  if (!report) return find_format_problems(file, bytes);
  const problems = find_report_problems(file, report);
  return report.is_damaged ? problems : [...problems, ...(await find_size_problems(file, bytes))];
}
