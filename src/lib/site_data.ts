/**
 * Content joined for the pages: authors linked to members, numbers, references.
 * Astro only. Components should use these functions instead of getCollection.
 */
import type { ImageMetadata } from 'astro';
import { getCollection } from 'astro:content';
import { build_citation, type CitationPiece } from './citation.ts';
import { find_image_by_id, get_content_image } from './content_images.ts';
import { compare_dates_descending } from './dates.ts';
import { build_member_index, link_authors, type AuthorLink, type NameWarning } from './member_links.ts';
import { get_display_name } from './member_sections.ts';
import { find_private_image_url, read_private_email } from './private_media.ts';
import { assign_numbers, compare_newest_first, find_duplicate_numbers } from './publications.ts';
import type { EquipmentData } from '../schemas/equipments.ts';
import type { LectureData } from '../schemas/lectures.ts';
import type { MemberData } from '../schemas/members.ts';
import type { NewsData } from '../schemas/news.ts';
import type { PageDataOf, PageKind } from '../schemas/pages.ts';
import type { ProjectData } from '../schemas/projects.ts';
import type { PublicationData } from '../schemas/publications.ts';
import type { ResearchData } from '../schemas/research.ts';

export interface Entry<Data> {
  id: string;
  data: Data;
}

export interface Publication extends Entry<PublicationData> {
  /** Number in its group. Null for an entry that has none on the original site. */
  number: number | null;
  authors: AuthorLink[];
  citation: CitationPiece[];
  figure: ImageMetadata | null;
  name_warnings: NameWarning[];
}

export interface Member extends Entry<MemberData> {
  /** Null for alumni and for members without an email that may be shown. */
  email: string | null;
  photo: MemberPhoto | null;
  publications: Publication[];
  /** News that names the member under "members", newest first. */
  news: Entry<NewsData>[];
  journal_count: number;
  conference_count: number;
}

/** A committed photo goes through <Image>, a local-only one through <img>. */
export type MemberPhoto = { kind: 'committed'; image: ImageMetadata } | { kind: 'local'; url: string };

async function load_member_entries(): Promise<Entry<MemberData>[]> {
  const entries = await getCollection('members');
  for (const { id, data } of entries) {
    if (id !== data.id) {
      throw new Error(`content/members/${id}.yaml 의 id 가 "${data.id}" 입니다. 파일 이름과 같게 적습니다.`);
    }
  }
  return entries;
}

function assert_unique_numbers(entries: Entry<PublicationData>[]): void {
  const duplicates = find_duplicate_numbers(entries);
  if (duplicates.length === 0) return;
  const lines = duplicates.map(({ number, ids }) => `  ${number}: ${ids.join(', ')}`);
  throw new Error(`논문 번호가 겹칩니다. content/publications 의 number 를 고칩니다.\n${lines.join('\n')}`);
}

async function load_publications(): Promise<Publication[]> {
  const [members, entries] = await Promise.all([load_member_entries(), getCollection('publications')]);
  assert_unique_numbers(entries);
  const index = build_member_index(members.map(({ data }) => data));
  const numbers = assign_numbers(entries);
  return entries
    .map(({ id, data }): Publication => {
      const { authors, warnings } = link_authors(data, index);
      return {
        id,
        data,
        number: numbers.get(id) ?? null,
        authors,
        citation: build_citation(data, authors),
        figure: find_image_by_id('publications', id),
        name_warnings: warnings,
      };
    })
    .sort(compare_newest_first);
}

/** All publications, newest first. */
export async function get_publications(): Promise<Publication[]> {
  return load_publications();
}

function find_member_photo(id: string, data: MemberData): MemberPhoto | null {
  if (data.photo) return { kind: 'committed', image: get_content_image('members', data.photo) };
  const url = find_private_image_url('members', id);
  return url ? { kind: 'local', url } : null;
}

function find_member_email(id: string, data: MemberData): string | null {
  if (data.role === 'alumni') return null;
  return data.email ?? read_private_email('members', id);
}

function is_author(publication: Publication, member_id: string): boolean {
  return publication.authors.some((author) => author.member_id === member_id);
}

/** All members with their publications, ordered by start date, then by name. */
export async function get_members(): Promise<Member[]> {
  const [entries, publications, news] = await Promise.all([load_member_entries(), load_publications(), get_news()]);
  return entries
    .map(({ id, data }): Member => {
      const own = publications.filter((publication) => is_author(publication, id));
      return {
        id,
        data,
        email: find_member_email(id, data),
        photo: find_member_photo(id, data),
        publications: own,
        news: news.filter((item) => item.data.members.includes(id)),
        journal_count: own.filter((item) => item.data.type === 'journal').length,
        conference_count: own.filter((item) => item.data.type === 'conference').length,
      };
    })
    .sort(
      (left, right) =>
        (left.data.start ?? '9999').localeCompare(right.data.start ?? '9999') ||
        get_display_name(left.data).localeCompare(get_display_name(right.data)),
    );
}

/** Publications whose "topics" contain the id of a research topic. */
export async function get_publications_by_topic(topic_id: string): Promise<Publication[]> {
  return (await load_publications()).filter(({ data }) => data.topics.includes(topic_id));
}

/** News, newest first. */
export async function get_news(): Promise<Entry<NewsData>[]> {
  const entries = await getCollection('news');
  return entries.sort(
    (left, right) => compare_dates_descending(left.data.date, right.data.date) || left.id.localeCompare(right.id),
  );
}

function sort_by_order<Data extends { order: number }>(entries: Entry<Data>[]): Entry<Data>[] {
  return entries.sort((left, right) => left.data.order - right.data.order || left.id.localeCompare(right.id));
}

export async function get_research_topics(): Promise<Entry<ResearchData>[]> {
  return sort_by_order(await getCollection('research'));
}

export async function get_projects(): Promise<Entry<ProjectData>[]> {
  return sort_by_order(await getCollection('projects'));
}

export async function get_lectures(): Promise<Entry<LectureData>[]> {
  return sort_by_order(await getCollection('lectures'));
}

export async function get_equipments(): Promise<Entry<EquipmentData>[]> {
  return sort_by_order(await getCollection('equipments'));
}

/** Content of a page by its "kind", or null when there is no such file. */
export async function get_page<Kind extends PageKind>(kind: Kind): Promise<PageDataOf<Kind> | null> {
  const entries = (await getCollection('pages')).filter(({ data }) => data.kind === kind);
  if (entries.length > 1) {
    throw new Error(`kind: ${kind} 인 파일이 둘 이상입니다: ${entries.map(({ id }) => id).join(', ')}`);
  }
  const entry = entries[0];
  return entry ? (entry.data as PageDataOf<Kind>) : null;
}

/** Contact email from the page file, or from the local-only folder. */
export async function get_contact_email(): Promise<string | null> {
  const contact = await get_page('contact');
  return contact?.email ?? read_private_email('pages', 'contact');
}
