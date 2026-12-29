/** Name comparison for linking authors to members. No guessing: equal keys only. */

const HYPHENS_PATTERN = /[-\u00ad\u2010-\u2015\u2212\ufe63\uff0d]/g;
const HANGUL_PATTERN = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/;

export function contains_hangul(name: string): boolean {
  return HANGUL_PATTERN.test(name);
}

function split_words(name: string): string[] {
  return name.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
}

/**
 * Key used for comparison. Case, spacing and hyphens inside the given name are
 * ignored, so "Ju Heon Kim", "Ju-Heon Kim" and "Juheon Kim" share one key. The
 * family name stays separate, so letters never move across that boundary.
 */
export function normalize_name(name: string): string {
  const words = split_words(name).map((word) => word.replace(HYPHENS_PATTERN, '')).filter(Boolean);
  if (words.length < 2 || contains_hangul(name)) return words.join('');
  const family = words.pop() ?? '';
  return `${words.join('')} ${family}`;
}

/** Levenshtein distance between two strings. */
export function edit_distance(left: string, right: string): number {
  let previous = Array.from({ length: right.length + 1 }, (_, column) => column);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      const substitution = (previous[column - 1] ?? 0) + (left[row - 1] === right[column - 1] ? 0 : 1);
      const deletion = (previous[column] ?? 0) + 1;
      const insertion = (current[column - 1] ?? 0) + 1;
      current.push(Math.min(substitution, deletion, insertion));
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
}
