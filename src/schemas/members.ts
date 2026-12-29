import { z } from 'zod';
import { clean_yaml_value, content_id, image_file, link_list, partial_date, published_email, rich_text, text } from './common.ts';

export const MEMBER_ROLES = ['professor', 'postdoc', 'student', 'intern', 'alumni'] as const;
export const MEMBER_PROGRAMS = ['postdoc', 'phd', 'combined', 'ms', 'undergraduate'] as const;

const person_name = text.refine(
  (value) => !/[,*\u2020\d]/.test(value),
  '이름에 쉼표, 숫자, *, \u2020 를 넣지 않습니다. 예: Gildong Hong',
);

const history_entry = z.strictObject({
  period: text.optional(),
  title: text,
  institution: text.optional(),
  detail: text.optional(),
});

/** Printed as "MSc (2026) - title, institution" when there is a degree. */
const education_entry = history_entry.extend({
  degree: text.optional(),
  year: z.number().int().optional(),
});

/** One undergraduate internship of a person who later became a graduate student. */
const internship = z.strictObject({
  start: partial_date.optional(),
  end: partial_date.optional(),
  topics: z.array(text).default([]),
});

/** There is deliberately no field for a phone number or a birth date. */
const member_fields = z.strictObject({
  id: content_id,
  /** Some former interns have only a Korean name on the original site. */
  name_en: person_name.optional(),
  name_ko: person_name.optional(),
  aliases: z.array(person_name).default([]),
  /** Own names that must not link papers, because another member has the same name. */
  unlinked_names: z.array(person_name).default([]),
  role: z.enum(MEMBER_ROLES),
  program: z.enum(MEMBER_PROGRAMS).optional(),
  start: partial_date.optional(),
  end: partial_date.optional(),
  topics: z.array(text).default([]),
  education: z.array(education_entry).default([]),
  email: published_email.optional(),
  photo: image_file.optional(),
  links: link_list,
  current: text.optional(),
  thesis: text.optional(),
  /** Home institution or primary adviser of a co-advised student, or the professor's department. */
  affiliation: text.optional(),
  internship: z.array(internship).default([]),
  // Used by the professor's introduction only.
  position: text.optional(),
  bio: rich_text.optional(),
  employment: z.array(history_entry).default([]),
  service: z.array(text).default([]),
});

export const member_schema = z.preprocess(
  clean_yaml_value,
  member_fields.refine((data) => data.name_en !== undefined || data.name_ko !== undefined, {
    path: ['name_en'],
    message: 'name_en 과 name_ko 중 하나는 적습니다.',
  }),
);

export type MemberData = z.output<typeof member_schema>;
export type MemberRole = (typeof MEMBER_ROLES)[number];
export type MemberProgram = (typeof MEMBER_PROGRAMS)[number];
