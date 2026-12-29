/** Comparison of DOIs that may be written as an address, with other letter case. */
const DOI_PATTERN = /^10\.\d{4,9}\/[^\s<>"\\^`{|}\u0000-\u001f\u007f]+$/;
const DOI_PREFIX_PATTERN = /^(?:https?:\/\/)?(?:(?:www\.|dx\.)?doi\.org\/|doi:\s*)/i;
const MAX_DOI_LENGTH = 300;

function decode_address(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** The DOI without "https://doi.org/" or "doi:", or null when it is not a DOI. */
export function parse_doi(value: string): string | null {
  const trimmed = value.trim();
  const bare = trimmed.replace(DOI_PREFIX_PATTERN, '');
  const doi = bare === trimmed ? bare : decode_address(bare.replace(/[?#].*$/, ''));
  return doi.length <= MAX_DOI_LENGTH && DOI_PATTERN.test(doi) ? doi : null;
}

/** Equal for every spelling of one DOI. DOIs ignore letter case. */
export function get_doi_key(value: string): string | null {
  return parse_doi(value)?.toLowerCase().replace(/[.,;/]+$/, '') ?? null;
}
