import { z } from 'zod';
import { clean_yaml_value, content_image, link_list, partial_date, published_email, rich_text, safe_link, text } from './common.ts';

const home_page = z.strictObject({
  kind: z.literal('home'),
  /** The single sentence under the lab name. */
  tagline: text,
  image: content_image.optional(),
  intro: rich_text.optional(),
  intro_ko: rich_text.optional(),
});

const research_page = z.strictObject({
  kind: z.literal('research'),
  body: rich_text,
  images: z.array(content_image).default([]),
});

const open_position = z.strictObject({
  title: text,
  title_ko: text.optional(),
  date: partial_date.optional(),
  is_open: z.boolean().default(true),
  body: rich_text.optional(),
  body_ko: rich_text.optional(),
  links: link_list,
});

const opening_page = z.strictObject({
  kind: z.literal('opening'),
  body: rich_text.optional(),
  body_ko: rich_text.optional(),
  how_to_apply: rich_text.optional(),
  how_to_apply_ko: rich_text.optional(),
  positions: z.array(open_position).default([]),
});

const contact_page = z.strictObject({
  kind: z.literal('contact'),
  address: z.array(text).min(1),
  address_ko: z.array(text).default([]),
  office: text.optional(),
  laboratory: text.optional(),
  email: published_email.optional(),
  map_url: safe_link.optional(),
  directions: rich_text.optional(),
});

/** One file per page: home.yaml, research.yaml, opening.yaml, contact.yaml. */
export const page_schema = z.preprocess(
  clean_yaml_value,
  z.discriminatedUnion('kind', [home_page, research_page, opening_page, contact_page]),
);

export type PageData = z.output<typeof page_schema>;
export type PageKind = PageData['kind'];
export type PageDataOf<Kind extends PageKind> = Extract<PageData, { kind: Kind }>;
