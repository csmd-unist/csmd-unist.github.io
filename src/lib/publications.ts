/** Numbering, ordering and grouping of publications. No Astro imports. */
import type { NumberSetId, PublicationData, PublicationScope, PublicationType } from '../schemas/publications.ts';

export interface PublicationRecord {
  id: string;
  data: PublicationData;
}

export interface PublicationGroup {
  /** Also the element id of the section on /publications/. */
  id: string;
  title: string;
  type: PublicationType;
  scope: PublicationScope;
}

/** Order of the original menu. */
export const PUBLICATION_GROUPS = [
  { id: 'international-journals', title: 'International Journals', type: 'journal', scope: 'international' },
  { id: 'international-conferences', title: 'International Conferences', type: 'conference', scope: 'international' },
  { id: 'domestic-journals', title: 'Domestic Journals', type: 'journal', scope: 'domestic' },
  { id: 'domestic-conferences', title: 'Domestic Conferences', type: 'conference', scope: 'domestic' },
] as const satisfies readonly PublicationGroup[];

export interface NumberSet {
  id: NumberSetId;
  /** Heading of the original page above these entries. */
  title: string;
}

/** Extra numberings, in display order after the main one. */
export const NUMBER_SETS: readonly NumberSet[] = [{ id: 'before-unist', title: 'Before UNIST' }];

export function belongs_to_group(data: PublicationData, group: PublicationGroup): boolean {
  return data.type === group.type && data.scope === group.scope;
}

function compare_oldest_first(left: PublicationRecord, right: PublicationRecord): number {
  return (
    left.data.year - right.data.year ||
    (left.data.date ?? '').localeCompare(right.data.date ?? '') ||
    left.id.localeCompare(right.id)
  );
}

/**
 * Splits the entries of one group by numbering: the main one first with a null
 * "set", then the extra ones. Empty parts are left out, the order is kept.
 */
export function split_by_number_set<Item extends { data: PublicationData }>(
  items: readonly Item[],
): { set: NumberSet | null; items: Item[] }[] {
  return [null, ...NUMBER_SETS]
    .map((set) => ({ set, items: items.filter(({ data }) => data.number_set === set?.id) }))
    .filter((part) => part.items.length > 0);
}

/** Numbers used twice within one numbering of one group. */
export function find_duplicate_numbers(records: readonly PublicationRecord[]): { number: number; ids: string[] }[] {
  return PUBLICATION_GROUPS.flatMap((group) => {
    const members = records.filter(({ data }) => belongs_to_group(data, group));
    return split_by_number_set(members).flatMap(({ items }) => {
      const ids_by_number = new Map<number, string[]>();
      for (const { id, data } of items) {
        if (typeof data.number !== 'number') continue;
        ids_by_number.set(data.number, [...(ids_by_number.get(data.number) ?? []), id]);
      }
      return [...ids_by_number].filter(([, ids]) => ids.length > 1).map(([number, ids]) => ({ number, ids }));
    });
  });
}

/**
 * Number of every publication, counted separately in each group. An explicit
 * number is kept, "none" gives null, and the rest continue after the largest
 * explicit number of the main numbering, oldest first.
 */
export function assign_numbers(records: readonly PublicationRecord[]): Map<string, number | null> {
  const numbers = new Map<string, number | null>();
  for (const group of PUBLICATION_GROUPS) {
    const members = records.filter(({ data }) => belongs_to_group(data, group));
    let last_number = 0;
    for (const { id, data } of members) {
      if (typeof data.number === 'number') {
        numbers.set(id, data.number);
        if (data.number_set === undefined) last_number = Math.max(last_number, data.number);
      } else if (data.number === 'none') {
        numbers.set(id, null);
      }
    }
    for (const { id } of members.filter(({ data }) => data.number === undefined).sort(compare_oldest_first)) {
      last_number += 1;
      numbers.set(id, last_number);
    }
  }
  return numbers;
}

/** Newest year first, then the largest number. Unnumbered entries close their year. */
export function compare_newest_first(
  left: PublicationRecord & { number: number | null },
  right: PublicationRecord & { number: number | null },
): number {
  return right.data.year - left.data.year || (right.number ?? 0) - (left.number ?? 0) || left.id.localeCompare(right.id);
}
