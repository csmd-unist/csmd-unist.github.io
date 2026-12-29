/** Selection and labelling used by the general pages. No Astro imports, so node can test it. */
import { format_date_or_range, get_year } from '../../lib/dates.ts';
import { contains_hangul } from '../../lib/names.ts';

/** Related papers shown before the folded part of a topic. */
export const VISIBLE_PAPER_COUNT = 5;
/** A news text up to this length is printed directly instead of being folded. */
export const SHORT_TEXT_LENGTH = 210;
/** From this width-to-height ratio the home figure needs the full page width. */
export const WIDE_IMAGE_RATIO = 1.9;
const UNNAMED_GROUP = 'Other';

export interface LabeledGroup<Item> {
  label: string;
  items: Item[];
}

/** Value for the lang attribute of a text that may be Korean. */
export function get_text_lang(text: string): 'ko' | undefined {
  return contains_hangul(text) ? 'ko' : undefined;
}

/** "Multi-physics" stays on one line: a word joiner (U+2060) after the hyphen forbids the break. */
export function keep_hyphenated_words(title: string): string {
  return title.replace(/(?<=[\p{L}\p{N}])-(?=[\p{L}\p{N}])/gu, '-\u2060');
}

/** "UNIST (2019 – current)" gives the name and the parenthesis, other titles give one part. */
export function split_trailing_parenthesis(title: string): string[] {
  const match = /^(.+?)\s+(\([^()]*\))$/.exec(title);
  return match ? match.slice(1) : [title];
}

/** Groups in the order of their first item. Items without a label come last. */
export function group_by_label<Item>(
  items: readonly Item[],
  get_label: (item: Item) => string | undefined,
): LabeledGroup<Item>[] {
  const items_by_label = new Map<string, Item[]>();
  for (const item of items) {
    const label = get_label(item) ?? UNNAMED_GROUP;
    items_by_label.set(label, [...(items_by_label.get(label) ?? []), item]);
  }
  const groups = [...items_by_label].map(([label, group_items]) => ({ label, items: group_items }));
  return [
    ...groups.filter(({ label }) => label !== UNNAMED_GROUP),
    ...groups.filter(({ label }) => label === UNNAMED_GROUP),
  ];
}

/** Years with their entries, in the order of the input. */
export function group_by_year<Item extends { data: { date: string } }>(items: readonly Item[]): LabeledGroup<Item>[] {
  return group_by_label(items, ({ data }) => String(get_year(data.date)));
}

/** "Oct 2023 to Dec 2027", "From Oct 2023", "Until Dec 2027", or null without dates. */
export function format_period(start: string | undefined, end: string | undefined): string | null {
  if (start && end) return format_date_or_range(`${start}/${end}`);
  if (start) return `From ${format_date_or_range(start)}`;
  return end ? `Until ${format_date_or_range(end)}` : null;
}

type PublicationLike = { data: { type: 'journal' | 'conference' } };

export interface RelatedPublications<Item> {
  visible: Item[];
  folded: Item[];
  /** Conference presentations that are counted but not listed. */
  unlisted_count: number;
}

/** Journal papers are listed. Presentations are listed only when there is no paper. */
export function split_related_publications<Item extends PublicationLike>(
  publications: readonly Item[],
): RelatedPublications<Item> {
  const journals = publications.filter(({ data }) => data.type === 'journal');
  const listed = journals.length > 0 ? journals : publications;
  return {
    visible: listed.slice(0, VISIBLE_PAPER_COUNT),
    folded: listed.slice(VISIBLE_PAPER_COUNT),
    unlisted_count: publications.length - listed.length,
  };
}

export function is_short_text(source: string): boolean {
  return source.trim().length <= SHORT_TEXT_LENGTH;
}

/** "1 paper", "3 papers". */
export function format_count(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
