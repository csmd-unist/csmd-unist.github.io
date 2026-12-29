/** Finds email addresses, mobile numbers and resident registration numbers in text. Used for content/ and for dist/. */
/** The lengths are limited, so that a very long word cannot slow the search down. */
const EMAIL_PATTERN = /[a-z0-9][a-z0-9._%+-]{0,63}\s?(?:@|\[at\]|\(at\)|\uff20)\s?(?:[a-z0-9-]{1,63}(?:\.|\s?\[dot\]\s?|\s?\(dot\)\s?))+[a-z]{2,24}/gi;
/** A DOI may contain any digits, so it is taken out before the search for numbers. */
const DOI_PATTERN = /\b10\.\d{4,9}\/[^\s"'<>]+/g;
/** Hyphen, dot, space, and the longer dashes that word processors insert. */
const SEPARATOR = '[-. \\u00a0\\u2010-\\u2015]';
/** Also a slash, and spaces on both sides. Used where every group is separated or the prefix is clear. */
const WIDE_SEPARATOR = '(?:[ \\u00a0]?[-./\\u2010-\\u2015][ \\u00a0]?|[ \\u00a0])';
/** Not inside a word or a longer number, such as an article or project number. */
const START = '(?<!\\w)(?<!\\d[-./\\u2010-\\u2015])';
const END = '(?![\\w*]|[-\\u2010-\\u2015]\\d)';
/** Without separators, a number after "RS-" or "2026-" is a project number. */
const COMPACT_START = `${START}(?<!\\w-)`;
const BIRTH_DATE = '\\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])';
const MOBILE_FORMS = [
  `${START}01[016789]${SEPARATOR}\\d{3,4}${SEPARATOR}?\\d{4}${END}`,
  `${START}01[016789]${WIDE_SEPARATOR}\\d{3,4}${WIDE_SEPARATOR}\\d{4}${END}`,
  `${START}010\\d{4}${SEPARATOR}\\d{4}${END}`,
  `${COMPACT_START}010\\d{8}${END}`,
  `\\(01[016789]\\)${WIDE_SEPARATOR}?\\d{3,4}${WIDE_SEPARATOR}?\\d{4}${END}`,
  `(?<!\\w)(?:\\+|00)82\\)?${WIDE_SEPARATOR}?(?:\\(0\\)|0)?${WIDE_SEPARATOR}?1[016789]${WIDE_SEPARATOR}?\\d{3,4}${WIDE_SEPARATOR}?\\d{4}${END}`,
  // Without "+", only with a separator between all groups.
  `${START}82\\)?${WIDE_SEPARATOR}(?:\\(0\\)|0)?1[016789]${WIDE_SEPARATOR}\\d{3,4}${WIDE_SEPARATOR}\\d{4}${END}`,
];
/** The last six digits may be masked, because the birth date is still readable. */
const RESIDENT_FORMS = [
  `${START}${BIRTH_DATE} ?[-\\u2010-\\u2015] ?[1-8](?:\\d{6}|\\*{6})${END}`,
  // Not after "+": +82 010 1234 5678 without spaces has the same thirteen digits.
  `${COMPACT_START}(?<!\\+)${BIRTH_DATE}[1-8]\\d{6}${END}`,
];
const PRIVATE_NUMBERS: [kind: string, pattern: RegExp][] = [
  ['휴대전화 번호', new RegExp(MOBILE_FORMS.join('|'))],
  ['주민등록번호 모양의 숫자', new RegExp(RESIDENT_FORMS.join('|'))],
];

/** Undoes spellings that a browser or a reader takes for the plain form, such as %40 and full-width digits. */
function normalize_text(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, '')
    .replace(/%40/gi, '@')
    .replace(/%2d/gi, '-')
    .replace(/%2e/gi, '.');
}

/** Addresses in lower case, with "[at]" and "[dot]" spelled out. */
export function find_emails(text: string): string[] {
  const found = [...normalize_text(text).matchAll(EMAIL_PATTERN)].map(([address]) =>
    address.toLowerCase().replace(/\s?(\[at\]|\(at\)|\uff20)\s?/, '@').replace(/\s?(\[dot\]|\(dot\))\s?/g, '.').replace(/\s/g, ''),
  );
  return [...new Set(found)];
}

/** Kinds of private numbers in the text, in Korean. The numbers themselves are not repeated in reports. */
export function find_private_numbers(text: string): string[] {
  const searched = normalize_text(text).replace(DOI_PATTERN, ' ');
  return PRIVATE_NUMBERS.filter(([, pattern]) => pattern.test(searched)).map(([kind]) => kind);
}
