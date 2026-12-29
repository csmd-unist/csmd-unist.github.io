/**
 * Makes the draft of a publication file from a DOI.
 *
 * Usage: npm run add-paper -- 10.1016/j.cma.2026.118000
 *
 * Asks Crossref once. Never overwrites a file and refuses a DOI or title that is
 * already in content/publications.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { check_names } from './checks/member_rules.ts';
import { get_title_key, list_doi_keys } from './checks/publication_rules.ts';
import { format_links } from './checks/report_console.ts';
import { escape_log_text } from './checks/safe_output.ts';
import { IMAGE_EXTENSIONS } from './checks/file_rules.ts';
import { read_all_source_files, read_source_files } from './checks/source_files.ts';
import { fetch_crossref_work, type CrossrefWork } from './papers/crossref.ts';
import { get_doi_key, parse_doi } from './papers/doi.ts';
import { build_draft, find_draft_problems, format_draft, list_file_ids, type PublicationDraft } from './papers/draft.ts';

const USAGE = '사용법: npm run add-paper -- <DOI>   예: npm run add-paper -- 10.1016/j.cma.2026.118000';

export interface AddedPaper {
  /** Path from the project folder. */
  file: string;
  /** What to do next, in Korean. */
  notes: string[];
}

function read_doi(value: string): string {
  const doi = parse_doi(value);
  if (!doi) throw new Error(`DOI 가 아닙니다: ${value}. 10. 으로 시작하는 값이나 https://doi.org/ 주소를 적습니다. 예: 10.1016/j.cma.2026.118000`);
  return doi;
}

function assert_new_doi(doi: string, content_dir: string): void {
  const key = get_doi_key(doi);
  const owner = read_source_files('publications', content_dir).find((file) => list_doi_keys(file).some((item) => item.key === key));
  if (owner) throw new Error(`이미 등록된 DOI 입니다: ${owner.file}. 이 파일을 고칩니다.`);
}

function assert_new_title(draft: PublicationDraft, content_dir: string): void {
  const key = get_title_key(String(draft.fields.title ?? ''));
  const owner = read_source_files('publications', content_dir).find(
    ({ data }) => key !== '' && data?.type === draft.type && get_title_key(data.title) === key,
  );
  if (owner) throw new Error(`제목이 같은 파일이 이미 있습니다: ${owner.file}. 이 파일의 doi 에 ${draft.fields.doi} 를 적습니다.`);
}

/** "wx" fails on an existing file, also when it appears at the last moment. */
function write_new_file(folder: string, draft: PublicationDraft): string {
  const source = format_draft(draft);
  mkdirSync(folder, { recursive: true });
  const id = list_file_ids(draft).find((item) => ['.yaml', ...IMAGE_EXTENSIONS].every((extension) => !existsSync(join(folder, item + extension))));
  if (!id) throw new Error('비슷한 이름의 파일이 너무 많습니다. 예시 파일 (scripts/templates) 을 복사해 새 이름으로 만듭니다.');
  writeFileSync(join(folder, `${id}.yaml`), source, { flag: 'wx' });
  return `content/publications/${id}.yaml`;
}

function describe_names(file: string, content_dir: string): string[] {
  const { links, problems } = check_names(read_all_source_files(content_dir));
  const own_links = links.filter((link) => link.file === file).map((link) => `저자 연결 결과\n${format_links(link)}`);
  return [...own_links, ...problems.filter((problem) => problem.file === file).map(({ message, fix }) => `${message} ${fix}`)];
}

/** Writes the draft for a DOI. "fetch_work" is replaced by a saved answer in the tests. */
export async function add_paper(
  value: string,
  content_dir: string,
  fetch_work: (doi: string) => Promise<CrossrefWork> = fetch_crossref_work,
): Promise<AddedPaper> {
  const requested_doi = read_doi(value);
  assert_new_doi(requested_doi, content_dir);
  const work = await fetch_work(requested_doi);
  const doi = read_doi(work.DOI);
  assert_new_doi(doi, content_dir);
  const draft = build_draft(work, doi);
  assert_new_title(draft, content_dir);
  const file = write_new_file(join(content_dir, 'publications'), draft);
  return { file, notes: [...find_draft_problems(draft), ...draft.notes, ...describe_names(file, content_dir)] };
}

async function main(): Promise<void> {
  const { positionals } = parseArgs({ allowPositionals: true });
  const [value] = positionals;
  if (!value || positionals.length > 1) throw new Error(USAGE);
  const { file, notes } = await add_paper(value, resolve('content'));
  const image_name = file.split('/').at(-1)?.replace(/\.yaml$/, '');
  console.log(`초안을 만들었습니다: ${file}\n\n확인할 것`);
  for (const note of notes) console.log(note.split('\n').map(escape_log_text).join('\n').replace(/^/, '- '));
  console.log(`\n다음 순서\n1. 파일을 열어 논문과 비교하고 빈 항목을 채움\n2. 그림이 있으면 ${image_name}.png (또는 .jpg, .webp) 로 같은 폴더에 넣음\n3. npm run check 를 실행함`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(escape_log_text(error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
  });
}
