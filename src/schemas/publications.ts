import { z } from 'zod';
import { has_family_name } from '../lib/citation.ts';
import { normalize_name } from '../lib/names.ts';
import {
  clean_yaml_value,
  content_id,
  date_or_range,
  figure_source,
  link_list,
  text,
  text_or_number,
} from './common.ts';

export const PUBLICATION_TYPES = ['journal', 'conference'] as const;
export const PUBLICATION_SCOPES = ['international', 'domestic'] as const;
/** Extra numberings of the original site. Titles are in src/lib/publications.ts. */
export const NUMBER_SET_IDS = ['before-unist'] as const;
export const PRESENTATION_KINDS = ['oral', 'poster', 'invited'] as const;

const FIRST_YEAR = 1990;
const LAST_YEAR = 2100;
const DOI_PATTERN = /^10\.\d{4,9}\/\S+$/;
const DOI_PREFIX_PATTERN = /^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i;
const CONFERENCE_ONLY_FIELDS = ['location', 'date', 'presentation'] as const;
const AUTHOR_SUBSET_FIELDS = ['corresponding', 'equal', 'not_member'] as const;

const author_name = text.refine(
  (value) => !/[,*\u2020\d]/.test(value),
  '저자는 이름만 적습니다. 쉼표, 숫자, *, \u2020 는 쓰지 않고 corresponding 과 equal 항목에 표시합니다.',
);

const doi = z
  .string()
  .trim()
  .transform((value) => value.replace(DOI_PREFIX_PATTERN, ''))
  .refine((value) => DOI_PATTERN.test(value), 'DOI 는 10.1016/j.cma.2026.118000 형식으로 적습니다.');

const publication_fields = z.strictObject({
  type: z.enum(PUBLICATION_TYPES),
  scope: z.enum(PUBLICATION_SCOPES),
  /**
   * Number shown in the list. Students leave it out and get the next one.
   * "none" keeps an entry that had no number on the original site unnumbered.
   */
  number: z.union([z.number().int().positive(), z.literal('none')]).optional(),
  /** Separate numbering that the entry belongs to. Left out for the main one. */
  number_set: z.enum(NUMBER_SET_IDS).optional(),
  title: text,
  authors: z.array(author_name).min(1),
  /** Family names of two or more words, such as "Latifi Rostami". Left out, the last word is the family name. */
  family_names: z.array(author_name).default([]),
  corresponding: z.array(author_name).default([]),
  equal: z.array(author_name).default([]),
  not_member: z.array(author_name).default([]),
  venue: text,
  venue_abbr: text.optional(),
  year: z.number().int().min(FIRST_YEAR).max(LAST_YEAR),
  volume: text_or_number.optional(),
  pages: text_or_number.optional(),
  doi: doi.optional(),
  links: link_list,
  summary: text.optional(),
  abstract: text.optional(),
  abstract_source: text.optional(),
  figure_alt: text.optional(),
  figure_source: figure_source.optional(),
  figure_credit: text.optional(),
  topics: z.array(content_id).default([]),
  location: text.optional(),
  date: date_or_range.optional(),
  presentation: z.enum(PRESENTATION_KINDS).optional(),
  award: text.optional(),
});

type PublicationFields = z.output<typeof publication_fields>;

function check_author_subsets(data: PublicationFields, context: z.RefinementCtx): void {
  const authors = new Set(data.authors.map(normalize_name));
  for (const field of AUTHOR_SUBSET_FIELDS) {
    data[field].forEach((name, position) => {
      if (!authors.has(normalize_name(name))) {
        context.addIssue({
          code: 'custom',
          path: [field, position],
          message: `"${name}" 이 authors 에 없습니다. authors 에 적은 이름과 같게 적습니다.`,
        });
      }
    });
  }
}

function check_family_names(data: PublicationFields, context: z.RefinementCtx): void {
  data.family_names.forEach((family_name, position) => {
    if (data.authors.some((name) => has_family_name(name, family_name))) return;
    context.addIssue({
      code: 'custom',
      path: ['family_names', position],
      message: `"${family_name}" (으)로 끝나는 이름이 authors 에 없습니다. authors 에 적은 이름의 끝부분 (성) 과 같게 적습니다.`,
    });
  });
}

function check_repeated_authors(data: PublicationFields, context: z.RefinementCtx): void {
  const seen = new Set<string>();
  data.authors.forEach((name, position) => {
    const key = normalize_name(name);
    if (seen.has(key)) {
      context.addIssue({ code: 'custom', path: ['authors', position], message: `저자 "${name}" 이 두 번 있습니다.` });
    }
    seen.add(key);
  });
}

function check_conference_fields(data: PublicationFields, context: z.RefinementCtx): void {
  if (data.type === 'conference') return;
  for (const field of CONFERENCE_ONLY_FIELDS) {
    if (data[field] !== undefined) {
      context.addIssue({ code: 'custom', path: [field], message: `${field} 는 type: conference 일 때만 씁니다.` });
    }
  }
}

/** Automatic numbers continue the main numbering only. */
function check_number_set(data: PublicationFields, context: z.RefinementCtx): void {
  if (data.number_set !== undefined && data.number === undefined) {
    context.addIssue({
      code: 'custom',
      path: ['number'],
      message: 'number_set 을 적으면 number 도 적습니다. 원본에 번호가 없으면 none 을 적습니다.',
    });
  }
}

export const publication_schema = z.preprocess(
  clean_yaml_value,
  publication_fields
    .superRefine(check_author_subsets)
    .superRefine(check_family_names)
    .superRefine(check_repeated_authors)
    .superRefine(check_conference_fields)
    .superRefine(check_number_set),
);

export type PublicationData = PublicationFields;
export type PublicationType = (typeof PUBLICATION_TYPES)[number];
export type NumberSetId = (typeof NUMBER_SET_IDS)[number];
export type PublicationScope = (typeof PUBLICATION_SCOPES)[number];
