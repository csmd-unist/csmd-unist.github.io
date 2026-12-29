/** Rules that compare publications with each other and with the other folders. */
import { NUMBER_SETS, find_duplicate_numbers } from '../../src/lib/publications.ts';
import { get_doi_key } from '../papers/doi.ts';
import { describe_field } from './field_guide.ts';
import { FILE_NAME_PATTERN } from './file_rules.ts';
import { make_error, make_warning, type Problem } from './problem.ts';
import { select_files, type SourceFile } from './source_files.ts';

type PublicationFile = SourceFile<'publications'>;
type ValidFile = PublicationFile & { data: NonNullable<PublicationFile['data']> };

const TYPE_BY_PREFIX: Record<string, string> = { j: 'journal', c: 'conference' };
const NAME_PATTERN = /^([jc])-(\d{4})-[a-z0-9]+(-[a-z0-9]+)*$/;

function is_valid(file: PublicationFile): file is ValidFile {
  return file.data !== null;
}

function get_field(file: PublicationFile, field: string): unknown {
  return typeof file.raw === 'object' && file.raw !== null ? Reflect.get(file.raw, field) : undefined;
}

/** DOIs of one file, from "doi" and from the addresses in "links". */
export function list_doi_keys(file: PublicationFile): { key: string; field: string }[] {
  const links = get_field(file, 'links');
  const addresses = Array.isArray(links) ? links.map((link: unknown) => (typeof link === 'object' && link ? Reflect.get(link, 'url') : '')) : [];
  const entries = [
    { field: 'doi', value: get_field(file, 'doi') },
    ...addresses.map((value: unknown, position) => ({ field: `links.${position}.url`, value })),
  ];
  return entries.flatMap(({ field, value }) => {
    const key = typeof value === 'string' ? get_doi_key(value) : null;
    return key ? [{ key, field }] : [];
  });
}

/** Lower-case letters and digits only, for comparing titles. */
export function get_title_key(title: string): string {
  return title.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function group_by<Item>(items: readonly Item[], get_key: (item: Item) => string): Item[][] {
  const groups = new Map<string, Item[]>();
  for (const item of items) groups.set(get_key(item), [...(groups.get(get_key(item)) ?? []), item]);
  return [...groups.values()];
}

function list_other_files(files: readonly { file: string }[], own: string): string {
  return [...new Set(files.map(({ file }) => file))].filter((file) => file !== own).join(', ');
}

function find_duplicate_dois(files: readonly PublicationFile[]): Problem[] {
  const entries = files.flatMap((source) => list_doi_keys(source).map(({ key, field }) => ({ source, file: source.file, key, field })));
  return group_by(entries, ({ key }) => key)
    .filter((group) => new Set(group.map(({ file }) => file)).size > 1)
    .flatMap((group) =>
      group.map(({ source, file, key, field }) =>
        make_error({
          file,
          line: source.find_line(field),
          field,
          message: `같은 DOI (${key}) 가 다른 파일에도 있습니다: ${list_other_files(group, file)}`,
          fix: '같은 논문이면 새로 만든 파일을 지우고 기존 파일을 고칩니다. 다른 논문이면 DOI 를 다시 확인합니다.',
        }),
      ),
    );
}

/** One talk is often given at two conferences, so the conference is compared as well. */
function get_work_key({ data }: ValidFile): string {
  const venue = data.type === 'conference' ? get_title_key(data.venue) : '';
  return [data.type, data.year, venue, get_title_key(data.title)].join(' ');
}

function find_repeated_titles(files: readonly ValidFile[]): Problem[] {
  return group_by(files, get_work_key)
    .filter((group) => group.length > 1)
    .flatMap((group) =>
      group.map(({ file, find_line }) =>
        make_warning({
          file,
          line: find_line('title'),
          field: 'title',
          message: `제목과 연도 (학회는 학회명도) 가 같은 파일이 있습니다: ${list_other_files(group, file)}`,
          fix: '같은 실적이면 하나를 지웁니다. 다른 실적이면 그대로 둡니다.',
        }),
      ),
    );
}

function find_number_problems(files: readonly ValidFile[]): Problem[] {
  return find_duplicate_numbers(files).flatMap(({ number, ids }) =>
    files
      .filter(({ id, data }) => ids.includes(id) && data.number === number)
      .map(({ file, id, data, find_line }) => {
        const set = NUMBER_SETS.find((item) => item.id === data.number_set);
        const others = ids.filter((other) => other !== id).map((other) => `content/publications/${other}.yaml`);
        return make_error({
          file,
          line: find_line('number'),
          field: 'number',
          message: `다른 파일과 번호가 겹칩니다: ${number}${set ? ` (${set.title})` : ''}. 겹치는 파일: ${others.join(', ')}`,
          fix: '새로 올리는 논문이면 "number:" 뒤를 비워 둡니다. 번호는 자동으로 매겨집니다.',
        });
      }),
  );
}

function find_file_name_problems(file: PublicationFile): Problem[] {
  // file_rules.ts already explains names with other characters.
  if (!FILE_NAME_PATTERN.test(file.id)) return [];
  const type = get_field(file, 'type');
  const [, prefix = '', name_year = ''] = NAME_PATTERN.exec(file.id) ?? [];
  if (!prefix) {
    const message = '파일 이름이 정해진 꼴이 아닙니다.';
    const fix = '저널은 j-연도-성-낱말.yaml, 학회는 c-연도-성-낱말.yaml 로 바꿉니다. 예: j-2026-hong-paper.yaml';
    return [make_error({ file: file.file, message, fix })];
  }
  const problems: Problem[] = [];
  if ((type === 'journal' || type === 'conference') && TYPE_BY_PREFIX[prefix] !== type) {
    const message = `파일 이름은 ${prefix}- 로 시작하지만 type 은 ${type} 입니다.`;
    const fix = '저널이면 파일 이름을 j- 로, 학회면 c- 로 시작하게 바꿉니다. type 을 잘못 적었으면 type 을 고칩니다.';
    problems.push(make_error({ file: file.file, line: file.find_line('type'), field: 'type', message, fix }));
  }
  const year = get_field(file, 'year');
  if (typeof year === 'number' && String(year) !== name_year) {
    const message = `파일 이름의 연도 (${name_year}) 와 year (${year}) 가 다릅니다.`;
    const fix = 'year 가 맞는지 확인합니다. year 가 맞으면 그대로 두어도 됩니다.';
    problems.push(make_warning({ file: file.file, line: file.find_line('year'), field: 'year', message, fix }));
  }
  return problems;
}

function find_topic_problems(file: ValidFile, topic_ids: ReadonlySet<string>): Problem[] {
  return file.data.topics.flatMap((topic, position) =>
    topic_ids.has(topic)
      ? []
      : make_error({
          file: file.file,
          line: file.find_line(`topics.${position}`),
          field: `topics.${position}`,
          message: `없는 연구 주제입니다: ${topic}`,
          fix: `다음 중에서 고르거나 topics: [] 로 둡니다: ${[...topic_ids].join(', ') || '(등록된 주제 없음)'}`,
        }),
  );
}

/** "figure_names" are the names of the pictures in content/publications. */
function find_figure_problems(file: ValidFile, figure_names: readonly string[]): Problem[] {
  const own = figure_names.filter((name) => name.replace(/\.[a-z]+$/, '') === file.id);
  const { figure_alt, figure_source, figure_credit } = file.data;
  const base = { file: file.file };
  if (own.length === 0) {
    if (!figure_alt && !figure_source) return [];
    const field = figure_alt ? 'figure_alt' : 'figure_source';
    const fix = `그림이 있으면 ${file.id}.png (또는 .jpg, .webp) 이름으로 같은 폴더에 올립니다. 없으면 figure_ 로 시작하는 항목을 비웁니다.`;
    return [make_warning({ ...base, line: file.find_line(field), field, message: '그림 설명은 있는데 그림 파일이 없습니다.', fix })];
  }
  const problems: Problem[] = [];
  const add = (field: string, message: string, fix: string) =>
    problems.push(make_error({ ...base, line: file.find_line(field), field, message, fix }));
  if (own.length > 1) add('', `그림이 둘 이상입니다: ${own.join(', ')}`, '하나만 남기고 지웁니다.');
  if (!figure_alt) add('figure_alt', '그림이 있는데 그림 설명이 없습니다.', describe_field('publications', 'figure_alt'));
  if (!figure_source) add('figure_source', '그림이 있는데 그림의 권리 표시가 없습니다.', `${describe_field('publications', 'figure_source')} 출판사 페이지에서 받은 그림은 올리지 않습니다.`);
  if (figure_source && figure_source !== 'self' && !figure_credit) {
    add('figure_credit', `figure_source 가 ${figure_source} 이면 출처를 적어야 합니다.`, describe_field('publications', 'figure_credit'));
  }
  return problems;
}

export function find_publication_problems(files: readonly SourceFile[], figure_names: readonly string[]): Problem[] {
  const publications = select_files(files, 'publications');
  const valid = publications.filter(is_valid);
  const topic_ids = new Set(select_files(files, 'research').map(({ id }) => id));
  return [
    ...find_duplicate_dois(publications),
    ...find_repeated_titles(valid),
    ...find_number_problems(valid),
    ...publications.flatMap(find_file_name_problems),
    ...valid.flatMap((file) => find_topic_problems(file, topic_ids)),
    ...valid.flatMap((file) => find_figure_problems(file, figure_names)),
  ];
}
