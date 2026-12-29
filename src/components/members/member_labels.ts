/** Short texts about a member. No Astro imports. */
import { format_partial_date, get_year } from '../../lib/dates.ts';
import { get_display_name } from '../../lib/member_sections.ts';
import { contains_hangul } from '../../lib/names.ts';
import type { MemberData, MemberProgram, MemberRole } from '../../schemas/members.ts';

export interface StayPeriod {
  start?: string | undefined;
  end?: string | undefined;
}

const PROGRAM_LABELS: Record<MemberProgram, string> = {
  postdoc: 'Post-doctoral researcher',
  phd: 'Ph.D. program',
  combined: 'Integrated Ph.D. program',
  ms: 'M.S. program',
  undergraduate: 'Undergraduate intern',
};

const ROLE_LABELS: Record<MemberRole, string> = {
  professor: 'Professor',
  postdoc: PROGRAM_LABELS.postdoc,
  student: 'Student',
  intern: PROGRAM_LABELS.undergraduate,
  alumni: 'Alumni',
};

const DEGREE_LABELS: Partial<Record<MemberProgram, string>> = {
  phd: 'Ph.D.',
  combined: 'Ph.D.',
  ms: 'M.S.',
};

const NO_BREAK_SPACE = '\u00a0';

/** Same text with spaces that never break a line. */
export function keep_on_one_line(text: string): string {
  return text.replaceAll(' ', NO_BREAK_SPACE);
}

/** Value of the lang attribute for text that may be Korean. */
export function get_text_lang(value: string): 'ko' | undefined {
  return contains_hangul(value) ? 'ko' : undefined;
}

type NamedMember = Parameters<typeof get_display_name>[0];

/** Korean name to show next to the English one. */
export function get_second_name(data: NamedMember): string | undefined {
  return get_display_name(data) === data.name_ko ? undefined : data.name_ko;
}

/** "Ju Heon Kim" gives "JK". A Korean name gives its first syllable. */
export function get_initials(data: NamedMember): string {
  const name = get_display_name(data);
  const words = name.split(/\s+/).filter(Boolean);
  const chosen = contains_hangul(name) || words.length < 2 ? words.slice(0, 1) : [words[0], words.at(-1)];
  return chosen.map((word) => [...(word ?? '')][0]?.toUpperCase() ?? '').join('');
}

/** "Mar 2020 to Feb 2026", "Since Mar 2020", or nothing when no date is known. */
export function describe_period({ start, end }: StayPeriod): string | undefined {
  if (start && end) {
    return start === end ? format_partial_date(start) : `${format_partial_date(start)} to ${format_partial_date(end)}`;
  }
  if (start) return `Since ${format_partial_date(start)}`;
  return end ? `Until ${format_partial_date(end)}` : undefined;
}

/** Degree of a graduate. Without an end date only the program is certain. */
export function describe_degree({ program, end }: Pick<MemberData, 'program' | 'end'>): string | undefined {
  if (!program) return undefined;
  return (end ? DEGREE_LABELS[program] : undefined) ?? PROGRAM_LABELS[program];
}

/** Degree column of the alumni table, which also marks co-advised students. */
export function describe_degree_and_advising(data: MemberData): string | undefined {
  const parts = [describe_degree(data), data.affiliation && 'co-advised'].filter(Boolean);
  const text = parts.join(', ');
  return text ? `${text[0]?.toUpperCase()}${text.slice(1)}` : undefined;
}

export function describe_graduation_year(data: Pick<MemberData, 'start' | 'end'>): string | undefined {
  return data.end ? String(get_year(data.end)) : describe_period(data);
}

/** Position, program or degree, depending on the role. */
export function describe_status(data: MemberData): string {
  if (data.role === 'professor') return data.position ?? ROLE_LABELS.professor;
  if (data.role === 'alumni') return describe_degree(data) ?? ROLE_LABELS.alumni;
  if (data.role === 'student' && data.program) return PROGRAM_LABELS[data.program];
  return ROLE_LABELS[data.role];
}

/** "MSc (2026) - School of Mechanical Engineering, UNIST", or nothing without a degree. */
export function describe_education(entry: MemberData['education'][number]): string | undefined {
  if (!entry.degree) return undefined;
  const degree = entry.year ? `${entry.degree} (${entry.year})` : entry.degree;
  return `${degree} - ${[entry.title, entry.institution].filter(Boolean).join(', ')}`;
}

/** The result breaks between two counts, never inside one. */
function count_items(count: number, singular: string, plural: string): string {
  return keep_on_one_line(`${count} ${count === 1 ? singular : plural}`);
}

/** "3 journal papers, 1 conference paper", or nothing without publications. */
export function describe_counts(journal_count: number, conference_count: number): string | undefined {
  if (journal_count + conference_count === 0) return undefined;
  return [
    count_items(journal_count, 'journal paper', 'journal papers'),
    count_items(conference_count, 'conference paper', 'conference papers'),
  ].join(', ');
}
