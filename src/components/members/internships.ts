/**
 * Internship dates and topics. A member who stayed as a graduate student has
 * them in the "internship" list, a former intern on the member itself.
 */
import { list_former_interns } from '../../lib/member_sections.ts';
import type { MemberData } from '../../schemas/members.ts';
import { sort_newest_end_first } from './member_groups.ts';
import { describe_period, keep_on_one_line } from './member_labels.ts';

type Internship = Pick<MemberData, 'start' | 'end' | 'topics'>;

function list_internships(data: MemberData): Internship[] {
  return data.internship.length > 0 ? data.internship : [data];
}

function find_last_end(data: MemberData): string | undefined {
  return list_internships(data)
    .map(({ end }) => end ?? '')
    .sort()
    .at(-1);
}

/** Former interns, including current graduate students, last internship first. */
export function list_interns_newest_first<Item extends { data: MemberData }>(members: readonly Item[]): Item[] {
  return sort_newest_end_first(list_former_interns(members), ({ data }) => find_last_end(data));
}

/** "Jan 2021 to Feb 2021, Mar 2022 to Feb 2023". Lines break between two periods only. */
export function describe_internship_periods(data: MemberData): string {
  return list_internships(data)
    .map(describe_period)
    .filter((period) => period !== undefined)
    .map(keep_on_one_line)
    .join(', ');
}

/** Topics of all internships of one person. */
export function list_internship_topics(data: MemberData): string[] {
  return list_internships(data).flatMap(({ topics }) => topics);
}
