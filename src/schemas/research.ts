import { z } from 'zod';
import { clean_yaml_value, content_image, display_order, link_list, rich_text, text } from './common.ts';

/** One research topic. The file name is the topic id used in publication files. */
export const research_schema = z.preprocess(
  clean_yaml_value,
  z.strictObject({
    title: text,
    order: display_order,
    /** Shown on the home page when true. The home page shows three topics. */
    featured: z.boolean().default(false),
    summary: text.optional(),
    body: rich_text.optional(),
    images: z.array(content_image).default([]),
    links: link_list,
  }),
);

export type ResearchData = z.output<typeof research_schema>;
