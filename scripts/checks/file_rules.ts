/** Rules for the files themselves: folder, kind, name, size. */
import { existsSync, readdirSync, statSync, type Dirent } from 'node:fs';
import { extname, join } from 'node:path';
import { COLLECTION_NAMES } from '../../src/schemas/index.ts';
import { list_repository_files } from './git_files.ts';
import { make_error, type Problem } from './problem.ts';

export const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
export const FILE_NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const MAX_YAML_BYTES = 100 * 1024;
/** Written by the operating system and ignored by git. */
const IGNORED_NAMES = new Set(['.DS_Store', 'Thumbs.db', '.gitkeep']);
const COLLECTIONS: readonly string[] = COLLECTION_NAMES;
/** Folders outside content/ that may hold pictures and settings of the site. */
const PROJECT_FOLDERS = ['.github', 'config', 'content', 'docs', 'public', 'scripts', 'src', 'tests'];
const KIND_ADVICE: Record<string, string> = {
  '.svg': 'SVG 는 보안 때문에 받지 않습니다. 그린 프로그램에서 PNG 로 저장해 올립니다.',
  '.gif': '움직이는 그림은 쓰지 않습니다. 한 장면을 PNG 로 저장해 올립니다.',
  '.heic': '휴대전화 사진 형식입니다. 사진 앱에서 JPG 로 내보내 올립니다.',
  '.pdf': '논문 PDF 는 올리지 않습니다. DOI 를 적으면 논문으로 연결됩니다. 그림이면 PNG 로 저장해 올립니다.',
  '.yml': '파일 이름의 끝을 .yaml 로 바꿉니다.',
};

export interface ContentFileList {
  /** Pictures with an accepted extension: absolute path and the path to show. */
  images: { path: string; file: string; collection: string; name: string }[];
  problems: Problem[];
}

function describe_kind(extension: string): string {
  return KIND_ADVICE[extension] ?? '이 파일을 지웁니다. 데이터는 .yaml, 그림은 .jpg .png .webp 로 올립니다.';
}

function find_name_problems(file: string, name: string): Problem[] {
  const extension = extname(name);
  const stem = name.slice(0, name.length - extension.length);
  if (extension === extension.toLowerCase() && FILE_NAME_PATTERN.test(stem)) return [];
  const message = '파일 이름에 쓸 수 없는 글자가 있습니다. 영문 소문자, 숫자, 하이픈만 씁니다.';
  const fix = '예: j-2026-hong-paper.yaml. 대문자, 빈칸, 밑줄, 한글을 바꿉니다. 웹 화면에서는 파일을 지우고 새 이름으로 다시 올립니다.';
  return [make_error({ file, message, fix })];
}

function find_kind_problems(file: string, extension: string): Problem[] {
  if (extension === '.yaml' || IMAGE_EXTENSIONS.includes(extension)) return [];
  const message = `받지 않는 파일 종류입니다: ${extension || '확장자 없음'}`;
  return [make_error({ file, message, fix: describe_kind(extension) })];
}

function find_entry_problems(path: string, file: string, entry: Dirent): Problem[] {
  if (entry.isSymbolicLink()) {
    return [make_error({ file, message: '다른 파일을 가리키는 링크 (symbolic link) 입니다.', fix: '링크를 지우고 파일 자체를 올립니다.' })];
  }
  if (!entry.isFile()) {
    const fix = `안의 파일을 content/${file.split('/')[1]}/ 바로 아래로 옮기고 이 폴더를 지웁니다.`;
    return [make_error({ file, message: '이 폴더 안에는 다른 폴더를 만들 수 없습니다. 안의 파일이 홈페이지에 나오지 않습니다.', fix })];
  }
  const kind_problems = find_kind_problems(file, extname(entry.name).toLowerCase());
  if (kind_problems.length > 0) return kind_problems;
  const problems = find_name_problems(file, entry.name);
  if (entry.name.toLowerCase().endsWith('.yaml') && statSync(path).size > MAX_YAML_BYTES) {
    const message = '데이터 파일이 100 KB 를 넘습니다.';
    problems.push(make_error({ file, message, fix: '논문 본문이나 그림을 붙여 넣었는지 확인하고 지웁니다.' }));
  }
  return problems;
}

/** Lists the pictures and checks where every file lies and how it is named. */
export function list_content_files(content_dir: string): ContentFileList {
  const result: ContentFileList = { images: [], problems: [] };
  if (!existsSync(content_dir)) return result;
  for (const folder of readdirSync(content_dir, { withFileTypes: true })) {
    if (IGNORED_NAMES.has(folder.name)) continue;
    const folder_file = `content/${folder.name}`;
    if (!folder.isDirectory() || !COLLECTIONS.includes(folder.name)) {
      const fix = `논문과 학회 발표는 content/publications/ 에 넣습니다. 쓸 수 있는 폴더: ${COLLECTIONS.join(', ')}`;
      result.problems.push(make_error({ file: folder_file, message: '정해진 폴더가 아닌 곳에 있습니다.', fix }));
      continue;
    }
    for (const entry of readdirSync(join(content_dir, folder.name), { withFileTypes: true })) {
      if (IGNORED_NAMES.has(entry.name)) continue;
      const path = join(content_dir, folder.name, entry.name);
      const file = `${folder_file}/${entry.name}`;
      result.problems.push(...find_entry_problems(path, file, entry));
      if (entry.isFile() && IMAGE_EXTENSIONS.includes(extname(entry.name))) {
        result.images.push({ path, file, collection: folder.name, name: entry.name });
      }
    }
  }
  return result;
}

/** Data files and pictures that were put next to content/ by mistake. */
export function find_misplaced_files(project_dir: string): Problem[] {
  return list_repository_files(project_dir)
    .filter((file) => !PROJECT_FOLDERS.includes(file.split('/')[0] ?? ''))
    .filter((file) => ['.yaml', '.yml', '.svg', '.gif', ...IMAGE_EXTENSIONS].includes(extname(file).toLowerCase()))
    .filter((file) => existsSync(join(project_dir, file)))
    .map((file) =>
      make_error({
        file,
        message: '데이터나 그림이 content 폴더 밖에 있어 홈페이지에 나오지 않습니다.',
        fix: '논문과 학회 발표, 그 그림은 content/publications/ 폴더로 옮깁니다.',
      }),
    );
}
