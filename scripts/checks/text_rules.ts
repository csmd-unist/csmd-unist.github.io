/** Rules for the texts inside the data files. */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { isScalar } from 'yaml';
import { parse_yaml } from '../../src/lib/content_reader.ts';
import { find_emails, find_private_numbers } from './personal_data.ts';
import { make_error, make_warning, type Problem } from './problem.ts';
import { get_title_key } from './publication_rules.ts';
import { select_files, type SourceFile } from './source_files.ts';

const TEMPLATE_DIR = fileURLToPath(new URL('../templates/', import.meta.url));
const TEMPLATE_NAMES = ['journal.yaml', 'conference.yaml'];
/** Text fields in which "#" cuts the value short without a YAML error. */
const FREE_TEXT_FIELDS = ['title', 'venue', 'summary', 'abstract', 'award', 'location', 'figure_alt', 'figure_credit'];

const DIRECTION_MARK_PATTERN = /[\u202a-\u202e\u2066-\u2069]/;

function list_texts(value: unknown, path: string[] = []): { field: string; text: string }[] {
  if (typeof value === 'string') return [{ field: path.join('.'), text: value }];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) => list_texts(item, [...path, key]));
}

function is_email_field(source: SourceFile, field: string): boolean {
  return field === 'email' && ['members', 'pages'].includes(source.collection);
}

function find_personal_data(source: SourceFile): Problem[] {
  return list_texts(source.raw).flatMap(({ field, text }) => {
    const base = { file: source.file, line: source.find_line(field), field };
    const unknown_emails = is_email_field(source, field) ? [] : find_emails(text);
    return [
      ...unknown_emails.map((email) =>
        make_error({
          ...base,
          message: `글 안에 이메일 주소가 있습니다: ${email}`,
          fix: '주소를 지웁니다. 연구실 연락처는 관리자가 content/pages/contact.yaml 의 email 에만 적습니다.',
        }),
      ),
      ...find_private_numbers(text).map((kind) =>
        make_error({ ...base, message: `글 안에 ${kind}가 있습니다.`, fix: '번호를 지웁니다. 이미 GitHub 에 올렸다면 PR 기록에 남으므로 관리자에게 알립니다.' }),
      ),
    ];
  });
}

/** Comments and numbers without quotes are not part of the texts above, but the repository is public. */
function find_hidden_personal_data(source: SourceFile): Problem[] {
  const texts = list_texts(source.raw);
  const known_emails = new Set(texts.flatMap(({ text }) => find_emails(text)));
  const known_kinds = new Set(texts.flatMap(({ text }) => find_private_numbers(text)));
  const emails = find_emails(source.text).filter((email) => !known_emails.has(email));
  const kinds = find_private_numbers(source.text).filter((kind) => !known_kinds.has(kind));
  const fix = '주석 (# 뒤의 글) 도 저장소에서 누구나 볼 수 있습니다. 지운 뒤, 이미 GitHub 에 올렸다면 관리자에게 알립니다.';
  return [
    ...(emails.length > 0 ? [make_error({ file: source.file, message: '주석에 이메일 주소가 있습니다.', fix })] : []),
    ...kinds.map((kind) => make_error({ file: source.file, message: `주석이나 따옴표 없는 숫자에 ${kind}가 있습니다.`, fix })),
  ];
}

/** Characters that turn the reading direction around can make a link or a name look like another one. */
function find_direction_marks(source: SourceFile): Problem[] {
  if (!DIRECTION_MARK_PATTERN.test(source.text)) return [];
  const message = '글의 방향을 바꾸는 보이지 않는 글자가 있습니다.';
  return [make_error({ file: source.file, message, fix: '그 줄을 지우고 직접 다시 입력합니다. 다른 곳에서 복사하면 함께 들어올 수 있습니다.' })];
}

/** "title: Study of # signs" silently loses everything after "#". */
function find_cut_texts(source: SourceFile): Problem[] {
  return FREE_TEXT_FIELDS.flatMap((field) => {
    const node = source.document.has(field) ? source.document.get(field, true) : undefined;
    if (!isScalar(node) || !node.comment || typeof node.value !== 'string' || node.value.trim() === '') return [];
    const fix = `뒷부분도 내용이면 값 전체를 큰따옴표로 감쌉니다. 예: ${field}: "Title with # sign". 메모이면 지웁니다.`;
    const message = `# 뒤의 글은 홈페이지에 나오지 않습니다: #${node.comment.slice(0, 60)}`;
    return [make_warning({ file: source.file, line: source.find_line(field), field, message, fix })];
  });
}

function read_template_titles(): Set<string> {
  const titles = TEMPLATE_NAMES.map((name) => parse_yaml(readFileSync(join(TEMPLATE_DIR, name), 'utf8')) as { title: string });
  return new Set(titles.map(({ title }) => get_title_key(title)));
}

function find_template_leftovers(files: readonly SourceFile[]): Problem[] {
  const template_titles = read_template_titles();
  return select_files(files, 'publications')
    .filter(({ data }) => data && template_titles.has(get_title_key(data.title)))
    .map(({ file, find_line }) =>
      make_error({ file, line: find_line('title'), field: 'title', message: '예시 파일의 제목이 그대로 남아 있습니다.', fix: '모든 항목을 자기 논문의 값으로 바꿉니다.' }),
    );
}

function find_example_files(files: readonly SourceFile[]): Problem[] {
  const [first, ...rest] = files.filter(({ id }) => id.includes('example'));
  if (!first) return [];
  const message = `예시 자료가 남아 있어 홈페이지에 나옵니다 (${rest.length + 1}개).`;
  return [make_warning({ file: first.file, message, fix: '게시하기 전에 관리자가 지웁니다: find content -name "*example*" -delete' })];
}

export function find_text_problems(files: readonly SourceFile[]): Problem[] {
  return [
    ...files.flatMap(find_personal_data),
    ...files.flatMap(find_hidden_personal_data),
    ...files.flatMap(find_direction_marks),
    ...files.flatMap(find_cut_texts),
    ...find_template_leftovers(files),
    ...find_example_files(files),
  ];
}
