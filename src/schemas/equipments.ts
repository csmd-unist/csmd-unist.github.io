import { z } from 'zod';
import { clean_yaml_value, content_image, display_order, link_list, rich_text, text, text_or_number } from './common.ts';

export const equipment_schema = z.preprocess(
  clean_yaml_value,
  z.strictObject({
    name: text,
    /** Heading under which the entry is listed, such as "Computer clusters". */
    category: text.optional(),
    model: text_or_number.optional(),
    quantity: z.number().int().positive().optional(),
    order: display_order,
    body: rich_text.optional(),
    images: z.array(content_image).default([]),
    links: link_list,
  }),
);

export type EquipmentData = z.output<typeof equipment_schema>;
