/**
 * Building blocks shared by every content schema.
 *
 * This folder must stay free of Astro imports: the check scripts load it with
 * plain node. User-facing messages are Korean because students read them.
 */
import { z } from 'zod';
import { is_partial_date, is_date_or_range } from '../lib/dates.ts';
import { is_safe_link } from '../lib/links.ts';
import { find_rich_text_problems } from '../lib/rich_text.ts';

type RawIssue = Parameters<NonNullable<z.core.$ZodConfig['customError']>>[0];

/** Clearer wording for the two mistakes that students make most often. */
function describe_common_mistake(issue: RawIssue): string | undefined {
  const is_missing = issue.input === undefined && (issue.code === 'invalid_type' || issue.code === 'invalid_value');
  if (is_missing) return '필수 항목입니다. 값을 적습니다.';
  if (issue.code === 'unrecognized_keys') {
    return `쓸 수 없는 항목입니다: ${issue.keys.join(', ')}. 항목 이름의 철자를 확인하거나 지웁니다.`;
  }
  return undefined;
}

// All other built-in zod messages come from the Korean locale.
z.config({ ...z.locales.ko(), customError: describe_common_mistake });

const CONTENT_IMAGE_PATTERN = /^[a-z0-9][a-z0-9-]*\.(jpg|jpeg|png|webp)$/;
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function is_blank(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

/**
 * Drop blank entries and turn YAML timestamps into ISO strings, recursively.
 * A template line that was left empty ("volume:") then counts as absent.
 */
export function clean_yaml_value(value: unknown): unknown {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString().slice(0, 10);
  }
  if (Array.isArray(value)) {
    return value.filter((item) => !is_blank(item)).map(clean_yaml_value);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => !is_blank(item))
        .map(([key, item]) => [key, clean_yaml_value(item)]),
    );
  }
  return value;
}

/** Plain one-line text. It is always escaped on output. */
export const text = z.string().trim().min(1);

/** Text that YAML may have read as a number, such as a volume or an article number. */
export const text_or_number = z.union([text, z.number()]).transform(String);

/** Lower-case id, also used in file names and page addresses. */
export const content_id = z
  .string()
  .regex(ID_PATTERN, '영문 소문자, 숫자, 하이픈만 쓸 수 있습니다. 예: gildong-hong');

/** Multi-paragraph text in the small notation described in src/lib/rich_text.ts. */
export const rich_text = text.superRefine((value, context) => {
  for (const message of find_rich_text_problems(value)) {
    context.addIssue({ code: 'custom', message });
  }
});

export const safe_link = z
  .string()
  .trim()
  .refine(is_safe_link, '링크는 https:// 또는 mailto: 로 시작해야 합니다.');

export const labeled_link = z.strictObject({ label: text, url: safe_link });
export const link_list = z.array(labeled_link).default([]);

/** YYYY, YYYY-MM or YYYY-MM-DD. YAML reads a bare year as a number. */
export const partial_date = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).trim())
  .refine(is_partial_date, '날짜는 2026, 2026-07, 2026-07-19 중 한 형식으로 적습니다.');

/** A partial date, or two of them joined by "/": 2026-07-19/2026-07-24. */
export const date_or_range = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).trim())
  .refine(
    is_date_or_range,
    '날짜는 2026-07-19 또는 기간 2026-07-19/2026-07-24 형식으로 적습니다.',
  );

/**
 * Address that may be published. The files are public, so it is written as
 * "name [at] example.org", which simple address collectors do not find.
 * The parsed value is the usual form with "@".
 */
export const published_email = z
  .string()
  .trim()
  .refine((value) => !value.includes('@'), '@ 대신 [at] 으로 적습니다. 예: gildong [at] example.org')
  .transform((value) => value.replace(/\s*\[at\]\s*/i, '@'))
  .pipe(z.email());

export const image_file = z
  .string()
  .regex(CONTENT_IMAGE_PATTERN, '그림 파일 이름은 영문 소문자, 숫자, 하이픈과 .jpg .jpeg .png .webp 만 씁니다.');

export const figure_source = z.enum(['self', 'CC BY', 'permission']);

/** An image that lies next to the data file that names it. */
export const content_image = z.strictObject({
  file: image_file,
  alt: text,
  source: figure_source.optional(),
  credit: text.optional(),
});

export const display_order = z.number().int().default(1000);
