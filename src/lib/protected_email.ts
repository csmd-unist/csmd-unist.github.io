/**
 * Keeps addresses out of the HTML, so that collectors that only read the page
 * source do not find them. It is a basic obstacle, not encryption.
 */
export function encode_email(email: string): string {
  return btoa([...email].reverse().join(''));
}

export function decode_email(code: string): string {
  return [...atob(code)].reverse().join('');
}
