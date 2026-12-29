/** Turns a Crossref record into the text of a publication file. */
import { isDeepStrictEqual } from 'node:util';
import { Document, stringify } from 'yaml';
import { has_family_name, split_name } from '../../src/lib/citation.ts';
import { parse_yaml } from '../../src/lib/content_reader.ts';
import { publication_schema } from '../../src/schemas/publications.ts';
import { describe_schema_issue } from '../checks/schema_messages.ts';
import type { CrossrefWork } from './crossref.ts';

type DraftValue = string | number | string[] | null;

export interface PublicationDraft {
  type: 'journal' | 'conference';
  /** In the order of the template files. Null stays blank. */
  fields: Record<string, DraftValue>;
  /** Things that a person has to check, in Korean. */
  notes: string[];
}

const TYPE_BY_CROSSREF_TYPE: Record<string, PublicationDraft['type']> = {
  'journal-article': 'journal',
  'proceedings-article': 'conference',
};
const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/** Formula source that repeats the formula next to it. */
const REPEATED_FORMULA_PATTERN = /<(?:jats:)?tex-math\b[^>]*>[\s\S]*?<\/(?:jats:)?tex-math>|<(?:mml:)?annotation\b[^>]*>[\s\S]*?<\/(?:mml:)?annotation>/gi;
const TAG_PATTERN = /<\/?[a-z][^<>]*>/gi;
const SKIPPED_TITLE_WORDS = new Set(['a', 'an', 'the', 'of', 'on', 'in', 'for', 'and', 'with', 'using', 'via', 'to', 'by', 'from', 'at']);
const MAX_WORD_LENGTH = 24;
/** Longer than any abstract. Keeps a broken record from slowing the search for tags down. */
const MAX_MARKUP_LENGTH = 50_000;

function decode_entities(value: string): string {
  return value.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, (whole, decimal?: string, hex?: string, name?: string) => {
    if (name) return NAMED_ENTITIES[name.toLowerCase()] ?? whole;
    const code = decimal ? Number(decimal) : Number.parseInt(hex ?? '', 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

function collapse_spaces(value: string): string {
  return value.replace(/[\s\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').trim();
}

/** Plain text of a title or an abstract with JATS, HTML or MathML tags. */
export function strip_markup(value: string): string {
  const inline_removed = decode_entities(value.slice(0, MAX_MARKUP_LENGTH))
    .replace(REPEATED_FORMULA_PATTERN, '')
    .replace(/<\/?(?:jats:)?(?:p|sec|title|break|br)\b[^<>]*>/gi, ' ')
    .replace(TAG_PATTERN, '');
  return collapse_spaces(decode_entities(inline_removed));
}

function clean_person_name(value: string): string {
  return collapse_spaces(strip_markup(value).replace(/[\u2010-\u2015]/g, '-').replace(/[,*\u2020\d]/g, ' '));
}

function build_author_names(work: CrossrefWork): string[] {
  return work.author
    .map(({ given, family, suffix, name }) => clean_person_name([given, family, suffix].filter(Boolean).join(' ') || (name ?? '')))
    .filter(Boolean);
}

/** Family names that the last word of the author alone would not give. */
function find_family_names(work: CrossrefWork, authors: readonly string[]): string[] {
  const families = work.author
    .map(({ family }) => clean_person_name(family ?? ''))
    .filter((family) => authors.some((name) => has_family_name(name, family) && split_name(name)?.family !== family));
  return [...new Set(families)];
}

function find_author_notes(authors: readonly string[]): string[] {
  const short = authors.filter((name) => /^\p{L}[.\s-]/u.test(name));
  const capitals = authors.filter((name) => /\p{Lu}{3,}/u.test(name));
  return [
    ...(authors.length === 0 ? ['저자 정보가 없습니다. authors 를 직접 적습니다.'] : []),
    ...(short.length > 0 ? [`이름이 머리글자로 적힌 저자를 전체 이름으로 고칩니다: ${short.join(', ')}`] : []),
    ...(capitals.length > 0 ? [`대문자로만 적힌 이름을 고칩니다: ${capitals.join(', ')}`] : []),
  ];
}

function format_date(parts: readonly number[]): string | null {
  if (parts.length === 0) return null;
  return parts.slice(0, 3).map((part, position) => String(part).padStart(position === 0 ? 4 : 2, '0')).join('-');
}

function format_event_dates(event: CrossrefWork['event']): string | null {
  const start = format_date(event?.start ?? []);
  const end = format_date(event?.end ?? []);
  return start && end && start !== end ? `${start}/${end}` : start;
}

function choose_year(work: CrossrefWork): number | null {
  return [work['published-print'], work.published, work.issued, work['published-online']].find((date) => date[0] !== undefined)?.[0] ?? null;
}

function build_title(work: CrossrefWork): string | null {
  return [work.title[0], work.subtitle[0]].map((part) => strip_markup(part ?? '')).filter(Boolean).join(': ') || null;
}

function build_abstract(work: CrossrefWork): string | null {
  return strip_markup(work.abstract ?? '').replace(/^(abstract|summary)[\s.:]+(?=\S)/i, '') || null;
}

function find_text_notes(work: CrossrefWork): string[] {
  const has_formula = /<[^<>]*(math|sub|sup)\b/i.test(decode_entities(`${work.title[0] ?? ''} ${work.abstract ?? ''}`));
  const online_year = work['published-online'][0];
  const year = choose_year(work);
  return [
    ...(has_formula ? ['제목이나 초록에 수식 또는 첨자가 있습니다. 빠지거나 겹친 글자가 없는지 논문과 비교합니다.'] : []),
    ...(work.subtitle[0] ? ['부제목을 콜론 뒤에 붙였습니다. 논문의 제목과 비교합니다.'] : []),
    ...(online_year !== undefined && online_year !== year ? [`온라인 공개는 ${online_year}년, 권이 나온 해는 ${year}년입니다. year 가 맞는지 확인합니다.`] : []),
  ];
}

function build_journal_fields(work: CrossrefWork): Record<string, DraftValue> {
  const venue = strip_markup(work['container-title'][0] ?? '') || null;
  const short_venue = strip_markup(work['short-container-title'][0] ?? '') || null;
  return {
    venue,
    venue_abbr: short_venue === venue ? null : short_venue,
    year: choose_year(work),
    volume: work.volume ?? null,
    pages: work.page ?? work['article-number'] ?? null,
  };
}

function build_conference_fields(work: CrossrefWork): Record<string, DraftValue> {
  return {
    venue: strip_markup(work.event?.name ?? work['container-title'][0] ?? '') || null,
    year: work.event?.start[0] ?? choose_year(work),
    location: strip_markup(work.event?.location ?? '') || null,
    pages: work.page ?? null,
    date: format_event_dates(work.event),
    presentation: null,
  };
}

export function build_draft(work: CrossrefWork, doi: string): PublicationDraft {
  const type = TYPE_BY_CROSSREF_TYPE[work.type];
  if (!type) {
    throw new Error(`저널 논문이나 학회 논문이 아닙니다 (Crossref 구분: ${collapse_spaces(work.type)}). 예시 파일 (scripts/templates) 을 복사해 직접 적습니다.`);
  }
  const authors = build_author_names(work);
  const family_names = find_family_names(work, authors);
  const abstract = build_abstract(work);
  const fields: PublicationDraft['fields'] = {
    type,
    scope: 'international',
    title: build_title(work),
    authors,
    ...(family_names.length > 0 ? { family_names } : {}),
    corresponding: [],
    equal: [],
    ...(type === 'journal' ? build_journal_fields(work) : build_conference_fields(work)),
    doi,
    summary: null,
    abstract,
    abstract_source: abstract ? 'Crossref' : null,
    figure_alt: null,
    figure_source: null,
    figure_credit: null,
    topics: [],
    award: null,
  };
  const notes = [
    '국내 저널이나 국내 학회이면 scope 를 domestic 으로 고칩니다.',
    '교신저자는 Crossref 에 없습니다. corresponding 에 직접 적습니다.',
    ...find_author_notes(authors),
    ...(family_names.length > 0 ? [`성이 두 낱말인 저자가 있습니다: ${family_names.join(', ')}. 논문과 비교하고, 가운데 이름이 섞였으면 family_names 에서 지웁니다.`] : []),
    ...find_text_notes(work),
    ...(type === 'journal' && !fields.venue_abbr ? ['저널 약어를 찾지 못했습니다. 알면 venue_abbr 에 적습니다.'] : []),
  ];
  return { type, fields, notes };
}

function format_value(value: DraftValue): string {
  if (value === null) return '';
  if (Array.isArray(value)) {
    const document = new Document(value);
    const node = document.createNode(value, { flow: true });
    document.contents = node as typeof document.contents;
    return ` ${document.toString({ lineWidth: 0, flowCollectionPadding: false }).trim()}`;
  }
  return ` ${stringify(value, { lineWidth: 0, blockQuote: false }).trim()}`;
}

/** YAML text. Reads it back and refuses to go on when a value would change. */
export function format_draft({ fields }: PublicationDraft): string {
  const lines = Object.entries(fields).map(([key, value]) => `${key}:${format_value(value)}`);
  const source = `${lines.join('\n')}\n`;
  if (lines.some((line) => line.includes('\n')) || !isDeepStrictEqual(parse_yaml(source), { ...fields })) {
    throw new Error('Crossref 의 값을 YAML 로 옮기지 못했습니다. 예시 파일 (scripts/templates) 을 복사해 직접 적습니다.');
  }
  return source;
}

/** Fields that still break the schema, such as a missing volume year. */
export function find_draft_problems({ fields }: PublicationDraft): string[] {
  const result = publication_schema.safeParse(fields);
  if (result.success) return [];
  return result.error.issues
    .flatMap((issue) => describe_schema_issue('publications', issue, fields))
    .map(({ field, message, fix }) => `${field}: ${message} ${fix}`);
}

/** Lower-case letters and digits only, so no path character can get through. */
export function make_file_word(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, MAX_WORD_LENGTH);
}

function list_title_words(title: string): string[] {
  return title.split(/[\s\u2010-\u2015/:-]+/).map(make_file_word).filter((word) => word.length > 2 && !SKIPPED_TITLE_WORDS.has(word));
}

/** Possible file ids, best first: j-2026-hong-topology, j-2026-hong-topology-optimization, ... */
export function list_file_ids({ type, fields }: PublicationDraft): string[] {
  const first_author = Array.isArray(fields.authors) ? (fields.authors[0] ?? '') : '';
  const family = make_file_word(first_author.split(' ').at(-1) ?? '') || 'author';
  const year = typeof fields.year === 'number' ? String(fields.year) : 'year';
  const words = list_title_words(String(fields.title ?? ''));
  const base = [type === 'journal' ? 'j' : 'c', year, family];
  const named = [1, 2, 3].filter((count) => words.length >= count).map((count) => [...base, ...words.slice(0, count)].join('-'));
  const best = named[0] ?? [...base, 'paper'].join('-');
  const numbered = Array.from({ length: 20 }, (_, position) => `${named.at(-1) ?? best}-${position + 2}`);
  return [...new Set([...(named.length > 0 ? named : [best]), ...numbered])];
}
