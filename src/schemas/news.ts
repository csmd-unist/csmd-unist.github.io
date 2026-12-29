import { z } from 'zod';
import { clean_yaml_value, content_id, content_image, link_list, partial_date, rich_text, text } from './common.ts';

/** Kinds of news, in the order of the filter. */
export const NEWS_CATEGORIES = ['conference', 'award', 'seminar', 'people', 'lab-life'] as const;

export const news_schema = z.preprocess(
  clean_yaml_value,
  z.strictObject({
    title: text,
    date: partial_date,
    categories: z.array(z.enum(NEWS_CATEGORIES)).min(1),
    /** Ids of the members the post is about. It then appears on their pages. */
    members: z.array(content_id).default([]),
    body: rich_text.optional(),
    images: z.array(content_image).default([]),
    links: link_list,
  }),
);

export type NewsCategory = (typeof NEWS_CATEGORIES)[number];
export type NewsData = z.output<typeof news_schema>;
