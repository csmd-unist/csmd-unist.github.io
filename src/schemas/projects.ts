import { z } from 'zod';
import { clean_yaml_value, display_order, link_list, partial_date, rich_text, text } from './common.ts';

export const PROJECT_STATUSES = ['ongoing', 'finished'] as const;

export const project_schema = z.preprocess(
  clean_yaml_value,
  z.strictObject({
    title: text,
    title_ko: text.optional(),
    status: z.enum(PROJECT_STATUSES),
    sponsor: text.optional(),
    /** Funding program, and the institution that leads the project. */
    program: text.optional(),
    host: text.optional(),
    /** Role of the lab, such as principal investigator or participant. */
    role: text.optional(),
    start: partial_date.optional(),
    end: partial_date.optional(),
    order: display_order,
    body: rich_text.optional(),
    links: link_list,
  }),
);

export type ProjectData = z.output<typeof project_schema>;
