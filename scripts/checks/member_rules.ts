/** Rules for members and for the names that link them to publications. */
import {
  build_member_index,
  find_duplicate_aliases,
  link_authors,
  type NameWarning,
  type SimilarityReason,
} from '../../src/lib/member_links.ts';
import { make_error, make_warning, type Problem } from './problem.ts';
import { select_files, type SourceFile } from './source_files.ts';

const REASON_TEXTS: Record<SimilarityReason, string> = {
  spelling: '철자가 비슷함',
  word_order: '낱말 순서나 띄어쓰기가 다름',
  initials: '머리글자로 적음',
};

/** Which authors of one publication are members. */
export interface LinkSummary {
  file: string;
  authors: { name: string; member_id: string | null }[];
}

export interface NameCheck {
  problems: Problem[];
  links: LinkSummary[];
}

function find_id_problems(files: readonly SourceFile<'members'>[]): Problem[] {
  return files.flatMap(({ id, file, data, find_line }) => {
    if (!data || data.id === id) return [];
    const message = `id 가 파일 이름과 다릅니다: ${data.id}`;
    return [make_error({ file, line: find_line('id'), field: 'id', message, fix: `"id: ${id}" 로 고치거나 파일 이름을 ${data.id}.yaml 로 바꿉니다.` })];
  });
}

function find_alumni_emails(files: readonly SourceFile<'members'>[]): Problem[] {
  return files
    .filter(({ data }) => data?.role === 'alumni' && data.email)
    .map(({ file, find_line }) =>
      make_error({ file, line: find_line('email'), field: 'email', message: '졸업생의 이메일은 올리지 않습니다.', fix: '"email:" 뒤를 비웁니다.' }),
    );
}

function find_alias_problems(files: readonly SourceFile<'members'>[]): Problem[] {
  const members = files.flatMap(({ data }) => (data ? [data] : []));
  return find_duplicate_aliases(members).flatMap(({ name, member_ids }) =>
    files
      .filter(({ data }) => data && member_ids.includes(data.id))
      .map(({ file, data, find_line }) =>
        make_error({
          file,
          line: find_line('aliases') ?? find_line('name_en'),
          field: 'aliases',
          message: `다른 구성원과 이름이 겹칩니다 (대소문자, 띄어쓰기, 하이픈은 무시함): "${name}". 겹치는 구성원: ${member_ids.filter((id) => id !== data?.id).join(', ')}`,
          fix: '잘못 적은 쪽의 aliases 에서 이 이름을 지웁니다. 실제로 이름이 같으면 한쪽 파일에 unlinked_names 로 이 이름을 적습니다.',
        }),
      ),
  );
}

function make_name_warning(source: SourceFile<'publications'>, { author, candidates }: NameWarning): Problem {
  const position = source.data?.authors.indexOf(author) ?? -1;
  const field = `authors.${position}`;
  const names = candidates.map(({ member_id, name, reason }) => `${name} (${member_id}, ${REASON_TEXTS[reason]})`);
  return make_warning({
    file: source.file,
    line: source.find_line(field),
    field,
    message: `구성원과 이름이 비슷하지만 연결되지 않은 저자입니다: "${author}". 비슷한 구성원: ${names.join(', ')}`,
    fix: `같은 사람이면 구성원 이름과 같은 철자로 고치거나, 관리자에게 별칭 (aliases) 추가를 요청합니다. 다른 사람이면 "not_member: [${author}]" 를 적습니다.`,
  });
}

/** A news post appears on the page of every member it names, so the ids must exist. */
function find_unknown_news_members(files: readonly SourceFile[]): Problem[] {
  const ids = new Set(select_files(files, 'members').map(({ id }) => id));
  return select_files(files, 'news').flatMap(({ file, data, find_line }) =>
    (data?.members ?? []).flatMap((id, position) => {
      if (ids.has(id)) return [];
      const field = `members.${position}`;
      const fix = 'content/members 에 있는 파일 이름에서 .yaml 을 뺀 값을 적습니다. 예: members: [semin-lee]';
      return [make_error({ file, line: find_line(field), field, message: `없는 구성원입니다: ${id}`, fix })];
    }),
  );
}

/** Links nothing when two members share a name, because the result would be wrong. */
export function check_names(files: readonly SourceFile[]): NameCheck {
  const member_files = select_files(files, 'members');
  const alias_problems = find_alias_problems(member_files);
  const problems = [...find_id_problems(member_files), ...find_unknown_news_members(files), ...find_alumni_emails(member_files), ...alias_problems];
  if (alias_problems.length > 0) return { problems, links: [] };
  const index = build_member_index(member_files.flatMap(({ data }) => (data ? [data] : [])));
  const links: LinkSummary[] = [];
  for (const source of select_files(files, 'publications')) {
    if (!source.data) continue;
    const { authors, warnings } = link_authors(source.data, index);
    links.push({ file: source.file, authors });
    problems.push(...warnings.map((warning) => make_name_warning(source, warning)));
  }
  return { problems, links };
}
