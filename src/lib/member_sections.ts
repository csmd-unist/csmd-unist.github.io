import { MEMBER_SECTIONS } from './navigation.ts';
import type { MemberData, MemberRole } from '../schemas/members.ts';

type NamedMember = Pick<MemberData, 'name_en' | 'name_ko'> & Partial<Pick<MemberData, 'program'>>;

/** English name, or the Korean one for undergraduate interns and when there is no English name. */
export function get_display_name(data: NamedMember): string {
  if (data.program === 'undergraduate' && data.name_ko) return data.name_ko;
  return data.name_en ?? data.name_ko ?? '';
}

export type MemberSectionId = (typeof MEMBER_SECTIONS)[number]['id'];

const SECTION_BY_ROLE: Record<MemberRole, MemberSectionId> = {
  professor: 'professor',
  postdoc: 'postdoc',
  student: 'students',
  intern: 'students',
  alumni: 'alumni',
};

/** Members of one section of /members/, in the order they were given. */
export function list_section_members<Item extends { data: { role: MemberRole } }>(
  members: readonly Item[],
  section_id: MemberSectionId,
): Item[] {
  return members.filter(({ data }) => SECTION_BY_ROLE[data.role] === section_id);
}

/**
 * Everyone who finished an undergraduate internship. This includes current
 * graduate students, who stay in the students section as well.
 */
export function list_former_interns<Item extends { data: Pick<MemberData, 'role' | 'program' | 'internship'> }>(
  members: readonly Item[],
): Item[] {
  return members.filter(
    ({ data }) => data.internship.length > 0 || (data.role === 'alumni' && data.program === 'undergraduate'),
  );
}
