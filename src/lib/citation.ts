/**
 * Reference text in the CMAME style, returned as pieces instead of HTML.
 * Components print the pieces, so Astro escapes every value.
 *
 * Checked against the CSL style of the journal and the reference lists of
 * articles published in 2024-2026. Two points differ from the printed journal:
 * the DOI follows a full stop as in the CSL style, and the issue is left out.
 *
 * The number "[65]" is not part of the result; the list component prints it.
 * Owner after the first version: ui-publications.
 */
import { contains_hangul, normalize_name } from './names.ts';
import { build_doi_link } from './links.ts';
import type { AuthorLink } from './member_links.ts';
import type { PublicationData } from '../schemas/publications.ts';

export const CORRESPONDING_MARK = '*';
export const EQUAL_MARK = '\u2020';

export type CitationPiece =
  | { kind: 'text'; text: string }
  | { kind: 'author'; text: string; marks: string; member_id: string | null }
  | { kind: 'link'; text: string; href: string };

const SUFFIX_PATTERN = /^(jr|sr|ii|iii|iv)\.?$/i;
const PAGE_RANGE_PATTERN = /^([a-z]*\d+)\s*[-\u2010-\u2015]+\s*([a-z]*\d+)$/i;
const PARTICLE_PATTERN = /^\p{Ll}[\p{Ll}']*$/u;

/** "Ju" gives "J.", "Myung-Sung" gives "M.-S.", "J.H." stays "J.H.". */
function abbreviate_given_word(word: string): string {
  return word
    .split('-')
    .filter(Boolean)
    .map((part) =>
      part
        .split('.')
        .filter(Boolean)
        .map((piece) => `${[...piece][0]?.toUpperCase()}.`)
        .join(''),
    )
    .join('-');
}

export interface NameParts {
  given: string[];
  /** Includes particles, such as "van Keulen". */
  family: string;
  suffix: string | null;
}

function split_words(name: string): string[] {
  return name.trim().normalize('NFC').replace(/[\u2010-\u2015]/g, '-').split(/\s+/);
}

/** Position of the family name when a listed one ends the words after at least one given name, or -1. */
function find_listed_family(words: readonly string[], family_names: readonly string[]): number {
  const starts = family_names
    .map(split_words)
    .map((family) => ({ family, start: words.length - family.length }))
    .filter(({ family, start }) => start > 0 && family.every((word, position) => word === words[start + position]))
    .map(({ start }) => start);
  return starts.length > 0 ? Math.min(...starts) : -1;
}

/**
 * Takes a name apart. The family name is the last word with its particles,
 * unless "family_names" lists the end of the name, such as "Latifi Rostami".
 * Null for Korean-script names and single words, which are never taken apart.
 */
export function split_name(full_name: string, family_names: readonly string[] = []): NameParts | null {
  const words = split_words(full_name);
  if (words.length < 2 || contains_hangul(full_name)) return null;
  const suffix = words.length > 2 && SUFFIX_PATTERN.test(words.at(-1) ?? '') ? (words.pop() ?? null) : null;
  const listed_start = find_listed_family(words, family_names);
  if (listed_start > 0) {
    return { given: words.slice(0, listed_start), family: words.slice(listed_start).join(' '), suffix };
  }
  let family_start = words.length - 1;
  while (family_start > 1 && PARTICLE_PATTERN.test(words[family_start - 1] ?? '')) family_start -= 1;
  return { given: words.slice(0, family_start), family: words.slice(family_start).join(' '), suffix };
}

/** True when the name ends with this family name after at least one given name. */
export function has_family_name(full_name: string, family_name: string): boolean {
  return split_name(full_name, [family_name])?.family === split_words(family_name).join(' ');
}

/**
 * "Ju Heon Kim" becomes "J.H. Kim" and "Fred van Keulen" becomes "F. van Keulen".
 * Korean-script names and single words stay as they are.
 */
export function abbreviate_name(full_name: string, family_names: readonly string[] = []): string {
  const parts = split_name(full_name, family_names);
  if (!parts) return full_name.trim().split(/\s+/).join(' ');
  const initials = parts.given.map(abbreviate_given_word).join('');
  return [initials, parts.family, parts.suffix].filter(Boolean).join(' ');
}

/** "123-130" gets an en dash. Article numbers and other values stay as they are. */
export function format_pages(pages: string): string {
  return pages.replace(PAGE_RANGE_PATTERN, '$1\u2013$2');
}

function build_author_pieces(data: PublicationData, authors: readonly AuthorLink[]): CitationPiece[] {
  const corresponding = new Set(data.corresponding.map(normalize_name));
  const equal = new Set(data.equal.map(normalize_name));
  return authors.flatMap(({ name, member_id }): CitationPiece[] => {
    const key = normalize_name(name);
    const marks = `${equal.has(key) ? EQUAL_MARK : ''}${corresponding.has(key) ? CORRESPONDING_MARK : ''}`;
    return [
      { kind: 'author', text: abbreviate_name(name, data.family_names), marks, member_id },
      { kind: 'text', text: ', ' },
    ];
  });
}

function clean_title(title: string): string {
  return title.trim().replace(/\.$/, '');
}

function build_doi_pieces(data: PublicationData): CitationPiece[] {
  if (!data.doi) return [];
  const href = build_doi_link(data.doi);
  return [{ kind: 'text', text: ' ' }, { kind: 'link', text: href, href }];
}

/** Authors, title, abbreviated journal volume (year) pages. DOI */
function build_journal_citation(data: PublicationData, authors: readonly AuthorLink[]): CitationPiece[] {
  const source = [data.venue_abbr ?? data.venue, data.volume, `(${data.year})`, data.pages && format_pages(data.pages)]
    .filter((part) => part !== undefined)
    .join(' ');
  return [
    ...build_author_pieces(data, authors),
    { kind: 'text', text: `${clean_title(data.title)}, ${source}.` },
    ...build_doi_pieces(data),
  ];
}

/** Authors, title, in: conference, place, year. DOI. A Korean conference name goes without "in:". */
function build_conference_citation(data: PublicationData, authors: readonly AuthorLink[]): CitationPiece[] {
  const venue = contains_hangul(data.venue) ? data.venue : `in: ${data.venue}`;
  const source = [venue, data.location, String(data.year)].filter((part) => part !== undefined).join(', ');
  return [
    ...build_author_pieces(data, authors),
    { kind: 'text', text: `${clean_title(data.title)}, ${source}.` },
    ...build_doi_pieces(data),
  ];
}

export function build_citation(data: PublicationData, authors: readonly AuthorLink[]): CitationPiece[] {
  return data.type === 'journal' ? build_journal_citation(data, authors) : build_conference_citation(data, authors);
}

/** The same reference as plain text, for tests, titles and descriptions. */
export function format_citation_text(pieces: readonly CitationPiece[]): string {
  return pieces.map((piece) => (piece.kind === 'author' ? piece.text + piece.marks : piece.text)).join('');
}
