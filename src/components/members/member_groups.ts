/** Splits the members into the groups shown on /members/. No Astro imports. */
import { list_section_members } from '../../lib/member_sections.ts';
import type { MemberData } from '../../schemas/members.ts';

interface MemberRecord {
  id: string;
  data: MemberData;
}

export interface MemberGroup<Item> {
  /** Also the element id of the group. */
  id: string;
  title: string;
  members: Item[];
}

const STUDENT_GROUPS = [
  { id: 'students-phd', title: 'Ph.D. program' },
  { id: 'students-combined', title: 'Integrated Ph.D. program' },
  { id: 'students-ms', title: 'M.S. program' },
  { id: 'students-other', title: 'Graduate students' },
  { id: 'students-co-advised', title: 'Co-advised students' },
  { id: 'students-interns', title: 'Undergraduate interns' },
] as const;

type StudentGroupId = (typeof STUDENT_GROUPS)[number]['id'];

const POSTDOC_TITLE_PATTERN = /post-?\s?doc/i;
const OWN_INSTITUTION_PATTERN = /CSMD|UNIST/i;

function get_student_group_id({ role, program, affiliation }: MemberData): StudentGroupId {
  if (role === 'intern' || program === 'undergraduate') return 'students-interns';
  if (affiliation) return 'students-co-advised';
  if (program === 'phd' || program === 'combined' || program === 'ms') return `students-${program}`;
  return 'students-other';
}

/** Current students by program. Groups without members are left out. */
export function group_students<Item extends MemberRecord>(members: readonly Item[]): MemberGroup<Item>[] {
  const students = list_section_members(members, 'students');
  return STUDENT_GROUPS.map((group) => ({
    ...group,
    members: students.filter(({ data }) => get_student_group_id(data) === group.id),
  })).filter((group) => group.members.length > 0);
}

/** Post-doctoral stay in this lab that a former student recorded under "employment". */
function find_postdoc_employment(data: MemberData): MemberData['employment'][number] | undefined {
  return data.employment.find(
    ({ title, institution }) =>
      POSTDOC_TITLE_PATTERN.test(title) && (institution === undefined || OWN_INSTITUTION_PATTERN.test(institution)),
  );
}

/** Members without an end date come last. */
export function sort_newest_end_first<Item>(
  members: readonly Item[],
  get_end: (item: Item) => string | undefined,
): Item[] {
  return members.toSorted((left, right) => (get_end(right) ?? '').localeCompare(get_end(left) ?? ''));
}

/** Alumni who were graduate students. Co-advised students without a program are listed here too. */
export function list_former_students<Item extends MemberRecord>(members: readonly Item[]): Item[] {
  const former_students = list_section_members(members, 'alumni').filter(
    ({ data }) => data.program !== 'undergraduate' && data.program !== 'postdoc',
  );
  return sort_newest_end_first(former_students, ({ data }) => data.end);
}

/** The period under "employment" is free text, so only its last year is compared. */
function find_postdoc_end_year(data: MemberData): string | undefined {
  const period = data.program === 'postdoc' ? data.end : find_postdoc_employment(data)?.period;
  return period?.match(/\d{4}/g)?.at(-1);
}

/** Former post-docs, including graduates of this lab who stayed as a post-doc. */
export function list_former_postdocs<Item extends MemberRecord>(members: readonly Item[]): Item[] {
  const postdocs = list_section_members(members, 'alumni').filter(
    ({ data }) => data.program === 'postdoc' || find_postdoc_employment(data) !== undefined,
  );
  return sort_newest_end_first(postdocs, ({ data }) => find_postdoc_end_year(data));
}

/** Period text of a graduate's post-doctoral stay, as written in the file. */
export function find_postdoc_period_text(data: MemberData): string | undefined {
  return data.program === 'postdoc' ? undefined : find_postdoc_employment(data)?.period;
}
