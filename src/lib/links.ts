const ALLOWED_PROTOCOLS = new Set(['https:', 'mailto:']);

/** True for https and mailto links without embedded credentials or whitespace. */
export function is_safe_link(value: string): boolean {
  if (/[\s\u0000-\u001f\u007f<>"\\]/.test(value)) return false;
  if (!/^(https:\/\/|mailto:)/i.test(value)) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return ALLOWED_PROTOCOLS.has(url.protocol) && url.username === '' && url.password === '';
}

/** DOI link with the characters that are unsafe in an address escaped. */
export function build_doi_link(doi: string): string {
  return `https://doi.org/${encodeURI(doi).replace(/[?#]/g, encodeURIComponent)}`;
}
