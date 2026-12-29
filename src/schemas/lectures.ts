import { z } from 'zod';
import { clean_yaml_value, display_order, link_list, rich_text, text, text_or_number } from './common.ts';

export const LECTURE_LEVELS = ['undergraduate', 'graduate'] as const;

export const lecture_schema = z.preprocess(
  clean_yaml_value,
  z.strictObject({
    title: text,
    title_ko: text.optional(),
    code: text_or_number.optional(),
    /** Heading under which the entry is listed, such as "UNIST". */
    group: text.optional(),
    levels: z.array(z.enum(LECTURE_LEVELS)).default([]),
    /** Role when it was not the main lecturer, such as "Guest lecturer". */
    role: text.optional(),
    /** Semesters as written on the original page, such as 2026A or 2024F. */
    semesters: z.array(text_or_number).default([]),
    order: display_order,
    body: rich_text.optional(),
    links: link_list,
  }),
);

export type LectureData = z.output<typeof lecture_schema>;
