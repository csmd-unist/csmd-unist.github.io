/** Structure of the publication page: groups, numberings and years. No Astro imports. */
import { PUBLICATION_GROUPS, belongs_to_group, split_by_number_set } from '../../lib/publications.ts';
import type { NumberSet, PublicationGroup } from '../../lib/publications.ts';
import type { PublicationData } from '../../schemas/publications.ts';

interface ListItem {
  data: PublicationData;
}

export interface YearBlock<Item> {
  year: number;
  items: Item[];
}

export interface NumberedPart<Item> {
  set: NumberSet | null;
  years: YearBlock<Item>[];
}

export interface PublicationSection<Item> {
  group: PublicationGroup;
  count: number;
  parts: NumberedPart<Item>[];
}

/** One block per year in the order of the items. */
export function group_by_year<Item extends ListItem>(items: readonly Item[]): YearBlock<Item>[] {
  const blocks = new Map<number, Item[]>();
  for (const item of items) blocks.set(item.data.year, [...(blocks.get(item.data.year) ?? []), item]);
  return [...blocks].map(([year, year_items]) => ({ year, items: year_items }));
}

/** All four groups, also empty ones, because the menu links to them. */
export function build_sections<Item extends ListItem>(items: readonly Item[]): PublicationSection<Item>[] {
  return PUBLICATION_GROUPS.map((group) => {
    const own = items.filter(({ data }) => belongs_to_group(data, group));
    const parts = split_by_number_set(own).map((part) => ({ set: part.set, years: group_by_year(part.items) }));
    return { group, count: own.length, parts };
  });
}

export function list_years(items: readonly ListItem[]): number[] {
  return [...new Set(items.map(({ data }) => data.year))].sort((left, right) => right - left);
}

/** Only an abstract or a figure makes an entry expandable. */
export function is_expandable(data: PublicationData, has_figure: boolean): boolean {
  return has_figure || data.abstract !== undefined;
}

const PRESENTATION_LABELS = { oral: null, poster: 'Poster', invited: 'Invited talk' } as const;

/** Short remarks below the reference. A plain oral talk needs none. */
export function list_remarks(data: PublicationData): string[] {
  const presentation = data.presentation ? PRESENTATION_LABELS[data.presentation] : null;
  return [presentation, data.award].filter((remark): remark is string => Boolean(remark));
}

